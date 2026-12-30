import {
  call,
  createIssue,
  expect,
  inviteToTeam,
  mailLink,
  newAccount,
  newerMailLink,
  password,
  test,
} from './support';

test('invites someone by email who then joins', async ({
  page,
  browser,
  workspace,
}) => {
  const guest = newAccount('Linus', 'Guest');
  await page.goto(workspace.url('members'));
  await page.getByRole('button', { name: 'Invite' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite by email' });
  await dialog.getByRole('textbox', { name: 'Email' }).fill(guest.email);
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(guest.email, { exact: true })).toBeVisible();

  const theirs = await browser.newContext();
  const visit = await theirs.newPage();
  await visit.goto(await mailLink(guest.email, 'invitations'));
  await visit.getByRole('link', { name: 'Create account' }).click();
  await visit.getByLabel('First name').fill(guest.firstName);
  await visit.getByLabel('Last name').fill(guest.lastName);
  const email = visit.getByLabel('Email');
  if ((await email.inputValue()) === '') await email.fill(guest.email);
  await visit
    .getByRole('textbox', { name: 'Password', exact: true })
    .fill(password);
  await visit.getByRole('textbox', { name: 'Confirm password' }).fill(password);
  await visit.getByRole('button', { name: 'Create account' }).click();
  await expect(visit).toHaveURL(new RegExp(`/workspaces/${workspace.id}`));
  await theirs.close();

  await page.reload();
  await expect(
    page.getByRole('row', { name: new RegExp(guest.email) }),
  ).toContainText(`${guest.firstName} ${guest.lastName}`);
});

test('changes a member’s role, then removes them', async ({
  page,
  workspace,
  member,
}) => {
  const name = `${member.account.firstName} ${member.account.lastName}`;
  await page.goto(workspace.url('members'));

  const role = page.getByRole('combobox', { name: `Role for ${name}` });
  await role.click();
  await page.getByRole('option', { name: 'admin' }).click();
  await expect(role).toHaveText(/^admin$/i, { useInnerText: true });
  await page.reload();
  await expect(role).toHaveText(/^admin$/i, { useInnerText: true });

  const row = page.getByRole('row', { name: new RegExp(member.account.email) });
  await row.getByRole('button', { name: /remove/i }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /remove/i })
    .click();
  await expect(row).toBeHidden();
});

test('invites a workspace member to the team and removes them', async ({
  page,
  workspace,
  member,
}) => {
  const { email } = member.account;
  const earlier = await mailLink(email, 'invitations');
  await page.goto(workspace.teamUrl('members'));

  await page.getByRole('button', { name: 'Invite' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite by email' });
  await dialog.getByRole('textbox', { name: 'Email' }).fill(email);
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  await expect(dialog).toBeHidden();

  await member.page.goto(await newerMailLink(email, 'invitations', earlier));
  await member.page.getByRole('button', { name: /accept|join/i }).click();
  await expect(member.page).toHaveURL(new RegExp(workspace.team.id));

  await page.reload();
  const row = page.getByRole('row', { name: new RegExp(member.account.email) });
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: /remove/i }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /remove/i })
    .click();
  await expect(row).toBeHidden();
});

test('renames a team from its overview', async ({ page, workspace }) => {
  await page.goto(workspace.teamUrl());
  const name = page.getByRole('textbox', { name: 'Team name' });
  await expect(name).toHaveValue('Development');
  await name.fill('Platform');
  await name.press('Tab');

  await expect(
    page.getByRole('button', { name: 'Platform', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue('Platform');
});

test('creates a team and deletes it', async ({ page, workspace }) => {
  await page.goto(workspace.url('teams'));
  await page.getByRole('button', { name: 'New team' }).click();
  const dialog = page.getByRole('dialog', { name: 'New team' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Design');
  await dialog.getByRole('textbox', { name: 'Code' }).fill('DSN');
  await dialog.locator('vel-editor [contenteditable=true]').fill('Draws');
  await dialog.getByRole('button', { name: 'Create team' }).click();
  await expect(dialog).toBeHidden();

  await page.goto(workspace.url('teams'));
  const row = page.getByRole('row', { name: /Design/ });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Delete team' }).click();
  const confirm = page.getByRole('alertdialog');
  const typed = confirm.getByRole('textbox');
  if (await typed.count()) await typed.fill('Design');
  await confirm.getByRole('button', { name: /delete/i }).click();
  await expect(row).toBeHidden();
});

test('keeps a member out of what isn’t theirs', async ({
  context,
  workspace,
  member,
}) => {
  const issue = await createIssue(context.request, workspace, 'Team secret');

  await member.page.goto(workspace.url('settings'));
  await expect(member.page).toHaveURL(/\/my-issues/);
  await expect(
    member.page.getByRole('link', { name: 'Settings', exact: true }),
  ).toBeHidden();

  await member.page.goto(workspace.teamUrl(`issues/${issue.id}`));
  await expect(
    member.page.getByText('We couldn’t find that team'),
  ).toBeVisible();
  await expect(
    member.page.getByRole('textbox', { name: 'Issue title' }),
  ).toBeHidden();
});

test('explains an issue that doesn’t exist', async ({ page, workspace }) => {
  await page.goto(
    workspace.teamUrl('issues/00000000-0000-7000-8000-000000000000'),
  );

  await expect(page.locator('main')).toContainText(
    /not found|couldn.t|doesn.t exist|unavailable/i,
  );
});

test.describe('live updates', () => {
  test.beforeEach(async ({ context, workspace, member }) => {
    const link = await inviteToTeam(
      context.request,
      member.account.email,
      workspace,
    );
    await call(member.context.request, 'POST', `/api${link}/accept`);
  });

  const subscribed = (page: import('@playwright/test').Page) =>
    page.waitForResponse(/broadcasting\/auth/);

  test('shows a teammate’s edits and comments without a reload', async ({
    page,
    context,
    workspace,
    member,
  }) => {
    const issue = await createIssue(context.request, workspace, 'Shared');
    const listening = subscribed(member.page);
    await member.page.goto(workspace.teamUrl(`issues/${issue.id}`));
    await listening;

    await page.goto(workspace.teamUrl(`issues/${issue.id}`));
    const title = page.getByRole('textbox', { name: 'Issue title' });
    await title.fill('Renamed live');
    await title.press('Enter');
    await expect(
      member.page.getByRole('textbox', { name: 'Issue title' }),
    ).toHaveValue('Renamed live');

    await page
      .locator('vel-comment-composer [contenteditable=true]')
      .first()
      .fill('Can you see this?');
    await page.getByRole('button', { name: 'Post' }).click();
    await expect(member.page.getByText('Can you see this?')).toBeVisible();
  });

  test('notifies the person an issue is assigned to', async ({
    context,
    workspace,
    member,
  }) => {
    const listening = subscribed(member.page);
    await member.page.goto(workspace.url('my-issues'));
    await listening;

    await createIssue(context.request, workspace, 'For you', {
      assigneeId: member.account.id,
    });

    await expect(
      member.page.getByRole('link', { name: 'For you' }),
    ).toBeVisible();
    await member.page.getByRole('button', { name: /Notifications/ }).click();
    await expect(member.page.getByRole('dialog')).toContainText(
      'DEV-1 was assigned to you',
    );
  });
});
