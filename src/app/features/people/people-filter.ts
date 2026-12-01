import { levelOf } from '../../core/domain/skill-levels';
import { Person, SkillLevel } from '../../core/models';

export interface PeopleQuery {
  /** Free text matched against name, email and role. */
  text: string;
  /** Only people with this skill… */
  skillId: number | null;
  /** …at or above this level. */
  minLevel: SkillLevel;
}

export const EMPTY_QUERY: PeopleQuery = { text: '', skillId: null, minLevel: 1 };

/** Filters and sorts people. With a skill filter, strongest first; otherwise alphabetical. */
export function filterPeople(people: readonly Person[], query: PeopleQuery): Person[] {
  const needle = query.text.trim().toLowerCase();
  const { skillId, minLevel } = query;

  const matches = people.filter((person) => {
    const textMatch =
      !needle ||
      [person.name, person.email, person.role].some((field) =>
        field.toLowerCase().includes(needle),
      );
    const skillMatch = skillId === null || levelOf(person, skillId) >= minLevel;
    return textMatch && skillMatch;
  });

  return matches.sort(
    (a, b) =>
      (skillId === null ? 0 : levelOf(b, skillId) - levelOf(a, skillId)) ||
      a.name.localeCompare(b.name),
  );
}
