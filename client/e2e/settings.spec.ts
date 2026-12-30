import { createIssue, expect, test } from './support';

for (const { button, value, field } of [
  { button: 'New Backlog status', value: 'Icebox', field: 'Status' },
  { button: 'New priority', value: 'Whenever', field: 'Priority level' },
]) {
  test(`offers a new ${field.toLowerCase()} on issues`, async ({
    page,
    context,
    workspace,
  }) => {
    const issue = await createIssue(context.request, workspace, 'Pick');
    await page.goto(workspace.url('settings'));
    await page.getByRole('button', { name: button }).click();
    const popover = page.getByRole('dialog');
    await popover.getByRole('textbox', { name: 'Name' }).fill(value);
    await popover.getByRole('button', { name: 'Create' }).click();
    await expect(
      page.getByRole('listitem').filter({ hasText: value }),
    ).toBeVisible();

    await page.goto(workspace.teamUrl(`issues/${issue.id}`));
    await page.getByRole('combobox', { name: field }).click();
    await page.getByRole('option', { name: value }).click();
    await page.reload();
    await expect(page.getByRole('combobox', { name: field })).toContainText(
      value,
    );
  });
}

test('adds, renames and deletes a tag', async ({ page, workspace }) => {
  await page.goto(workspace.url('settings'));
  const row = (name: string) =>
    page.getByRole('listitem').filter({ hasText: name });

  await page.getByRole('button', { name: 'New tag' }).click();
  const popover = page.getByRole('dialog');
  await popover.getByRole('textbox', { name: 'Name' }).fill('Chore');
  await popover.getByRole('button', { name: 'Create' }).click();
  await expect(row('Chore')).toBeVisible();

  await row('Chore').hover();
  await row('Chore').getByRole('button', { name: 'Edit' }).click();
  await page
    .getByRole('dialog')
    .getByRole('textbox', { name: 'Name' })
    .fill('Debt');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /save|update/i })
    .click();
  await expect(row('Debt')).toBeVisible();

  await row('Debt').hover();
  await row('Debt').getByRole('button', { name: 'Delete' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /delete/i })
    .click();
  await expect(row('Debt')).toBeHidden();
});

test('deletes the workspace once its name is typed', async ({
  page,
  workspace,
}) => {
  await page.goto(workspace.url('settings'));
  await page.getByRole('button', { name: 'Delete workspace' }).click();
  const dialog = page.getByRole('alertdialog');
  const confirm = dialog.getByRole('button', { name: 'Delete workspace' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('Acme');
  await confirm.click();

  await expect(page).toHaveURL(/\/onboarding/);
});
