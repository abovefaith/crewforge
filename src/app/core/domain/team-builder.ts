import { Person, SkillRequirement } from '../models';
import { levelOf, meetsRequirement } from './skill-levels';

export interface TeamPlan {
  /** Chosen members, in the order the algorithm picked them. */
  members: Person[];
  /** For each covered requirement's skillId: ids of chosen members who satisfy it. */
  coverage: ReadonlyMap<number, number[]>;
  /** Requirements nobody in the candidate pool can satisfy. */
  uncovered: SkillRequirement[];
}

export interface BuildTeamOptions {
  /** Number of other projects each person is already on. Lighter workloads win ties. */
  workload?: ReadonlyMap<number, number>;
}

/**
 * Picks a small team whose members together meet every requirement.
 *
 * Finding the *smallest* such team is the Set Cover problem, which is NP-hard,
 * so this uses the classic greedy approximation (within a factor of ln n of optimal):
 * repeatedly take the candidate who covers the most still-uncovered requirements.
 *
 * Ties are broken by lighter workload, then by how far the candidate exceeds the
 * minimum levels, then by name, so results are deterministic.
 *
 * A final reverse-delete pass drops anyone made redundant by later picks.
 */
export function buildTeam(
  requirements: readonly SkillRequirement[],
  candidates: readonly Person[],
  options: BuildTeamOptions = {},
): TeamPlan {
  const workload = options.workload ?? new Map<number, number>();

  const uncovered = requirements.filter((req) => !candidates.some((p) => meetsRequirement(p, req)));
  const coverable = requirements.filter((req) => !uncovered.includes(req));

  const chosen: Person[] = [];
  let remaining = coverable;

  while (remaining.length > 0) {
    let best: { person: Person; score: Score } | undefined;

    for (const person of candidates) {
      if (chosen.includes(person)) continue;
      const score = scoreCandidate(person, remaining, workload);
      if (score.gain === 0) continue;
      if (!best || compareScores(score, best.score, person, best.person) < 0) {
        best = { person, score };
      }
    }

    // Unreachable while `remaining` only holds coverable requirements; guards against infinite loops.
    if (!best) break;

    const pick = best.person;
    chosen.push(pick);
    remaining = remaining.filter((req) => !meetsRequirement(pick, req));
  }

  const members = pruneRedundant(chosen, coverable);

  const coverage = new Map<number, number[]>();
  for (const req of coverable) {
    coverage.set(
      req.skillId,
      members.filter((p) => meetsRequirement(p, req)).map((p) => p.id),
    );
  }

  return { members, coverage, uncovered };
}

interface Score {
  gain: number;
  workload: number;
  surplus: number;
}

function scoreCandidate(
  person: Person,
  remaining: readonly SkillRequirement[],
  workload: ReadonlyMap<number, number>,
): Score {
  let gain = 0;
  let surplus = 0;
  for (const req of remaining) {
    if (meetsRequirement(person, req)) {
      gain++;
      surplus += levelOf(person, req.skillId) - req.minLevel;
    }
  }
  return { gain, workload: workload.get(person.id) ?? 0, surplus };
}

/** Negative when `a` is the better pick. */
function compareScores(a: Score, b: Score, personA: Person, personB: Person): number {
  return (
    b.gain - a.gain ||
    a.workload - b.workload ||
    b.surplus - a.surplus ||
    personA.name.localeCompare(personB.name) ||
    personA.id - personB.id
  );
}

function pruneRedundant(
  chosen: readonly Person[],
  requirements: readonly SkillRequirement[],
): Person[] {
  const team = [...chosen];
  for (let i = team.length - 1; i >= 0; i--) {
    const without = team.filter((_, index) => index !== i);
    const stillCovered = requirements.every((req) => without.some((p) => meetsRequirement(p, req)));
    if (stillCovered) team.splice(i, 1);
  }
  return team;
}
