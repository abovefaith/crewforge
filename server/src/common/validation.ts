import { Transform } from 'class-transformer';

/** Trims string input before validation, so "   " fails @IsNotEmpty(). */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

/** Skill levels: 1 = Familiar, 2 = Proficient, 3 = Expert. */
export const SKILL_LEVELS = [1, 2, 3];

/** Upper bound for nested arrays, so one request cannot insert unbounded rows. */
export const MAX_ITEMS = 200;
