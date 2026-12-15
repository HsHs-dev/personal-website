import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';

const paths = ['/', '/about', '/work', '/library', '/garden', '/contact', '/accessibility', '/colophon'];
for (const [folder, prefix] of Object.entries({ books: '/library/', projects: '/work/', posts: '/garden/', categories: '/garden/topics/' })) {
  for (const file of readdirSync('content/' + folder)) if (/\.(json|md)$/.test(file)) paths.push(prefix + file.replace(/\.[^.]+$/, ''));
}

test('every page opens directly on phone and desktop without horizontal overflow', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [...paths, '/missing']) {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + ' at ' + width).toBe(true);
      await expect(page.locator('.main-nav a')).toHaveCount(5);
    }
  }
  expect(errors).toEqual([]);
});

test('header links go directly to each room and browser history works', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Hassan’s Digital Space' })).toBeVisible();
  for (const room of ['About', 'Work', 'Library', 'Garden']) {
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: room, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('/' + room.toLowerCase() + '$'));
    await expect(page.locator('main h1')).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
  }
});

test('theme switch is simple, accessible, and remembered', async ({ page }) => {
  await page.goto('/');
  const site = page.locator('.site');
  const initial = await site.getAttribute('data-theme');
  const control = page.getByRole('button', { name: initial === 'dark' ? 'Switch to light theme' : 'Switch to dark theme' });
  await control.click();
  await expect(site).toHaveAttribute('data-theme', initial === 'dark' ? 'light' : 'dark');
  await page.reload();
  await expect(site).toHaveAttribute('data-theme', initial === 'dark' ? 'light' : 'dark');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toHaveCount(0);
});

test('primary links have usable touch target sizes', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const targets = await page.locator('.main-nav a, .theme-toggle, .hds-label').evaluateAll((elements) => elements.map((element) => {
      const box = element.getBoundingClientRect();
      return { width: box.width, height: box.height };
    }));
    expect(targets.length).toBe(10);
    for (const target of targets) {
      expect(target.width).toBeGreaterThanOrEqual(44);
      expect(target.height).toBeGreaterThanOrEqual(44);
    }
  }
});

test('work, books, and garden remain browsable as ordinary links', async ({ page }) => {
  await page.goto('/work');
  await page.getByRole('link', { name: 'Brutal Tomato', exact: true }).click();
  await expect(page.locator('main h1')).toHaveText('Brutal Tomato');
  await expect(page.getByRole('link', { name: 'Open live project' })).toHaveAttribute('href', 'https://brutal-tomato.netlify.app/');

  await page.goto('/library');
  await page.getByRole('link', { name: /Crime and Punishment/ }).click();
  await expect(page.locator('main h1')).toHaveText('Crime and Punishment');
  await expect(page.getByRole('link', { name: /Back to the library/ })).toBeVisible();

  await page.goto('/garden');
  await expect(page.getByRole('link', { name: 'Design', exact: true })).toBeVisible();
  const note = page.locator('.note-list a').first();
  const path = await note.getAttribute('href');
  await note.click();
  await expect(page).toHaveURL(new RegExp(path!.replaceAll('/', '\\/') + '$'));
});

test('share metadata follows internal navigation and browser history', async ({ page }) => {
  await page.goto('/garden');
  const link = page.locator('.note-list a').first();
  const path = await link.getAttribute('href');
  await link.click();
  const canonical = 'https://hshsdev.pages.dev' + path + '/';
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
  await page.goBack();
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://hshsdev.pages.dev/garden/');
});
