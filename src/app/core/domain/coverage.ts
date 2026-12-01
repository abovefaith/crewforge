import { Person, Skill } from '../models';
import { levelOf } from './skill-levels';

/**
 * - `gap`: nobody is Proficient or better.
 * - `at-risk`: exactly one person is Proficient or better (a single point of failure, "bus factor" of 1).
 * - `healthy`: two or more.
 */
export type CoverageRisk = 'gap' | 'at-risk' | 'healthy';

export interface SkillCoverage {
  skill: Skill;
  /** People rated Proficient (2) or Expert (3). */
  proficient: Person[];
  /** People rated Familiar (1) — candidates for upskilling. */
  learners: Person[];
  risk: CoverageRisk;
}

const RISK_ORDER: Record<CoverageRisk, number> = { gap: 0, 'at-risk': 1, healthy: 2 };

/** Coverage for every skill, most at-risk first, then alphabetical. */
export function analyzeCoverage(
  skills: readonly Skill[],
  people: readonly Person[],
): SkillCoverage[] {
  return skills
    .map((skill) => {
      const proficient = people.filter((p) => levelOf(p, skill.id) >= 2);
      const learners = people.filter((p) => levelOf(p, skill.id) === 1);
      const risk: CoverageRisk =
        proficient.length === 0 ? 'gap' : proficient.length === 1 ? 'at-risk' : 'healthy';
      return { skill, proficient, learners, risk };
    })
    .sort(
      (a, b) => RISK_ORDER[a.risk] - RISK_ORDER[b.risk] || a.skill.name.localeCompare(b.skill.name),
    );
}
