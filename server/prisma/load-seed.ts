import { readFileSync } from 'node:fs';
import type { PrismaClient } from '../src/generated/prisma/client.js';

/** Shape of src/app/core/data/seed.json — the sample data the whole app shares. */
export interface SeedData {
  skills: { id: number; name: string; category: string }[];
  people: {
    id: number;
    name: string;
    email: string;
    role: string;
    skills: { skillId: number; level: number }[];
  }[];
  projects: {
    id: number;
    name: string;
    description: string;
    requirements: { skillId: number; minLevel: number }[];
    memberIds: number[];
  }[];
}

export function readSeedFile(): SeedData {
  const file = new URL('../../src/app/core/data/seed.json', import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')) as SeedData;
}

/**
 * Replaces all data with `seed`, keeping its ids, in one transaction. User accounts are kept.
 *
 * `schema` must be the schema the client is bound to (see `databaseSchema`): raw SQL is not
 * schema-qualified by Prisma, so the statements below name it explicitly.
 */
export async function loadSeed(prisma: PrismaClient, schema: string, seed = readSeedFile()) {
  const table = (name: string) => `"${schema}"."${name}"`;

  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(
      `TRUNCATE ${table('skills')}, ${table('people')}, ${table('projects')} RESTART IDENTITY CASCADE`,
    );

    await tx.skill.createMany({ data: seed.skills });

    await tx.person.createMany({
      data: seed.people.map(({ skills: _skills, ...person }) => ({
        ...person,
        email: person.email.trim().toLowerCase(),
      })),
    });
    await tx.personSkill.createMany({
      data: seed.people.flatMap((person) =>
        person.skills.map((s, position) => ({ personId: person.id, ...s, position })),
      ),
    });

    await tx.project.createMany({
      data: seed.projects.map(({ requirements: _r, memberIds: _m, ...project }) => project),
    });
    await tx.projectRequirement.createMany({
      data: seed.projects.flatMap((project) =>
        project.requirements.map((r, position) => ({ projectId: project.id, ...r, position })),
      ),
    });
    await tx.projectMember.createMany({
      data: seed.projects.flatMap((project) =>
        project.memberIds.map((personId, position) => ({
          projectId: project.id,
          personId,
          position,
        })),
      ),
    });

    // Explicit ids were inserted, so move each id sequence past the highest one.
    for (const name of ['skills', 'people', 'projects']) {
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('${table(name)}', 'id'), COALESCE(MAX(id), 0) + 1, false) FROM ${table(name)}`,
      );
    }
  });
  return seed;
}
