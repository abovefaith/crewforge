/** 1 = Familiar, 2 = Proficient, 3 = Expert. 0 means "not rated" and is never stored. */
export type SkillLevel = 1 | 2 | 3;
export type LevelOrNone = SkillLevel | 0;

export interface Skill {
  id: number;
  name: string;
  category: string;
}

export interface SkillRating {
  skillId: number;
  level: SkillLevel;
}

export interface Person {
  id: number;
  name: string;
  email: string;
  role: string;
  skills: SkillRating[];
}

export interface SkillRequirement {
  skillId: number;
  minLevel: SkillLevel;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  requirements: SkillRequirement[];
  memberIds: number[];
}

/** Payload for creating an entity: everything except the server-assigned id. */
export type Draft<T extends { id: number }> = Omit<T, 'id'>;
