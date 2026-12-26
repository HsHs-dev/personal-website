import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const nuke = { name: 'Nuke this website: keep only a simple version of it' }, stop = { name: 'Stop: keep this website' };

test('the red button can be called off; left alone, it leaves the simple site, which can be rebuilt', async ({ page }) => {
  test.setTimeout(150_000);
  const wrong: string[] = [];
  page.on('pageerror', (error) => wrong.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('button', nuke)).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', nuke).press('Enter');
  await expect(page.getByRole('button', stop)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', nuke)).toBeVisible();
  await page.getByRole('button', nuke).press('Enter');
  await expect(page.locator('nav.top')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('canvas')).toHaveCount(0);
  // The same rooms at the same addresses, also after a reload.
  await page.getByRole('link', { name: 'Work' }).first().click();
  await expect(page).toHaveURL(/\/work\/?$/);
  await page.reload();
  await page.getByRole('link', { name: 'Gitlet' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gitlet' })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Work' })).toBeVisible();
  await page.getByRole('button', { name: 'Rebuild it' }).click();
  await expect(page.locator('.site[data-room="work"]')).toBeVisible({ timeout: 30_000 });
  expect(wrong).toEqual([]);
});

test('the simple site reads well: every room, by day and by night, and nothing runs off a phone', async ({ page }) => {
  await page.goto('/accessibility');
  await page.evaluate(() => localStorage.setItem('hds-simple', '1'));
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/', '/about', '/work', '/work/gitlet', '/library', '/library/atomic-habits', '/garden', '/garden/four-doors-one-canvas', '/now', '/uses', '/apart', '/guestbook', '/contact', '/cv', '/colophon', '/nowhere']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    for (const theme of ['Dark', 'Light']) {
      await page.getByRole('button', { name: theme, exact: true }).click();
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.target).join(' ')), path + ' ' + theme).toEqual([]);
    }
  }
});

test('the simple contact form says what is missing, and finds a book in the simple library', async ({ page }) => {
  await page.goto('/accessibility');
  await page.evaluate(() => localStorage.setItem('hds-simple', '1'));
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByLabel('Your name')).toBeFocused();
  await expect(page.getByText('Tell me who it’s from')).toBeVisible();
  await page.goto('/library');
  await page.getByLabel('Find a book').fill('atomic');
  await expect(page.locator('main li')).toHaveCount(1);
});
