import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Workspace } from '../../core/data/workspace';
import { analyzeCoverage, CoverageRisk } from '../../core/domain/coverage';
import { LEVEL_LABELS, levelOf, nextLevel, withLevel } from '../../core/domain/skill-levels';
import { Person, Skill } from '../../core/models';
import { Avatar } from '../../shared/avatar';
import { LevelDots } from '../../shared/level-dots';
import { LoadState } from '../../shared/load-state';

const RISK_BADGE: Record<CoverageRisk, { label: string; classes: string; hint: string }> = {
  gap: { label: 'Gap', classes: 'bg-red-100 text-red-700', hint: 'Nobody is Proficient or better' },
  'at-risk': {
    label: 'At risk',
    classes: 'bg-amber-100 text-amber-800',
    hint: 'Only one person is Proficient or better',
  },
  healthy: {
    label: 'Healthy',
    classes: 'bg-emerald-100 text-emerald-700',
    hint: 'Two or more people are Proficient or better',
  },
};

@Component({
  selector: 'cf-skills-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Avatar, LevelDots, LoadState],
  template: `
    <header class="page-header">
      <div>
        <h1 class="page-title">Skills matrix</h1>
        <p class="page-subtitle">
          Click any cell to cycle a level: none → Familiar → Proficient → Expert.
        </p>
      </div>
    </header>

    <cf-load-state />

    <form
      [formGroup]="form"
      (ngSubmit)="addSkill()"
      class="card mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
    >
      <div class="flex-1">
        <label for="skill-name" class="field-label">New skill</label>
        <input id="skill-name" formControlName="name" placeholder="e.g. Rust" class="field-input" />
      </div>
      <div class="flex-1">
        <label for="skill-category" class="field-label">Category</label>
        <input
          id="skill-category"
          formControlName="category"
          list="skill-categories"
          placeholder="e.g. Backend"
          class="field-input"
        />
        <datalist id="skill-categories">
          @for (category of categories(); track category) {
            <option [value]="category"></option>
          }
        </datalist>
      </div>
      <button type="submit" [disabled]="form.invalid || adding()" class="btn-primary">
        {{ adding() ? 'Adding…' : 'Add skill' }}
      </button>
    </form>
    @if (duplicate()) {
      <p role="alert" class="-mt-4 mb-6 text-sm text-red-600">
        A skill with that name already exists.
      </p>
    }

    <div class="card overflow-x-auto">
      <table class="w-full border-collapse text-sm">
        <caption class="sr-only">
          Skill levels by person
        </caption>
        <thead>
          <tr class="border-b border-slate-200 bg-slate-50">
            <th
              scope="col"
              rowspan="2"
              class="sticky left-0 z-10 bg-slate-50 px-4 py-2 text-left font-semibold text-slate-700"
            >
              Person
            </th>
            @for (group of columns(); track group.category) {
              <th
                scope="colgroup"
                [attr.colspan]="group.skills.length"
                class="border-l border-slate-200 px-2 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                {{ group.category }}
              </th>
            }
          </tr>
          <tr class="border-b border-slate-200 bg-slate-50">
            @for (group of columns(); track group.category) {
              @for (skill of group.skills; track skill.id; let first = $first) {
                <th
                  scope="col"
                  class="group min-w-24 px-2 py-2 font-medium text-slate-700"
                  [class.border-l]="first"
                  [class.border-slate-200]="first"
                >
                  <div class="flex items-center justify-center gap-1">
                    <span>{{ skill.name }}</span>
                    <button
                      type="button"
                      (click)="removeSkill(skill)"
                      class="rounded p-0.5 text-slate-300 opacity-0 hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
                      [attr.aria-label]="'Delete skill ' + skill.name"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="currentColor"
                        class="size-3.5"
                        aria-hidden="true"
                      >
                        <path
                          d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z"
                        />
                      </svg>
                    </button>
                  </div>
                </th>
              }
            }
          </tr>
        </thead>
        <tbody>
          @for (person of people(); track person.id) {
            <tr class="border-b border-slate-100 hover:bg-slate-50/60">
              <th scope="row" class="sticky left-0 z-10 bg-white px-4 py-2 text-left font-normal">
                <div class="flex items-center gap-2">
                  <cf-avatar [name]="person.name" size="sm" />
                  <div class="min-w-0">
                    <p class="truncate font-medium text-slate-900">{{ person.name }}</p>
                    <p class="truncate text-xs text-slate-500">{{ person.role }}</p>
                  </div>
                </div>
              </th>
              @for (group of columns(); track group.category) {
                @for (skill of group.skills; track skill.id; let first = $first) {
                  <td
                    class="p-0 text-center"
                    [class.border-l]="first"
                    [class.border-slate-200]="first"
                  >
                    <button
                      type="button"
                      (click)="cycle(person, skill)"
                      class="flex h-11 w-full items-center justify-center hover:bg-indigo-50 focus-visible:bg-indigo-50"
                      [attr.aria-label]="cellLabel(person, skill)"
                    >
                      <cf-level-dots [level]="level(person, skill)" />
                    </button>
                  </td>
                }
              }
            </tr>
          } @empty {
            <tr>
              <td
                [attr.colspan]="workspace.skills.all().length + 1"
                class="p-8 text-center text-slate-500"
              >
                No people yet.
              </td>
            </tr>
          }
        </tbody>
        <tfoot>
          <tr class="bg-slate-50">
            <th
              scope="row"
              class="sticky left-0 z-10 bg-slate-50 px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Coverage
            </th>
            @for (group of columns(); track group.category) {
              @for (skill of group.skills; track skill.id; let first = $first) {
                <td
                  class="px-2 py-2 text-center"
                  [class.border-l]="first"
                  [class.border-slate-200]="first"
                >
                  <span
                    class="badge"
                    [class]="badge(skill.id).classes"
                    [title]="badge(skill.id).hint"
                  >
                    {{ badge(skill.id).label }}
                  </span>
                </td>
              }
            }
          </tr>
        </tfoot>
      </table>
    </div>

    <dl class="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500">
      @for (entry of riskLegend; track entry.label) {
        <div class="flex items-center gap-2">
          <dt>
            <span class="badge" [class]="entry.classes">{{ entry.label }}</span>
          </dt>
          <dd>{{ entry.hint }}</dd>
        </div>
      }
    </dl>
  `,
})
export class SkillsPage {
  protected readonly workspace = inject(Workspace);
  protected readonly riskLegend = Object.values(RISK_BADGE);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(40)],
    }),
    category: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(30)],
    }),
  });
  protected readonly adding = signal(false);
  protected readonly duplicate = signal(false);

  protected readonly people = computed(() =>
    [...this.workspace.people.all()].sort((a, b) => a.name.localeCompare(b.name)),
  );

  protected readonly categories = computed(() =>
    [...new Set(this.workspace.skills.all().map((s) => s.category))].sort(),
  );

  /** Skills grouped by category, both sorted alphabetically. */
  protected readonly columns = computed(() =>
    this.categories().map((category) => ({
      category,
      skills: this.workspace.skills
        .all()
        .filter((s) => s.category === category)
        .sort((a, b) => a.name.localeCompare(b.name)),
    })),
  );

  private readonly riskBySkill = computed(
    () =>
      new Map(
        analyzeCoverage(this.workspace.skills.all(), this.workspace.people.all()).map((c) => [
          c.skill.id,
          c.risk,
        ]),
      ),
  );

  protected level(person: Person, skill: Skill) {
    return levelOf(person, skill.id);
  }

  protected badge(skillId: number) {
    return RISK_BADGE[this.riskBySkill().get(skillId) ?? 'gap'];
  }

  protected cellLabel(person: Person, skill: Skill): string {
    return `${person.name}, ${skill.name}: ${LEVEL_LABELS[levelOf(person, skill.id)]}. Activate to change.`;
  }

  protected cycle(person: Person, skill: Skill): void {
    const skills = withLevel(person, skill.id, nextLevel(levelOf(person, skill.id)));
    this.workspace.people.update(person.id, { skills }).subscribe({
      error: () => alert('Could not update the level. Please try again.'),
    });
  }

  protected addSkill(): void {
    const name = this.form.controls.name.value.trim();
    const category = this.form.controls.category.value.trim();
    if (!name || !category) return;

    const exists = this.workspace.skills
      .all()
      .some((s) => s.name.toLowerCase() === name.toLowerCase());
    this.duplicate.set(exists);
    if (exists) return;

    this.adding.set(true);
    this.workspace.skills.create({ name, category }).subscribe({
      next: () => {
        this.adding.set(false);
        this.form.reset({ name: '', category });
      },
      error: () => {
        this.adding.set(false);
        alert('Could not add the skill. Please try again.');
      },
    });
  }

  protected removeSkill(skill: Skill): void {
    if (!confirm(`Delete "${skill.name}"? It will be removed from every person and project.`))
      return;
    this.workspace.deleteSkill(skill.id).subscribe({
      error: () => alert('Could not delete the skill. Please try again.'),
    });
  }
}
