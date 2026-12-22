import { expect, test } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

test('Memory Sequence can be played on its own photograph', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work');
  const pad = page.locator('.keypad');
  await pad.scrollIntoViewIfNeeded();
  await expect(page.locator('.keypad-lit')).toHaveCount(9);
  await pad.getByRole('button', { name: 'Play', exact: true }).click();
  let sequence: number[] = [];
  for (let round = 1; round <= 3; round++) {
    // Watch the lights: a key counts when it comes on after a moment of dark.
    sequence = await page.evaluate(async (length) => {
      const on = () => [...document.querySelectorAll<HTMLElement>('.keypad-lit')].findIndex((image) => image.dataset.on);
      const seen: number[] = [];
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
      while (on() >= 0) await wait(10);
      while (seen.length < length) { while (on() < 0) await wait(10); seen.push(on()); while (on() >= 0) await wait(10); }
      return seen;
    }, round);
    await expect(page.locator('.keypad-line')).toHaveText(round === 1 ? 'Your turn. One key.' : `Your turn. ${round} keys.`);
    for (const key of sequence) await page.locator('.keypad-key').nth(key).click();
  }
  // A wrong key ends it, and it says how far you got.
  await expect(pad).toHaveAttribute('data-phase', 'inputting', { timeout: 10_000 });
  await page.locator('.keypad-key').nth((sequence[0] + 1) % 9).click();
  await expect(page.locator('.keypad-line')).toHaveText('You remembered 3.');
  await expect(pad.getByRole('button', { name: 'Play again' })).toBeVisible();
});

test('every object on the table leads to its project, and every project has its photographs', async ({ page }) => {
  await page.goto('/work');
  for (const link of await page.locator('.lineup a').all()) {
    const target = await link.getAttribute('href');
    await expect(page.locator(target!)).toBeAttached();
  }
  const broken: string[] = [];
  page.on('response', (response) => { if (response.url().includes('/work/') && response.status() >= 400) broken.push(response.url()); });
  for (const theme of ['light', 'dark']) {
    await page.addInitScript((value) => localStorage.setItem('hds-theme', value), theme);
    for (const file of readdirSync('content/projects')) {
      await page.goto('/work/' + file.slice(0, -5));
      const photo = page.locator('.product-hero .shot:visible');
      await expect(photo).toHaveCount(1);
      await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(400);
    }
  }
  expect(broken).toEqual([]);
  for (const name of Object.keys(JSON.parse(readFileSync('src/site/work/shots.json', 'utf8')))) expect(existsSync(`public/work/${name}.webp`) || existsSync(`public/work/${name}-day.webp`), name).toBe(true);
});

test('a request can be followed through the web server, and an app runs only when asked', async ({ page }) => {
  await page.goto('/work/assembly-server');
  const trace = page.locator('.trace');
  await trace.getByRole('button', { name: 'fork', exact: true }).click();
  await expect(trace.locator('pre')).toContainText('SYS_FORK');
  await trace.getByRole('button', { name: 'write', exact: true }).click();
  await trace.getByRole('button', { name: 'Send a request' }).click();
  await expect(trace.locator('button[aria-current]')).toHaveText('exit', { timeout: 5000 });
  await expect(trace.getByRole('button', { name: 'Send another' })).toBeVisible({ timeout: 5000 });

  await page.route('https://brutal-tomato.netlify.app/**', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>25:00</h1>' }));
  await page.goto('/work/brutal-tomato');
  await expect(page.locator('.live iframe')).toHaveCount(0);
  await page.getByRole('button', { name: 'Run it here' }).click();
  await expect(page.frameLocator('.live iframe').getByRole('heading')).toHaveText('25:00');
});
