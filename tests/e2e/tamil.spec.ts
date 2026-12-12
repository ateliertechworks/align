import { expect, test, type Page } from '@playwright/test';

const SHOTS = process.env.SHOTS_DIR;
/** Every width the screens must fit: small phone, tablet, laptop and big screen. */
const WIDTHS = [360, 768, 1024, 1440, 1920];
async function fits(page: Page, name: string) {
  const size = page.viewportSize()!;
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: size.height });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `horizontal overflow on ${name} at ${width}`).toBeLessThanOrEqual(0);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${width}.png`, fullPage: true });
  }
  await page.setViewportSize(size);
}

const CASES = {
  Tanglish: {
    request: 'Enga bakery ku oru azhagana website venum. Home page, menu page irukkanum. Customers cake order pannanum. Blog vendam.',
    brief: ['Website for our bakery', 'Customers can order cake', 'No blog'], quote: '“Blog vendam”', vague: 'Meaning of “azhagana” (beautiful)',
    question: 'Intha project ku unga budget evlo?', hello: 'Vanakkam Meena,', reply: 'Answer: 25 aayiram rupees',
  },
  Tamil: {
    request: 'எங்கள் பேக்கரிக்கு ஒரு அழகான வலைத்தளம் வேண்டும். முகப்பு பக்கம், மெனு பக்கம் வேண்டும். வாடிக்கையாளர்கள் கேக் ஆர்டர் செய்ய வேண்டும். வலைப்பூ வேண்டாம்.',
    brief: ['Website for our bakery', 'Customers can order cake', 'No blog'], quote: '“வலைப்பூ வேண்டாம்”', vague: 'Meaning of “அழகான” (beautiful)',
    question: 'இந்தத் திட்டத்திற்கு உங்கள் பட்ஜெட் எவ்வளவு?', hello: 'வணக்கம் Meena,', reply: 'பதில் / Answer: 25 ஆயிரம் ரூபாய்',
  },
};
for (const [name, c] of Object.entries(CASES)) {
  test(`a request in ${name} becomes an English brief`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'this test sets every width itself');
    const errors: string[] = [], run = `${info.project.name}-${name.toLowerCase()}-${Date.now()}`;
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/sign-up');
    await page.getByLabel('Name').fill('Tara Dev');
    await page.getByLabel('Email').fill(`tara-${run}@test.dev`);
    await page.getByLabel('Password').fill('password1');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.getByRole('button', { name: 'New project' }).click();
    await page.getByLabel('Title *').fill('Bakery');
    await page.getByLabel('Client name *').fill('Meena R');
    await page.getByLabel('Client email *').fill(`meena-${run}@test.dev`);
    await page.getByRole('button', { name: 'Create project' }).click();

    await page.getByLabel('Original client request', { exact: true }).fill(c.request);
    await page.getByRole('button', { name: 'Analyse request' }).click();
    await page.getByText(/^Confirmed \(/).click();
    await expect(page.getByText(c.quote, { exact: true })).toBeVisible();
    await expect(page.getByText(c.vague).first()).toBeVisible();
    for (const line of c.brief) await expect(page.getByLabel('Confirmed requirements')).toHaveValue(new RegExp(`^${line}$`, 'm'));

    const questions = page.getByLabel(/^Question \d+$/);
    await expect.poll(() => questions.evaluateAll((l) => l.map((x) => (x as HTMLTextAreaElement).value))).toContain(c.question);
    await expect(page.getByText('In English: What budget range should I plan for?')).toBeVisible();
    const draft = page.getByLabel('Draft message');
    await expect(draft).toHaveValue(new RegExp(`^${c.hello}`));
    // Tamil letters come from the app's own Tamil font, not from whatever the device has.
    if (name === 'Tamil') await expect.poll(() => page.evaluate(() => [...document.fonts].some((f) => /Tamil/.test(f.family) && !/Fallback/.test(f.family) && f.status === 'loaded'))).toBe(true);
    await fits(page, `analyzer-${name}-${info.project.name}`);

    await page.getByLabel('Client’s reply').fill(`1. ${c.question}\n${c.reply}`);
    await page.getByRole('button', { name: 'Update analysis from reply' }).click();
    await expect(page.getByLabel('Confirmed requirements')).toHaveValue(/Budget: 25 thousand rupees/);
    await expect(page.getByText('In English: What budget range should I plan for?')).toHaveCount(0);

    await page.goto(page.url().replace(/\/projects\/([^/]+)\/.*/, '/brief/$1'));
    await expect(page.getByRole('heading', { name: 'Questions still open' })).toBeVisible();
    expect(await page.locator('section', { has: page.getByRole('heading', { name: 'Questions still open' }) }).innerText()).toContain('Is there a fixed launch date or deadline?');
    await fits(page, `brief-${name}-${info.project.name}`);
    expect(errors).toEqual([]);
  });
}
