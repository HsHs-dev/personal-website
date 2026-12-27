import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** The contact page without its helpers: a made-up person check, stamp picture and server. */
async function open(page: Page, answer = { status: 201, json: { ok: true } as object }) {
  const posted: Record<string, string>[] = [];
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'let give;window.turnstile={render:(e,o)=>{give=()=>setTimeout(()=>o.callback("token"),50);give();return "w"},remove(){},reset(){give()}};' }));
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

test('a letter that meets a dropped connection comes back out, and can be posted again', async ({ page }) => {
  const posted = await open(page);
  await page.route('**/api/contact', (r) => r.request().method() === 'POST' ? r.abort('connectionreset') : r.fallback());
  await write(page);
  await page.getByRole('button', { name: 'Post it' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'You seem to be offline' })).toBeVisible({ timeout: 20_000 });
  // Longer than the envelope takes to be packed: nothing still running may shut the letter away again.
  await page.waitForTimeout(4500);
  await expect(page.locator('.contact-desk')).toHaveAttribute('data-state', 'writing');
  await expect(page.getByLabel('Your letter')).toHaveValue('Hello from a test');
  await expect(page.getByLabel('Your letter')).toBeEditable();
  await page.unroute('**/api/contact');
  await page.route('**/api/contact', (r) => { posted.push(r.request().postDataJSON() as Record<string, string>); return r.fulfill({ status: 201, json: { ok: true } }); });
  await page.getByRole('button', { name: 'Post it' }).click();
  await expect(page.getByRole('heading', { name: 'It’s through the letterbox.' })).toBeVisible({ timeout: 20_000 });
  expect(posted).toHaveLength(1);
});

test('a hand can reach everything on the envelope: its back, turned away, takes no click', async ({ page }) => {
  await open(page);
  for (const [at, words] of [[page.getByLabel('Your name'), 'Leila'], [page.getByLabel('Your email, if you’d like a reply'), 'leila@example.com']] as const) {
    // With the mouse, as a visitor does (`fill` does not need to be able to click).
    await at.click();
    await page.keyboard.type(words);
    await expect(at).toHaveValue(words);
  }
  // What a click meets anywhere on the envelope is its front.
  const met = await page.locator('.envelope-front').evaluate((front) => {
    const { left, top, width, height } = front.getBoundingClientRect(), others = new Set<string>();
    for (let x = 0.05; x < 1; x += 0.1) for (let y = 0.05; y < 1; y += 0.1) {
      const hit = document.elementFromPoint(left + width * x, top + height * y);
      if (hit && !front.contains(hit)) others.add(hit.outerHTML.slice(0, 80));
    }
    return [...others];
  });
  expect(met).toEqual([]);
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
  // Another country's stamp is there to look at: the letter keeps one of its own.
  const abroad = page.getByRole('dialog', { name: 'The Penny Black' });
  await expect(abroad.getByText('Your letter goes with a stamp from Sudan.')).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.stamp-view').analyze()).violations.map((v) => v.id)).toEqual([]);
  await abroad.getByRole('button', { name: 'Back to mine' }).click();
  await expect(view).toBeVisible();
  await expect(page.locator('.stamp-abroad')).toHaveCount(0);
  await view.getByRole('button', { name: 'Open the album' }).click();
  await album.getByRole('searchbox').fill('uk');
  await album.getByRole('button', { name: 'The Penny Black, 1840' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Look at the stamp: The Camel Post, Sudan, 1898/ })).toBeFocused();
  // One from home goes on.
  await page.keyboard.press('Enter');
  await view.getByRole('button', { name: 'Open the album' }).click();
  await album.getByRole('region', { name: 'Sudan' }).getByRole('button', { name: /trial colours/ }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /Look at the stamp: The Camel Post, in trial colours, Sudan/ })).toBeFocused();
});

