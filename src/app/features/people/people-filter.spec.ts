import { Person } from '../../core/models';
import { EMPTY_QUERY, filterPeople } from './people-filter';

const people: Person[] = [
  {
    id: 1,
    name: 'Zoe',
    email: 'zoe@example.com',
    role: 'Designer',
    skills: [{ skillId: 1, level: 1 }],
  },
  {
    id: 2,
    name: 'Ada',
    email: 'ada@example.com',
    role: 'Engineer',
    skills: [{ skillId: 1, level: 3 }],
  },
  { id: 3, name: 'Bo', email: 'bo@corp.io', role: 'Engineer', skills: [] },
];
const names = (list: Person[]) => list.map((p) => p.name);

describe('filterPeople', () => {
  it('returns everyone alphabetically for an empty query', () => {
    expect(names(filterPeople(people, EMPTY_QUERY))).toEqual(['Ada', 'Bo', 'Zoe']);
  });

  it('matches text case-insensitively across name, email and role', () => {
    expect(names(filterPeople(people, { ...EMPTY_QUERY, text: 'ENGINEER' }))).toEqual([
      'Ada',
      'Bo',
    ]);
    expect(names(filterPeople(people, { ...EMPTY_QUERY, text: 'corp.io' }))).toEqual(['Bo']);
  });

  it('filters by skill and minimum level, strongest first', () => {
    expect(names(filterPeople(people, { ...EMPTY_QUERY, skillId: 1 }))).toEqual(['Ada', 'Zoe']);
    expect(names(filterPeople(people, { ...EMPTY_QUERY, skillId: 1, minLevel: 2 }))).toEqual([
      'Ada',
    ]);
  });

  it('does not mutate the input array', () => {
    const copy = [...people];
    filterPeople(people, EMPTY_QUERY);
    expect(people).toEqual(copy);
  });
});
