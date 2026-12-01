import { Routes } from '@angular/router';

// Each feature is lazy-loaded so the initial bundle only contains the shell.
export const routes: Routes = [
  {
    path: '',
    title: 'Overview · Crewforge',
    loadComponent: () => import('./features/overview/overview-page').then((m) => m.OverviewPage),
  },
  {
    path: 'people',
    title: 'People · Crewforge',
    loadComponent: () => import('./features/people/people-page').then((m) => m.PeoplePage),
  },
  {
    path: 'skills',
    title: 'Skills matrix · Crewforge',
    loadComponent: () => import('./features/skills/skills-page').then((m) => m.SkillsPage),
  },
  {
    path: 'projects',
    title: 'Projects · Crewforge',
    loadComponent: () => import('./features/projects/projects-page').then((m) => m.ProjectsPage),
  },
  { path: '**', redirectTo: '' },
];
