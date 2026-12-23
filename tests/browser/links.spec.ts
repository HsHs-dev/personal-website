import { expect, test } from '@playwright/test';

test('a link out of the house opens in a new tab, and one inside it stays', async ({ page, context }) => {
  await context.route(/github\.com|github\.io|netlify\.app|linkedin\.com|wikipedia\.org/, (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Outside</h1>' }));
  const leaves = async (path: string, name: string | RegExp, how: 'click' | 'Enter' = 'click') => {
    await page.goto(path);
    const link = page.locator('main:not([hidden])').getByRole('link', { name, exact: typeof name === 'string' }).first();
    const opened = context.waitForEvent('page');
    if (how === 'click') await link.click(); else { await link.focus(); await page.keyboard.press('Enter'); }
    const outside = await opened;
    expect(new URL(outside.url()).origin).not.toBe(new URL(page.url()).origin);
    expect(await outside.evaluate(() => opener)).toBeNull();
    await outside.close();
    expect(new URL(page.url()).pathname.replace(/\/$/, '')).toBe(path);
  };
  await leaves('/work', 'Play Memory Sequence');
  await leaves('/work', 'Hangman', 'Enter');
  await leaves('/work/gitlet', 'Source');
  await leaves('/work/brutal-tomato', 'Open');

  // Inside: the same tab, and a section of the Work room is where it lands.
  await page.goto('/work/gitlet');
  await page.locator('.product-facts').getByRole('link', { name: 'Algorithms' }).click();
  await expect(page).toHaveURL(/\/work\/?#algorithms$/);
  await expect(page.locator('#algorithms')).toBeInViewport();
  expect(context.pages()).toHaveLength(1);
});
