import { expect, mailLink, newAccount, password, test } from './support';

test('keeps the chosen theme after a reload', async ({ page, workspace }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(workspace.url('my-issues'));
  const root = page.locator('html');
  await expect(root).not.toHaveClass(/\bdark\b/);

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(root).toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(root).toHaveClass(/\bdark\b/);
});

test('changes the email address from the mailed link', async ({
  page,
  workspace,
  user,
}) => {
  const next = newAccount().email;
  await page.goto(workspace.url('my-issues'));
  await page.getByRole('button', { name: new RegExp(user.email) }).click();
  await page.getByRole('menuitem', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Change email' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'New email' }).fill(next);
  await dialog.getByLabel('Current password').fill(password);
  await dialog.getByRole('button', { name: 'Send link' }).click();
  await expect(dialog.getByText(next)).toBeVisible();

  await page.goto(await mailLink(next, 'confirm-email'));
  await page.getByRole('button', { name: 'Confirm new email' }).click();
  await expect(page.getByText(`Your email is now ${next}`)).toBeVisible();

  await page.goto(workspace.url('my-issues'));
  await expect(
    page.getByRole('button', { name: new RegExp(next) }),
  ).toBeVisible();
});

test('deletes the account', async ({ page, workspace, user }) => {
  await page.goto(workspace.url('my-issues'));
  await page.getByRole('button', { name: new RegExp(user.email) }).click();
  await page.getByRole('menuitem', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Delete account' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('textbox').fill('delete');
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(page).toHaveURL(/\/(login|signup)$/);

  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText(/credentials|incorrect|invalid/i)).toBeVisible();
});

test('changes the profile picture', async ({ page, workspace, user }) => {
  await page.goto(workspace.url('my-issues'));
  await page.getByRole('button', { name: new RegExp(user.email) }).click();
  await page.getByRole('menuitem', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Change photo' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'me.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpa3QAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await dialog.getByRole('button', { name: /save|upload|update/i }).click();
  await expect(dialog).toBeHidden();

  await expect(
    page.getByRole('button', { name: new RegExp(user.email) }).locator('img'),
  ).toBeVisible();
});
