import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

// Full class strings so Tailwind can detect them at build time.
const PALETTE = [
  'bg-indigo-100 text-indigo-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-700',
  'bg-sky-100 text-sky-700',
  'bg-violet-100 text-violet-700',
];

/** Initials badge with a colour derived from the name, so each person stays recognisable. */
@Component({
  selector: 'cf-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', class: 'inline-flex shrink-0' },
  template: `
    <span
      class="inline-flex items-center justify-center rounded-full font-semibold ring-2 ring-white"
      [class]="colour()"
      [class.size-8]="size() === 'sm'"
      [class.text-xs]="size() === 'sm'"
      [class.size-10]="size() === 'md'"
      [class.text-sm]="size() === 'md'"
      >{{ initials() }}</span
    >
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly size = input<'sm' | 'md'>('md');

  protected readonly initials = computed(() =>
    this.name()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join(''),
  );

  protected readonly colour = computed(() => {
    let hash = 0;
    for (const char of this.name()) hash = (hash * 31 + char.charCodeAt(0)) | 0;
    return PALETTE[Math.abs(hash) % PALETTE.length];
  });
}
