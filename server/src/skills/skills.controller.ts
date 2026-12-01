import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { MinRole } from '../auth/auth.decorators.js';
import { Role } from '../generated/prisma/enums.js';
import { CreateSkillDto, Skill, UpdateSkillDto } from './skill.dto.js';
import { SkillsService } from './skills.service.js';

@Controller('skills')
export class SkillsController {
  constructor(private readonly skills: SkillsService) {}

  @Get()
  findAll(): Promise<Skill[]> {
    return this.skills.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Skill> {
    return this.skills.findOne(id);
  }

  @MinRole(Role.EDITOR)
  @Post()
  create(@Body() dto: CreateSkillDto): Promise<Skill> {
    return this.skills.create(dto);
  }

  @MinRole(Role.EDITOR)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSkillDto): Promise<Skill> {
    return this.skills.update(id, dto);
  }

  @MinRole(Role.EDITOR)
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.skills.remove(id);
  }
}
