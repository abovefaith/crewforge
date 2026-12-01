import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LEVEL_LABELS } from '../core/domain/skill-levels';
import { LevelOrNone } from '../core/models';

/** Three dots showing a 0–3 skill level, with a text equivalent for screen readers. */
@Component({
  selector: 'cf-level-dots',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'label()', class: 'inline-flex gap-0.5' },
  template: `
    @for (step of steps; track step) {
      <span
        class="size-2 rounded-full"
        [class.bg-indigo-600]="step <= level()"
        [class.bg-slate-200]="step > level()"
      ></span>
    }
  `,
})
export class LevelDots {
  readonly level = input.required<LevelOrNone>();
  protected readonly steps = [1, 2, 3];
  protected readonly label = computed(() => LEVEL_LABELS[this.level()]);
}
