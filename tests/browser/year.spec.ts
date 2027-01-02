import { expect, test } from '@playwright/test';

// The year's bed on the Garden's front page. GitHub is played here: 371 days that end on 2 January 2027.
const days = Array.from({ length: 371 }, (_, i) => (i === 370 ? 8 : i === 363 ? 27 : i % 9 === 0 ? 2 : 0));

test('the year’s bed says which day it is, by mouse and by keys, and stays inside a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.route('**/api/guestbook/year', (route) => route.fulfill({ json: { from: '2025-12-28', days } }));
  await page.goto('/garden');
  const year = page.locator('.year'), bed = page.getByRole('slider', { name: 'A day of the year' }), says = year.locator('.year-says');
  await year.scrollIntoViewIfNeeded();
  await expect(says).toContainText('contributions in a year, on 44 days');
  await bed.focus();
  await page.keyboard.press('End');
  await expect(says).toContainText('2 January 2027: 8 contributions. I planted');
  await page.keyboard.press('ArrowLeft');
  await expect(says).toHaveText('26 December 2026: 27 contributions');
  await expect(bed).toHaveAttribute('aria-valuetext', '26 December 2026: 27 contributions');
  await page.keyboard.press('Home');
  await expect(says).toHaveText('28 December 2025: 2 contributions');
  await page.keyboard.press('End');
  const box = (await bed.boundingBox())!;
  await page.mouse.move(box.x + box.width * (52.5 / 53), box.y + box.height * (1.5 / 7));
  await expect(says).toHaveText('28 December 2026: nothing');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('without GitHub there is no bed, and the Garden is whole', async ({ page }) => {
  await page.route('**/api/guestbook/year', (route) => route.fulfill({ json: { error: 'GitHub does not answer' } }));
  await page.goto('/garden');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('.year')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Recently tended' })).toBeVisible();
});

test('a piece of code is copied as it was written', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/garden/about-this-garden');
  const code = page.locator('.md-code-box').filter({ hasText: 'int main(void)' }), button = code.getByRole('button', { name: 'Copy the code' });
  await code.hover();
  await button.click();
  await expect(button).toContainText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/* water it until it flowers */\nint main(void) {\n    int cans = 0;');
});
