import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'workspaces',
    loadComponent: () => import('./workspace/workspace').then((m) => m.Workspace),
  },
  {
    path: 'signup',
    title: 'Sign up',
    loadComponent: () => import('./signup/signup').then((m) => m.Signup),
  },
  {
    path: 'login',
    title: 'Login',
    loadComponent: () => import('./login/login').then((m) => m.Login)
  }
];
