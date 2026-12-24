import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';

/** The back office with a made-up server behind it, which remembers what it is told. */
async function open(page: Page, { canSend = false, signedIn = true, hash = '', reports = 0, others = 0 } = {}) {
  const now = Date.now();
  let inside = signedIn;
  const letters = [
    { id: 'aaa', name: 'Leila Osman', email: 'leila@example.com', message: 'How did you make the light?', stamp: '', country: 'SD', created: now - 60_000, mailed: 1, seen: null as number | null, answered: null as number | null, answer: null as string | null },
    { id: 'bbb', name: 'Omar', email: null, message: 'No reply needed.', stamp: '', country: null, created: now - 86_400_000, mailed: 0, seen: now, answered: null, answer: null },
  ];
  const pages = [{ id: 'page01', number: 7, name: 'Sam', created: now, reply: null, hidden: false, deleted: null as number | null, reports, country: null }];
  const older: typeof pages = Array.from({ length: others }, (_, i) => ({ ...pages[0], id: 'old' + i, number: others - i, name: `Older guest ${others - i}`, reports: 0 }));
  const told: { path: string; body: Record<string, unknown> }[] = [];
  await page.route('**/api/guestbook/admin/**', async (r) => {
    const path = new URL(r.request().url()).pathname.replace('/api/guestbook/admin/', '');
    if (r.request().method() === 'POST') {
      const body = r.request().postDataJSON() as Record<string, unknown>;
      told.push({ path, body });
      if (path === 'login') { inside = body.password === 'right'; return r.fulfill(inside ? { json: { ok: true } } : { status: 403, json: { error: 'Wrong password' } }); }
      const letter = letters.find((l) => path === 'messages/' + l.id), guest = [...pages, ...older].find((p) => path === 'pages/' + p.id);
      if (letter && body.action === 'seen') letter.seen = now;
      if (letter && body.action === 'answer') { letter.answered = now; letter.answer = body.text as string; }
      if (letter && body.action === 'delete') letters.splice(letters.indexOf(letter), 1);
      if (guest && body.action === 'hide') guest.hidden = true;
      if (guest && body.action === 'delete') guest.deleted = now;
      if (guest && body.action === 'restore') guest.deleted = null;
      if (guest && body.action === 'erase') pages.splice(pages.indexOf(guest), 1);
      if (guest && body.action === 'show') { guest.hidden = false; guest.reports = 0; }
      return r.fulfill({ json: { ok: true } });
    }
    if (!inside) return r.fulfill({ status: 401, json: { error: 'Sign in first' } });
    if (path === 'messages') return r.fulfill({ json: { messages: letters, canSend } });
    if (path === 'pages') { const all = [...pages, ...older]; return r.fulfill({ json: { pages: all.slice(0, Number(new URL(r.request().url()).searchParams.get('limit') ?? 200)), total: all.length, reports: [] } }); }
    if (path === 'log') return r.fulfill({ json: { log: [{ id: 2, at: now, actor: 'reports', action: 'hide', page: 'x', detail: null, name: 'Mallory' }, { id: 1, at: now, actor: 'hassan', action: 'letter:answer', page: 'y', detail: 'Ada', name: null }] } });
    return r.fulfill({ status: 404, json: {} });
  });
  await page.goto('/admin' + hash);
  return told;
}

