import { expect, test, type Page } from '@playwright/test';

/** Counts what is really played: every recording that starts, with how loud it is let out. */
async function listen(page: Page) {
  await page.addInitScript(() => {
    const heard: number[] = [];
    (window as unknown as { heard: number[] }).heard = heard;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...all: Parameters<typeof start>) {
      if ((this.buffer?.duration ?? 0) > 0.05) heard.push(this.buffer!.duration);
      return start.apply(this, all);
    };
  });
  return () => page.evaluate(() => (window as unknown as { heard: number[] }).heard.length);
}

test('Work: scrolling past the sections is silent, tapping one is one click', async ({ page }) => {
  const heard = await listen(page);
  await page.goto('/work');
  await page.locator('.work-top p').first().click(); // the first touch lets sound begin
  await page.waitForLoadState('networkidle');
  await page.mouse.move(600, 500);
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(40); }
  await expect(page.locator('.work-bar-row [aria-current]')).toHaveCount(1);
  expect(await heard()).toBe(0);
  await page.locator('.work-bar-row a').nth(1).click();
  await expect.poll(heard).toBe(2); // a key: down, and up again
  await page.waitForTimeout(900);
  expect(await heard()).toBe(2);
});

test('CV: a card is heard coming out and going back, once each', async ({ page }) => {
  const heard = await listen(page);
  await page.goto('/cv');
  await page.locator('.cv-hint').click({ position: { x: 4, y: 4 } });
  await page.waitForLoadState('networkidle');
  await page.locator('.cv-mark').first().click();
  await expect.poll(heard).toBe(1);
  await page.keyboard.press('Escape');
  await expect.poll(heard).toBe(2);
  await page.keyboard.press('Escape'); // nothing is out: nothing to hear
  await page.waitForTimeout(300);
  expect(await heard()).toBe(2);
});

test('Library: the wheel is silent, a key is one book, and a held key is still one', async ({ page }) => {
  const heard = await listen(page);
  await page.goto('/library');
  await page.locator('.library-heading').click();
  await page.waitForLoadState('networkidle');
  await page.mouse.move(600, 600);
  for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(140); }
  expect(await heard()).toBe(0);
  await page.keyboard.press('ArrowRight');
  await expect.poll(heard).toBe(1);
  for (let i = 0; i < 8; i++) await page.keyboard.down('ArrowRight');
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(400);
  expect(await heard()).toBe(2);
});

test('with the sound off, nothing is played, not even the game’s notes', async ({ page }) => {
  const heard = await listen(page);
  await page.addInitScript(() => localStorage.setItem('hds-muted', '1'));
  await page.goto('/work');
  await page.locator('.work-bar-row a').nth(1).click();
  await page.getByRole('button', { name: 'Play C4' }).first().click();
  await page.waitForTimeout(500);
  expect(await heard()).toBe(0);
});
