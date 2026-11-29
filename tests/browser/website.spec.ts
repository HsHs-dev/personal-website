import { expect, test } from '@playwright/test';
import { entries } from '../../src/content/house';

test('every public page opens directly on phone and desktop', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({width, height: 900});
    for (const path of ['/', ...entries.map(e => e.path), '/search', '/missing']) {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      expect(await page.locator('.dp-preview-bar').count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + ' at ' + width).toBe(true);
    }
  }
  expect(errors).toEqual([]);
});

test('door entry, history, shareable filters, search and reading preferences', async ({page}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/');
  await page.locator('[data-door=library]').click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.locator('main h1')).toBeFocused();
  await page.goBack();
  await expect(page.locator('[data-door=library]')).toBeFocused();
  await page.goForward();
  await page.getByRole('link', { name: 'Fiction', exact: true }).click();
  await page.getByRole('link', { name: 'List', exact: true }).click();
  await page.locator('.dp-book').click();
  await expect(page.locator('h1')).toHaveText('Crime and Punishment');
  await page.goBack();
  await expect(page.locator('.dp-book-list .dp-book')).toHaveCount(1);
  await page.goto('/search?q=habits');
  await expect(page.locator('.dp-result')).toHaveCount(2);
  await page.goto('/garden/colors-that-travel');
  await page.getByRole('button', {name:'Preferences', exact:true}).click();
  await page.getByLabel('Paper reading in Garden').check();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', {name:'Preferences', exact:true})).toBeFocused();
  await page.reload();
  await expect(page.locator('.house')).toHaveAttribute('data-paper','true');
});

test('search leads to a real project screenshot with keyboard zoom and focus return', async ({page}) => {
  await page.goto('/search');
  await page.getByRole('searchbox', {name: 'Search the house'}).fill('Brutal Tomato');
  await page.getByRole('button', {name: 'Search', exact: true}).click();
  await expect(page).toHaveURL(/q=Brutal\+Tomato/);
  await page.getByRole('link', {name:'Brutal Tomato', exact:true}).click();
  const zoom = page.getByRole('button', {name:'Enlarge screenshot of Brutal Tomato'});
  await zoom.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.getByRole('dialog').locator('img').evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(zoom).toBeFocused();
});
