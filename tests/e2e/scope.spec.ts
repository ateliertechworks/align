import { expect, test, type Page } from '@playwright/test';

/** Scope Guard in the browser: the client signs the brief, a new request is flagged, the developer declines it with a reason. */
async function signIn(page: Page, who: 'client' | 'developer') {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: `Continue as demo ${who}` }).click();
  await expect(page).toHaveURL(who === 'client' ? /\/client\/projects\/demo-project/ : /\/projects\/demo-project/);
}

test('client signs the brief, a new request waits for the developer’s decision', async ({ browser }) => {
  test.skip(test.info().project.name !== 'desktop', 'one size is enough for this flow');
  const c = await (await browser.newContext()).newPage();
  await signIn(c, 'client');
  const brief = c.locator('details', { hasText: 'Project brief' });
  await brief.locator('summary').click();
  await expect(brief.getByText('Not signed yet')).toBeVisible();
  await brief.getByRole('button', { name: 'Sign the brief' }).click();
  await c.getByRole('dialog').getByRole('button', { name: 'Yes, sign' }).click();
  await expect(c.locator('.toasts').getByText('Brief signed')).toBeVisible();
  await expect(brief.getByText('Signed · version 1')).toBeVisible();

  const text = `We also need a login area for members ${Date.now()}.`;
  await c.getByLabel('What should change?').fill(text);
  await c.getByRole('button', { name: 'Send feedback' }).click();
  await expect(c.locator('.toasts').getByText(/It is a new request, not in the signed brief/)).toBeVisible();
  const mine = c.getByTestId('feedback').filter({ hasText: text });
  await expect(mine.getByTestId('scope')).toHaveText('New request');
  await expect(mine).toContainText('Your developer will accept or decline it');

  const d = await (await browser.newContext()).newPage();
  await signIn(d, 'developer');
  await d.goto('/projects/demo-project/review');
  await expect(d.getByTestId('baseline')).toContainText('signed by Demo Client');
  const item = d.getByTestId('feedback').filter({ hasText: text });
  await expect(item.getByTestId('scope')).toHaveText('New request');
  await expect(item.getByRole('combobox').locator('option[value="IN_PROGRESS"]')).toBeDisabled();
  await item.getByLabel('Reason for the client').fill('Not in the signed brief: 2 extra days.');
  await item.getByRole('button', { name: 'Decline' }).click();
  await expect(item.getByTestId('decision')).toContainText('Declined by Demo Developer');

  await c.reload();
  await expect(c.getByTestId('feedback').filter({ hasText: text }).getByTestId('decision')).toContainText('Declined by your developer');
  await expect(c.getByTestId('feedback').filter({ hasText: text })).toContainText('Not in the signed brief: 2 extra days.');
});
