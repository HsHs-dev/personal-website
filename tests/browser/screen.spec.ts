import { expect, test } from '@playwright/test';

test('the screen in the wall changes its channel at a press, all the way round, and says what is on', async ({ page }) => {
  test.setTimeout(180_000);
  const wrong: string[] = [];
  page.on('pageerror', (error) => wrong.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const screen = page.getByRole('button', { name: 'The screen in the wall: change the channel' });
  await expect(screen).toBeVisible({ timeout: 60_000 });
  const said = page.locator('.hall-controls [role="status"]'), heard: string[] = [];
  // (Its channels are still on their way at first: a press does nothing then.)
  await expect(async () => { await screen.press('Enter'); await expect(said).toContainText('Channel 2', { timeout: 500 }); }).toPass({ timeout: 30_000 });
  for (;;) {
    const words = (await said.textContent())!;
    if (heard.length && words.startsWith('Channel 2:')) break;
    expect(words).toMatch(/^Channel \d+: .{8,}/);
    heard.push(words);
    await screen.press('Enter');
    await expect(said).not.toHaveText(words);
  }
  expect(new Set(heard).size).toBeGreaterThan(4);
  expect(wrong).toEqual([]);
});

test('the second channel is what Hassan is doing at this hour in Riyadh', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [at, doing] of [['2026-12-23T23:00:00Z', 'asleep'], ['2026-12-23T07:00:00Z', 'working'], ['2026-12-23T11:30:00Z', 'doing nothing']]) {
    await page.clock.setFixedTime(new Date(at));
    await page.goto('/');
    const screen = page.getByRole('button', { name: 'The screen: change the channel' }), said = page.locator('[role="status"]', { hasText: 'Channel' });
    await expect(async () => { await screen.press('Enter'); await expect(said).toContainText('Channel 2', { timeout: 500 }); }).toPass({ timeout: 60_000 });
    await expect(said).toContainText(doing);
  }
});

test('on a phone the screen stands on the floor beside the guest book, and is on', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const screen = page.getByRole('button', { name: 'The screen: change the channel' });
  await screen.scrollIntoViewIfNeeded();
  await expect(screen.locator('canvas')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'The screen in the wall: change the channel' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
