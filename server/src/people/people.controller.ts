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
import { PeopleService } from './people.service.js';
import { CreatePersonDto, Person, UpdatePersonDto } from './person.dto.js';

@Controller('people')
export class PeopleController {
  constructor(private readonly people: PeopleService) {}

  @Get()
  findAll(): Promise<Person[]> {
    return this.people.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Person> {
    return this.people.findOne(id);
  }

  @MinRole(Role.EDITOR)
  @Post()
  create(@Body() dto: CreatePersonDto): Promise<Person> {
    return this.people.create(dto);
  }

  @MinRole(Role.EDITOR)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePersonDto): Promise<Person> {
    return this.people.update(id, dto);
  }

  @MinRole(Role.EDITOR)
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.people.remove(id);
  }
}
