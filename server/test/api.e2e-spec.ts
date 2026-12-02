/**
 * End-to-end tests for the REST API the Angular app uses, against a real PostgreSQL.
 *
 * Needs TEST_DATABASE_URL. Every test resets that database to the sample data, so never
 * point it at a database whose data you want to keep. A separate schema works well, e.g.
 *   TEST_DATABASE_URL="postgresql://crewforge:crewforge@localhost:5432/crewforge?schema=test"
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadSeed, readSeedFile } from '../prisma/load-seed.js';
import { Role } from '../src/generated/prisma/enums.js';
import { createTestApp, TestApp, testDatabaseUrl } from './helpers.js';

const seed = readSeedFile();

describe.skipIf(!testDatabaseUrl)('CrewForge API', () => {
  let t: TestApp;
  let editorToken: string;
  /** Data routes are exercised as an EDITOR, the lowest role allowed to write. */
  const api = () => t.as(editorToken);

  beforeAll(async () => {
    t = await createTestApp();
    editorToken = (await t.createUser(Role.EDITOR)).token;
  });

  afterAll(async () => {
    await t?.app.close();
  });

  beforeEach(async () => {
    await loadSeed(t.prisma, t.schema, seed);
  });

  describe('reads', () => {
    it.each(['skills', 'people', 'projects'] as const)(
      'GET /%s returns the sample data exactly as the frontend expects it',
      async (collection) => {
        const res = await api().get(`/${collection}`).expect(200);
        expect(res.body).toEqual(seed[collection]);
      },
    );

    it('GET /:id returns one entity, 404 when missing, 400 for a non-numeric id', async () => {
      await api().get('/projects/1').expect(200, seed.projects[0]);
      await api().get('/projects/999').expect(404);
      await api().get('/projects/abc').expect(400);
    });

    it('GET /health checks the database and needs no sign-in', async () => {
      await t.anon().get('/health').expect(200, { status: 'ok' });
    });
  });

  describe('people', () => {
    const newPerson = {
      name: '  Ada Lovelace ',
      email: ' Ada@Example.COM ',
      role: 'Data Engineer',
      skills: [
        { skillId: 8, level: 3 },
        { skillId: 2, level: 1 },
      ],
    };

    it('POST creates a person with the next id, trimmed fields and ratings in order', async () => {
      const res = await api().post('/people').send(newPerson).expect(201);
      expect(res.body).toEqual({
        id: Math.max(...seed.people.map((p) => p.id)) + 1,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'Data Engineer',
        skills: newPerson.skills,
      });
      await api().get(`/people/${res.body.id}`).expect(200, res.body);
    });

    it('rejects a duplicate email regardless of case with 409', async () => {
      const taken = seed.people[0]!.email.toUpperCase();
      await api()
        .post('/people')
        .send({ ...newPerson, email: taken })
        .expect(409);
    });

    it.each([
      ['a level outside 1–3', { skills: [{ skillId: 1, level: 4 }] }],
      ['a blank name', { name: '   ' }],
      ['an invalid email', { email: 'not-an-email' }],
      ['the same skill twice', { skills: [{ skillId: 1, level: 1 }, { skillId: 1, level: 2 }] }],
      ['a missing skills array', { skills: undefined }],
    ])('rejects %s with 400', async (_label, override) => {
      await api()
        .post('/people')
        .send({ ...newPerson, ...override })
        .expect(400);
    });

    it('rejects a rating for a skill that does not exist with 400', async () => {
      await api()
        .post('/people')
        .send({ ...newPerson, skills: [{ skillId: 999, level: 2 }] })
        .expect(400);
    });

    it('PATCH replaces the ratings list when sent and keeps it otherwise', async () => {
      const person = seed.people[0]!;
      const skills = [
        { skillId: 13, level: 3 },
        { skillId: 1, level: 1 },
      ];
      await api()
        .patch(`/people/${person.id}`)
        .send({ skills })
        .expect(200, { ...person, skills });

      await api()
        .patch(`/people/${person.id}`)
        .send({ role: 'Staff Engineer', id: 12345 }) // a client-sent id is ignored
        .expect(200, { ...person, role: 'Staff Engineer', skills });
    });

    it('PATCH and DELETE return 404 for an unknown id', async () => {
      await api().patch('/people/999').send({ role: 'x' }).expect(404);
      await api().delete('/people/999').expect(404);
    });

    it('DELETE removes the person from every project team', async () => {
      const project = seed.projects.find((p) => p.memberIds.length > 0)!;
      const personId = project.memberIds[0]!;

      await api().delete(`/people/${personId}`).expect(204);

      await api().get(`/people/${personId}`).expect(404);
      const res = await api().get(`/projects/${project.id}`).expect(200);
      expect(res.body.memberIds).toEqual(project.memberIds.filter((id) => id !== personId));
    });
  });

  describe('skills', () => {
    it('POST creates a skill and PATCH renames it', async () => {
      const created = await api()
        .post('/skills')
        .send({ name: 'Rust', category: 'Backend' })
        .expect(201);
      expect(created.body).toEqual({ id: seed.skills.length + 1, name: 'Rust', category: 'Backend' });

      await api()
        .patch(`/skills/${created.body.id}`)
        .send({ name: 'Rust (async)' })
        .expect(200, { ...created.body, name: 'Rust (async)' });
    });

    it('DELETE removes the skill from every rating and project requirement', async () => {
      const skillId = seed.projects[0]!.requirements[0]!.skillId;

      await api().delete(`/skills/${skillId}`).expect(204);

      const people = (await api().get('/people').expect(200)).body as typeof seed.people;
      const projects = (await api().get('/projects').expect(200)).body as typeof seed.projects;
      expect(people.flatMap((p) => p.skills).some((s) => s.skillId === skillId)).toBe(false);
      expect(projects.flatMap((p) => p.requirements).some((r) => r.skillId === skillId)).toBe(
        false,
      );
    });
  });

  describe('projects', () => {
    it('POST keeps requirement and member order and defaults the description', async () => {
      const draft = {
        name: 'Data platform',
        requirements: [
          { skillId: 7, minLevel: 2 },
          { skillId: 6, minLevel: 3 },
        ],
        memberIds: [5, 2, 7],
      };
      const res = await api().post('/projects').send(draft).expect(201);
      expect(res.body).toEqual({ id: seed.projects.length + 1, description: '', ...draft });
    });

    it('PATCH memberIds replaces the team (as auto-staffing does)', async () => {
      const project = seed.projects[0]!;
      await api()
        .patch(`/projects/${project.id}`)
        .send({ memberIds: [3, 1] })
        .expect(200, { ...project, memberIds: [3, 1] });
    });

    it('rejects unknown members, duplicate members and bad levels with 400', async () => {
      const id = seed.projects[0]!.id;
      await api().patch(`/projects/${id}`).send({ memberIds: [999] }).expect(400);
      await api().patch(`/projects/${id}`).send({ memberIds: [1, 1] }).expect(400);
      await api()
        .patch(`/projects/${id}`)
        .send({ requirements: [{ skillId: 1, minLevel: 0 }] })
        .expect(400);
    });
  });
});
