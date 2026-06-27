import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './libs/guards';

export const routes: Routes = [
  {
    path: 'signup',
    title: 'Sign up',
    canActivate: [guestGuard],
    loadComponent: () => import('./signup/signup').then((m) => m.Signup),
  },
  {
    path: 'login',
    title: 'Login',
    canActivate: [guestGuard],
    loadComponent: () => import('./login/login').then((m) => m.Login),
  },
  {
    path: 'workspaces/:workspaceId',
    canActivate: [authGuard],
    loadComponent: () => import('./workspaces/workspaces').then((m) => m.Workspaces),
    children: [
      {
        path: 'projects',
        data: { breadcrumb: 'Projects' },
        loadComponent: () => import('./projects/projects').then((m) => m.Projects),
      },
      {
        path: 'settings',
        data: { breadcrumb: 'Settings' },
        loadComponent: () =>
          import('./workspace-settings/workspace-settings').then((m) => m.WorkspaceSettings),
      },
      {
        path: 'teams/:teamId',
        children: [
          {
            path: 'issues',
            data: { breadcrumb: 'Issues' },
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./teams/team-issues/team-issues').then((m) => m.TeamIssues),
              },
              {
                path: ':issueId',
                data: { breadcrumb: '<issueId>' },
                loadComponent: () => import('./teams/issue/issue').then((m) => m.Issue),
              },
            ],
          },
        ],
      },
    ],
  },
];
