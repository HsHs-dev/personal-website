import { expect, test } from '@playwright/test';

// A demo in the middle of a note (src/site/Demo.tsx), with the one on latency.
const note = '/garden/how-a-page-reaches-you';

test('a demo is fetched when the reading comes near it, and works with a mouse and with keys', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/src/demos/')) asked.push(request.url()); });
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto(note);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
  const demo = page.locator('.demo'), now = demo.getByRole('listitem').first().locator('strong');
  await demo.scrollIntoViewIfNeeded();
  await expect(now).toHaveText('457 ms');
  await demo.getByRole('slider', { name: /Width of the pipe/ }).focus();
  await page.keyboard.press('End');
  await expect(now).toHaveText('450 ms');
  await demo.getByRole('slider', { name: /Distance/ }).focus();
  await page.keyboard.press('Home');
  await expect(now).toHaveText('5 ms');
  await demo.getByRole('button', { name: 'Ask for it' }).click();
  await expect(demo.getByText('It’s here.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
