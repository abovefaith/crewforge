import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { DemoDatabase } from './core/data/demo-backend';
import { Workspace } from './core/data/workspace';

@Component({
  selector: 'cf-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
})
export class App {
  private readonly workspace = inject(Workspace);
  private readonly demoDb = environment.useDemoBackend ? inject(DemoDatabase) : null;

  protected readonly isDemo = environment.useDemoBackend;
  protected readonly year = new Date().getFullYear();
  protected readonly links = [
    { path: '/', label: 'Overview', exact: true },
    { path: '/people', label: 'People', exact: false },
    { path: '/skills', label: 'Skills', exact: false },
    { path: '/projects', label: 'Projects', exact: false },
  ];

  protected resetDemo(): void {
    if (!this.demoDb || !confirm('Reset all demo data to the original sample?')) return;
    this.demoDb.reset();
    this.workspace.reload();
  }
}
