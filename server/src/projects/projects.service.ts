import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto, Project, SkillRequirementDto, UpdateProjectDto } from './project.dto.js';

const select = {
  id: true,
  name: true,
  description: true,
  requirements: { select: { skillId: true, minLevel: true }, orderBy: { position: 'asc' } },
  members: { select: { personId: true }, orderBy: { position: 'asc' } },
} as const;

type Row = {
  id: number;
  name: string;
  description: string;
  requirements: { skillId: number; minLevel: number }[];
  members: { personId: number }[];
};

/** The database keeps members as rows; the API exposes them as `memberIds`. */
const toProject = ({ members, ...project }: Row): Project => ({
  ...project,
  memberIds: members.map((m) => m.personId),
});

const requirementRows = (requirements: SkillRequirementDto[]) =>
  requirements.map(({ skillId, minLevel }, position) => ({ skillId, minLevel, position }));

const memberRows = (memberIds: number[]) =>
  memberIds.map((personId, position) => ({ personId, position }));

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Project[]> {
    const rows = await this.prisma.project.findMany({ select, orderBy: { id: 'asc' } });
    return rows.map(toProject);
  }

  async findOne(id: number): Promise<Project> {
    return toProject(await this.prisma.project.findUniqueOrThrow({ where: { id }, select }));
  }

  async create({ requirements, memberIds, ...fields }: CreateProjectDto): Promise<Project> {
    const row = await this.prisma.project.create({
      data: {
        ...fields,
        requirements: { create: requirementRows(requirements) },
        members: { create: memberRows(memberIds) },
      },
      select,
    });
    return toProject(row);
  }

  /** `requirements` and `memberIds`, when sent, replace the existing lists in one statement. */
  async update(
    id: number,
    { requirements, memberIds, ...fields }: UpdateProjectDto,
  ): Promise<Project> {
    const row = await this.prisma.project.update({
      where: { id },
      data: {
        ...fields,
        requirements: requirements && { deleteMany: {}, create: requirementRows(requirements) },
        members: memberIds && { deleteMany: {}, create: memberRows(memberIds) },
      },
      select,
    });
    return toProject(row);
  }

  async remove(id: number): Promise<void> {
    await this.prisma.project.delete({ where: { id } });
  }
}
