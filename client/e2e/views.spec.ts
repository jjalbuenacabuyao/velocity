import { call, createIssue, expect, test } from './support';

test('drags a card to another board column', async ({
  page,
  context,
  workspace,
}) => {
  const issue = await createIssue(context.request, workspace, 'Drag me');
  await page.goto(workspace.teamUrl('issues'));
  await page.getByRole('button', { name: 'Board view' }).click();

  const card = page.getByText('Drag me');
  const target = page.getByText('In Progress', { exact: true });
  await expect(card).toBeVisible();
  const from = (await card.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + 5);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, from.y + 20, { steps: 5 });
  await page.mouse.move(to.x + 40, to.y + 80, { steps: 20 });
  await page.mouse.up();

  await expect
    .poll(() =>
      call(
        context.request,
        'GET',
        `/api/workspaces/${workspace.id}/issues/${issue.id}`,
      ),
    )
    .toMatchObject({ statusId: workspace.status['In Progress'] });
});

test('shows the same issue in the table and the Gantt chart', async ({
  page,
  context,
  workspace,
}) => {
  await createIssue(context.request, workspace, 'Everywhere', {
    startDate: '2026-12-18',
    dueDate: '2026-12-22',
  });
  await page.goto(workspace.teamUrl('issues'));

  await page.getByRole('button', { name: 'Table view' }).click();
  await expect(
    page.getByRole('columnheader', { name: 'Due date' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Everywhere' })).toBeVisible();

  await page.getByRole('button', { name: 'Gantt view' }).click();
  await expect(
    page.getByRole('link', { name: /Open issue DEV-1/ }),
  ).toBeAttached();
  for (const zoom of ['Day', 'Month', 'Week']) {
    await page.getByRole('button', { name: zoom, exact: true }).click();
    await expect(page.getByText('Everywhere')).toBeVisible();
  }
});

test('remembers the chosen view after a reload', async ({
  page,
  workspace,
}) => {
  await page.goto(workspace.teamUrl('issues'));
  await page.getByRole('button', { name: 'Table view' }).click();
  await expect(page).toHaveURL(/view=table/);

  await page.goto(workspace.teamUrl('issues'));

  await expect(
    page.getByRole('button', { name: 'Table view' }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('regroups the list by priority', async ({ page, context, workspace }) => {
  await createIssue(context.request, workspace, 'Grouped', {
    priorityLevelId: workspace.priority['High'],
  });
  await page.goto(workspace.teamUrl('issues'));

  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('dialog').getByRole('combobox').first().click();
  await page.getByRole('option', { name: 'Priority' }).click();
  await expect(page.getByRole('option')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await expect(
    page.getByRole('heading', { name: 'High 1', level: 3 }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'High 1', level: 3 }),
  ).toBeVisible();
});

test('hides a list field', async ({ page, context, workspace }) => {
  await createIssue(context.request, workspace, 'Fields');
  await page.goto(workspace.teamUrl('issues'));
  const due = page.getByRole('button', { name: 'Due date' });
  await expect(due).toBeVisible();

  await page.getByRole('button', { name: 'View options' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Hide field' })
    .nth(4)
    .click();
  await page.keyboard.press('Escape');

  await expect(due).toBeHidden();
});

test('saves a filtered view and opens it again', async ({
  page,
  context,
  workspace,
}) => {
  await createIssue(context.request, workspace, 'Urgent one', {
    priorityLevelId: workspace.priority['Immediate'],
  });
  await createIssue(context.request, workspace, 'Calm one');
  await page.goto(workspace.teamUrl('issues'));
  const calm = page.getByRole('link', { name: 'Calm one' });

  await page.getByRole('button', { name: 'Add filter' }).click();
  await page.getByRole('button', { name: 'Priority' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Immediate' })
    .click();
  await page.keyboard.press('Escape');
  await expect(calm).toBeHidden();

  await page.getByRole('button', { name: 'Save current view' }).click();
  const dialog = page.getByRole('dialog', { name: 'Save view' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Fires');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'All issues' }).click();
  await expect(calm).toBeVisible();
  await page.getByRole('button', { name: 'Fires', exact: true }).click();
  await expect(calm).toBeHidden();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Urgent one' })).toBeVisible();
  await expect(calm).toBeHidden();
});

test('loads more issues as the list scrolls', async ({
  page,
  context,
  workspace,
}) => {
  test.setTimeout(60_000);
  for (let n = 1; n <= 60; n++) {
    await createIssue(context.request, workspace, `Bulk ${n}.`);
  }
  await page.goto(workspace.teamUrl('issues'));
  await expect(page.getByRole('heading', { name: /Backlog 60/ })).toBeVisible();

  const last = page.getByRole('link', { name: 'Bulk 60.' });
  await expect
    .poll(async () => {
      await page.mouse.move(700, 400);
      await page.mouse.wheel(0, 2000);
      return last.isVisible();
    })
    .toBe(true);
});
