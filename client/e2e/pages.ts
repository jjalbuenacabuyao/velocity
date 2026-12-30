import type { APIRequestContext } from '@playwright/test';
import { call, createIssue, type Workspace } from './support';

/** Fills a workspace and returns the address of every page in the app. */
export async function seedEveryPage(
  request: APIRequestContext,
  workspace: Workspace,
): Promise<Record<string, string>> {
  const api = `/api/workspaces/${workspace.id}`;
  await call(request, 'POST', `${api}/teams/${workspace.team.id}/sprints`, {
    title: 'Sprint One',
    description: '',
    startDate: '2026-12-14',
    endDate: '2026-12-27',
    sprintStatusId: workspace.sprintStatus['Active'],
  });
  const project = await call<{ id: string }>(
    request,
    'POST',
    `${api}/projects`,
    { name: 'Apollo', description: 'Moon', teamId: workspace.team.id },
  );
  const doc = await call<{ id: string }>(request, 'POST', `${api}/pages`, {
    title: 'Handbook',
    content: '<p>Hello</p>',
  });
  const issue = await createIssue(request, workspace, 'Look at me', {
    tagIds: [workspace.tag['Bug']],
    projectId: project.id,
  });

  return {
    'my issues': workspace.url('my-issues'),
    projects: workspace.url('projects'),
    project: workspace.url(`projects/${project.id}`),
    pages: workspace.url('pages'),
    page: workspace.url(`pages/${doc.id}`),
    teams: workspace.url('teams'),
    members: workspace.url('members'),
    settings: workspace.url('settings'),
    account: workspace.url('account'),
    overview: workspace.teamUrl(),
    issues: workspace.teamUrl('issues'),
    issue: workspace.teamUrl(`issues/${issue.id}`),
    sprints: workspace.teamUrl('sprints'),
    'sprint planning': workspace.teamUrl('sprint-planning'),
    'team projects': workspace.teamUrl('projects'),
    'team pages': workspace.teamUrl('pages'),
    'team members': workspace.teamUrl('members'),
  };
}
