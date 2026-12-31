import { call, createIssue, expect, test } from './support';

test('creates an issue from the dialog', async ({ page, workspace }) => {
  await page.goto(workspace.teamUrl('issues'));
  await page.getByRole('button', { name: 'New issue' }).first().click();

  const dialog = page.getByRole('dialog', { name: 'New issue' });
  const submit = dialog.getByRole('button', { name: 'Create issue' });
  await submit.click();
  await expect(dialog.getByText('Title is required')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Broken export');
  await dialog.locator('vel-editor [contenteditable=true]').fill('No file');
  await dialog.getByRole('combobox', { name: 'Priority level' }).click();
  await page.getByRole('option', { name: 'High' }).click();
  await submit.click();

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/issues\?.*issue=[0-9a-f-]+/);
  await expect(page.getByRole('textbox', { name: 'Issue title' })).toHaveValue(
    'Broken export',
  );
  await page.goto(workspace.teamUrl('issues'));
  await expect(page.getByRole('link', { name: 'Broken export' })).toBeVisible();
});

test('saves an edited title and description', async ({
  page,
  context,
  workspace,
}) => {
  const issue = await createIssue(context.request, workspace, 'Old title');
  await page.goto(workspace.teamUrl(`issues/${issue.id}`));

  const title = page.getByRole('textbox', { name: 'Issue title' });
  await title.fill('New title');
  await title.press('Escape');
  await expect(title).not.toBeFocused();
  await expect(page).toHaveTitle(`${issue.issueKey} | New title`);

  const description = page.getByRole('textbox', { name: 'Description' });
  await description.fill('Rewritten');
  await title.click();

  await expect
    .poll(() =>
      call(
        context.request,
        'GET',
        `/api/workspaces/${workspace.id}/issues/${issue.id}`,
      ),
    )
    .toMatchObject({
      title: 'New title',
      description: expect.stringContaining('Rewritten'),
    });
  await page.reload();
  await expect(title).toHaveValue('New title');
  await expect(description).toHaveText('Rewritten');
});

test('changes status, priority and assignee', async ({
  page,
  context,
  workspace,
  user,
}) => {
  const issue = await createIssue(context.request, workspace, 'Triage me');
  await page.goto(workspace.teamUrl(`issues/${issue.id}`));

  const choose = async (field: string, option: string | RegExp) => {
    await page.getByRole('combobox', { name: field }).click();
    await page.getByRole('option', { name: option }).click();
  };
  await choose('Status', 'In Progress');
  await choose('Priority level', 'Low');
  await choose('Assignee', new RegExp(user.firstName));
  await expect(page.getByText(/In Progress/).last()).toBeVisible();

  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Status' })).toHaveText(
    'In Progress',
    { useInnerText: true },
  );
  await expect(
    page.getByRole('combobox', { name: 'Priority level' }),
  ).toHaveText('Low', { useInnerText: true });
  await expect(page.getByRole('combobox', { name: 'Assignee' })).toContainText(
    user.firstName,
  );

  await page.goto(workspace.url('my-issues'));
  await expect(page.getByRole('link', { name: 'Triage me' })).toBeVisible();
});

test('saves story points and the done percentage', async ({
  page,
  context,
  workspace,
}) => {
  const issue = await createIssue(context.request, workspace, 'Sizing');
  await page.goto(workspace.teamUrl(`issues/${issue.id}`));
  const saved = () =>
    call(
      context.request,
      'GET',
      `/api/workspaces/${workspace.id}/issues/${issue.id}`,
    );

  await page.getByRole('combobox', { name: 'Story points' }).click();
  await page.getByRole('option', { name: /^5/ }).click();
  await expect.poll(saved).toMatchObject({ storyPoints: 5 });

  const done = page.getByRole('spinbutton', { name: 'Done percentage' });
  await done.fill('40');
  await done.press('Enter');
  await expect.poll(saved).toMatchObject({ donePercentage: 40 });
});

test('moves an issue between groups from its list row', async ({
  page,
  context,
  workspace,
}) => {
  await createIssue(context.request, workspace, 'Row edit');
  await page.goto(workspace.teamUrl('issues'));

  await page.getByRole('combobox', { name: 'Status' }).click();
  await page.getByRole('option', { name: 'Done' }).click();

  await expect(
    page.getByRole('heading', { name: 'Done 1', level: 3 }),
  ).toBeVisible();
});

