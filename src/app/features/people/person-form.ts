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
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Draft, LevelOrNone, Person, Skill, SkillRating } from '../../core/models';
import { LevelPicker } from '../../shared/level-picker';

@Component({
  selector: 'cf-person-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, LevelPicker],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="space-y-5">
      <div class="grid gap-4 sm:grid-cols-2">
        <div class="sm:col-span-2">
          <label for="pf-name" class="field-label">Full name</label>
          <input
            id="pf-name"
            formControlName="name"
            autocomplete="name"
            class="field-input"
            [attr.aria-invalid]="invalid('name')"
            aria-describedby="pf-name-err"
          />
          @if (invalid('name')) {
            <p id="pf-name-err" class="field-error">Name is required.</p>
          }
        </div>
        <div>
          <label for="pf-email" class="field-label">Email</label>
          <input
            id="pf-email"
            type="email"
            formControlName="email"
            autocomplete="email"
            class="field-input"
            [attr.aria-invalid]="invalid('email')"
            aria-describedby="pf-email-err"
          />
          @if (invalid('email')) {
            <p id="pf-email-err" class="field-error">
              @if (form.controls.email.hasError('taken')) {
                Someone already uses this email.
              } @else {
                Enter a valid email address.
              }
            </p>
          }
        </div>
        <div>
          <label for="pf-role" class="field-label">Role</label>
          <input
            id="pf-role"
            formControlName="role"
            placeholder="e.g. Backend Engineer"
            class="field-input"
            [attr.aria-invalid]="invalid('role')"
            aria-describedby="pf-role-err"
          />
          @if (invalid('role')) {
            <p id="pf-role-err" class="field-error">Role is required.</p>
          }
        </div>
      </div>

      <section aria-labelledby="pf-skills">
        <h3 id="pf-skills" class="field-label">Skills</h3>
        <p class="mb-3 text-xs text-slate-500">
          Familiar → can contribute with help · Proficient → works independently · Expert → can lead
          and teach
        </p>
        <div class="space-y-4">
          @for (group of skillGroups(); track group.category) {
            <div>
              <p class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                {{ group.category }}
              </p>
              <ul class="divide-y divide-slate-100 rounded-lg border border-slate-200">
                @for (skill of group.skills; track skill.id) {
                  <li class="flex items-center justify-between gap-3 px-3 py-2">
                    <span class="text-sm text-slate-700">{{ skill.name }}</span>
                    <cf-level-picker
                      [label]="skill.name + ' level'"
                      [name]="'pf-skill-' + skill.id"
                      [value]="levelFor(skill.id)"
                      (valueChange)="setLevel(skill.id, $event)"
                    />
                  </li>
                }
              </ul>
            </div>
          } @empty {
            <p class="text-sm text-slate-500">
              No skills defined yet — add some on the Skills page.
            </p>
          }
        </div>
      </section>

      <div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" (click)="cancelled.emit()" class="btn-secondary">Cancel</button>
        <button type="submit" [disabled]="saving()" class="btn-primary">
          {{ saving() ? 'Saving…' : person() ? 'Save changes' : 'Add person' }}
        </button>
      </div>
    </form>
  `,
})
export class PersonForm implements OnInit {
  readonly person = input<Person | null>(null);
  readonly skills = input.required<Skill[]>();
  /** Emails already in use by other people (case-insensitive). */
  readonly takenEmails = input<string[]>([]);
  readonly saving = input(false);

  readonly saved = output<Draft<Person>>();
  readonly cancelled = output<void>();

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(80)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, (c) => this.emailTaken(c)],
    }),
    role: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60)],
    }),
  });

  protected readonly levels = signal<Record<number, LevelOrNone>>({});

  protected readonly skillGroups = computed(() => {
    const groups = new Map<string, Skill[]>();
    for (const skill of [...this.skills()].sort((a, b) => a.name.localeCompare(b.name))) {
      groups.set(skill.category, [...(groups.get(skill.category) ?? []), skill]);
    }
    return [...groups]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([category, skills]) => ({ category, skills }));
  });

  ngOnInit(): void {
    const person = this.person();
    if (!person) return;
    this.form.setValue({ name: person.name, email: person.email, role: person.role });
    this.levels.set(Object.fromEntries(person.skills.map((s) => [s.skillId, s.level])));
  }

  protected invalid(control: 'name' | 'email' | 'role'): boolean {
    const c = this.form.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  protected levelFor(skillId: number): LevelOrNone {
    return this.levels()[skillId] ?? 0;
  }

  protected setLevel(skillId: number, level: LevelOrNone): void {
    this.levels.update((levels) => ({ ...levels, [skillId]: level }));
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, email, role } = this.form.getRawValue();
    const skills: SkillRating[] = Object.entries(this.levels())
      .filter(([, level]) => level > 0)
      .map(([skillId, level]) => ({
        skillId: Number(skillId),
        level: level as SkillRating['level'],
      }));
    this.saved.emit({ name: name.trim(), email: email.trim(), role: role.trim(), skills });
  }

  private emailTaken(control: AbstractControl<string>): ValidationErrors | null {
    const email = control.value?.trim().toLowerCase();
    const taken = this.takenEmails();
    return email && taken.some((t) => t.toLowerCase() === email) ? { taken: true } : null;
  }
}
