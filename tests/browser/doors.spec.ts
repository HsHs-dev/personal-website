import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// The doors live on the real homepage. Each test starts there and waits for the scene (or its fallback).
// Software WebGL in CI renders a few frames per second, and the entry animation advances at most 40 ms per frame,
// so a 1.1 s entry can take several seconds there. Real GPUs finish in about a second.
const ENTRY = { timeout: 15_000 };

async function ready(page: Page) {
  await page.goto('/');
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready');
}

test('homepage shows the four doors alongside plain room links', async ({ page }) => {
  await ready(page);
  await expect(page.getByRole('heading', { name: 'Hassan’s Digital Space' })).toBeVisible();
  await expect(page.locator('.hds-label')).toHaveCount(4);
  await expect(page.locator('.room-list a')).toHaveCount(4);
});

test('each door enters its room, focuses the heading, and Back returns to the doors', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await ready(page);
  for (const id of ['about', 'work', 'library', 'garden']) {
    await page.locator(`[data-door=${id}]`).click();
    await expect(page).toHaveURL(new RegExp(`/${id}$`), ENTRY);
    await expect(page.locator('main h1')).toBeFocused();
    await page.goBack();
    await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready');
  }
  expect(errors).toEqual([]);
});

test('door labels are real links with destinations', async ({ page }) => {
  await ready(page);
  for (const id of ['about', 'work', 'library', 'garden']) {
    await expect(page.locator(`[data-door=${id}]`)).toHaveAttribute('href', `/${id}`);
  }
});

test('Escape cancels entry, restores focus, and permits another entry', async ({ page }) => {
  await ready(page);
  await page.locator('[data-door=library]').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-status', 'ready');
  await expect(page.locator('[data-door=library]')).toBeFocused();
  await page.waitForTimeout(1300);
  await expect(page).toHaveURL(/\/$/);
  await page.locator('[data-door=work]').click();
  await expect(page).toHaveURL(/\/work$/, ENTRY);
});

test('door mood follows the site theme', async ({ page }) => {
  await ready(page);
  const site = page.locator('.site');
  const theme = await site.getAttribute('data-theme');
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-mood', theme === 'dark' ? 'night' : 'day');
  await page.getByRole('button', { name: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme' }).click();
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-mood', theme === 'dark' ? 'day' : 'night');
});

test('door labels fit, do not overlap, and keep touch-size targets on phones', async ({ page }) => {
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await ready(page);
    const boxes = await page.locator('.hds-label').evaluateAll(elements => elements.map(el => {
      const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    }));
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0); expect(box.right).toBeLessThanOrEqual(width);
      expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      expect(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y).toBeTruthy();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
});

test('system reduced motion is respected and navigation still works', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-reduced', 'true');
  await page.locator('[data-door=garden]').click();
  await expect(page).toHaveURL(/\/garden$/, ENTRY);
});

test('WebGL failure leaves real door controls available', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await ready(page);
  await expect(page.locator('.hds-gallery')).toHaveAttribute('data-fallback', 'true');
  await page.locator('[data-door=work]').click();
  await expect(page).toHaveURL(/\/work$/, ENTRY);
});

test('hover cracks the door, closes on leave, and respects reduced motion', async ({ page }) => {
  await ready(page);
  const result = await page.evaluate(async () => {
    const modulePath = '/src/components/doors/art/models.ts';
    const { createDoorModel } = await import(modulePath);
    const model = createDoorModel(0);
    model.hover = 1;
    for (let i = 0; i < 60; i++) model.update(1 / 60, i / 60, false);
    const hoveredAngle = model.pivot.rotation.y;
    model.hover = 0;
    for (let i = 0; i < 60; i++) model.update(1 / 60, i / 60, false);
    const closedAngle = model.pivot.rotation.y;
    model.hover = 1;
    model.update(1 / 60, 0, true);
    const reducedAngle = model.pivot.rotation.y;
    model.target = 1.14;
    for (let i = 0; i < 60; i++) model.update(1 / 60, i / 60, false);
    const openAngle = model.pivot.rotation.y;
    return { hoveredAngle, closedAngle, reducedAngle, openAngle };
  });
  expect(result.hoveredAngle).toBeCloseTo(-.045, 3);
  expect(Math.abs(result.closedAngle)).toBeLessThan(.001);
  expect(Math.abs(result.reducedAngle)).toBe(0);
  expect(result.openAngle).toBeLessThan(-1);
});