test('searches and filters the list', async ({ page, context, workspace }) => {
  await createIssue(context.request, workspace, 'Apples', {
    priorityLevelId: workspace.priority['High'],
  });
  await createIssue(context.request, workspace, 'Oranges');
  await page.goto(workspace.teamUrl('issues'));
  const apples = page.getByRole('link', { name: 'Apples' });
  const oranges = page.getByRole('link', { name: 'Oranges' });
  const search = page.getByRole('textbox', { name: 'Search issues' });

  await search.fill('orang');
  await expect(apples).toBeHidden();
  await expect(oranges).toBeVisible();
  await search.fill('');
  await expect(apples).toBeVisible();

  await page.getByRole('button', { name: 'Add filter' }).click();
  await page.getByRole('button', { name: 'Priority' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'High' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(oranges).toBeHidden();
  await expect(apples).toBeVisible();
});

test('treats markup in a title as text', async ({
  page,
  context,
  workspace,
}) => {
  const title = '<img src=x onerror=alert(1)> & "quotes"';
  const issue = await createIssue(context.request, workspace, title, {
    description: '<p onclick="alert(1)">safe</p><script>alert(1)</script>',
  });
  let alerted = false;
  page.on('dialog', (dialog) => {
    alerted = true;
    void dialog.dismiss();
  });

  await page.goto(workspace.teamUrl(`issues/${issue.id}`));

  await expect(page.getByRole('textbox', { name: 'Issue title' })).toHaveValue(
    title,
  );
  await expect(page.getByRole('textbox', { name: 'Description' })).toHaveText(
    'safe',
  );
  expect(alerted).toBe(false);
});

test('adds, replies to, edits and deletes comments', async ({
  page,
  context,
  workspace,
}) => {
  const issue = await createIssue(context.request, workspace, 'Discuss');
  await page.goto(workspace.teamUrl(`issues/${issue.id}`));

  const composer = page
    .locator('vel-comment-composer [contenteditable=true]')
    .first();
  await composer.fill('First thought');
  await page.getByRole('button', { name: 'Post' }).click();
  const comment = page.locator('vel-comment-item').first();
  await expect(comment).toContainText('First thought');
  await expect(composer).toHaveText('');

  await comment.getByRole('button', { name: 'Edit' }).click();
  await comment.locator('[contenteditable=true]').fill('Second thought');
  await comment.getByRole('button', { name: 'Save' }).click();
  await expect(comment).toContainText('Second thought');

  await comment.getByRole('button', { name: 'Reply' }).click();
  const reply = page.locator('vel-comment-composer').filter({
    has: page.getByRole('button', { name: 'Cancel' }),
  });
  await reply.locator('[contenteditable=true]').fill('A reply');
  await reply.getByRole('button', { name: 'Reply' }).click();
  await expect(page.getByText('A reply')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Second thought')).toBeVisible();
  await expect(page.getByText('A reply')).toBeVisible();

  await page
    .locator('vel-comment-item')
    .first()
    .getByRole('button', { name: 'Delete' })
    .first()
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByText('Second thought')).toBeHidden();
});

test('attaches a file and removes it', async ({ page, context, workspace }) => {
  const issue = await createIssue(context.request, workspace, 'With files');
  await page.goto(workspace.teamUrl(`issues/${issue.id}`));

  const attachments = page.locator('vel-attachments');
  const chooser = page.waitForEvent('filechooser');
  await attachments.getByRole('button', { name: 'Attach files' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  });
  await expect(
    attachments.getByRole('link', { name: /notes\.txt/ }),
  ).toBeVisible();
  await expect(
    attachments.getByRole('button', { name: 'Cancel notes.txt' }),
  ).toBeHidden();

  await page.reload();
  const link = attachments.getByRole('link', { name: /notes\.txt/ }).first();
  await expect(link).toBeVisible();
  const file = await context.request.get(
    (await link.getAttribute('href')) ?? '',
  );
  expect(await file.text()).toBe('hello');

  await attachments.getByRole('button', { name: /remove|delete/i }).click();
  const confirm = page.getByRole('alertdialog');
  if (await confirm.isVisible()) {
    await confirm.getByRole('button', { name: /delete|remove/i }).click();
  }
  await expect(attachments.getByText('notes.txt')).toBeHidden();
});

test('adds a sub-issue and a blocker', async ({ page, context, workspace }) => {
  const parent = await createIssue(context.request, workspace, 'Parent');
  await createIssue(context.request, workspace, 'Blocker');
  await page.goto(workspace.teamUrl(`issues/${parent.id}`));

  await page.getByRole('button', { name: 'Add sub-issue' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Child');
  await dialog.locator('vel-editor [contenteditable=true]').fill('Small part');
  await dialog.getByRole('button', { name: 'Create sub-issue' }).click();
  await expect(page.getByRole('link', { name: /Child/ })).toBeVisible();

  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Blocked by' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Blocker/ })
    .click();
  await page.keyboard.press('Escape');
  await expect(
    page.locator('vel-issue-relations').getByRole('link', { name: /Blocker/ }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByRole('link', { name: /Child/ })).toBeVisible();
  await expect(
    page.locator('vel-issue-relations').getByRole('link', { name: /Blocker/ }),
  ).toBeVisible();
});

test('deletes an issue', async ({ page, context, workspace }) => {
  const issue = await createIssue(context.request, workspace, 'Temporary');
  await page.goto(workspace.teamUrl(`issues/${issue.id}`));

  await page.getByRole('button', { name: 'Delete issue' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /delete/i })
    .click();

  await expect(page).toHaveURL(/\/issues(\?|$)/);
  await expect(page.getByRole('link', { name: 'Temporary' })).toBeHidden();
});

test.describe('east of UTC', () => {
  test.use({ timezoneId: 'Pacific/Auckland' });

  test('keeps a date on the day it was picked', async ({
    page,
    context,
    workspace,
  }) => {
    const issue = await createIssue(context.request, workspace, 'Dated', {
      startDate: '2026-12-10',
      dueDate: '2026-12-22',
    });
    await page.goto(workspace.teamUrl(`issues/${issue.id}`));
    const due = page.getByRole('button', { name: 'Due date' });
    await expect(due).toContainText('Dec 22');

    await due.click();
    await page.getByRole('gridcell', { name: '24', exact: true }).click();

    await expect(due).toContainText('Dec 24');
    await expect
      .poll(() =>
        call(
          context.request,
          'GET',
          `/api/workspaces/${workspace.id}/issues/${issue.id}`,
        ),
      )
      .toMatchObject({ dueDate: expect.stringContaining('2026-12-24') });
  });
});
