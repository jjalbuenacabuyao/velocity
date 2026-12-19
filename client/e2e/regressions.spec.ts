/** Bugs the suite once found, kept from coming back. */
import type { Page } from '@playwright/test';
import {
  call,
  clearRateLimits,
  createIssue,
  expect,
  password,
  test,
  gotoSettled,
} from './support';

test.describe('west of UTC', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });

  test('shows a due date on the day it is set to', async ({
    page,
    context,
    workspace,
  }) => {
    const base = `/api/workspaces/${workspace.id}`;
    await call(context.request, 'POST', `${base}/projects`, {
      name: 'Apollo',
      description: 'x',
      teamId: workspace.team.id,
      dueDate: '2026-12-22',
    });
    const issue = await createIssue(context.request, workspace, 'Dated', {
      dueDate: '2026-12-22',
    });
    const listening = new Promise<void>((resolve) =>
      page.on('websocket', (socket) =>
        socket.on('framereceived', ({ payload }) => {
          if (String(payload).includes('subscription_succeeded')) resolve();
        }),
      ),
    );

    await page.goto(workspace.teamUrl('issues'));
    const due = page.getByRole('button', { name: 'Due date' });
    await expect(due).toContainText('12/22/2026');

    // A change made elsewhere arrives over the socket, not in a response.
    await listening;
    await call(context.request, 'PATCH', `${base}/issues/${issue.id}`, {
      dueDate: '2026-12-24',
    });
    await expect(due).toContainText('12/24/2026');

    await page.goto(workspace.teamUrl());
    await expect(page.getByRole('link', { name: /Apollo/ })).toContainText(
      'Dec 22',
    );
  });
});

test('logs out without console errors', async ({ page, workspace, user }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().startsWith('WebSocket')) {
      errors.push(message.text());
    }
  });
  const subscribed = page.waitForResponse(/broadcasting\/auth/);
  await page.goto(workspace.url('my-issues'));
  await subscribed;

  await page.getByRole('button', { name: new RegExp(user.email) }).click();
  const closed = page
    .waitForEvent('console', { timeout: 3_000 })
    .catch(() => null);
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await closed;

  expect(errors).toEqual([]);
});

const nameFields = [
  { field: 'Team name', api: 'team' },
  { field: 'Project name', api: 'project' },
] as const;

for (const { field, api } of nameFields) {
  test(`saves the ${field.toLowerCase()} on Enter`, async ({
    page,
    context,
    workspace,
  }) => {
    const base = `/api/workspaces/${workspace.id}`;
    let url = workspace.teamUrl();
    let resource = `${base}/teams/${workspace.team.id}`;
    if (api === 'project') {
      const project = await call<{ id: string }>(
        context.request,
        'POST',
        `${base}/projects`,
        { name: 'Before', description: 'x', teamId: workspace.team.id },
      );
      url = workspace.url(`projects/${project.id}`);
      resource = `${base}/projects/${project.id}`;
    }
    await page.goto(url);
    const input = page.getByRole('textbox', { name: field });
    await expect(input).not.toHaveValue('');

    await input.fill('Renamed');
    await input.press('Enter');

    await expect
      .poll(() => call(context.request, 'GET', resource), { timeout: 3_000 })
      .toMatchObject({ name: 'Renamed' });
  });
}

test('says at once that a team isn’t there', async ({ page, workspace }) => {
  await page.goto(
    workspace.url('teams/00000000-0000-7000-8000-000000000000/issues'),
  );

  await expect(page.getByText('We couldn’t find that team')).toBeVisible({
    timeout: 4_000,
  });
});

test('reaches a tag’s edit button with the keyboard', async ({
  page,
  workspace,
}) => {
  await page.goto(workspace.url('settings'));
  await expect(page.getByText('Feature', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'New Tag' }).focus();
  await page.keyboard.press('Tab');

  await expect(page.locator(':focus')).toHaveText('Edit', { timeout: 2_000 });
});

test('saves a new workspace name', async ({ page, context, workspace }) => {
  await page.goto(workspace.url('settings'));
  const name = page.getByRole('textbox', { name: 'Workspace Name' });
  await expect(name).toHaveValue('Acme');

  await name.fill('Globex');
  await name.press('Tab');

  await expect
    .poll(
      () => call(context.request, 'GET', `/api/workspaces/${workspace.id}`),
      { timeout: 3_000 },
    )
    .toMatchObject({ name: 'Globex' });
});

