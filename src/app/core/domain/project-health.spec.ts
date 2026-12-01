import { Person, Project } from '../models';
import { projectHealth, workloadByPerson } from './project-health';

const ada: Person = { id: 1, name: 'Ada', email: '', role: '', skills: [{ skillId: 1, level: 3 }] };
const bo: Person = { id: 2, name: 'Bo', email: '', role: '', skills: [{ skillId: 2, level: 1 }] };
const peopleById = new Map([ada, bo].map((p) => [p.id, p]));

function project(overrides: Partial<Project>): Project {
  return { id: 1, name: 'P', description: '', requirements: [], memberIds: [], ...overrides };
}

describe('projectHealth', () => {
  it('splits requirements into met and unmet based on current members', () => {
    const health = projectHealth(
      project({
        requirements: [
          { skillId: 1, minLevel: 2 },
          { skillId: 2, minLevel: 2 },
        ],
        memberIds: [1, 2],
      }),
      peopleById,
    );
    expect(health.met.map((r) => r.skillId)).toEqual([1]);
    expect(health.unmet.map((r) => r.skillId)).toEqual([2]);
    expect(health.percent).toBe(50);
  });

  it('ignores member ids that no longer exist', () => {
    const health = projectHealth(project({ memberIds: [1, 99] }), peopleById);
    expect(health.members).toEqual([ada]);
  });

  it('treats a project with no requirements as fully staffed', () => {
    expect(projectHealth(project({}), peopleById).percent).toBe(100);
  });
});

describe('workloadByPerson', () => {
  const projects = [project({ id: 1, memberIds: [1, 2] }), project({ id: 2, memberIds: [1] })];

  it('counts project memberships per person', () => {
    expect(workloadByPerson(projects)).toEqual(
      new Map([
        [1, 2],
        [2, 1],
      ]),
    );
  });

  it('can exclude the project being staffed', () => {
    expect(workloadByPerson(projects, 2)).toEqual(
      new Map([
        [1, 1],
        [2, 1],
      ]),
    );
  });
});
