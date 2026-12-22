import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** The contact page without its helpers: a made-up person check, stamp picture and server. */
async function open(page: Page, answer = { status: 201, json: { ok: true } as object }) {
  const posted: Record<string, string>[] = [];
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile={render:(e,o)=>{setTimeout(()=>o.callback("token"),50);return "w"},remove(){},reset(){}};' }));
  await page.route('**/api/guestbook/config', (r) => r.fulfill({ json: { sitekey: 'x' } }));
  await page.route('**/stamps/*.webp', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="240"><rect width="200" height="240" fill="#a33"/></svg>' }));
  await page.route('**/api/contact', (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: { country: 'SD' } });
    posted.push(r.request().postDataJSON() as Record<string, string>);
    return r.fulfill(answer);
  });
  await page.goto('/contact');
  await expect(page.getByRole('button', { name: /Look at the stamp: The Camel Post, Sudan, 1898/ })).toBeVisible();
  return posted;
}
const write = async (page: Page) => {
  await page.getByLabel('Your letter').fill('Hello from a test');
  await page.getByLabel('Your name').fill('Leila');
};

test('a letter goes into its envelope and through the letterbox, and the next one gets the next stamp', async ({ page }) => {
  const posted = await open(page);
  await write(page);
  await page.getByRole('button', { name: 'Post it' }).click();
  await expect(page.getByRole('heading', { name: 'It’s through the letterbox.' })).toBeVisible({ timeout: 20_000 });
  expect(posted).toHaveLength(1);
  expect(posted[0]).toMatchObject({ message: 'Hello from a test', name: 'Leila', email: '', turnstile: 'token' });
  await page.getByRole('button', { name: 'Write another' }).click();
  await expect(page.getByLabel('Your letter')).toHaveValue('');
  await expect(page.getByLabel('Your name')).toHaveValue('Leila');
  await expect(page.getByRole('button', { name: /Look at the stamp: The Camel Post, in trial colours/ })).toBeVisible();
});

test('the labels are heard and not seen', async ({ page }) => {
  await open(page);
  for (const label of await page.locator('.contact-desk .visually-hidden').all()) expect((await label.boundingBox())!.width).toBeLessThan(2);
});

test('what is missing is asked for, and a letter that was not taken comes back out', async ({ page }) => {
  const posted = await open(page, { status: 503, json: { error: 'The letterbox is shut for now' } });
  await page.getByRole('button', { name: 'Post it' }).click();
  await expect(page.getByLabel('Your letter')).toBeFocused();
  expect(posted).toHaveLength(0);
  await write(page);
  await page.getByRole('button', { name: 'Post it' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'The letterbox is shut for now' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Your letter')).toHaveValue('Hello from a test');
  expect(await page.locator('.letter').evaluate((el) => el.getAnimations().length)).toBe(0);
});

test('the stamp opens to be looked at, can be changed, and gives the focus back', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /Look at the stamp/ }).click();
  const view = page.getByRole('dialog', { name: 'The Camel Post' });
  await expect(view).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.stamp-view').analyze()).violations.map((v) => v.id)).toEqual([]);
  await view.getByRole('button', { name: 'Open the album' }).click();
  const album = page.getByRole('dialog', { name: 'The stamp album' });
  await expect(album.getByRole('button', { name: 'The Camel Post, 1898' })).toBeFocused();
  expect((await new AxeBuilder({ page }).include('.stamp-view').analyze()).violations.map((v) => v.id)).toEqual([]);
  // Only the album scrolls: not the page, nor what lies around the album.
  expect(await page.evaluate(() => [document.documentElement, document.querySelector('.stamp-view')!].map((el) => getComputedStyle(el).overflowY))).toEqual(['hidden', 'hidden']);
  // Escape goes back one step only: to the stamp, not to the letter.
  await page.keyboard.press('Escape');
  await expect(view.getByRole('button', { name: 'Open the album' })).toBeFocused();
  await page.keyboard.press('Enter');
  // Typing looks for a stamp by what is on it, or a country by whatever it is called.
  await page.keyboard.type('camel');
  await expect(album.getByRole('region', { name: 'Iraq' }).getByRole('button')).toHaveCount(1);
  await album.getByRole('searchbox').fill('atlantis');
  await expect(album.getByText('Nothing like that in the album yet.')).toBeVisible();
  await album.getByRole('searchbox').fill('uk');
  await album.getByRole('button', { name: 'The Penny Black, 1840' }).click();
  await expect(page.getByRole('dialog', { name: 'The Penny Black' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Look at the stamp: The Penny Black, Great Britain, 1840/ })).toBeFocused();
});

test('the calling card copies the address, and each bell leads to the right door', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  const doors = await page.locator('.bells a').evaluateAll((links) => links.map((a) => [(a as HTMLAnchorElement).href, (a as HTMLAnchorElement).target]));
  expect(doors.map(([href]) => new URL(href).host)).toEqual(['github.com', 'linkedin.com', 'x.com', 'www.instagram.com']);
  expect(doors.every(([, target]) => target === '_blank')).toBe(true);
  expect((await new AxeBuilder({ page }).include('.contact').analyze()).violations.map((v) => v.id)).toEqual([]);
  test.skip(browserName !== 'chromium', 'only Chromium lets a test read the clipboard');
  await page.getByRole('button', { name: 'Copy the address' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('officialhassansmail@gmail.com');
});
