import { Person, SkillLevel, SkillRequirement } from '../models';
import { buildTeam } from './team-builder';

function person(id: number, name: string, skills: Record<number, SkillLevel>): Person {
  return {
    id,
    name,
    email: `${name.toLowerCase()}@example.com`,
    role: 'Engineer',
    skills: Object.entries(skills).map(([skillId, level]) => ({ skillId: Number(skillId), level })),
  };
}

const req = (skillId: number, minLevel: SkillLevel = 2): SkillRequirement => ({
  skillId,
  minLevel,
});
const names = (people: Person[]) => people.map((p) => p.name);

describe('buildTeam', () => {
  it('returns an empty team when there are no requirements', () => {
    const plan = buildTeam([], [person(1, 'Ada', { 1: 3 })]);
    expect(plan.members).toEqual([]);
    expect(plan.uncovered).toEqual([]);
  });

  it('prefers one person who covers everything over several specialists', () => {
    const candidates = [
      person(1, 'Ada', { 1: 3 }),
      person(2, 'Bo', { 2: 3 }),
      person(3, 'Cy', { 1: 2, 2: 2 }),
    ];
    const plan = buildTeam([req(1), req(2)], candidates);
    expect(names(plan.members)).toEqual(['Cy']);
  });

  it('respects minimum levels', () => {
    const candidates = [person(1, 'Ada', { 1: 1 }), person(2, 'Bo', { 1: 3 })];
    const plan = buildTeam([req(1, 3)], candidates);
    expect(names(plan.members)).toEqual(['Bo']);
  });

  it('reports requirements nobody can meet instead of failing', () => {
    const candidates = [person(1, 'Ada', { 1: 3 }), person(2, 'Bo', { 9: 1 })];
    const plan = buildTeam([req(1), req(9, 3)], candidates);
    expect(names(plan.members)).toEqual(['Ada']);
    expect(plan.uncovered).toEqual([req(9, 3)]);
  });

  it('breaks ties in favour of lighter workload', () => {
    const candidates = [person(1, 'Ada', { 1: 2 }), person(2, 'Bo', { 1: 2 })];
    const plan = buildTeam([req(1)], candidates, { workload: new Map([[1, 3]]) });
    expect(names(plan.members)).toEqual(['Bo']);
  });

  it('breaks remaining ties by surplus skill, then name', () => {
    const tiedOnGain = [person(1, 'Zed', { 1: 3 }), person(2, 'Ada', { 1: 2 })];
    expect(names(buildTeam([req(1)], tiedOnGain).members)).toEqual(['Zed']);

    const fullyTied = [person(1, 'Zed', { 1: 2 }), person(2, 'Ada', { 1: 2 })];
    expect(names(buildTeam([req(1)], fullyTied).members)).toEqual(['Ada']);
  });

  it('drops members made redundant by later picks', () => {
    // Greedy first takes Ada (covers 1,2,3). Then 4 and 5 need Bo and Cy,
    // who together also cover 1,2,3 — so Ada becomes redundant and is pruned.
    const candidates = [
      person(1, 'Ada', { 1: 2, 2: 2, 3: 2 }),
      person(2, 'Bo', { 1: 2, 2: 2, 4: 2 }),
      person(3, 'Cy', { 3: 2, 5: 2 }),
    ];
    const plan = buildTeam([req(1), req(2), req(3), req(4), req(5)], candidates);
    expect(names(plan.members).sort()).toEqual(['Bo', 'Cy']);
  });

  it('records which members satisfy each covered requirement', () => {
    const candidates = [person(1, 'Ada', { 1: 3, 2: 2 }), person(2, 'Bo', { 3: 2 })];
    const plan = buildTeam([req(1), req(2), req(3)], candidates);
    expect(plan.coverage.get(1)).toEqual([1]);
    expect(plan.coverage.get(3)).toEqual([2]);
  });
});
