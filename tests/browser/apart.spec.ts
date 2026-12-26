import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The hall, taken apart (src/site/apart). Software 3D draws a few frames a second, so everything here is given time.
const accessible = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([]);
const ready = (page: Page) => expect(page.locator('.apart[data-state="ready"]')).toBeVisible({ timeout: 90_000 });

test('the colophon’s lever leads to the hall, which comes apart, tells about its layers, and is put together again', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/colophon');
  await page.getByRole('link', { name: 'Take the hall apart' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The house, taken apart');
  await ready(page);
  const lever = page.getByRole('slider', { name: 'How far the hall is taken apart' }), names = page.locator('.apart-names button');
  await expect(names).toHaveCount(8);
  await expect(names.first()).not.toBeVisible();
  await page.getByRole('button', { name: 'Take it apart' }).click();
  await expect(lever).toHaveValue('1000');
  await expect(names.first().locator('span')).toBeVisible();
  // A layer tells about itself, goes, and comes back.
  await names.filter({ hasText: 'The doors' }).locator('span').click();
  const card = page.locator('.apart-card');
  await expect(card.getByRole('heading')).toHaveText('The doors');
  await card.getByRole('button', { name: 'Take it out' }).click();
  await expect(names.filter({ hasText: 'The doors' })).toHaveAttribute('data-out', 'true');
  await page.getByRole('button', { name: 'Put everything back' }).click();
  await expect(names.filter({ hasText: 'The doors' })).not.toHaveAttribute('data-out');
  await accessible(page);
  await card.getByRole('button', { name: 'Next: The window' }).click();
  await expect(card.getByRole('slider', { name: 'How much light gets in' })).toBeVisible();
  await names.filter({ hasText: 'Behind the wall' }).locator('span').click();
  await card.getByRole('button', { name: 'Sign the guest book' }).click();
  await expect(card.getByRole('status')).toHaveText('Signed.', { timeout: 30_000 });
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  // The wheel and the arrow keys pull the lever too.
  await page.mouse.move(640, 300);
  await page.mouse.wheel(0, -2000);
  await expect(lever).toHaveValue('0');
  await lever.press('End');
  await expect(page.getByRole('button', { name: 'Put it together' })).toBeVisible();
});

test('on a phone the layers’ names stand in a row, and nothing runs over', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/apart');
  await ready(page);
  const names = page.locator('.apart-names button');
  for (const name of await names.all()) { const box = (await name.boundingBox())!; expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(320); }
  await names.filter({ hasText: 'The photograph' }).click();
  await expect(page.getByRole('slider', { name: 'How far the hall is taken apart' })).toHaveValue('1000');
  const card = page.locator('.apart-card'), box = (await card.boundingBox())!, bench = (await page.locator('.apart-bench').boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(bench.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await accessible(page);
});

test('without 3D the layers are a page to read', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) { return /webgl/.test(type) ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest); } as typeof original;
  });
  await page.goto('/apart');
  await expect(page.locator('.apart--plain')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('.apart-told h2')).toHaveCount(8);
  await accessible(page);
});
