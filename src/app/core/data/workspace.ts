import { computed, inject, Injectable } from '@angular/core';
import { forkJoin, Observable, of, switchMap } from 'rxjs';
import { PeopleStore, ProjectsStore, SkillsStore } from './stores';

/**
 * Facade over the three stores. Owns operations that span collections, such as
 * keeping references consistent when something is deleted (the REST API has no
 * foreign keys, so the client cleans up dangling ids before deleting).
 */
@Injectable({ providedIn: 'root' })
export class Workspace {
  readonly people = inject(PeopleStore);
  readonly skills = inject(SkillsStore);
  readonly projects = inject(ProjectsStore);

  readonly isLoading = computed(
    () => this.people.isLoading() || this.skills.isLoading() || this.projects.isLoading(),
  );
  readonly hasError = computed(
    () => !!(this.people.error() || this.skills.error() || this.projects.error()),
  );

  reload(): void {
    this.people.reload();
    this.skills.reload();
    this.projects.reload();
  }

  /** Removes the person from every project, then deletes them. */
  deletePerson(personId: number): Observable<void> {
    const cleanups = this.projects
      .all()
      .filter((project) => project.memberIds.includes(personId))
      .map((project) =>
        this.projects.update(project.id, {
          memberIds: project.memberIds.filter((id) => id !== personId),
        }),
      );
    return runAll(cleanups).pipe(switchMap(() => this.people.remove(personId)));
  }

  /** Removes the skill from every rating and requirement, then deletes it. */
  deleteSkill(skillId: number): Observable<void> {
    const personCleanups = this.people
      .all()
      .filter((person) => person.skills.some((s) => s.skillId === skillId))
      .map((person) =>
        this.people.update(person.id, {
          skills: person.skills.filter((s) => s.skillId !== skillId),
        }),
      );
    const projectCleanups = this.projects
      .all()
      .filter((project) => project.requirements.some((r) => r.skillId === skillId))
      .map((project) =>
        this.projects.update(project.id, {
          requirements: project.requirements.filter((r) => r.skillId !== skillId),
        }),
      );
    return runAll([...personCleanups, ...projectCleanups]).pipe(
      switchMap(() => this.skills.remove(skillId)),
    );
  }
}

/** Like forkJoin, but still emits once for an empty list. */
function runAll(requests: Observable<unknown>[]): Observable<unknown> {
  return requests.length ? forkJoin(requests) : of(null);
}
