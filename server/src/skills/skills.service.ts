import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSkillDto, Skill, UpdateSkillDto } from './skill.dto.js';

const select = { id: true, name: true, category: true } as const;

@Injectable()
export class SkillsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Skill[]> {
    return this.prisma.skill.findMany({ select, orderBy: { id: 'asc' } });
  }

  findOne(id: number): Promise<Skill> {
    return this.prisma.skill.findUniqueOrThrow({ where: { id }, select });
  }

  create(dto: CreateSkillDto): Promise<Skill> {
    return this.prisma.skill.create({ data: dto, select });
  }

  update(id: number, dto: UpdateSkillDto): Promise<Skill> {
    return this.prisma.skill.update({ where: { id }, data: dto, select });
  }

  /** Ratings and project requirements that use this skill go with it (ON DELETE CASCADE). */
  async remove(id: number): Promise<void> {
    await this.prisma.skill.delete({ where: { id } });
  }
}
