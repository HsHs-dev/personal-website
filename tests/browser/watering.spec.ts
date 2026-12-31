import { expect, test, type Page } from '@playwright/test';

// The watering can at the end of a Garden note. The server is played here: guestbook-server.test.mjs has the real one.
const note = '/garden/about-this-garden';
async function open(page: Page, count: number | null = 1988) {
  const sent: number[] = [];
  await page.route('**/api/guestbook/water/about-this-garden', (route) => {
    if (count === null) return route.fulfill({ status: 500, json: { error: 'no' } });
    const cans = (route.request().postDataJSON() as { cans: number } | null)?.cans ?? 0;
    if (cans) sent.push(cans);
    return route.fulfill({ json: { count: count += cans } });
  });
  await page.goto(note);
  const can = page.getByRole('button', { name: 'Water this note' });
  await can.scrollIntoViewIfNeeded();
  return { sent, can, says: page.locator('#watering-says'), plant: page.locator('.watering-plant'), meter: page.locator('.meter') };
}
const step = (n: number) => new RegExp(`--step: ?${n}(;|$)`);

test('a press gives a note one can of water, holding goes on, and the meter counts with it', async ({ page }) => {
  const { sent, can, says, plant, meter } = await open(page);
  await expect(says).toHaveText('Watered 1,988 times');
  await expect(meter).toHaveCSS('opacity', '1');
  await can.click();
  await expect(plant).toHaveAttribute('style', step(1));
  await expect(says).toHaveText('Watered 1,989 times');
  await expect.poll(() => sent).toEqual([1]);
  await expect(page.locator('.watering[data-pouring]')).toHaveCount(0);
  // 1,989 cans, and no tenths.
  await expect.poll(() => meter.locator('.meter-window > span > span').evaluateAll((wheels) => wheels.map((wheel) => Math.round(-parseFloat((wheel as HTMLElement).style.transform.slice(11)) * 11 / 100) % 10).join(''))).toBe('019890');
  const box = (await can.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(plant).toHaveAttribute('style', step(3));
  await page.mouse.up();
  await expect.poll(() => sent.length).toBe(2);
  const all = 1 + sent[1];
  await page.reload();
  await page.locator('.watering').scrollIntoViewIfNeeded();
  await expect(plant).toHaveAttribute('style', step(all));
});

test('ten cans bring it into flower, by keyboard too, and an eleventh is not poured', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { sent, can, plant } = await open(page);
  await can.focus();
  for (let i = 1; i <= 10; i++) { await page.keyboard.press('Enter'); await expect(plant).toHaveAttribute('style', step(i)); }
  const flower = page.getByRole('button', { name: 'It’s in flower. Thank you.' });
  await expect(flower).toBeVisible();
  await expect(page.locator('.watering-guest')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'in flower' })).toHaveCount(1);
  await expect.poll(() => sent.reduce((a, b) => a + b, 0)).toBe(10);
  await flower.press('Enter');
  await page.waitForTimeout(900);
  expect(sent.reduce((a, b) => a + b, 0)).toBe(10);
});

test('without the server the plant still grows, and no number is made up', async ({ page }) => {
  const { can, says, plant, meter } = await open(page, null);
  await can.click();
  await expect(plant).toHaveAttribute('style', step(1));
  await expect(says).toBeEmpty();
  await expect(meter).toHaveCSS('opacity', '0');
});
