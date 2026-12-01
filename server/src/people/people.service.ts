import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePersonDto, Person, SkillRatingDto, UpdatePersonDto } from './person.dto.js';

/** Selects exactly the JSON shape the frontend expects, with ratings in their saved order. */
const select = {
  id: true,
  name: true,
  email: true,
  role: true,
  skills: { select: { skillId: true, level: true }, orderBy: { position: 'asc' } },
} as const;

const toRows = (skills: SkillRatingDto[]) =>
  skills.map(({ skillId, level }, position) => ({ skillId, level, position }));

@Injectable()
export class PeopleService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Person[]> {
    return this.prisma.person.findMany({ select, orderBy: { id: 'asc' } });
  }

  findOne(id: number): Promise<Person> {
    return this.prisma.person.findUniqueOrThrow({ where: { id }, select });
  }

  create({ skills, ...fields }: CreatePersonDto): Promise<Person> {
    return this.prisma.person.create({
      data: { ...fields, skills: { create: toRows(skills) } },
      select,
    });
  }

  /** A `skills` array, when sent, replaces the person's ratings in one statement. */
  update(id: number, { skills, ...fields }: UpdatePersonDto): Promise<Person> {
    return this.prisma.person.update({
      where: { id },
      data: {
        ...fields,
        skills: skills && { deleteMany: {}, create: toRows(skills) },
      },
      select,
    });
  }

  /** Ratings and project memberships go with the person (ON DELETE CASCADE). */
  async remove(id: number): Promise<void> {
    await this.prisma.person.delete({ where: { id } });
  }
}
