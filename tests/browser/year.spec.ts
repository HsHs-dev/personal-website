import { expect, test } from '@playwright/test';

// The year's bed on the Garden's front page. GitHub is played here: 371 days that end on 2 January 2027.
const days = Array.from({ length: 371 }, (_, i) => (i === 370 ? 8 : i === 363 ? 27 : i % 9 === 0 ? 2 : 0));

test('the year’s bed says which day it is, by mouse and by keys, and stays inside a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.route('**/api/guestbook/year', (route) => route.fulfill({ json: { from: '2025-12-28', days, repos: ['HsHs-dev/one', 'HsHs-dev/two'], work: [[363, 0, 20], [363, 1, 2]] } }));
  await page.route('**/api/guestbook/year/2026-12-26', (route) => route.fulfill({ json: [{ name: 'one', url: 'https://github.com/HsHs-dev/one/commits', commits: 20, pushed: [{ at: '09:10', words: 'A first thing' }, { at: '21:40', words: 'A last thing' }] }, { name: 'two', url: 'https://github.com/HsHs-dev/two/commits', commits: 2, pushed: [] }] }));
  await page.goto('/garden');
  const year = page.locator('.year'), bed = page.getByRole('slider', { name: 'A day of the year' }), says = year.locator('.year-says');
  await year.scrollIntoViewIfNeeded();
  await expect(says).toContainText('contributions in a year, on 44 days');
  await bed.focus();
  await page.keyboard.press('End');
  await expect(says).toContainText('2 January 2027: 8 contributions. I planted');
  await page.keyboard.press('ArrowLeft');
  await expect(says).toHaveText('26 December 2026: 27 contributions, to one and two');
  await expect(bed).toHaveAttribute('aria-valuetext', '26 December 2026: 27 contributions, to one and two');
  await page.keyboard.press('Enter');
  const slip = page.getByRole('region', { name: '26 December 2026' });
  await expect(slip.getByRole('link', { name: 'one' })).toBeVisible();
  await expect(slip).toContainText('09:10A first thing');
  await expect(slip).toContainText('and 18 more');
  await expect(slip).toContainText('And 5 more with nothing public to show.');
  await slip.getByRole('button', { name: 'Put the slip away' }).click();
  await expect(slip).toHaveCount(0);
  await expect(bed).toBeFocused();
  const top = (of: string) => page.locator(of).first().evaluate((node) => node.getBoundingClientRect().top + scrollY);
  expect(await top('.year')).toBeLessThan(await top('.garden-filters'));
  await expect(page.locator('.year')).toHaveCount(1);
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
