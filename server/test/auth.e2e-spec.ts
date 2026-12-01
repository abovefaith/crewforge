/**
 * Authentication and authorization: sign-in, tokens, roles, revocation and rate limiting.
 * Needs TEST_DATABASE_URL (see api.e2e-spec.ts).
 */
import { JwtService } from '@nestjs/jwt';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadSeed, readSeedFile } from '../prisma/load-seed.js';
import { AuthService } from '../src/auth/auth.service.js';
import { Role } from '../src/generated/prisma/enums.js';
import { createTestApp, TEST_PASSWORD, TestApp, testDatabaseUrl } from './helpers.js';

const seed = readSeedFile();

describe.skipIf(!testDatabaseUrl)('Authentication', () => {
  let t: TestApp;
  let admin: Awaited<ReturnType<TestApp['createUser']>>;
  let editor: typeof admin;
  let viewer: typeof admin;

  beforeAll(async () => {
    t = await createTestApp();
    await loadSeed(t.prisma, seed);
  });

  afterAll(async () => {
    await t?.app.close();
  });

  beforeEach(async () => {
    await t.prisma.$executeRaw`TRUNCATE users RESTART IDENTITY`;
    admin = await t.createUser(Role.ADMIN);
    editor = await t.createUser(Role.EDITOR);
    viewer = await t.createUser(Role.VIEWER);
  });

  describe('protected routes', () => {
    it.each(['/skills', '/people/1', '/projects', '/auth/me', '/users'])(
      'GET %s returns 401 without a token',
      async (path) => {
        await t.anon().get(path).expect(401);
      },
    );

    it('rejects malformed, forged and expired tokens with 401', async () => {
      await t.anon().get('/skills').set('Authorization', 'Bearer not-a-jwt').expect(401);
      await t.anon().get('/skills').set('Authorization', `Basic ${editor.token}`).expect(401);

      const forged = await new JwtService({ secret: 'some-other-secret-'.padEnd(48, 'y') }).signAsync(
        { sub: String(admin.user.id), ver: 0 },
      );
      await t.as(forged).get('/skills').expect(401);

      const expired = await t.app
        .get(JwtService)
        .signAsync({ sub: String(admin.user.id), ver: 0 }, { expiresIn: -10 });
      await t.as(expired).get('/skills').expect(401);
    });
  });

  describe('POST /auth/login', () => {
    it('returns a working bearer token and the user, never the password hash', async () => {
      const res = await t
        .anon()
        .post('/auth/login')
        .send({ email: '  Editor@Test.LOCAL ', password: TEST_PASSWORD })
        .expect(200);

      expect(res.body).toEqual({
        accessToken: expect.any(String),
        tokenType: 'Bearer',
        expiresIn: 8 * 60 * 60,
        user: { id: editor.user.id, email: editor.email, name: editor.user.name, role: 'EDITOR' },
      });
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|scrypt/);

      await t.as(res.body.accessToken).get('/skills').expect(200);
    });

    it('gives the same 401 for a wrong password and an unknown email', async () => {
      const wrong = await t
        .anon()
        .post('/auth/login')
        .send({ email: editor.email, password: 'wrong password!' })
        .expect(401);
      const unknown = await t
        .anon()
        .post('/auth/login')
        .send({ email: 'nobody@test.local', password: TEST_PASSWORD })
        .expect(401);
      expect(wrong.body.message).toBe(unknown.body.message);
    });

    it('validates the request body', async () => {
      await t.anon().post('/auth/login').send({ email: 'nope', password: 'x' }).expect(400);
      await t.anon().post('/auth/login').send({}).expect(400);
    });
  });

  it('GET /auth/me returns the signed-in user', async () => {
    await t
      .as(viewer.token)
      .get('/auth/me')
      .expect(200, { id: viewer.user.id, email: viewer.email, name: viewer.user.name, role: 'VIEWER' });
  });

  describe('roles', () => {
    const skill = { name: 'Rust', category: 'Backend' };

    it('VIEWER can read but not write', async () => {
      await t.as(viewer.token).get('/people').expect(200);
      await t.as(viewer.token).post('/skills').send(skill).expect(403);
      await t.as(viewer.token).patch('/projects/1').send({ memberIds: [] }).expect(403);
      await t.as(viewer.token).delete('/people/1').expect(403);
    });

    it('EDITOR can write data but not manage users', async () => {
      await t.as(editor.token).post('/skills').send(skill).expect(201);
      await t.as(editor.token).get('/users').expect(403);
    });

    it('ADMIN can do both', async () => {
      await t.as(admin.token).post('/skills').send(skill).expect(201);
      await t.as(admin.token).get('/users').expect(200);
    });

    it('a role change applies to existing tokens immediately', async () => {
      await t.as(viewer.token).post('/skills').send(skill).expect(403);
      await t.as(admin.token).patch(`/users/${viewer.user.id}`).send({ role: 'EDITOR' }).expect(200);
      await t.as(viewer.token).post('/skills').send(skill).expect(201);
    });
  });

  describe('user management (ADMIN)', () => {
    const newUser = {
      email: 'New.Person@Test.local',
      name: 'New Person',
      password: 'a long enough password',
      role: 'VIEWER',
    };

    it('creates a user who can then sign in; lists users without password hashes', async () => {
      const created = await t.as(admin.token).post('/users').send(newUser).expect(201);
      expect(created.body).toEqual({
        id: expect.any(Number),
        email: 'new.person@test.local',
        name: 'New Person',
        role: 'VIEWER',
        createdAt: expect.any(String),
      });

      await t
        .anon()
        .post('/auth/login')
        .send({ email: newUser.email, password: newUser.password })
        .expect(200);

      const list = await t.as(admin.token).get('/users').expect(200);
      expect(list.body).toHaveLength(4);
      expect(JSON.stringify(list.body)).not.toMatch(/passwordHash|tokenVersion|scrypt/);
    });

    it('rejects a duplicate email (409), a short password and an unknown role (400)', async () => {
      await t
        .as(admin.token)
        .post('/users')
        .send({ ...newUser, email: 'EDITOR@test.local' })
        .expect(409);
      await t
        .as(admin.token)
        .post('/users')
        .send({ ...newUser, password: 'short' })
        .expect(400);
      await t
        .as(admin.token)
        .post('/users')
        .send({ ...newUser, role: 'OWNER' })
        .expect(400);
    });

    it('protects the last admin and the caller’s own account', async () => {
      await t.as(admin.token).delete(`/users/${admin.user.id}`).expect(400);
      await t.as(admin.token).patch(`/users/${admin.user.id}`).send({ role: 'EDITOR' }).expect(409);

      const second = await t.createUser(Role.ADMIN, 'admin2@test.local');
      await t.as(second.token).delete(`/users/${admin.user.id}`).expect(204);
    });

    it('a deleted user’s token stops working', async () => {
      await t.as(admin.token).delete(`/users/${viewer.user.id}`).expect(204);
      await t.as(viewer.token).get('/skills').expect(401);
    });

    it('setting a user’s password signs them out everywhere', async () => {
      await t
        .as(admin.token)
        .patch(`/users/${editor.user.id}`)
        .send({ password: 'reset by the admin' })
        .expect(200);
      await t.as(editor.token).get('/skills').expect(401);
    });
  });

  describe('sessions', () => {
    it('POST /auth/password checks the current password and revokes older tokens', async () => {
      await t
        .as(editor.token)
        .post('/auth/password')
        .send({ currentPassword: 'not it at all', newPassword: 'my new password' })
        .expect(400);

      const res = await t
        .as(editor.token)
        .post('/auth/password')
        .send({ currentPassword: TEST_PASSWORD, newPassword: 'my new password' })
        .expect(200);

      await t.as(editor.token).get('/skills').expect(401);
      await t.as(res.body.accessToken).get('/skills').expect(200);
      await t
        .anon()
        .post('/auth/login')
        .send({ email: editor.email, password: 'my new password' })
        .expect(200);
    });

    it('POST /auth/logout-all revokes every token for the user', async () => {
      await t.as(editor.token).post('/auth/logout-all').expect(204);
      await t.as(editor.token).get('/skills').expect(401);
      await t.as(admin.token).get('/skills').expect(200); // other users are unaffected
    });
  });
});

