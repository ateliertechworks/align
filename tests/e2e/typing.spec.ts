import { expect, test, type Page } from '@playwright/test';

const caret = (page: Page, sel: string) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).caretColor);

test('Enter sends, and the text cursor shows in text boxes only', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'this test sets every width itself');
  await page.goto('/sign-in');
  expect(await caret(page, 'h1, h2')).toBe('rgba(0, 0, 0, 0)');
  expect(await caret(page, 'input[name=email]')).not.toBe('rgba(0, 0, 0, 0)');

  // The client sends a comment with Enter. Shift + Enter makes a new line.
  await page.getByRole('button', { name: 'Continue as demo client' }).click();
  const box = page.getByLabel('What should change?'), text = `Enter test ${Date.now()}`;
  await box.press('Enter');
  await expect(page.locator('.toasts .e')).toHaveCount(0);
  await box.pressSequentially(text);
  await box.press('Shift+Enter');
  await box.pressSequentially('second line');
  await expect(box).toHaveValue(`${text}\nsecond line`);
  await box.press('Enter');
  await expect(page.getByTestId('feedback').filter({ hasText: text })).toHaveCount(1);
  await expect(box).toHaveValue('');

  // The client's project list: what to do is said on every card, and it fits every width.
  await page.goto('/client/projects');
  await expect(page.getByRole('link', { name: 'Check changes: Bakery loyalty card' })).toBeVisible();
  await expect(page.locator('article').last()).toContainText('You approved this project');
  for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `client projects at ${width}`).toBeLessThanOrEqual(0);
    if (process.env.SHOTS_DIR) { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.SHOTS_DIR}/cprojects-${width}.png`, fullPage: true }); }
  }
  await page.getByRole('link', { name: 'Check changes: Bakery loyalty card' }).click();
  await expect(page.getByTestId('change-decision').first()).toBeVisible();

  // The developer's project pages fit on small phones too.
  await page.context().clearCookies();
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Continue as demo developer' }).click();
  await expect(page).toHaveURL(/analyzer/);
  for (const part of ['analyzer', 'review']) for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/projects/demo-project/${part}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${part} at ${width}`).toBeLessThanOrEqual(0);
    if (process.env.SHOTS_DIR && width < 400) await page.screenshot({ path: `${process.env.SHOTS_DIR}/tabs-${part}-${width}.png` });
  }
});
