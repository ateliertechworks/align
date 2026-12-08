import { expect, test, type Page } from '@playwright/test';

const SHOTS = process.env.SHOTS_DIR;
async function look(page: Page, name: string) {
  const [content, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(content, `horizontal overflow on ${name}`).toBeLessThanOrEqual(width!);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-${name}.png`, fullPage: true });
}

test('from a message on the start page to a marked prototype', async ({ page, browser, contextOptions }, info) => {
  const errors: string[] = [], run = `${info.project.name}-${Date.now()}`, client = `kim-${run}@test.dev`;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.marker-back mark.warn').first()).toBeAttached();
  await look(page, 'landing');
  await page.getByLabel('Paste a client message').fill('Build a modern website quickly. It needs a menu page and a contact form. No blog.');
  await expect(page.locator('.marker-back mark.warn')).toHaveText(['modern', 'quickly']);
  await page.getByRole('button', { name: 'Turn this into a brief' }).click();
  await page.getByLabel('Name').fill('Ari Dev');
  await page.getByLabel('Email').fill(`ari-${run}@test.dev`);
  await page.getByLabel('Password').fill('password1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'Continue with it' }).click();
  await page.getByLabel('Title *').fill('Corner Café');
  await page.getByLabel('Client name *').fill('Kim');
  await page.getByLabel('Client email *').fill(client);
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByLabel('Original client request', { exact: true })).toHaveValue(/^Build a modern/);
  await page.getByRole('button', { name: 'Analyse request' }).click();
  await expect(page.locator('.source-text mark').first()).toBeVisible();
  await look(page, 'analyzed');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  expect((await download).suggestedFilename()).toBe('Corner-Café-brief.md');

  await page.getByText('Warm', { exact: true }).click();
  await page.getByRole('button', { name: 'Create prototype' }).click();
  await expect(page).toHaveURL(/review/);
  const site = page.frameLocator('iframe');
  await expect(site.getByRole('heading', { name: 'Corner Café' })).toBeVisible();
  await expect(site.getByRole('navigation').getByRole('link')).toHaveText(['Home', 'Menu', 'Contact']);
  await expect(page.getByText('On screen', { exact: true })).toBeVisible();
  await look(page, 'prototype');

  await page.getByRole('button', { name: 'Invite client' }).click();
  const link = await page.getByLabel('Invite link').inputValue();
  const c = await (await browser.newContext(contextOptions)).newPage();
  c.on('pageerror', (e) => errors.push(e.message));
  await c.goto(link);
  await c.getByRole('link', { name: 'Create account' }).click();
  await c.getByLabel('Name').fill('Kim');
  await c.getByLabel('Email').fill(client);
  await c.getByLabel('Password').fill('password1');
  await c.getByRole('button', { name: 'Create account' }).click();
  await c.getByRole('button', { name: 'Accept invitation' }).click();
  await c.frameLocator('iframe').getByRole('navigation').getByRole('link', { name: 'Menu' }).click();
  await expect(c.getByLabel('Page', { exact: true })).toHaveValue(/\/menu$/);
  await c.getByRole('button', { name: 'Mark a change on this page' }).click();
  // A real photo, taken by the server's own Chrome.
  const photo = c.getByTestId('photo').locator('img');
  await expect(photo).toBeVisible({ timeout: 60_000 });
  await photo.click({ position: { x: 120, y: 120 } });
  await look(c, 'prototype-marking');
  await c.getByRole('button', { name: 'Done' }).click();
  await c.getByLabel('What should change?').fill('Bigger title');
  await c.getByRole('button', { name: 'Send feedback' }).click();
  await expect(c.getByTestId('feedback')).toContainText('Bigger title');

  // Archiving closes the public prototype address too.
  const src = (await page.locator('iframe').getAttribute('src'))!;
  expect((await page.request.get(src)).status()).toBe(200);
  await page.goto('/projects');
  await page.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByText('Project archived')).toBeVisible();
  expect((await page.request.get(src)).status()).toBe(404);
  expect(errors).toEqual([]);
});

test('installable, and the instant check works offline', async ({ page, context }) => {
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  for (const i of [...manifest.icons, ...manifest.screenshots]) expect((await page.request.get(i.src)).status(), i.src).toBe(200);
  await page.goto('/try');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(async () => !!(await caches.match('/try')))).toBe(true);
  await page.reload();
  await context.setOffline(true);
  await page.goto('/sign-in');
  await expect(page).toHaveURL(/\/try$/);
  // Some Chrome versions still report navigator.onLine = true in simulated offline mode, so the browser's own event is played here.
  await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }); dispatchEvent(new Event('offline')); });
  await expect(page.getByText(/You are offline/)).toBeVisible();
  await page.getByLabel('Paste a client message').fill('We need a nice shop');
  await expect(page.locator('.marker-back mark.warn')).toHaveText('nice');
  // Text shared from another app is picked up and taken out of the address.
  await page.goto('/try?text=Make%20it%20modern%20please');
  await expect(page.getByLabel('Paste a client message')).toHaveValue('Make it modern please');
  await expect(page).toHaveURL(/\/try$/);
  // Nothing private is stored.
  const stored = await page.evaluate(async () => {
    const all = await Promise.all((await caches.keys()).map(async (k) => (await caches.open(k)).keys()));
    return all.flat().map((r) => new URL(r.url).pathname);
  });
  expect(stored.filter((p) => !/^\/(_next\/static\/|icons\/|try$)/.test(p))).toEqual([]);
  await context.setOffline(false);
});
