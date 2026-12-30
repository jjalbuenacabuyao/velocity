import {
  clearRateLimits,
  createWorkspace,
  expect,
  mailLink,
  newAccount,
  password,
  register,
  test,
  gotoSettled,
} from './support';

test('signs up, onboards and lands on the new team', async ({ page }) => {
  const account = newAccount('Grace', 'Hopper');
  clearRateLimits();

  await page.goto('/signup');
  await page.getByLabel('First name').fill(account.firstName);
  await page.getByLabel('Last name').fill(account.lastName);
  await page.getByLabel('Email').fill(account.email);
  await page
    .getByRole('textbox', { name: 'Password', exact: true })
    .fill(password);
  await page.getByRole('textbox', { name: 'Confirm password' }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/onboarding/);
  await page.locator('#workspaceName').fill('Compilers');
  await page.locator('#workspaceDescription').fill('COBOL and friends');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('#teamName').fill('Language');
  await page.locator('#teamCode').fill('LAN');
  await page.locator('vel-editor [contenteditable=true]').fill('Parsers');
  await page.getByRole('button', { name: 'Finish setup' }).click();

  await expect(page).toHaveURL(/\/teams\/[^/]+\/issues(\?|$)/);
  await expect(page).toHaveTitle('LAN | Issues');
});

test('rejects a sign-up with an email that is taken', async ({
  page,
  request,
}) => {
  const taken = await register(request);

  await page.goto('/signup');
  await page.getByLabel('First name').fill('Some');
  await page.getByLabel('Last name').fill('One');
  await page.getByLabel('Email').fill(taken.email);
  await page
    .getByRole('textbox', { name: 'Password', exact: true })
    .fill(password);
  await page.getByRole('textbox', { name: 'Confirm password' }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByText(/already been taken/i)).toBeVisible();
  await expect(page).toHaveURL(/\/signup/);
});

test('rejects a wrong password, then logs in and out', async ({
  page,
  request,
}) => {
  const account = await register(request);
  await createWorkspace(request);

  await page.goto('/login');
  await page.getByLabel('Email').fill(account.email);
  await page.getByRole('textbox', { name: 'Password' }).fill('not-my-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText(/credentials|incorrect|invalid/i)).toBeVisible();

  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/my-issues/);

  await page.getByRole('button', { name: new RegExp(account.email) }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/login\?returnUrl=/);
});

test('keeps signed-out visitors out of a workspace', async ({
  page,
  request,
}) => {
  await register(request);
  const workspace = await createWorkspace(request);

  await page.goto(workspace.teamUrl('issues'));

  await expect(page).toHaveURL(/\/login\?returnUrl=/);
});

test('keeps signed-in users off the sign-in pages', async ({
  page,
  workspace,
}) => {
  for (const path of ['/login', '/signup', '/forgot-password']) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/workspaces/${workspace.id}`));
  }
});

test('returns to login when the session ends', async ({
  page,
  context,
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
});

test('resets a forgotten password from the mailed link', async ({
  page,
  request,
}) => {
  const account = await register(request);
  await createWorkspace(request);
  const next = 'e2e-Changed-456!';

  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(account.email);
  await page.getByRole('button', { name: 'Send reset link' }).click();

  await page.goto(await mailLink(account.email, 'reset-password'));
  await page
    .getByRole('textbox', { name: 'New password', exact: true })
    .fill(next);
  await page.getByRole('textbox', { name: /confirm/i }).fill(next);
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(page).toHaveURL(/\/(login|workspaces)/);

  if (/login/.test(page.url())) {
    await page.getByLabel('Email').fill(account.email);
    await page.getByRole('textbox', { name: 'Password' }).fill(next);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/my-issues/);
  }
});

test('explains a dead reset link and a dead invitation', async ({ page }) => {
  await page.goto('/reset-password/nonsense');
  await expect(
    page.getByText('expired or has already been used'),
  ).toBeVisible();

  await page.goto('/invitations/nonsense');
  await expect(page.getByText('no longer valid')).toBeVisible();
});

test('shows a not-found page for an unknown address', async ({ page }) => {
  await page.goto('/nope/nothing');

  await expect(
    page.getByRole('heading', { name: 'We couldn’t find that page' }),
  ).toBeVisible();
  await expect(page).toHaveTitle('Page not found');
});
