import { Person, Project, SkillRequirement } from '../models';
import { meetsRequirement } from './skill-levels';

export interface ProjectHealth {
  members: Person[];
  met: SkillRequirement[];
  unmet: SkillRequirement[];
  /** 0–100. A project with no requirements counts as fully staffed. */
  percent: number;
}

/** How well a project's *current* members cover its requirements. Unknown member ids are ignored. */
export function projectHealth(
  project: Project,
  peopleById: ReadonlyMap<number, Person>,
): ProjectHealth {
  const members = project.memberIds
    .map((id) => peopleById.get(id))
    .filter((p): p is Person => p !== undefined);

  const met: SkillRequirement[] = [];
  const unmet: SkillRequirement[] = [];
  for (const req of project.requirements) {
    (members.some((m) => meetsRequirement(m, req)) ? met : unmet).push(req);
  }

  const total = project.requirements.length;
  const percent = total === 0 ? 100 : Math.round((met.length / total) * 100);
  return { members, met, unmet, percent };
}

/** personId → number of projects they belong to, optionally ignoring one project. */
export function workloadByPerson(
  projects: readonly Project[],
  excludeProjectId?: number,
): Map<number, number> {
  const load = new Map<number, number>();
  for (const project of projects) {
    if (project.id === excludeProjectId) continue;
    for (const id of project.memberIds) load.set(id, (load.get(id) ?? 0) + 1);
  }
  return load;
}
