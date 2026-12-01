import { Person, Skill } from '../models';
import { analyzeCoverage } from './coverage';

const skills: Skill[] = [
  { id: 1, name: 'Angular', category: 'Frontend' },
  { id: 2, name: 'Go', category: 'Backend' },
  { id: 3, name: 'Kubernetes', category: 'Platform' },
];

const people: Person[] = [
  {
    id: 1,
    name: 'Ada',
    email: '',
    role: '',
    skills: [
      { skillId: 1, level: 3 },
      { skillId: 2, level: 2 },
    ],
  },
  {
    id: 2,
    name: 'Bo',
    email: '',
    role: '',
    skills: [
      { skillId: 1, level: 2 },
      { skillId: 3, level: 1 },
    ],
  },
];

describe('analyzeCoverage', () => {
  const result = analyzeCoverage(skills, people);
  const bySkill = (name: string) => result.find((c) => c.skill.name === name)!;

  it('classifies gap, at-risk and healthy skills', () => {
    expect(bySkill('Kubernetes').risk).toBe('gap');
    expect(bySkill('Go').risk).toBe('at-risk');
    expect(bySkill('Angular').risk).toBe('healthy');
  });

  it('separates proficient people from learners', () => {
    expect(bySkill('Kubernetes').learners.map((p) => p.name)).toEqual(['Bo']);
    expect(bySkill('Angular').proficient.map((p) => p.name)).toEqual(['Ada', 'Bo']);
  });

  it('sorts the riskiest skills first', () => {
    expect(result.map((c) => c.skill.name)).toEqual(['Kubernetes', 'Go', 'Angular']);
  });
});
