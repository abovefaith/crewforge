import { Injectable } from '@angular/core';
import { Person, Project, Skill } from '../models';
import { EntityStore } from './entity-store';

@Injectable({ providedIn: 'root' })
export class PeopleStore extends EntityStore<Person> {
  constructor() {
    super('people');
  }
}

@Injectable({ providedIn: 'root' })
export class SkillsStore extends EntityStore<Skill> {
  constructor() {
    super('skills');
  }
}

@Injectable({ providedIn: 'root' })
export class ProjectsStore extends EntityStore<Project> {
  constructor() {
    super('projects');
  }
}