test('the back office asks for the password, then shows the post', async ({ page }) => {
  await open(page, { signedIn: false });
  await page.getByLabel('Password').fill('wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Wrong password');
  await page.getByLabel('Password').fill('right');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: /Leila Osman/ })).toBeVisible();
  await expect(page).toHaveTitle(/^\(1\) Back office/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('a letter is read, answered through Gmail and written down; one with no address can only be read', async ({ page, context }) => {
  const told = await open(page);
  await page.getByRole('button', { name: /Leila Osman/ }).click();
  await expect.poll(() => told.some((t) => t.path === 'messages/aaa' && t.body.action === 'seen')).toBe(true);
  await expect(page).toHaveTitle(/^Back office/);
  const box = page.getByLabel('Answer Leila');
  await box.click();
  await expect(box).toHaveValue(/^Hi Leila,/);
  await expect(page.getByRole('button', { name: 'Send with Gmail' })).toBeDisabled();
  await page.keyboard.type('With a lot of patience.');
  await expect(box).toHaveValue('Hi Leila,\n\nWith a lot of patience.\n\nHassan');
  expect((await new AxeBuilder({ page }).include('.desk').analyze()).violations.map((v) => v.id)).toEqual([]);
  await context.route('https://mail.google.com/**', (r) => r.fulfill({ body: 'Gmail' }));
  const [mail] = await Promise.all([context.waitForEvent('page'), page.getByRole('button', { name: 'Send with Gmail' }).click()]);
  const url = new URL(mail.url());
  expect(url.searchParams.get('to')).toBe('leila@example.com');
  expect(url.searchParams.get('body')).toContain('With a lot of patience.');
  expect(url.searchParams.get('body')).toContain('> How did you make the light?');
  await mail.close();
  // Not written down as answered until he says it went.
  expect(told.some((t) => t.body.action === 'answer')).toBe(false);
  await page.getByRole('button', { name: 'Yes, it’s sent' }).click();
  await expect(page.getByText('You answered just now')).toBeVisible();
  expect(told.find((t) => t.body.action === 'answer')!.body).toMatchObject({ text: 'Hi Leila,\n\nWith a lot of patience.\n\nHassan', send: false });
});

test('a link from the email opens its letter; deleting asks once', async ({ page }) => {
  const told = await open(page, { hash: '#bbb' });
  await expect(page.getByRole('heading', { name: 'Omar' })).toBeVisible();
  await expect(page.getByText('Omar left no address, so there is no way to write back.')).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  expect(told.some((t) => t.body.action === 'delete')).toBe(false);
  await page.getByRole('button', { name: 'Yes, delete it' }).click();
  await expect(page.getByRole('button', { name: /Omar/ })).toHaveCount(0);
});

test('a guest’s page is hidden, and the hiding undone; the history is told in words', async ({ page }) => {
  await open(page, { hash: '#guestbook' });
  await page.getByRole('button', { name: 'Hide', exact: true }).click();
  await expect(page.getByText('Sam’s page is hidden')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sam' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible();
  await page.getByRole('button', { name: 'History' }).click();
  await expect(page.getByText('Mallory’s page was hidden by itself: three people reported it')).toBeVisible();
  await expect(page.getByText('You answered Ada’s letter')).toBeVisible();
});

test('hiding a reported page offers no Undo, which would throw its reports away', async ({ page }) => {
  await open(page, { hash: '#guestbook', reports: 2 });
  await page.getByRole('button', { name: 'Hide', exact: true }).click();
  await expect(page.getByText('Sam’s page is hidden')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  // Nor does putting it back: its reports are gone, and hiding it again would not bring them.
  await page.getByRole('button', { name: 'Put it back' }).click();
  await expect(page.getByText('Sam’s page is in the book')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
});

test('when the guest pages cannot be read, the letters and the history still can', async ({ page }) => {
  await open(page);
  await page.route('**/api/guestbook/admin/pages', (r) => r.fulfill({ status: 500, json: { error: 'No' } }));
  await page.reload();
  await expect(page.getByRole('button', { name: /Leila Osman/ })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('The guest book didn’t load');
  // An unread book is not an empty one.
  await page.getByRole('button', { name: 'Guest book' }).click();
  await expect(page.locator('.desk-empty')).toHaveCount(0);
  await page.getByRole('button', { name: 'History' }).click();
  await expect(page.getByText('You answered Ada’s letter')).toBeVisible();
  await page.unroute('**/api/guestbook/admin/pages');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Guest book' }).click();
  await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible();
});

test('what was read before stays on the desk when it cannot be read again', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Guest book' }).click();
  await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible();
  await page.route('**/api/guestbook/admin/pages', (r) => r.fulfill({ status: 500, json: { error: 'No' } }));
  // Opening a letter marks it as seen, and the desk is read again.
  await page.getByRole('button', { name: 'Letters' }).click();
  await page.getByRole('button', { name: /Leila Osman/ }).click();
  await expect(page.getByRole('alert')).toContainText('The guest book didn’t load');
  await page.getByRole('button', { name: 'Guest book' }).click();
  await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible();
});

test('calling a reported page fine offers no Undo that would hide it', async ({ page }) => {
  const told = await open(page, { hash: '#guestbook', reports: 1 });
  await page.getByRole('button', { name: 'It’s fine' }).click();
  await expect(page.getByText('Sam’s page is in the book')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  expect(told.map((t) => t.body.action)).toEqual(['show']);
});

test('signed in, but nothing loads: it says so, and can be tried again', async ({ page }) => {
  await open(page, { signedIn: false });
  await expect(page.getByLabel('Password')).toBeVisible();
  const down = (r: Route) => (r.request().method() === 'POST' ? r.fallback() : r.fulfill({ status: 500, json: { error: 'The post is stuck' } }));
  await page.route('**/api/guestbook/admin/**', down);
  await page.getByLabel('Password').fill('right');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText('The post is stuck');
  await expect(page.getByRole('button', { name: 'Checking…' })).toHaveCount(0);
  await page.unroute('**/api/guestbook/admin/**', down);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: /Leila Osman/ })).toBeVisible();
});

test('a guest book longer than one reading is read further', async ({ page }) => {
  await open(page, { hash: '#guestbook', others: 230 });
  await expect(page.locator('.book li')).toHaveCount(200);
  await expect(page.getByRole('button', { name: /^In the book/ })).toHaveText('In the book 200+');
  await page.getByRole('button', { name: 'Show older pages' }).click();
  await expect(page.locator('.book li')).toHaveCount(231);
  await expect(page.getByRole('button', { name: 'Show older pages' })).toHaveCount(0);
  // Still all there after something is done to one of them.
  await page.getByRole('button', { name: 'Hide', exact: true }).last().click();
  await expect(page.locator('.book li')).toHaveCount(230);
  await expect(page.getByRole('button', { name: /^In the book/ })).toHaveText('In the book 230');
});

test('a deleted page waits in the bin, can be restored, and is erased only after being asked twice', async ({ page }) => {
  const told = await open(page, { hash: '#guestbook', others: 1 });
  const card = page.locator('.book li', { hasText: 'Sam' });
  await card.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: /^Deleted/ }).click();
  await expect(card).toContainText('Erased for good after');
  await card.getByRole('button', { name: 'Erase now' }).click();
  await expect(card.getByRole('button', { name: 'Yes, erase it' })).toBeFocused();
  expect((await new AxeBuilder({ page }).include('.desk').analyze()).violations.map((v) => v.id)).toEqual([]);
  await card.getByRole('button', { name: 'Keep it' }).click();
  expect(told.some((t) => t.body.action === 'erase')).toBe(false);
  await expect(card.getByRole('button', { name: 'Restore' })).toBeVisible();
  await card.getByRole('button', { name: 'Erase now' }).click();
  await card.getByRole('button', { name: 'Yes, erase it' }).click();
  await expect(page.getByRole('status')).toContainText('Sam’s page is erased');
  await expect(card).toHaveCount(0);
  await expect(page.getByRole('status').getByRole('button', { name: 'Undo' })).toHaveCount(0);
});
