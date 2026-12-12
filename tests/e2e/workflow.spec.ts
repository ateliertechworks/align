import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';

const SITE = 'https://client-site.test';
const SHOTS = process.env.SHOTS_DIR;

/** A stand-in for the client's deployed website, with the review script pasted in. */
async function fakeSite(ctx: BrowserContext, script: () => string) {
  await ctx.route(`${SITE}/**`, (r) => {
    const name = new URL(r.request().url()).pathname === '/menu' ? 'Menu' : 'Home';
    return r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0;font:20px sans-serif;background:oklch(0.97 0.03 80)">
      <h1 style="padding:40px">${name} page</h1><a href="/menu" style="display:block;padding:30px;font-size:40px">Go to menu</a>
      ${Array.from({ length: 12 }, (_, i) => `<section style="height:400px;padding:40px;background:hsl(${i * 30} 60% 90%)">Section ${i + 1}</section>`).join('')}${script()}</body>` });
  });
  // Chrome does not let a public website load files from localhost. A deployed app is public, so play that here.
  await ctx.route('**/review.js', (r) => r.fulfill({ path: 'public/review.js' }));
  // The server cannot reach the stand-in site, so its photo service is played by this browser.
  await ctx.route('**/api/photo', async (r) => {
    const { path, device } = r.request().postDataJSON() as { path: string; device: string };
    const p = await ctx.newPage();
    await p.setViewportSize({ width: device === 'MOBILE' ? 390 : 1280, height: 800 });
    await p.goto(SITE + path);
    const body = await p.screenshot({ type: 'jpeg', fullPage: true, scale: 'css' });
    await p.close();
    await r.fulfill({ contentType: 'image/jpeg', body });
  });
}
/** Scrolls the page photo, marks something on it and presses Done, with a finger or a mouse. */
async function markPhoto(page: Page, touch: boolean, scrollTo: number) {
  const photo = page.getByTestId('photo');
  await expect(photo.locator('img')).toBeVisible({ timeout: 60_000 });
  await photo.scrollIntoViewIfNeeded();
  await photo.evaluate((e, part) => { e.scrollTop = e.scrollHeight * part; }, scrollTo);
  const b = (await photo.boundingBox())!, done = page.getByRole('button', { name: 'Done' }), mark = page.getByTestId('draft-mark');
  await expect(done).toBeDisabled();
  if (touch) {
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await expect(mark).toBeVisible();
    const before = (await mark.boundingBox())!, g = (await page.getByTestId('grip').boundingBox())!;
    const cdp = await page.context().newCDPSession(page), [x, y] = [g.x + g.width / 2, g.y + g.height / 2];
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', d = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + d, y: y + d }] });
    await send('touchStart');
    await send('touchMove', 15);
    await send('touchMove', 30);
    await send('touchEnd');
    await expect.poll(async () => (await mark.boundingBox())!.width - before.width).toBeGreaterThan(20);
  } else {
    await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.5, { steps: 5 });
    await page.mouse.up();
    expect((await mark.boundingBox())!.width / b.width).toBeCloseTo(0.3, 1);
  }
}
/** The saved picture must be a real photo: many colours, not a white sheet with a circle. */
const colours = (img: Locator) => img.evaluate(async (i: HTMLImageElement) => {
  await i.decode();
  const c = Object.assign(document.createElement('canvas'), { width: 60, height: 60 }).getContext('2d')!;
  c.drawImage(i, 0, 0, 60, 60);
  const d = c.getImageData(0, 0, 60, 60).data, set = new Set<number>();
  for (let n = 0; n < d.length; n += 4) set.add((d[n]! >> 4) * 256 + (d[n + 1]! >> 4) * 16 + (d[n + 2]! >> 4));
  return set.size;
});
async function look(page: Page, name: string) {
  const [content, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(content, `horizontal overflow on ${name}`).toBeLessThanOrEqual(width!);
  await expect(page.locator('.toasts .e'), `error message on ${name}`).toHaveCount(0);
  if (SHOTS) {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-${name}.png`, fullPage: true });
  }
}
/** The before and after screens at every width they must fit. */
async function fits(page: Page, name: string) {
  const size = page.viewportSize()!;
  for (const width of [360, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: size.height });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `horizontal overflow on ${name} at ${width}`).toBeLessThanOrEqual(0);
    if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-${name}-${width}.png`, fullPage: true }); }
  }
  await page.setViewportSize(size);
}
async function signUp(page: Page, name: string, email: string) {
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('password1');
}

test('full workflow from sign-up to approval', async ({ page, browser, contextOptions }, info) => {
  const errors: string[] = [];
  const watch = (p: Page) => p.on('pageerror', (e) => errors.push(e.message));
  watch(page);
  const run = `${info.project.name}-${Date.now()}`, clientEmail = `cleo-${run}@test.dev`;
  const narrow = info.project.name !== 'desktop';
  let script = '';
  await fakeSite(page.context(), () => script);

  // 1. Sign up, dashboard with real counts
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/sign-in/);
  await look(page, 'sign-in');
  await page.getByRole('link', { name: /Create an account/ }).click();
  await signUp(page, 'Dana Dev', `dana-${run}@test.dev`);
  await look(page, 'sign-up');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back, Dana' })).toBeVisible();
  await expect(page.locator('.stat').first()).toContainText('0');
  await look(page, 'dashboard-empty');

  // 2. Create a project
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel('Title *').fill('Cake shop');
  await page.getByLabel('Client name *').fill('Cleo Client');
  await page.getByLabel('Client email *').fill(clientEmail);
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page).toHaveURL(/analyzer/);
  const base = page.url().replace(/\/analyzer$/, '');
  await look(page, 'analyzer-empty');

  // 3. Analyse
  await page.getByLabel('Original client request').fill('We need a modern website for our bakery. It should have a home page, a menu page and a contact page. Customers must be able to order cakes online with a payment system. Please finish ASAP.');
  await page.getByRole('button', { name: 'Analyse request' }).click();
  await page.getByText(/^Confirmed \(/).click();
  await expect(page.getByText('“menu page”')).toBeVisible();
  await expect(page.getByText(/^Awaiting clarification \(/)).toBeVisible();

  // 4. Edit, tick, leave and return
  await page.getByLabel('Deliverables').fill('Source code and a guide');
  await page.getByRole('button', { name: 'Save brief' }).click();
  await expect(page.getByText('Brief saved')).toBeVisible();
  await page.getByLabel(/^Done:/).first().check();
  await page.getByLabel('Question 1', { exact: true }).fill('Which sites do you like?');
  await expect(page.getByLabel('Draft message to the client')).toHaveValue(/1\. Which sites do you like\?/);
  if (narrow && info.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Menu' }).click();
    await look(page, 'drawer');
    await page.getByRole('link', { name: 'Clients' }).click();
  } else if (narrow) {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('link', { name: 'Clients' }).click();
  } else await page.getByRole('link', { name: 'Clients' }).click();
  await expect(page.getByText(clientEmail)).toBeVisible();
  await look(page, 'clients');
  await page.getByRole('link', { name: 'View projects' }).click();
  await expect(page.getByRole('heading', { name: 'My Projects' })).toBeVisible();
  await look(page, 'projects');
  await page.getByRole('link', { name: 'Open' }).click();
  await expect(page.getByLabel('Deliverables')).toHaveValue('Source code and a guide');
  await expect(page.getByLabel('Question 1', { exact: true })).toHaveValue('Which sites do you like?');
  await expect(page.getByLabel(/^Done:/).first()).toBeChecked();

  // 5. Copy the draft, answer it, update
  await page.getByRole('button', { name: 'Copy draft' }).click();
  const draft = await page.evaluate(() => navigator.clipboard.readText());
  await page.getByLabel('Client’s reply').fill(draft.replace('Answer: ', 'Answer: apple.com').replace(/(budget range[^\n]*\n\s*Answer: )/, '$1500 USD'));
  await page.getByRole('button', { name: 'Update analysis from reply' }).click();
  await expect(page.getByText(/3 item\(s\) resolved/)).toBeVisible(); // the date answers both “ASAP” and the missing deadline
  await expect(page.getByLabel('Constraints')).toHaveValue('Budget: 500 USD');
  await look(page, 'analyzer');

  // 6. Save a URL
  await page.getByRole('link', { name: 'Live Project Review' }).click();
  const url = page.getByLabel('Deployed website URL');
  await url.fill('http://localhost:3000');
  await page.getByRole('button', { name: 'Save URL' }).click();
  await expect(page.locator('.err')).toContainText('Enter a public http(s) address');
  await url.fill(SITE);
  await page.getByRole('button', { name: 'Save URL' }).click();
  await expect(page.frameLocator('iframe').getByText('Home page')).toBeVisible();

  // 7. The review script is optional and not installed yet
  await expect(page.getByText('Not added')).toBeVisible();

  // 8. Invite; the client joins and sees only this project
  await page.getByRole('button', { name: 'Invite client' }).click();
  const link = await page.getByLabel('Invite link').inputValue();
  const ctx = await browser.newContext(contextOptions);
  await fakeSite(ctx, () => '');
  const client = await ctx.newPage();
  watch(client);
  await client.goto(link);
  await expect(client.getByText('Cake shop')).toHaveCount(0);
  await look(client, 'invite');
  await client.getByRole('link', { name: 'Create account' }).click();
  await signUp(client, 'Cleo Client', clientEmail);
  await client.getByRole('button', { name: 'Create account' }).click();
  await client.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(client.getByRole('heading', { name: 'Cake shop' })).toBeVisible();

  // 9. Mark a change on another page, on a photo, without any script on the website
  const big = client.getByRole('button', { name: 'Mark a change on this page' });
  await look(client, 'client-start');
  await expect(big).toBeInViewport({ ratio: 1 }); // without scrolling
  const heights = await client.locator('.btn').evaluateAll((l) => l.map((b) => b.getBoundingClientRect().height));
  expect((await big.boundingBox())!.height).toBeGreaterThanOrEqual(Math.max(...heights) - 0.5); // the most prominent button
  await client.getByLabel('Page', { exact: true }).selectOption({ label: 'Other page…' });
  await client.getByLabel('Page address').fill('menu');
  await client.getByRole('button', { name: 'Go', exact: true }).click();
  await expect(client.frameLocator('iframe').getByText('Menu page')).toBeVisible();
  await big.click();
  await markPhoto(client, narrow, 0.5);
  await look(client, 'client-marking');
  await client.getByRole('button', { name: 'Done' }).click();
  await expect(client.getByText('This is what the developer will see')).toBeVisible();
  await client.getByLabel('What should change?').fill('Make this section blue');
  await look(client, 'client-marked');
  await client.getByRole('button', { name: 'Send feedback' }).click();
  await expect(client.getByTestId('feedback')).toContainText('Pending');

  // 10. Developer sees the real photo; tapping it opens that page
  await page.reload();
  const item = page.getByTestId('feedback');
  await expect(item).toContainText('Page: /menu');
  expect(await colours(item.locator('img'))).toBeGreaterThan(5);
  await item.getByRole('button', { name: /Enlarge/ }).click();
  await look(page, 'lightbox');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.frameLocator('iframe').getByText('Home page')).toBeAttached();
  await item.getByRole('button', { name: 'Go to change 1' }).click();
  await expect(page.frameLocator('iframe').getByText('Menu page')).toBeAttached();
  await expect(page.getByText(/about \d+% down the page/)).toBeVisible();
  await page.getByRole('button', { name: 'Photo', exact: true }).click();
  await expect(page.locator('.cover img')).toBeVisible();

  // With the one-line script, it also scrolls to the exact spot. From the dashboard as well.
  await page.getByText('Optional: jump to the exact spot').click();
  script = await page.getByLabel('Review script').inputValue();
  await page.goto('/dashboard');
  await look(page, 'dashboard-full');
  await page.getByRole('link', { name: /Go to this change/ }).click();
  await expect(page.frameLocator('iframe').getByText('Menu page')).toBeAttached();
  await expect(page.getByText('Connected ✓')).toBeVisible();
  const offCentre = () => page.evaluate(() => {
    const mid = (id: string) => { const r = document.querySelector(`[data-testid=${id}]`)!.getBoundingClientRect(); return r.top + r.height / 2; };
    return document.querySelector('[data-testid=mark]') ? Math.abs(mid('mark') - mid('overlay')) : 999;
  });
  await expect.poll(offCentre).toBeLessThan(5);
  await look(page, 'review');
  await item.getByLabel(/Status of/).selectOption('IN_PROGRESS');
  await expect(page.getByText('Status updated')).toBeVisible();
  await item.getByLabel('Your response').fill('Will do');
  // Enter sends. The reply then reads like a sent message, and Edit opens it again.
  await item.getByLabel('Your response').press('Enter');
  await expect(page.getByText('Response sent')).toBeVisible();
  await expect(item.getByTestId('sent-response')).toHaveText('You: Will do');
  await expect(item.getByLabel('Your response')).toHaveCount(0);
  await item.getByRole('button', { name: /^Edit response/ }).click();
  await item.getByLabel('Your response').press('Shift+Enter');
  await expect(item.getByLabel('Your response')).toHaveValue(/\n/);
  await item.getByRole('button', { name: 'Cancel' }).click();
  await expect(item.getByTestId('sent-response')).toHaveText('You: Will do');

  // 11-12. Ready, approve
  await expect(client.getByRole('button', { name: 'Confirm project' })).toBeDisabled();
  await page.getByRole('button', { name: 'Mark ready for approval' }).click();
  await page.getByRole('button', { name: 'Mark ready', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reopen review' })).toBeVisible();
  await client.reload();
  await expect(client.getByText('Will do')).toBeVisible();

  // Before and After Proof: ready, but locked until the marked change is accepted
  const confirm = client.getByRole('button', { name: 'Confirm project' }), mine = client.getByTestId('feedback');
  await expect(confirm).toBeDisabled();
  await expect(client.getByTestId('gate')).toContainText('0 of 1 marked changes accepted. Accept every marked change to unlock this. Still open: #1.');
  await expect(mine.getByTestId('acceptance')).toContainText('Not finished yet');
  await item.getByLabel(/Status of/).selectOption('COMPLETED');
  await item.getByRole('button', { name: 'Take a photo of the page' }).click();
  await expect(item.getByTestId('compare')).toBeVisible();
  expect(await colours(item.getByAltText('Change 1: new photo'))).toBeGreaterThan(5);
  await look(page, 'proof-check');
  await fits(page, 'proof-check');
  await item.getByRole('button', { name: 'Send to client' }).click();
  await expect(page.getByText('Photo added. Your client can now review this change.')).toBeVisible();
  await client.reload();
  const pair = mine.getByTestId('compare');
  await expect(pair).toContainText('Change #1 on /menu');
  for (const which of ['before', 'after']) {
    const img = pair.getByAltText(`Change 1: ${which}`);
    await img.scrollIntoViewIfNeeded();
    expect(await colours(img), which).toBeGreaterThan(5);
  }
  const [left, right] = [(await pair.getByAltText('Change 1: before').boundingBox())!, (await pair.getByAltText('Change 1: after').boundingBox())!];
  expect(Math.abs(left.y - right.y)).toBeLessThan(2); // side by side, on every screen size
  expect(left.x + left.width).toBeLessThanOrEqual(right.x);
  await look(client, 'proof-review');
  await fits(client, 'proof-review');
  await expect(confirm).toBeDisabled();

  // Reopen with a note; the developer uploads a better photo
  await mine.getByRole('button', { name: 'Reopen' }).click();
  const note = client.getByLabel('What still needs correcting?');
  if (!narrow) await expect(note).toBeFocused();
  await note.fill('Darker blue please');
  await mine.getByRole('button', { name: 'Send back' }).click();
  await expect(mine.getByTestId('acceptance')).toContainText('Reopened by you');
  await expect(confirm).toBeDisabled();
  await page.reload();
  await expect(item.getByTestId('acceptance')).toContainText('Reopened by Cleo Client');
  await expect(item.getByTestId('acceptance')).toContainText('Darker blue please');
  await item.getByLabel(/Status of/).selectOption('COMPLETED');
  await expect(page.getByText('Add a photo of the result')).toBeVisible();
  await item.locator('input[type=file]').setInputFiles('public/art/desk.jpg');
  await item.getByRole('button', { name: 'Send to client' }).click();
  await expect(item.getByTestId('earlier')).toBeVisible();

  // Accept: now the project can be approved
  await client.reload();
  await mine.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(mine.getByTestId('acceptance')).toContainText('Accepted by you');
  await mine.getByText('Earlier photos (1)').click();
  await expect(mine.getByTestId('earlier')).toContainText('Darker blue please');
  await expect(client.getByTestId('gate')).toHaveText('1 of 1 marked changes accepted.');
  await look(client, 'proof-accepted');
  await fits(client, 'proof-accepted');
  await confirm.click();
  await client.getByRole('button', { name: 'Yes, approve' }).click();
  await expect(client.getByText('Project completed')).toBeVisible();
  await look(client, 'client-completed');
  await page.goto('/completed');
  await expect(page.getByText(/by Cleo Client/)).toBeVisible();
  await look(page, 'completed');

  // 13. URLs cannot be guessed
  await client.goto(base);
  await expect(client).toHaveURL(/\/client\/projects$/);
  await look(client, 'client-projects');
  const stranger = await browser.newContext(contextOptions).then((c) => c.newPage());
  await stranger.goto('/sign-up');
  await signUp(stranger, 'Sam', `sam-${run}@test.dev`);
  await stranger.getByRole('button', { name: 'Create account' }).click();
  await expect(stranger).toHaveURL(/dashboard/);
  await stranger.goto(`${base}/review`);
  await expect(stranger.getByText('Page not found')).toBeVisible();
  await expect(stranger.getByText('Cake shop')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('demo: real Chrome photo, fallback photo, and reset', async ({ page }, info) => {
  const touch = info.project.name !== 'desktop';
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Continue as demo client' }).click();
  await expect(page.getByRole('heading', { name: /Demo data/ })).toBeVisible();
  await expect(page.frameLocator('iframe').getByText('Fresh cakes')).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${info.project.name}-view-start.png` });
  await look(page, 'demo-client');

  // Walk to the menu inside the website. The app follows, and photographs that page on the server.
  await page.frameLocator('iframe').getByRole('link', { name: 'Menu' }).click();
  await expect(page.getByLabel('Page', { exact: true })).toHaveValue('/demo-site/menu.html');
  const send = async (text: string) => {
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByLabel('What should change?').fill(text);
    await page.getByRole('button', { name: 'Send feedback' }).click();
    const item = page.getByTestId('feedback').filter({ hasText: text });
    await expect(item).toContainText('Page: /demo-site/menu.html');
    expect(await colours(item.locator('img'))).toBeGreaterThan(5);
  };
  await page.getByRole('button', { name: 'Mark a change on this page' }).click();
  await markPhoto(page, touch, 0.3);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${info.project.name}-view-marking.png` });
  await expect(page.getByTestId('draft-mark')).toBeInViewport();
  await look(page, 'demo-marking');
  await send('Show the price here');
  await look(page, 'demo-sent');

  // When the server photo fails, the website draws itself.
  await page.route('**/api/photo', (r) => r.fulfill({ status: 502, json: { error: 'no' } }));
  await page.getByRole('button', { name: 'Mark a change on this page' }).click();
  await page.getByRole('button', { name: 'Take a new photo' }).click();
  await markPhoto(page, touch, 0);
  await send('Second change');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Continue as demo developer' }).click();
  await expect(page).toHaveURL(/analyzer/);
  for (const p of ['dashboard', 'feedback', 'settings']) {
    await page.goto(`/${p}`);
    await look(page, p);
  }
  await page.getByRole('button', { name: 'Reset demo data' }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByText('Demo data restored')).toBeVisible();
});
