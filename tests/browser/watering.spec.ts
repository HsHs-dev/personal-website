import { expect, test, type Page } from '@playwright/test';

// The watering can beside a Garden note. The server is played here: guestbook-server.test.mjs has the real one.
const note = '/garden/about-this-garden';
async function open(page: Page, count: number | null = 37) {
  const sent: number[] = [];
  await page.route('**/api/guestbook/water/about-this-garden', (route) => {
    if (count === null) return route.fulfill({ status: 500, json: { error: 'no' } });
    const cans = (route.request().postDataJSON() as { cans: number } | null)?.cans ?? 0;
    if (cans) sent.push(cans);
    return route.fulfill({ json: { count: count! + (sent.length ? 1 : 0) } });
  });
  await page.goto(note);
  const can = page.getByRole('button', { name: 'Water this note' });
  await can.scrollIntoViewIfNeeded();
  return { sent, can, says: page.locator('#watering-says'), plant: page.locator('.watering-plant') };
}
const step = (n: number) => new RegExp(`--step: ?${n}(;|$)`);

test('a press gives a note one can of water, holding goes on, and the number is of people', async ({ page }) => {
  const { sent, can, says, plant } = await open(page);
  await expect(says).toHaveText('Watered by 37 people');
  await can.click();
  await expect(plant).toHaveAttribute('style', step(1));
  await expect(says).toHaveText('Watered by 38 people');
  await expect.poll(() => sent).toEqual([1]);
  await expect(page.locator('.watering[data-pouring]')).toHaveCount(0);
  const box = (await can.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(plant).toHaveAttribute('style', step(3));
  await page.mouse.up();
  await expect.poll(() => sent.length).toBe(2);
  const all = 1 + sent[1];
  await expect(says).toHaveText('Watered by 38 people');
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
  const { can, says, plant } = await open(page, null);
  await can.click();
  await expect(plant).toHaveAttribute('style', step(1));
  await expect(says).toBeEmpty();
});

test('the can is in sight from a note’s first words to its last, where there is a margin', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  const can = page.locator('.watering button');
  await page.locator('.garden-note-body').evaluate((it) => it.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect(can).toBeInViewport({ ratio: 0.9 });
  await page.locator('.garden-prose > :last-child').evaluate((it) => it.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await expect(can).toBeInViewport({ ratio: 0.7 }); // (the last words push a margin taller than the window up a little)
});
