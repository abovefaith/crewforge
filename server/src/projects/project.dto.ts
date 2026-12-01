import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAX_ITEMS, SKILL_LEVELS, Trim } from '../common/validation.js';

/** Response shape. Mirrors `Project` in src/app/core/models.ts. */
export interface Project {
  id: number;
  name: string;
  description: string;
  requirements: { skillId: number; minLevel: number }[];
  memberIds: number[];
}

export class SkillRequirementDto {
  @IsInt()
  @Min(1)
  skillId!: number;

  @IsIn(SKILL_LEVELS)
  minLevel!: number;
}

export class CreateProjectDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(240)
  description?: string;

  @IsArray()
  @ArrayMaxSize(MAX_ITEMS)
  @ArrayUnique((req: SkillRequirementDto) => req.skillId, {
    message: 'requirements must not list the same skill twice',
  })
  @ValidateNested({ each: true })
  @Type(() => SkillRequirementDto)
  requirements!: SkillRequirementDto[];

  @IsArray()
  @ArrayMaxSize(MAX_ITEMS)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  memberIds!: number[];
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}
