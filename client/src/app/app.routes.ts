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
    path: 'workspaces',
    canActivate: [authGuard],
    children: [
      {
        path: ':workspaceId',
        loadComponent: () => import('./workspaces/workspaces').then((m) => m.Workspaces),
        children: [
          {
            path: 'projects',
            data: { breadcrumb: 'Projects' },
            loadComponent: () => import('./projects/projects').then((m) => m.Projects),
          },
        ],
      },
    ],
  },
];
