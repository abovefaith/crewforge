import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Workspace } from '../../core/data/workspace';
import { analyzeCoverage } from '../../core/domain/coverage';
import { projectHealth } from '../../core/domain/project-health';
import { LoadState } from '../../shared/load-state';

@Component({
  selector: 'cf-overview-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LoadState],
  template: `
    <header class="page-header">
      <div>
        <h1 class="page-title">Overview</h1>
        <p class="page-subtitle">
          Where your team is strong, where it's thin, and which projects need people.
        </p>
      </div>
    </header>

    <cf-load-state />

    <dl class="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
      @for (stat of stats(); track stat.label) {
        <div class="card p-5">
          <dt class="text-sm text-slate-500">{{ stat.label }}</dt>
          <dd class="mt-1 text-3xl font-semibold tracking-tight" [class]="stat.tone">
            {{ stat.value }}
          </dd>
        </div>
      }
    </dl>

    <div class="grid gap-6 lg:grid-cols-2">
      <section class="card p-5" aria-labelledby="risk-heading">
        <div class="mb-4 flex items-center justify-between">
          <h2 id="risk-heading" class="font-semibold text-slate-900">Skill risks</h2>
          <a routerLink="/skills" class="text-sm font-medium text-indigo-600 hover:underline"
            >Open matrix</a
          >
        </div>
        <ul class="space-y-3">
          @for (item of risks(); track item.skill.id) {
            <li class="flex items-start gap-3">
              <span
                class="badge mt-0.5 shrink-0"
                [class]="
                  item.risk === 'gap' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                "
                >{{ item.risk === 'gap' ? 'Gap' : 'At risk' }}</span
              >
              <div class="text-sm">
                <p class="font-medium text-slate-900">{{ item.skill.name }}</p>
                <p class="text-slate-500">
                  @if (item.risk === 'gap') {
                    Nobody is proficient.
                  } @else {
                    Only {{ item.proficient[0].name }} is proficient. If they're away, nobody can
                    cover.
                  }
                  @if (item.learners.length > 0) {
                    Could upskill: {{ names(item.learners) }}.
                  }
                </p>
              </div>
            </li>
          } @empty {
            <li class="text-sm text-slate-500">
              Every skill has at least two proficient people. 🎉
            </li>
          }
        </ul>
      </section>

      <section class="card p-5" aria-labelledby="projects-heading">
        <div class="mb-4 flex items-center justify-between">
          <h2 id="projects-heading" class="font-semibold text-slate-900">Project staffing</h2>
          <a routerLink="/projects" class="text-sm font-medium text-indigo-600 hover:underline"
            >Manage projects</a
          >
        </div>
        <ul class="space-y-4">
          @for (row of projects(); track row.id) {
            <li>
              <div class="mb-1 flex justify-between text-sm">
                <span class="font-medium text-slate-900">{{ row.name }}</span>
                <span class="text-slate-500"
                  >{{ row.percent }}% · {{ row.members }}
                  {{ row.members === 1 ? 'person' : 'people' }}</span
                >
              </div>
              <div
                class="h-2 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                [attr.aria-valuenow]="row.percent"
                aria-valuemin="0"
                aria-valuemax="100"
                [attr.aria-label]="row.name + ' staffing coverage'"
              >
                <div
                  class="h-full rounded-full"
                  [class.bg-emerald-500]="row.percent === 100"
                  [class.bg-amber-400]="row.percent < 100"
                  [style.width.%]="row.percent"
                ></div>
              </div>
            </li>
          } @empty {
            <li class="text-sm text-slate-500">No projects yet.</li>
          }
        </ul>
      </section>
    </div>
  `,
})
export class OverviewPage {
  private readonly workspace = inject(Workspace);

  private readonly coverage = computed(() =>
    analyzeCoverage(this.workspace.skills.all(), this.workspace.people.all()),
  );

  protected readonly risks = computed(() => this.coverage().filter((c) => c.risk !== 'healthy'));

  protected readonly projects = computed(() => {
    const peopleById = this.workspace.people.byId();
    return this.workspace.projects
      .all()
      .map((project) => {
        const health = projectHealth(project, peopleById);
        return {
          id: project.id,
          name: project.name,
          percent: health.percent,
          members: health.members.length,
        };
      })
      .sort((a, b) => a.percent - b.percent);
  });

  protected readonly stats = computed(() => {
    const gaps = this.coverage().filter((c) => c.risk === 'gap').length;
    const understaffed = this.projects().filter((p) => p.percent < 100).length;
    return [
      { label: 'People', value: this.workspace.people.all().length, tone: 'text-slate-900' },
      {
        label: 'Skills tracked',
        value: this.workspace.skills.all().length,
        tone: 'text-slate-900',
      },
      { label: 'Skill gaps', value: gaps, tone: gaps > 0 ? 'text-red-600' : 'text-emerald-600' },
      {
        label: 'Understaffed projects',
        value: understaffed,
        tone: understaffed > 0 ? 'text-amber-600' : 'text-emerald-600',
      },
    ];
  });

  protected names(people: { name: string }[]): string {
    return people.map((p) => p.name).join(', ');
  }
}
