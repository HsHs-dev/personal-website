import { expect, test, type Page } from '@playwright/test';

/** One source file that will not download, until the returned function mends the connection. */
async function broken(page: Page, file: string) {
  await page.route('**' + file + '*', (r) => r.abort());
  return () => page.unroute('**' + file + '*');
}
const failed = (page: Page, file: string) => page.waitForEvent('requestfailed', (r) => r.url().includes(file));

test('a page whose code failed to download earlier still opens when its link is clicked', async ({ page }) => {
  const mend = await broken(page, '/src/site/contact/Contact.tsx');
  const missed = failed(page, '/src/site/contact/Contact.tsx');
  await page.goto('/accessibility');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => {
    const link = Object.assign(document.createElement('a'), { href: '/contact', textContent: 'To the letterbox' });
    link.style.cssText = 'position:fixed;top:0;left:50%;z-index:999';
    document.body.append(link);
  });
  await missed;
  await mend();
  await page.getByRole('link', { name: 'To the letterbox' }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.getByRole('heading', { name: 'Say hello.' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/accessibility$/);
  await expect(page.locator('main:not([hidden]) h1')).toBeVisible();
});

test('a page that cannot start says so, keeps the way out, and reloads', async ({ page }) => {
  const mend = await broken(page, '/src/site/guestbook/Editor.tsx');
  await page.goto('/guestbook/sign');
  await expect(page.getByRole('alert')).toContainText('didn’t load');
  await expect(page.getByRole('alert').getByRole('link', { name: 'Go to the hall' })).toBeVisible();
  await mend();
  await page.getByRole('button', { name: 'Reload the page' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.gbe-notice')).toBeAttached({ timeout: 20_000 });
});

test('leaving a page that could not start opens the next one as usual', async ({ page }) => {
  await broken(page, '/src/site/guestbook/Editor.tsx');
  await page.goto('/guestbook/sign');
  await expect(page.getByRole('alert')).toContainText('didn’t load');
  await page.getByRole('alert').getByRole('link', { name: 'Go to the hall' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.hds-gallery')).toBeVisible();
});

test('the prerendered page stays when its code cannot be downloaded, and says it is not all there', async ({ page }) => {
  const mend = await broken(page, '/src/site/contact/Contact.tsx');
  // The dev server sends an empty page; the published one comes with its words in it, as here.
  await page.route('**/contact', async (r) => {
    if (r.request().resourceType() !== 'document') return r.fallback();
    const answer = await r.fetch();
    await r.fulfill({ response: answer, body: (await answer.text()).replace('<div id="root"></div>', '<div id="root"><h1>Say hello.</h1><form><input name="message" value="private words"><button>Post it</button></form></div>') });
  });
  await page.goto('/contact');
  await expect(page.getByRole('alert')).toContainText('didn’t load');
  await expect(page.getByRole('heading', { name: 'Say hello.' })).toBeVisible();
  // Its form has no code behind it: the browser must not send what is written there in the address.
  await page.getByRole('button', { name: 'Post it' }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await mend();
  await page.unroute('**/contact');
  await page.getByRole('button', { name: 'Reload the page' }).click();
  await expect(page.getByLabel('Your letter')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('the 404 page failing to download never stops the page that was asked for', async ({ page }) => {
  await broken(page, '/src/site/lost/Lost.tsx');
  await page.route('**/api/guestbook/admin/**', (r) => r.fulfill({ status: 401, json: { error: 'Sign in first' } }));
  // As published: with the page's words already in it (the dev server sends an empty page).
  await page.route(/\/(contact|admin)$/, async (r) => {
    if (r.request().resourceType() !== 'document') return r.fallback();
    const answer = await r.fetch();
    await r.fulfill({ response: answer, body: (await answer.text()).replace('<div id="root"></div>', '<div id="root"><h1>Prerendered</h1></div>') });
  });
  await page.goto('/contact');
  await expect(page.getByLabel('Your letter')).toBeEditable();
  await expect(page.locator('.not-loaded')).toHaveCount(0);
  await page.goto('/admin');
  await expect(page.getByLabel('Password')).toBeVisible();
});

test('the hall, when it is what broke, offers no way to itself', async ({ page }) => {
  await broken(page, '/src/site/home/HomeRoom.tsx');
  await page.goto('/');
  await expect(page.getByRole('alert').getByRole('button', { name: 'Reload the page' })).toBeVisible();
  await expect(page.getByRole('alert').getByRole('link')).toHaveCount(0);
});

test('a hall kept as prerendered is not left behind its loader', async ({ page }) => {
  await broken(page, '/src/site/home/HomeRoom.tsx');
  await page.route((url) => url.pathname === '/', async (r) => {
    const answer = await r.fetch();
    await r.fulfill({ response: answer, body: (await answer.text()).replace('<div id="root"></div>', '<div id="root"><h1>Hall</h1><div class="chalk-loader">Opening the hall…</div></div>') });
  });
  await page.goto('/');
  await expect(page.locator('.not-loaded--notice')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hall' })).toBeVisible();
  await expect(page.locator('.chalk-loader')).toBeHidden();
});
