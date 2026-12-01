import { PartialType } from '@nestjs/mapped-types';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Trim } from '../common/validation.js';

/** Response shape. Mirrors `Skill` in src/app/core/models.ts. */
export interface Skill {
  id: number;
  name: string;
  category: string;
}

export class CreateSkillDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  name!: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  category!: string;
}

export class UpdateSkillDto extends PartialType(CreateSkillDto) {}
