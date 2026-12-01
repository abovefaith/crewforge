import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { LEVEL_LABELS } from '../core/domain/skill-levels';
import { LevelOrNone } from '../core/models';

/** Segmented control backed by native radio buttons, so keyboard and screen-reader support come for free. */
@Component({
  selector: 'cf-level-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="flex rounded-lg border border-slate-300 bg-white p-0.5">
      <legend class="sr-only">{{ label() }}</legend>
      @for (option of options(); track option) {
        <label class="cursor-pointer">
          <input
            type="radio"
            class="peer sr-only"
            [name]="name()"
            [value]="option"
            [checked]="value() === option"
            (change)="value.set(option)"
          />
          <span
            class="block rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition peer-checked:bg-indigo-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400 hover:bg-slate-100 peer-checked:hover:bg-indigo-600"
            [title]="labels[option]"
            >{{ option === 0 ? '–' : labels[option] }}</span
          >
        </label>
      }
    </fieldset>
  `,
})
export class LevelPicker {
  /** Accessible name for the group, e.g. the skill name. */
  readonly label = input.required<string>();
  /** Radio group name; must be unique on the page. */
  readonly name = input.required<string>();
  /** Whether "not rated" (0) is offered. */
  readonly allowNone = input(true);
  readonly value = model<LevelOrNone>(0);

  protected readonly labels = LEVEL_LABELS;
  protected readonly options = computed<LevelOrNone[]>(() =>
    this.allowNone() ? [0, 1, 2, 3] : [1, 2, 3],
  );
}
