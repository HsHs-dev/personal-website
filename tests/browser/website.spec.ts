import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';

const paths = ['/', '/about', '/work', '/library', '/garden', '/contact', '/accessibility', '/colophon'];
for (const [folder, prefix] of Object.entries({books:'/library/',projects:'/work/',posts:'/garden/',categories:'/garden/topics/'})) {
  for (const file of readdirSync('content/'+folder)) if (/\.(json|md)$/.test(file)) paths.push(prefix+file.replace(/\.[^.]+$/, ''));
}

test('every public page opens directly on phone and desktop', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({width, height: 900});
    for (const path of [...paths, '/missing']) {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      expect(await page.locator('.dp-preview-bar').count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + ' at ' + width).toBe(true);
    }
  }
  expect(errors).toEqual([]);
});

test('door entry, history, shareable filters and reading preferences', async ({page}) => {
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
  await expect(page.getByRole('searchbox')).toHaveCount(0);
  await page.goto('/garden/colors-that-travel');
  await page.getByRole('button', {name:'Preferences', exact:true}).click();
  await page.getByLabel('Paper reading in Garden').check();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', {name:'Preferences', exact:true})).toBeFocused();
  await page.reload();
  await expect(page.locator('.house')).toHaveAttribute('data-paper','true');
});

test('Rooms, notebook and hidden cartridge support keyboard navigation', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  const rooms=page.locator('.key-header summary');
  await rooms.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.room-sheet').getByRole('link',{name:'Colophon'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(rooms).toBeFocused();
  for(const key of ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a']) {
    await page.keyboard.press(key);
  }
  await expect(page.getByRole('dialog',{name:'Bonus cartridge'})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/about');
  await page.getByRole('button',{name:'Hassan’s notebook'}).click();
  await expect(page.locator('.journal-page h2')).toHaveText('About me');
  await page.getByRole('button',{name:'Turn page'}).click();
  await expect(page.locator('.journal-page h2')).toHaveText('At my desk');
});

test('work leads to a real project screenshot with keyboard zoom and focus return', async ({page}) => {
  await page.goto('/work');
  await page.getByRole('link', {name:'Brutal Tomato', exact:true}).click();
  const zoom = page.getByRole('button', {name:'Enlarge screenshot of Brutal Tomato'});
  await zoom.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.getByRole('dialog').locator('img').evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(zoom).toBeFocused();
});

test('sharing metadata follows navigation and browser history', async ({page}) => {
  await page.goto('/garden');
  const link = page.locator('.dp-note-list a').first();
  const path = await link.getAttribute('href');
  await link.click();
  const canonical = 'https://hshsdev.pages.dev' + path + '/';
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href',canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content',canonical);
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content','article');
  await page.goBack();
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content','website');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://hshsdev.pages.dev/garden/');
});
