import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AuthService } from '../src/auth/auth.service.js';
import { hashPassword } from '../src/auth/password.js';
import { Role } from '../src/generated/prisma/enums.js';
import { databaseSchema, PrismaService } from '../src/prisma/prisma.service.js';

export const testDatabaseUrl = process.env['TEST_DATABASE_URL'];
export const TEST_PASSWORD = 'correct horse battery staple';

/**
 * Boots the whole API against TEST_DATABASE_URL with an empty users table.
 * `env` overrides settings such as LOGIN_RATE_LIMIT for this app instance.
 */
export async function createTestApp(env: Record<string, string> = {}) {
  Object.assign(process.env, {
    DATABASE_URL: testDatabaseUrl,
    JWT_SECRET: process.env['JWT_SECRET'] || 'test-only-secret-'.padEnd(48, 'x'),
    LOGIN_RATE_LIMIT: '1000',
    ADMIN_EMAIL: '', // no automatic first admin; tests create their own users
    ADMIN_PASSWORD: '',
    ...env,
  });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app: INestApplication = configureApp(moduleRef.createNestApplication({ logger: false }));
  await app.init();

  const prisma = app.get(PrismaService);
  const auth = app.get(AuthService);
  const server = app.getHttpServer();
  // Model API rather than raw SQL: Prisma qualifies it with the test schema.
  await prisma.user.deleteMany();

  return {
    app,
    prisma,
    /** The test schema, for raw SQL (which Prisma does not schema-qualify). */
    schema: databaseSchema(testDatabaseUrl!),
    /** Unauthenticated client. */
    anon: () => request(server),
    /** Client that sends `Authorization: Bearer <token>` on every request. */
    as: (token: string) => request.agent(server).set('Authorization', `Bearer ${token}`),
    /** Creates a user directly in the database and returns a valid token for them. */
    async createUser(role: Role, email = `${role.toLowerCase()}@test.local`) {
      const user = await prisma.user.create({
        data: { email, name: `Test ${role}`, role, passwordHash: await hashPassword(TEST_PASSWORD) },
      });
      const { accessToken } = await auth.issueToken(user);
      return { user, token: accessToken, email, password: TEST_PASSWORD };
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;
