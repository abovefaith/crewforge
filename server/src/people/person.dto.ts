import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAX_ITEMS, SKILL_LEVELS, Trim } from '../common/validation.js';

/** Response shape. Mirrors `Person` in src/app/core/models.ts. */
export interface Person {
  id: number;
  name: string;
  email: string;
  role: string;
  skills: { skillId: number; level: number }[];
}

export class SkillRatingDto {
  @IsInt()
  @Min(1)
  skillId!: number;

  @IsIn(SKILL_LEVELS)
  level!: number;
}

export class CreatePersonDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  /** Normalised so uniqueness is case-insensitive, as the person form already assumes. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  role!: string;

  @IsArray()
  @ArrayMaxSize(MAX_ITEMS)
  @ArrayUnique((rating: SkillRatingDto) => rating.skillId, {
    message: 'skills must not rate the same skill twice',
  })
  @ValidateNested({ each: true })
  @Type(() => SkillRatingDto)
  skills!: SkillRatingDto[];
}

export class UpdatePersonDto extends PartialType(CreatePersonDto) {}
