import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import {
  adminGuard,
  authGuard,
  guestGuard,
  issueOverlayGuard,
  issuePageGuard,
  onboardingGuard,
  planningGuard,
  workspaceRedirectGuard,
} from '@core/guards';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Velocity',
    canActivate: [guestGuard],
    loadComponent: () => import('./home/home').then((m) => m.Home),
  },
  // No guard: anyone may read it, signed in or not.
  {
    path: 'docs',
    title: 'Documentation',
    data: { preload: true },
    loadComponent: () => import('./docs/docs').then((m) => m.Docs),
  },
  {
    path: 'signup',
    title: 'Sign up',
    data: { preload: true },
    canActivate: [guestGuard],
    loadComponent: () => import('./signup/signup').then((m) => m.Signup),
  },
  {
    path: 'login',
    title: 'Sign in',
    data: { preload: true },
    canActivate: [guestGuard],
    loadComponent: () => import('./login/login').then((m) => m.Login),
  },
  {
    path: 'forgot-password',
    title: 'Forgot password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./forgot-password/forgot-password').then((m) => m.ForgotPassword),
  },
  // No guest guard: someone still signed in may follow their own reset link.
  {
    path: 'reset-password/:token',
    title: 'Reset password',
    loadComponent: () =>
      import('./reset-password/reset-password').then((m) => m.ResetPassword),
  },
  {
    path: 'invitations/:token',
    title: 'Invitation',
    loadComponent: () =>
      import('./invitations/invitation').then((m) => m.InvitationPage),
  },
  // No guard: a signed-out visitor is asked to sign in, then brought back.
  {
    path: 'confirm-email/:token',
    title: 'Confirm your email',
    loadComponent: () =>
      import('./confirm-email/confirm-email').then((m) => m.ConfirmEmail),
  },
  {
    path: 'onboarding',
    title: 'Get started',
    canActivate: [authGuard, onboardingGuard],
    loadComponent: () =>
      import('./onboarding/onboarding').then((m) => m.Onboarding),
  },
  {
    path: 'workspaces',
    pathMatch: 'full',
    canActivate: [authGuard, workspaceRedirectGuard],
    loadComponent: () =>
      import('./workspaces/workspaces').then((m) => m.Workspaces),
  },
  {
    path: 'workspaces/:workspaceId',
    canActivate: [authGuard, issuePageGuard],
    // For the issue in the query, which issuePageGuard reads.
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () =>
      import('./workspaces/workspaces').then((m) => m.Workspaces),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'my-issues',
      },
      {
        path: 'my-issues',
        data: { breadcrumb: 'My Issues' },
        loadComponent: () =>
          import('./teams/my-issues/my-issues').then((m) => m.MyIssues),
      },
      {
        path: 'scrumsheet',
        data: { breadcrumb: 'Scrumsheet' },
        loadComponent: () =>
          import('./scrumsheet/scrumsheet').then((m) => m.Scrumsheet),
      },
      {
        path: 'projects',
        data: { breadcrumb: 'Projects' },
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('./projects/projects').then((m) => m.Projects),
          },
          {
            path: 'roadmap',
            data: { breadcrumb: 'Roadmap' },
            loadComponent: () =>
              import('./projects/roadmap/roadmap').then((m) => m.Roadmap),
          },
          {
            path: ':projectId',
            loadComponent: () =>
              import('./projects/project-overview/project-overview').then(
                (m) => m.ProjectOverview,
              ),
          },
        ],
      },
      {
        path: 'pages',
        data: { breadcrumb: 'Pages' },
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () => import('./pages/pages').then((m) => m.Pages),
          },
          {
            path: ':pageId',
            loadComponent: () =>
              import('./pages/page/page').then((m) => m.PageDetail),
          },
        ],
      },
      {
        path: 'automations',
        data: { breadcrumb: 'Automations' },
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('./automations/automations').then((m) => m.Automations),
          },
          {
            // "new" too, so that saving a new one keeps the page as it is.
            path: ':automationId',
            loadComponent: () =>
              import('./automations/automation-designer/automation-designer').then(
                (m) => m.AutomationDesigner,
              ),
          },
        ],
      },
      {
        path: 'members',
        data: { breadcrumb: 'Members' },
        loadComponent: () =>
          import('./workspace-members/workspace-members').then(
            (m) => m.WorkspaceMembers,
          ),
      },
      {
        path: 'trash',
        data: { breadcrumb: 'Trash' },
        loadComponent: () => import('./trash/trash').then((m) => m.Trash),
      },
      {
        path: 'settings',
        data: { breadcrumb: 'Settings' },
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./workspace-settings/workspace-settings').then(
            (m) => m.WorkspaceSettings,
          ),
      },
      {
        path: 'account',
        data: { breadcrumb: 'Account' },
        loadComponent: () => import('./account/account').then((m) => m.Account),
      },
      {
        path: 'teams',
        children: [
          {
            path: '',
            pathMatch: 'full',
            data: { breadcrumb: 'Teams' },
            loadComponent: () =>
              import('./teams/workspace-teams/workspace-teams').then(
                (m) => m.WorkspaceTeams,
              ),
          },
          {
            path: ':teamId',
            loadComponent: () =>
              import('./teams/team/team').then((m) => m.Team),
            children: [
              {
                path: '',
                pathMatch: 'full',
                loadComponent: () =>
                  import('./teams/team-overview/team-overview').then(
                    (m) => m.TeamOverview,
                  ),
              },
              {
                path: 'sprints',
                data: { breadcrumb: 'Sprints' },
                children: [
                  {
                    path: '',
                    pathMatch: 'full',
                    loadComponent: () =>
                      import('./teams/team-sprints/team-sprints').then(
                        (m) => m.TeamSprints,
                      ),
                  },
                  {
                    path: ':sprintId',
                    loadComponent: () =>
                      import('./teams/sprint/sprint').then((m) => m.SprintPage),
                  },
                ],
              },
              {
                path: 'projects',
                data: { breadcrumb: 'Projects' },
                children: [
                  {
                    path: '',
                    pathMatch: 'full',
                    loadComponent: () =>
                      import('./teams/team-projects/team-projects').then(
                        (m) => m.TeamProjectsPage,
                      ),
                  },
                  {
                    path: ':projectId',
                    loadComponent: () =>
                      import('./projects/project-overview/project-overview').then(
                        (m) => m.ProjectOverview,
                      ),
                  },
                ],
              },
              {
                path: 'reports',
                data: { breadcrumb: 'Reports' },
                canActivate: [planningGuard],
                loadComponent: () =>
                  import('./teams/team-reports/team-reports').then(
                    (m) => m.TeamReports,
                  ),
              },
              // Where an issue opened over the planning page used to be.
              {
                path: 'sprint-planning/issues/:issueId',
                redirectTo: ({ params, queryParams }) =>
                  inject(Router).createUrlTree(
                    [
                      '/workspaces',
                      params['workspaceId'],
                      'teams',
                      params['teamId'],
                      'sprint-planning',
                    ],
                    {
                      queryParams: { ...queryParams, issue: params['issueId'] },
                    },
                  ),
              },
              {
                path: 'sprint-planning',
                data: { breadcrumb: 'Sprint Planning' },
                canActivate: [planningGuard],
                loadComponent: () =>
                  import('./teams/team-sprint-planning/team-sprint-planning').then(
                    (m) => m.TeamSprintPlanning,
                  ),
              },
              {
                path: 'issues',
                data: { breadcrumb: 'Issues' },
                children: [
                  {
                    path: '',
                    loadComponent: () =>
                      import('./teams/team-issues/team-issues').then(
                        (m) => m.TeamIssues,
                      ),
                  },
                  {
                    path: ':issueId',
                    canActivate: [issueOverlayGuard],
                    loadComponent: () =>
                      import('./teams/issue/issue').then((m) => m.Issue),
                  },
                ],
              },
              {
                path: 'pages',
                data: { breadcrumb: 'Pages' },
                children: [
                  {
                    path: '',
                    pathMatch: 'full',
                    loadComponent: () =>
                      import('./pages/pages').then((m) => m.Pages),
                  },
                  {
                    path: ':pageId',
                    loadComponent: () =>
                      import('./pages/page/page').then((m) => m.PageDetail),
                  },
                ],
              },
              {
                path: 'members',
                data: { breadcrumb: 'Members' },
                loadComponent: () =>
                  import('./teams/team-members/team-members').then(
                    (m) => m.TeamMembers,
                  ),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () =>
      import('./not-found/not-found').then((m) => m.NotFound),
  },
];