test('wraps a long link in a description', async ({
  page,
  context,
  workspace,
}) => {
  const link = `https://example.com/reports/${'abcdef'.repeat(30)}`;
  const issue = await createIssue(context.request, workspace, 'Linked', {
    description: `<p>${link}</p>`,
  });
  await page.goto(workspace.teamUrl(`issues/${issue.id}`));
  const composer = page.locator('vel-comment-composer').first();
  await expect(composer).toBeVisible();

  const box = (await composer.boundingBox())!;

  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('shows project names on the team overview', async ({
    page,
    context,
    workspace,
  }) => {
    const { id } = await call<{ id: string }>(
      context.request,
      'POST',
      `/api/workspaces/${workspace.id}/projects`,
      {
        name: 'Apollo',
        description: 'x',
        teamId: workspace.team.id,
        dueDate: '2026-12-30',
      },
    );
    await createIssue(context.request, workspace, 'One', { projectId: id });
    await page.goto(workspace.teamUrl());
    const project = page.getByRole('link', { name: /Apollo/ });
    await expect(project).toContainText('1 issue');

    const cut = await project
      .getByText('Apollo', { exact: true })
      .evaluate((el) => el.scrollWidth - el.clientWidth);

    expect(cut).toBeLessThanOrEqual(0);
  });

  test('shows a sprint’s title', async ({ page, context, workspace }) => {
    await call(
      context.request,
      'POST',
      `/api/workspaces/${workspace.id}/teams/${workspace.team.id}/sprints`,
      {
        title: 'Sprint One',
        description: '',
        startDate: '2026-12-14',
        endDate: '2026-12-27',
        sprintStatusId: workspace.sprintStatus['Active'],
      },
    );
    await page.goto(workspace.teamUrl('sprints'));
    const title = page.getByText('Sprint One', { exact: true }).first();
    await expect(title).toBeAttached();

    const cut = await title.evaluate((el) => el.scrollWidth - el.clientWidth);

    expect(cut).toBeLessThanOrEqual(0);
  });
});

test('puts the cursor in the box on Reply and on Edit', async ({
  page,
  context,
  workspace,
}) => {
  const issue = await createIssue(context.request, workspace, 'Discuss');
  await call(
    context.request,
    'POST',
    `/api/workspaces/${workspace.id}/issues/${issue.id}/comments`,
    { content: '<p>One</p><ul><li>Two</li></ul>' },
  );
  await page.goto(workspace.teamUrl(`issues/${issue.id}`));
  const comment = page.locator('vel-comment-item').first();
  await expect(comment).toContainText('One');
  await expect(
    page.locator('vel-comment-composer [contenteditable=true]'),
  ).not.toBeFocused();

  await comment.getByRole('button', { name: 'Reply' }).press('Enter');
  const reply = page.locator('vel-comment-composer').filter({
    has: page.getByRole('button', { name: 'Cancel' }),
  });
  const replyBox = reply.locator('[contenteditable=true]');
  await expect(replyBox).toBeFocused();
  await page.keyboard.type('Three');
  expect(await replyBox.innerHTML()).toBe('<p>Three</p>');
  await reply.getByRole('button', { name: 'Cancel' }).click();

  await comment.getByRole('button', { name: 'Edit' }).press('Enter');
  const editBox = comment.locator('[contenteditable=true]');
  await expect(editBox).toBeFocused();
  await page.keyboard.type(' more');
  await expect(editBox.locator('li')).toHaveText('Two more');
  await expect(editBox.locator('p').first()).toHaveText('One');
});

async function signIn(page: Page, email: string): Promise<void> {
  clearRateLimits();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

test('returns a signed-out visitor to the link they followed', async ({
  page,
  context,
  user,
  workspace,
}) => {
  const issue = await createIssue(context.request, workspace, 'Shared');
  const link = workspace.teamUrl(`issues/${issue.id}?from=mail#top`);
  await context.clearCookies();

  await page.goto(link);
  await expect(page).toHaveURL(/\/login\?returnUrl=/);
  await signIn(page, user.email);

  await expect(page).toHaveURL(link);
});

test('returns to the same page after the session ends', async ({
  page,
  context,
  user,
  workspace,
}) => {
  await gotoSettled(page, workspace.url('my-issues'));
  await expect(page.getByRole('heading', { name: 'My Issues' })).toBeAttached();
  await context.clearCookies();
  await page
    .getByRole('link', { name: 'Members', exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/login\?returnUrl=/);

  await signIn(page, user.email);

  await expect(page).toHaveURL(workspace.url('members'));
});

test('lists the only workspace in the switcher', async ({
  page,
  workspace,
}) => {
  await page.goto(workspace.url('my-issues'));
  const switcher = page.getByRole('combobox', { name: 'Workspace' });
  await switcher.click();

  const option = page.getByRole('option', { name: 'Acme' });
  await expect(option).toBeVisible();
  await expect(page.getByText('No workspaces found.')).toBeHidden();
  await option.click();

  await expect(switcher).toHaveText('Acme');
});
