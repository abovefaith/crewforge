import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Workspace } from '../../core/data/workspace';
import { LEVEL_LABELS, SKILL_LEVELS } from '../../core/domain/skill-levels';
import { workloadByPerson } from '../../core/domain/project-health';
import { Draft, Person, SkillLevel } from '../../core/models';
import { Avatar } from '../../shared/avatar';
import { Dialog } from '../../shared/dialog';
import { LevelDots } from '../../shared/level-dots';
import { LoadState } from '../../shared/load-state';
import { filterPeople } from './people-filter';
import { PersonForm } from './person-form';

@Component({
  selector: 'cf-people-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Avatar, Dialog, LevelDots, LoadState, PersonForm],
  template: `
    <header class="page-header">
      <div>
        <h1 class="page-title">People</h1>
        <p class="page-subtitle">Who's on the team and what they're good at.</p>
      </div>
      <button type="button" (click)="editing.set('new')" class="btn-primary">
        <span aria-hidden="true">+</span> Add person
      </button>
    </header>

    <cf-load-state />

    <!-- Filters -->
    <div class="card mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto]" role="search">
      <div>
        <label for="people-search" class="sr-only">Search people</label>
        <input
          id="people-search"
          type="search"
          placeholder="Search by name, email or role…"
          [ngModel]="text()"
          (ngModelChange)="text.set($event)"
          class="field-input"
        />
      </div>
      <div>
        <label for="people-skill" class="sr-only">Filter by skill</label>
        <select
          id="people-skill"
          [ngModel]="skillId()"
          (ngModelChange)="skillId.set($event)"
          class="field-input"
        >
          <option [ngValue]="null">Any skill</option>
          @for (skill of sortedSkills(); track skill.id) {
            <option [ngValue]="skill.id">{{ skill.name }}</option>
          }
        </select>
      </div>
      <div>
        <label for="people-level" class="sr-only">Minimum level</label>
        <select
          id="people-level"
          [ngModel]="minLevel()"
          (ngModelChange)="minLevel.set($event)"
          [disabled]="skillId() === null"
          class="field-input disabled:opacity-50"
        >
          @for (level of levels; track level) {
            <option [ngValue]="level">{{ levelLabels[level] }}+</option>
          }
        </select>
      </div>
    </div>

    <p class="mb-3 text-sm text-slate-500" aria-live="polite">
      Showing {{ cards().length }} of {{ workspace.people.all().length }} people
    </p>

    <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      @for (card of cards(); track card.person.id) {
        <li class="card flex flex-col p-5">
          <div class="flex items-start gap-3">
            <cf-avatar [name]="card.person.name" />
            <div class="min-w-0 flex-1">
              <h2 class="truncate font-semibold text-slate-900">{{ card.person.name }}</h2>
              <p class="truncate text-sm text-slate-500">{{ card.person.role }}</p>
              <a
                [href]="'mailto:' + card.person.email"
                class="block truncate text-xs text-indigo-600 hover:underline"
                >{{ card.person.email }}</a
              >
            </div>
          </div>

          <ul class="mt-4 flex-1 space-y-1.5" [attr.aria-label]="card.person.name + ' top skills'">
            @for (s of card.topSkills; track s.name) {
              <li class="flex items-center justify-between text-sm">
                <span class="text-slate-700">{{ s.name }}</span>
                <cf-level-dots [level]="s.level" />
              </li>
            } @empty {
              <li class="text-sm italic text-slate-400">No skills rated yet</li>
            }
            @if (card.moreSkills > 0) {
              <li class="text-xs text-slate-400">+{{ card.moreSkills }} more</li>
            }
          </ul>

          <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <span class="text-xs text-slate-500">
              {{ card.projects }} {{ card.projects === 1 ? 'project' : 'projects' }}
            </span>
            <div class="flex gap-1">
              <button
                type="button"
                (click)="editing.set(card.person)"
                class="btn-ghost"
                [attr.aria-label]="'Edit ' + card.person.name"
              >
                Edit
              </button>
              <button
                type="button"
                (click)="remove(card.person)"
                class="btn-ghost text-red-600 hover:bg-red-50"
                [attr.aria-label]="'Delete ' + card.person.name"
              >
                Delete
              </button>
            </div>
          </div>
        </li>
      } @empty {
        @if (!workspace.isLoading()) {
          <li class="card col-span-full p-10 text-center text-sm text-slate-500">
            @if (workspace.people.all().length === 0) {
              No people yet. Add your first teammate to get started.
            } @else {
              Nobody matches those filters.
            }
          </li>
        }
      }
    </ul>

    <cf-dialog
      [open]="editing() !== null"
      [heading]="editingPerson() ? 'Edit ' + editingPerson()!.name : 'Add person'"
      subheading="Rate only the skills that apply — unrated skills are left blank."
      (closed)="editing.set(null)"
    >
      @if (editing() !== null) {
        <cf-person-form
          [person]="editingPerson()"
          [skills]="workspace.skills.all()"
          [takenEmails]="takenEmails()"
          [saving]="saving()"
          (saved)="save($event)"
          (cancelled)="editing.set(null)"
        />
      }
    </cf-dialog>
  `,
})
export class PeoplePage {
  protected readonly workspace = inject(Workspace);
  protected readonly levels = SKILL_LEVELS;
  protected readonly levelLabels = LEVEL_LABELS;

  protected readonly text = signal('');
  protected readonly skillId = signal<number | null>(null);
  protected readonly minLevel = signal<SkillLevel>(1);

  /** `'new'` while adding, a Person while editing, null when the dialog is closed. */
  protected readonly editing = signal<Person | 'new' | null>(null);
  protected readonly saving = signal(false);

  protected readonly editingPerson = computed(() => {
    const value = this.editing();
    return value === 'new' ? null : value;
  });

  protected readonly sortedSkills = computed(() =>
    [...this.workspace.skills.all()].sort((a, b) => a.name.localeCompare(b.name)),
  );

  protected readonly takenEmails = computed(() => {
    const editingId = this.editingPerson()?.id;
    return this.workspace.people
      .all()
      .filter((p) => p.id !== editingId)
      .map((p) => p.email);
  });

  protected readonly cards = computed(() => {
    const skillsById = this.workspace.skills.byId();
    const workload = workloadByPerson(this.workspace.projects.all());
    const people = filterPeople(this.workspace.people.all(), {
      text: this.text(),
      skillId: this.skillId(),
      minLevel: this.minLevel(),
    });

    return people.map((person) => {
      const rated = person.skills
        .map((rating) => ({ name: skillsById.get(rating.skillId)?.name, level: rating.level }))
        .filter((s): s is { name: string; level: SkillLevel } => s.name !== undefined)
        .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
      return {
        person,
        topSkills: rated.slice(0, 4),
        moreSkills: Math.max(0, rated.length - 4),
        projects: workload.get(person.id) ?? 0,
      };
    });
  });

  protected save(draft: Draft<Person>): void {
    const existing = this.editingPerson();
    const request = existing
      ? this.workspace.people.update(existing.id, draft)
      : this.workspace.people.create(draft);

    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(null);
      },
      error: () => {
        this.saving.set(false);
        alert('Could not save. Please try again.');
      },
    });
  }

  protected remove(person: Person): void {
    if (!confirm(`Delete ${person.name}? They'll also be removed from any projects.`)) return;
    this.workspace.deletePerson(person.id).subscribe({
      error: () => alert('Could not delete. Please try again.'),
    });
  }
}
