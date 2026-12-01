import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Workspace } from '../../core/data/workspace';
import { projectHealth, workloadByPerson } from '../../core/domain/project-health';
import { LEVEL_LABELS, levelOf } from '../../core/domain/skill-levels';
import { buildTeam } from '../../core/domain/team-builder';
import { Draft, Project } from '../../core/models';
import { Avatar } from '../../shared/avatar';
import { Dialog } from '../../shared/dialog';
import { LoadState } from '../../shared/load-state';
import { ProjectForm } from './project-form';

@Component({
  selector: 'cf-projects-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Avatar, Dialog, LoadState, ProjectForm],
  template: `
    <header class="page-header">
      <div>
        <h1 class="page-title">Projects</h1>
        <p class="page-subtitle">
          Define the skills a project needs, then let Crewforge suggest the team.
        </p>
      </div>
      <button type="button" (click)="editing.set('new')" class="btn-primary">
        <span aria-hidden="true">+</span> New project
      </button>
    </header>

    <cf-load-state />

    <ul class="space-y-4">
      @for (row of rows(); track row.project.id) {
        <li class="card p-5">
          <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div class="min-w-0 flex-1">
              <h2 class="text-lg font-semibold text-slate-900">{{ row.project.name }}</h2>
              @if (row.project.description) {
                <p class="mt-0.5 text-sm text-slate-500">{{ row.project.description }}</p>
              }
            </div>
            <div class="flex shrink-0 gap-2">
              <button
                type="button"
                (click)="staffing.set(row.project)"
                class="btn-primary"
                [disabled]="row.project.requirements.length === 0"
              >
                Auto-staff
              </button>
              <button type="button" (click)="editing.set(row.project)" class="btn-secondary">
                Edit
              </button>
              <button
                type="button"
                (click)="remove(row.project)"
                class="btn-ghost text-red-600 hover:bg-red-50"
                [attr.aria-label]="'Delete ' + row.project.name"
              >
                Delete
              </button>
            </div>
          </div>

          <div class="mt-4">
            <div class="mb-1 flex justify-between text-xs text-slate-500">
              <span
                >{{ row.health.met.length }} of {{ row.project.requirements.length }} requirements
                covered</span
              >
              <span>{{ row.health.percent }}%</span>
            </div>
            <div
              class="h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              [attr.aria-valuenow]="row.health.percent"
              aria-valuemin="0"
              aria-valuemax="100"
              [attr.aria-label]="row.project.name + ' staffing coverage'"
            >
              <div
                class="h-full rounded-full transition-all"
                [class.bg-emerald-500]="row.health.percent === 100"
                [class.bg-amber-400]="row.health.percent < 100"
                [style.width.%]="row.health.percent"
              ></div>
            </div>
          </div>

          <div class="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <h3 class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Needs
              </h3>
              <ul class="flex flex-wrap gap-1.5">
                @for (req of row.health.met; track req.skillId) {
                  <li class="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                    <span aria-hidden="true">✓</span> {{ skillName(req.skillId) }} ·
                    {{ levelLabels[req.minLevel] }}+
                    <span class="sr-only">(covered)</span>
                  </li>
                }
                @for (req of row.health.unmet; track req.skillId) {
                  <li class="badge bg-amber-50 text-amber-800 ring-1 ring-amber-200">
                    <span aria-hidden="true">!</span> {{ skillName(req.skillId) }} ·
                    {{ levelLabels[req.minLevel] }}+
                    <span class="sr-only">(not covered)</span>
                  </li>
                }
                @if (row.project.requirements.length === 0) {
                  <li class="text-sm text-slate-400">
                    No requirements yet — edit the project to add some.
                  </li>
                }
              </ul>
            </div>
            <div>
              <h3 class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Team
              </h3>
              @if (row.health.members.length > 0) {
                <ul class="flex flex-wrap gap-2">
                  @for (member of row.health.members; track member.id) {
                    <li
                      class="flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pr-3 pl-0.5 text-sm text-slate-700"
                    >
                      <cf-avatar [name]="member.name" size="sm" />
                      {{ member.name }}
                    </li>
                  }
                </ul>
              } @else {
                <p class="text-sm text-slate-400">Nobody assigned yet.</p>
              }
            </div>
          </div>
        </li>
      } @empty {
        @if (!workspace.isLoading()) {
          <li class="card p-10 text-center text-sm text-slate-500">
            No projects yet. Create one to try auto-staffing.
          </li>
        }
      }
    </ul>

    <!-- Create / edit -->
    <cf-dialog
      [open]="editing() !== null"
      [heading]="editingProject() ? 'Edit ' + editingProject()!.name : 'New project'"
      (closed)="editing.set(null)"
    >
      @if (editing() !== null) {
        <cf-project-form
          [project]="editingProject()"
          [skills]="workspace.skills.all()"
          [people]="sortedPeople()"
          [saving]="saving()"
          (saved)="save($event)"
          (cancelled)="editing.set(null)"
        />
      }
    </cf-dialog>

    <!-- Auto-staff suggestion -->
    <cf-dialog
      [open]="staffing() !== null"
      [heading]="'Suggested team for ' + (staffing()?.name ?? '')"
      subheading="The smallest team that covers every requirement. Ties go to people on fewer projects."
      (closed)="staffing.set(null)"
    >
      @if (suggestion(); as s) {
        @if (s.members.length > 0) {
          <ul class="space-y-2">
            @for (m of s.members; track m.person.id) {
              <li class="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
                <cf-avatar [name]="m.person.name" />
                <div class="min-w-0 flex-1">
                  <p class="font-medium text-slate-900">
                    {{ m.person.name }}
                    @if (m.isNew) {
                      <span class="badge ml-1 bg-indigo-100 text-indigo-700">New</span>
                    }
                  </p>
                  <p class="text-xs text-slate-500">
                    {{ m.person.role }} · on {{ m.workload }} other
                    {{ m.workload === 1 ? 'project' : 'projects' }}
                  </p>
                  <p class="mt-1 text-sm text-slate-700">Covers: {{ m.covers.join(', ') }}</p>
                </div>
              </li>
            }
          </ul>
        }

        @if (s.uncovered.length > 0) {
          <div
            class="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
            role="note"
          >
            <p class="font-medium">Nobody on the team can cover:</p>
            <ul class="mt-1 list-inside list-disc space-y-1">
              @for (gap of s.uncovered; track gap.skill) {
                <li>
                  {{ gap.skill }} at {{ gap.level }}+.
                  @if (gap.closest.length > 0) {
                    Closest: {{ gap.closest.join(', ') }} — consider training.
                  } @else {
                    Consider hiring or bringing in a contractor.
                  }
                </li>
              }
            </ul>
          </div>
        }

        @if (s.removed.length > 0) {
          <p class="mt-4 text-sm text-slate-500">
            Will be removed from the team: {{ s.removed.join(', ') }}
          </p>
        }

        <div class="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" (click)="staffing.set(null)" class="btn-secondary">Cancel</button>
          <button
            type="button"
            (click)="applySuggestion()"
            [disabled]="saving() || s.members.length === 0"
            class="btn-primary"
          >
            {{ saving() ? 'Applying…' : 'Apply team' }}
          </button>
        </div>
      }
    </cf-dialog>
  `,
})
export class ProjectsPage {
  protected readonly workspace = inject(Workspace);
  protected readonly levelLabels = LEVEL_LABELS;

