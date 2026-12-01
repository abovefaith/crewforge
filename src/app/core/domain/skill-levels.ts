import { LevelOrNone, Person, SkillLevel, SkillRating, SkillRequirement } from '../models';

export const SKILL_LEVELS: readonly SkillLevel[] = [1, 2, 3];

export const LEVEL_LABELS: Record<LevelOrNone, string> = {
  0: 'Not rated',
  1: 'Familiar',
  2: 'Proficient',
  3: 'Expert',
};

export function levelOf(person: Person, skillId: number): LevelOrNone {
  return person.skills.find((rating) => rating.skillId === skillId)?.level ?? 0;
}

export function meetsRequirement(person: Person, requirement: SkillRequirement): boolean {
  return levelOf(person, requirement.skillId) >= requirement.minLevel;
}

/** Cycles 0 → 1 → 2 → 3 → 0, used by the clickable matrix cells. */
export function nextLevel(level: LevelOrNone): LevelOrNone {
  return ((level + 1) % 4) as LevelOrNone;
}

/** Returns a new ratings array with `skillId` set to `level` (0 removes the rating). */
export function withLevel(person: Person, skillId: number, level: LevelOrNone): SkillRating[] {
  const others = person.skills.filter((rating) => rating.skillId !== skillId);
  return level === 0 ? others : [...others, { skillId, level }];
}
