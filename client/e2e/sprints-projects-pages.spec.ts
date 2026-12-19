import { call, createIssue, expect, test, type Workspace } from './support';
import type { APIRequestContext } from '@playwright/test';

function createSprint(request: APIRequestContext, workspace: Workspace) {
  return call<{ id: string }>(
    request,
    'POST',
    `/api/workspaces/${workspace.id}/teams/${workspace.team.id}/sprints`,
    {
      title: 'Sprint One',
      description: 'First',
      startDate: '2026-12-14',
      endDate: '2026-12-27',
      capacity: 10,
      sprintStatusId: workspace.sprintStatus['Active'],
    },
  );
}

test('creates, renames and deletes a sprint', async ({ page, workspace }) => {
  await page.goto(workspace.teamUrl('sprints'));
  await page.getByRole('button', { name: 'New sprint' }).click();
  const dialog = page.getByRole('dialog', { name: 'New sprint' });
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Kickoff');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /^Kickoff/ })).toBeVisible();

  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const edit = page.getByRole('dialog');
  await edit.getByRole('textbox', { name: 'Title' }).fill('Launch');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /^Launch/ })).toBeVisible();

  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /delete/i })
    .click();
  await expect(page.getByRole('button', { name: /^Launch/ })).toBeHidden();
});

test('moves an issue into a sprint and back', async ({
  page,
  context,
  workspace,
}) => {
  const sprint = await createSprint(context.request, workspace);
  const issue = await createIssue(context.request, workspace, 'Plan me');
  const current = () =>
    call(
      context.request,
      'GET',
      `/api/workspaces/${workspace.id}/issues/${issue.id}`,
    );
  await page.goto(workspace.teamUrl('sprint-planning'));

  await page.getByRole('button', { name: 'Move to sprint' }).click();
  await expect.poll(current).toMatchObject({ sprintId: sprint.id });

  await page.getByRole('button', { name: 'Move to backlog' }).click();
  await expect.poll(current).toMatchObject({ sprintId: null });
});

test('opens an issue over the planning board', async ({
  page,
  context,
  workspace,
}) => {
  await createSprint(context.request, workspace);
  await createIssue(context.request, workspace, 'Peek');
  await page.goto(workspace.teamUrl('sprint-planning'));

  await page.getByRole('link', { name: 'Peek' }).click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('textbox', { name: 'Issue title' }),
  ).toHaveValue('Peek');
  await expect(page).toHaveURL(/sprint-planning\/issues\//);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/sprint-planning(\?|$)/);
});

test('creates, edits and deletes a project', async ({ page, workspace }) => {
  await page.goto(workspace.url('projects'));
  await page.getByRole('button', { name: 'New Project', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New project' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Gemini');
  await dialog
    .getByRole('textbox', { name: 'Description' })
    .fill('Two astronauts');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('link', { name: 'Gemini' }).click();
  const name = page.getByRole('textbox', { name: 'Project name' });
  await name.fill('Gemini II');
  await name.press('Tab');
  await expect(page).toHaveTitle('Gemini II | Overview');
  await page.reload();
  await expect(name).toHaveValue('Gemini II');

  await page.goto(workspace.url('projects'));
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /delete/i })
    .click();
  await expect(page.getByRole('link', { name: 'Gemini II' })).toBeHidden();
});

test('tracks progress as a project’s issues are finished', async ({
  page,
  context,
  workspace,
}) => {
  const project = await call<{ id: string }>(
    context.request,
    'POST',
    `/api/workspaces/${workspace.id}/projects`,
    { name: 'Mercury', description: 'One', teamId: workspace.team.id },
  );
  await createIssue(context.request, workspace, 'Done part', {
    projectId: project.id,
    statusId: workspace.status['Done'],
  });
  await createIssue(context.request, workspace, 'Open part', {
    projectId: project.id,
  });

  await page.goto(workspace.url(`projects/${project.id}`));

  await expect(page.getByText('1 / 2 issues done')).toBeVisible();
});

test('writes a page that saves itself', async ({ page, workspace }) => {
  await page.goto(workspace.url('pages'));
  await page.getByRole('button', { name: 'New page' }).first().click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Runbook');
  await page
    .getByRole('button', { name: 'Create', exact: true })
    .last()
    .click();

  await expect(page).toHaveURL(/\/pages\/[^/]+$/);
  const content = page.getByRole('textbox', { name: 'Page content' });
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' &&
      response.url().includes('/pages/'),
  );
  await content.fill('Step one');
  await saved;

  await page.reload();
  await expect(content).toHaveText('Step one');

  await content.fill('Step two');
  await page.getByRole('link', { name: 'Pages', exact: true }).first().click();
  await page.getByRole('link', { name: 'Runbook' }).click();
  await expect(content).toHaveText('Step two');

  await page.getByRole('link', { name: 'Pages', exact: true }).first().click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /delete/i })
    .click();
  await expect(page.getByRole('link', { name: 'Runbook' })).toBeHidden();
});