  protected readonly editing = signal<Project | 'new' | null>(null);
  protected readonly staffing = signal<Project | null>(null);
  protected readonly saving = signal(false);

  protected readonly editingProject = computed(() => {
    const value = this.editing();
    return value === 'new' ? null : value;
  });

  protected readonly sortedPeople = computed(() =>
    [...this.workspace.people.all()].sort((a, b) => a.name.localeCompare(b.name)),
  );

  protected readonly rows = computed(() => {
    const peopleById = this.workspace.people.byId();
    return this.workspace.projects.all().map((project) => ({
      project,
      health: projectHealth(project, peopleById),
    }));
  });

  /** View model for the auto-staff dialog. */
  protected readonly suggestion = computed(() => {
    const project = this.staffing();
    if (!project) return null;

    const people = this.workspace.people.all();
    const workload = workloadByPerson(this.workspace.projects.all(), project.id);
    const plan = buildTeam(project.requirements, people, { workload });
    const chosenIds = new Set(plan.members.map((m) => m.id));

    return {
      members: plan.members.map((person) => ({
        person,
        isNew: !project.memberIds.includes(person.id),
        workload: workload.get(person.id) ?? 0,
        covers: project.requirements
          .filter((req) => plan.coverage.get(req.skillId)?.includes(person.id))
          .map((req) => this.skillName(req.skillId)),
      })),
      uncovered: plan.uncovered.map((req) => ({
        skill: this.skillName(req.skillId),
        level: LEVEL_LABELS[req.minLevel],
        closest: people
          .filter((p) => levelOf(p, req.skillId) > 0)
          .sort((a, b) => levelOf(b, req.skillId) - levelOf(a, req.skillId))
          .slice(0, 2)
          .map((p) => `${p.name} (${LEVEL_LABELS[levelOf(p, req.skillId)]})`),
      })),
      removed: project.memberIds
        .filter((id) => !chosenIds.has(id))
        .map((id) => this.workspace.people.byId().get(id)?.name)
        .filter((name): name is string => !!name),
      memberIds: plan.members.map((m) => m.id),
    };
  });

  protected skillName(skillId: number): string {
    return this.workspace.skills.byId().get(skillId)?.name ?? 'Unknown skill';
  }

  protected save(draft: Draft<Project>): void {
    const existing = this.editingProject();
    const request = existing
      ? this.workspace.projects.update(existing.id, draft)
      : this.workspace.projects.create(draft);

    this.run(request, () => this.editing.set(null));
  }

  protected applySuggestion(): void {
    const project = this.staffing();
    const suggestion = this.suggestion();
    if (!project || !suggestion) return;
    this.run(this.workspace.projects.update(project.id, { memberIds: suggestion.memberIds }), () =>
      this.staffing.set(null),
    );
  }

  protected remove(project: Project): void {
    if (!confirm(`Delete the project "${project.name}"?`)) return;
    this.workspace.projects.remove(project.id).subscribe({
      error: () => alert('Could not delete. Please try again.'),
    });
  }

  private run(request: Observable<unknown>, onDone: () => void): void {
    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        onDone();
      },
      error: () => {
        this.saving.set(false);
        alert('Could not save. Please try again.');
      },
    });
  }
}