test('a letter begun with another country’s stamp gets one from where it is posted', async ({ page }) => {
  const british = (JSON.parse(readFileSync('src/site/contact/stamps.json', 'utf8')) as Record<string, [string][]>).GB[0][0];
  await page.addInitScript((stamp) => sessionStorage.setItem('hds-letter', JSON.stringify({ message: 'Half a letter', name: '', email: '', stamp })), british);
  await open(page);
  await expect(page.getByRole('textbox').first()).toHaveValue('Half a letter');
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

test('a check or a letterbox that never answers is not waited for all day, and the letter is kept', async ({ page }) => {
  const says = page.locator('.contact-error');
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  // First the person check says nothing at all.
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile={render:(e,o)=>{window.pass=()=>o.callback("token");return "w"},remove(){},reset(){}}' }));
  await write(page);
  await page.getByRole('button', { name: 'Post it' }).click();
  await expect(page.getByRole('button', { name: 'Posting…' })).toBeVisible();
  await page.waitForFunction(() => 'pass' in window);
  await page.clock.fastForward(40_000);
  await expect(says).toContainText('The letterbox isn’t answering right now. Your letter is kept here');
  await expect(page.getByLabel('Your letter')).toHaveValue('Hello from a test');
  // Then it does, but the letterbox does not.
  await page.route('**/api/contact', () => undefined);
  const asked = page.waitForRequest((r) => r.url().endsWith('/api/contact') && r.method() === 'POST');
  await page.getByRole('button', { name: 'Post it' }).click();
  await page.evaluate(() => (window as unknown as { pass: () => void }).pass());
  await asked;
  await page.clock.fastForward(60_000);
  await expect(says).toContainText('kept here');
  await expect(page.getByRole('button', { name: 'Post it' })).toBeVisible();
  await expect(page.getByLabel('Your letter')).toHaveValue('Hello from a test');
});

test('a visitor who is taking their time over the person check is waited for', async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const posted = await open(page);
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile={render:(e,o)=>{o["before-interactive-callback"]?.();window.pass=()=>{o["after-interactive-callback"]?.();o.callback("token")};return "w"},remove(){},reset(){}}' }));
  await write(page);
  await page.getByRole('button', { name: 'Post it' }).click();
  await page.waitForFunction(() => 'pass' in window);
  await page.clock.fastForward(120_000);
  await expect(page.getByRole('button', { name: 'Posting…' })).toBeVisible();
  await page.evaluate(() => (window as unknown as { pass: () => void }).pass());
  await expect(page.getByRole('heading', { name: 'It’s through the letterbox.' })).toBeVisible();
  expect(posted).toHaveLength(1);
});

test('a check that asked for something, broke, and then says nothing is not waited for all day', async ({ page }) => {
  const says = page.locator('.contact-error');
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile={render:(e,o)=>{o["before-interactive-callback"]?.();window.breaks=()=>o["error-callback"]?.();return "w"},remove(){},reset(){}}' }));
  await write(page);
  await page.getByRole('button', { name: 'Post it' }).click();
  await page.waitForFunction(() => 'breaks' in window);
  await page.evaluate(() => (window as unknown as { breaks: () => void }).breaks());
  await expect(says).toBeVisible();
  await page.getByRole('button', { name: 'Post it' }).click();
  await expect(page.getByRole('button', { name: 'Posting…' })).toBeVisible();
  await page.clock.fastForward(40_000);
  await expect(says).toContainText('isn’t answering right now');
});

test('a check that says nothing after its box was ticked is not waited for all day', async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.route('**/turnstile/v0/api.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile={render:(e,o)=>{o["before-interactive-callback"]?.();window.tick=()=>o["after-interactive-callback"]?.();return "w"},remove(){},reset(){}}' }));
  await write(page);
  await page.getByRole('button', { name: 'Post it' }).click();
  await page.waitForFunction(() => 'tick' in window);
  await page.clock.fastForward(60_000);
  await page.evaluate(() => (window as unknown as { tick: () => void }).tick());
  await page.clock.fastForward(20_000);
  await expect(page.getByRole('button', { name: 'Posting…' })).toBeVisible();
  await page.clock.fastForward(20_000);
  await expect(page.locator('.contact-error')).toContainText('isn’t answering right now');
});

test('the narrowest phone needs no sideways scrolling, even before the page’s own letters have arrived', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route(/\.woff2?($|\?)/, (r) => r.abort());
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