describe.skipIf(!testDatabaseUrl)('Sign-in rate limit', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp({ LOGIN_RATE_LIMIT: '3' });
  });

  afterAll(async () => {
    await t?.app.close();
  });

  it('answers 429 once a client exceeds LOGIN_RATE_LIMIT attempts per minute', async () => {
    const attempt = () =>
      t.anon().post('/auth/login').send({ email: 'x@test.local', password: 'guess' });
    for (let i = 0; i < 3; i++) await attempt().expect(401);
    await attempt().expect(429);
  });
});

describe.skipIf(!testDatabaseUrl)('First admin', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp(); // starts with an empty users table
  });

  afterAll(async () => {
    await t?.app.close();
  });

  it('is created from ADMIN_EMAIL / ADMIN_PASSWORD at startup, only while there are no users', async () => {
    Object.assign(process.env, { ADMIN_EMAIL: ' Boss@Test.local ', ADMIN_PASSWORD: 'first admin pw' });
    try {
      const auth = t.app.get(AuthService);
      await auth.onApplicationBootstrap();
      await auth.onApplicationBootstrap(); // a second start must not create another

      const users = await t.prisma.user.findMany();
      expect(users.map((u) => [u.email, u.role])).toEqual([['boss@test.local', 'ADMIN']]);

      const res = await t
        .anon()
        .post('/auth/login')
        .send({ email: 'boss@test.local', password: 'first admin pw' })
        .expect(200);
      await t.as(res.body.accessToken).get('/users').expect(200);
    } finally {
      Object.assign(process.env, { ADMIN_EMAIL: '', ADMIN_PASSWORD: '' });
    }
  });
});
