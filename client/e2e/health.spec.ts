/**
 * Checks that hold for every page. Errors in the console or from the server
 * fail any test (see support.ts), so visiting a page already checks for those.
 */
import AxeBuilder from '@axe-core/playwright';
import { seedEveryPage } from './pages';
import { expect, test } from './support';

for (const [device, viewport] of [
  ['a desktop', { width: 1280, height: 720 }],
  ['a phone', { width: 390, height: 844 }],
] as const) {
  test(`opens every page on ${device} without scrolling sideways`, async ({
    page,
    context,
    workspace,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(viewport);
    const pages = await seedEveryPage(context.request, workspace);

    for (const [name, url] of Object.entries(pages)) {
      await test.step(name, async () => {
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('h1').first()).toBeAttached();
        const sideways = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        expect
          .soft(sideways, `${name} scrolls sideways`)
          .toBeLessThanOrEqual(0);
      });
    }
  });
}

test('has no accessibility violations', async ({
  page,
  context,
  workspace,
}) => {
  test.setTimeout(90_000);
  const pages = await seedEveryPage(context.request, workspace);

  for (const [name, url] of Object.entries(pages)) {
    await test.step(name, async () => {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect
        .soft(
          violations.map((v) => `${v.id}: ${v.help}`),
          name,
        )
        .toEqual([]);
    });
  }
});

// The announcer's text once showed below the app and added a scrollbar.
test('announces a new page without showing it', async ({ page, workspace }) => {
  await page.goto(workspace.url('my-issues'));
  await expect(page.getByRole('heading', { name: 'My Issues' })).toBeAttached();
  await page
    .getByRole('link', { name: 'Members', exact: true })
    .first()
    .click();

  const announcer = page.locator('.cdk-live-announcer-element');
  await expect(announcer).toHaveText('Members');
  await expect(announcer).toHaveCSS('position', 'absolute');
  await expect(announcer).toHaveCSS('width', '1px');
});
