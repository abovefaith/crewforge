import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  Draft,
  LevelOrNone,
  Person,
  Project,
  Skill,
  SkillLevel,
  SkillRequirement,
} from '../../core/models';
import { LevelPicker } from '../../shared/level-picker';

@Component({
  selector: 'cf-project-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, LevelPicker],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="space-y-5">
      <div>
        <label for="prj-name" class="field-label">Project name</label>
        <input
          id="prj-name"
          formControlName="name"
          class="field-input"
          [attr.aria-invalid]="nameInvalid()"
          aria-describedby="prj-name-err"
        />
        @if (nameInvalid()) {
          <p id="prj-name-err" class="field-error">Project name is required.</p>
        }
      </div>
      <div>
        <label for="prj-desc" class="field-label"
          >Description <span class="font-normal text-slate-400">(optional)</span></label
        >
        <textarea
          id="prj-desc"
          formControlName="description"
          rows="2"
          class="field-input"
        ></textarea>
      </div>

      <section aria-labelledby="prj-reqs">
        <h3 id="prj-reqs" class="field-label">Required skills</h3>
        <ul class="mb-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
          @for (req of requirements(); track req.skillId) {
            <li class="flex items-center justify-between gap-3 px-3 py-2">
              <span class="text-sm text-slate-700">{{ skillName(req.skillId) }}</span>
              <div class="flex items-center gap-2">
                <cf-level-picker
                  [label]="'Minimum level for ' + skillName(req.skillId)"
                  [name]="'prj-req-' + req.skillId"
                  [allowNone]="false"
                  [value]="req.minLevel"
                  (valueChange)="setMinLevel(req.skillId, $event)"
                />
                <button
                  type="button"
                  (click)="removeRequirement(req.skillId)"
                  class="btn-ghost text-red-600 hover:bg-red-50"
                  [attr.aria-label]="'Remove ' + skillName(req.skillId)"
                >
                  Remove
                </button>
              </div>
            </li>
          } @empty {
            <li class="px-3 py-3 text-sm text-slate-500">No requirements yet.</li>
          }
        </ul>
        @if (availableSkills().length > 0) {
          <div class="flex gap-2">
            <label for="prj-add-skill" class="sr-only">Add a required skill</label>
            <select
              id="prj-add-skill"
              [(ngModel)]="pendingSkillId"
              [ngModelOptions]="{ standalone: true }"
              class="field-input"
            >
              <option [ngValue]="null" disabled>Add a required skill…</option>
              @for (skill of availableSkills(); track skill.id) {
                <option [ngValue]="skill.id">{{ skill.name }} · {{ skill.category }}</option>
              }
            </select>
            <button
              type="button"
              (click)="addRequirement()"
              [disabled]="pendingSkillId === null"
              class="btn-secondary"
            >
              Add
            </button>
          </div>
        }
      </section>

      <fieldset>
        <legend class="field-label">Team members</legend>
        <div
          class="grid max-h-48 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-2"
        >
          @for (person of people(); track person.id) {
            <label
              class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50"
            >
              <input
                type="checkbox"
                class="size-4 accent-indigo-600"
                [checked]="memberIds().has(person.id)"
                (change)="toggleMember(person.id)"
              />
              <span class="truncate">{{ person.name }}</span>
            </label>
          }
        </div>
        <p class="mt-1 text-xs text-slate-500">
          Tip: leave this empty and use Auto-staff to get a suggested team.
        </p>
      </fieldset>

      <div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" (click)="cancelled.emit()" class="btn-secondary">Cancel</button>
        <button type="submit" [disabled]="saving()" class="btn-primary">
          {{ saving() ? 'Saving…' : project() ? 'Save changes' : 'Create project' }}
        </button>
      </div>
    </form>
  `,
})
export class ProjectForm implements OnInit {
  readonly project = input<Project | null>(null);
  readonly skills = input.required<Skill[]>();
  readonly people = input.required<Person[]>();
  readonly saving = input(false);

  readonly saved = output<Draft<Project>>();
  readonly cancelled = output<void>();

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(240)],
    }),
  });

  protected readonly requirements = signal<SkillRequirement[]>([]);
  protected readonly memberIds = signal<ReadonlySet<number>>(new Set());
  protected pendingSkillId: number | null = null;

  protected readonly availableSkills = computed(() => {
    const used = new Set(this.requirements().map((r) => r.skillId));
    return this.skills()
      .filter((s) => !used.has(s.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  ngOnInit(): void {
    const project = this.project();
    if (!project) return;
    this.form.setValue({ name: project.name, description: project.description });
    this.requirements.set(project.requirements);
    this.memberIds.set(new Set(project.memberIds));
  }

  protected nameInvalid(): boolean {
    const c = this.form.controls.name;
    return c.invalid && (c.touched || c.dirty);
  }

  protected skillName(skillId: number): string {
    return this.skills().find((s) => s.id === skillId)?.name ?? 'Unknown skill';
  }

  protected addRequirement(): void {
    if (this.pendingSkillId === null) return;
    this.requirements.update((reqs) => [...reqs, { skillId: this.pendingSkillId!, minLevel: 2 }]);
    this.pendingSkillId = null;
  }

  protected setMinLevel(skillId: number, level: LevelOrNone): void {
    if (level === 0) return;
    this.requirements.update((reqs) =>
      reqs.map((r) => (r.skillId === skillId ? { ...r, minLevel: level as SkillLevel } : r)),
    );
  }

  protected removeRequirement(skillId: number): void {
    this.requirements.update((reqs) => reqs.filter((r) => r.skillId !== skillId));
  }

  protected toggleMember(personId: number): void {
    this.memberIds.update((ids) => {
      const next = new Set(ids);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, description } = this.form.getRawValue();
    this.saved.emit({
      name: name.trim(),
      description: description.trim(),
      requirements: this.requirements(),
      memberIds: [...this.memberIds()],
    });
  }
}
