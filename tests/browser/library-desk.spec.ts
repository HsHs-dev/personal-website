import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

// The Library, changed from the back office (src/site/admin/LibraryRoom.tsx), over a made-up server and catalogues.
type Sent = { changes: { file: string; was: string | null; text: string | null }[]; pictures: { name: string; sha: string }[] };
const git = (text: string) => createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0${text}`).digest('hex');
const record = (title: string, status: string, more = {}) => JSON.stringify({ title, author: 'Ada Writer', group: 'General', status, ...more }, null, 2) + '\n';
/** Three shelves of made-up books: what is published on the real ones, or done to them, cannot break this. */
function shelves() {
  const three = [['reading', 'Reading', 'Reading it now'], ['read', 'Read', 'Read'], ['want', 'Antilibrary', 'Antilibrary']].map(([id, button, label]) => ({ id, button, label, empty: 'Nothing here.' }));
  const files: Record<string, string> = { 'library.json': JSON.stringify({ shelves: three, order: {} }, null, 2) + '\n' };
  for (const [slug, title, status, more] of [['alpha', 'Alpha', 'reading', { group: 'Fiction' }], ['beta', 'Beta', 'want'], ['gamma', 'Gamma', 'want'], ['delta', 'Delta', 'want', { group: 'Fiction', isbn: '9780441013593' }], ['epsilon', 'Epsilon', 'want']] as const) files[`books/${slug}.json`] = record(title, status, more);
  files['books/alpha.md'] = 'First thoughts.\n';
  return files;
}
const DUNE = { title: 'Dune', author: 'Frank Herbert', pages: 658, isbn: '9780441013593', covers: ['https://covers.example/a', 'https://covers.example/none', 'https://covers.example/b'] };
async function desk(page: Page, files = shelves()) {
  const server = { files, sent: [] as Sent[], built: 'before', found: [DUNE, { title: 'Alpha', author: 'A. Writer', covers: [] }] as object[], asked: [] as string[] };
  const [a, b] = readdirSync('public/covers').slice(0, 2).map((name) => readFileSync('public/covers/' + name));
  await page.addInitScript(() => localStorage.setItem('hds-desk-room', 'library'));
  await page.route('**/built.json', (route) => route.fulfill({ json: { commit: server.built } }));
  await page.route('**/api/guestbook/admin/**', async (route) => {
    const url = new URL(route.request().url()), path = url.pathname.replace('/api/guestbook/admin/', '');
    if (path === 'rooms/library/picture') return route.fulfill({ json: { sha: createHash('sha1').update((route.request().postDataJSON() as { data: string }).data).digest('hex') } });
    if (path === 'rooms/library' && route.request().method() === 'POST') {
      const sent = route.request().postDataJSON() as Sent, clash = sent.changes.filter(({ file, was }) => (server.files[file] ? git(server.files[file]) : null) !== was);
      if (clash.length) return route.fulfill({ status: 409, json: { error: 'changed' } });
      for (const { file, text } of sent.changes) if (text === null) delete server.files[file]; else server.files[file] = text;
      server.sent.push(sent);
      return route.fulfill({ json: { commit: 'c'.repeat(40) } });
    }
    if (path === 'rooms/library') return route.fulfill({ json: { files: Object.fromEntries(Object.entries(server.files).map(([file, text]) => [file, git(text)])) } });
    if (path === 'rooms/library/file') return route.fulfill({ json: { text: server.files[url.searchParams.get('name')!] } });
    if (path === 'rooms/library/find') { server.asked.push(url.searchParams.get('q')!); return route.fulfill({ json: { books: server.found, silent: server.found.length ? [] : ['Google Books'], asleep: false } }); }
    if (path === 'rooms/library/cover') { const which = url.searchParams.get('url')!.at(-1); return which === 'a' || which === 'b' ? route.fulfill({ body: which === 'a' ? a : b, contentType: 'image/webp' }) : route.fulfill({ status: 502, json: { error: 'That picture didn’t arrive' } }); }
    if (path === 'rooms/library/versions') return route.fulfill({ json: url.searchParams.get('at') ? { text: record('Alpha, once', 'want'), words: 'Older thoughts.\n', pictures: {} } : { versions: [{ id: 'a'.repeat(40), at: Date.now(), words: 'Library: changed Alpha' }, { id: 'b'.repeat(40), at: 1, words: 'First' }] } });
    return route.fulfill({ json: { messages: [], canSend: false, pages: [], total: 0, reports: [], log: [] } });
  });
  await page.goto('/admin#rooms');
  await expect(page.getByRole('button', { name: 'Add a book' })).toBeVisible();
  return server;
}
const publish = (page: Page) => page.getByRole('button', { name: 'Publish', exact: true });
const shelf = (page: Page, name: string) => page.getByRole('group', { name: 'Shelves', exact: true }).getByRole('button', { name });
const names = (page: Page) => page.locator('.books-rows .books-name b');

test('a book is found by its name, comes with its cover and spine, can be turned, and is published', async ({ page }) => {
  const server = await desk(page);
  await expect(page.getByText('The same as online.')).toBeVisible();
  await page.getByRole('button', { name: 'Add a book' }).click();
  const add = page.getByRole('dialog', { name: 'Add a book' });
  await add.getByLabel('The book’s name or ISBN').fill('dune');
  await add.getByLabel('Onto the shelf').selectOption('Antilibrary');
  await add.getByLabel('Category').selectOption('Fiction');
  // One that is there already is opened, not added twice.
  await expect(add.getByRole('button', { name: /Alpha.*On your shelves/ })).toBeVisible();
  await add.getByRole('button', { name: /Dune/ }).click();
  await expect(page.getByText('Not online yet: added Dune.')).toBeVisible();
  // The catalogues' covers, the one that did not arrive left out; the best is on it, and gave the spine its colour.
  const covers = page.locator('.book-covers button');
  await expect(covers).toHaveCount(2);
  await expect(covers.first()).toHaveAttribute('aria-pressed', 'true');
  await covers.nth(1).click();
  await expect(covers.nth(1)).toHaveAttribute('aria-pressed', 'true');
  const turn = () => page.locator('.book-turn-stage').evaluate((el) => parseFloat((el as HTMLElement).style.getPropertyValue('--turn')));
  await page.getByRole('group', { name: 'Turn the book' }).getByRole('button', { name: 'Spine' }).click();
  expect(await turn()).toBe(90);
  const stage = (await page.locator('.book-turn-stage').boundingBox())!;
  await page.mouse.move(stage.x + 60, stage.y + 100); await page.mouse.down(); await page.mouse.move(stage.x + 160, stage.y + 100, { steps: 5 }); await page.mouse.up();
  expect(await turn()).toBe(170);
  // It stands in the room itself, drawn out, with that cover.
  const room = page.frameLocator('iframe');
  await expect(room.locator('.library-card h2')).toHaveText('Dune');
  await expect(room.locator('.library-row li.is-current img')).toHaveAttribute('src', /^data:image\/webp/);
  await publish(page).click();
  await expect(page.getByText('The site is rebuilding itself')).toBeVisible();
  const [{ changes, pictures }] = server.sent;
  expect(changes.map(({ file, was }) => [file, was])).toEqual([['books/dune.json', null]]);
  const book = JSON.parse(changes[0].text!) as Record<string, unknown>;
  expect(book).toMatchObject({ title: 'Dune', isbn: '9780441013593', author: 'Frank Herbert', group: 'Fiction', status: 'want', pages: 658, cover: '/covers/' + pictures[0].name, spine: expect.stringMatching(/^#[0-9a-f]{6}$/) });
  expect(pictures).toHaveLength(1);
  // Until the site is built again it does not have the cover: the desk still shows its own.
  await page.reload();
  await shelf(page, 'Antilibrary').click();
  await expect(page.locator('.books-rows li', { hasText: 'Dune' }).locator('img')).toHaveAttribute('src', /^data:/);
});

test('a book none of the catalogues knows is added by hand, with a picture of my own; an ISBN too', async ({ page }) => {
  const server = await desk(page);
  server.found = [];
  await page.getByRole('button', { name: 'Add a book' }).click();
  await page.getByLabel('The book’s name or ISBN').fill('978-0-441-01359-7');
  await expect(page.getByText('That ISBN has a slip in it')).toBeVisible();
  await page.getByLabel('The book’s name or ISBN').fill('978-0-441-01359-3');
  await expect(page.getByText('No catalogue knows that number.')).toBeVisible();
  await expect(page.getByText('(Google Books didn’t answer.)')).toBeVisible();
  await page.getByRole('button', { name: 'Add it by hand' }).click();
  await expect(page.getByLabel('ISBN')).toHaveValue('9780441013593');
  await expect(page.getByText('Not ready to publish')).toBeVisible();
  await expect(publish(page)).toBeDisabled();
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('كتاب');
  await page.getByLabel('Written by').fill('مؤلف');
  const [one, other] = readdirSync('public/covers').map((name) => 'public/covers/' + name);
  const choose = async (button: string, file: string) => { const chooser = page.waitForEvent('filechooser'); await page.getByRole('button', { name: button, exact: true }).click(); await (await chooser).setFiles(file); };
  await choose('Use a picture', one);
  await expect(page.locator('.book-turn .book3d-cover img')).toHaveAttribute('src', /^data:/);
  // Its back is cloth, with the barcode of its ISBN, until it gets a picture too.
  await expect(page.locator('.book-turn .book3d-back text')).toHaveText('9780441013593');
  await choose('Use a picture of it', other);
  await expect(page.locator('.book-turn .book3d-back img')).toHaveAttribute('src', /^data:/);
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.sent[0].changes[0]).toMatchObject({ file: 'books/isbn-9780441013593.json', text: expect.stringContaining('"title": "كتاب"') });
  const { cover, back } = JSON.parse(server.sent[0].changes[0].text!) as Record<string, string>;
  expect(server.sent[0].pictures.map(({ name }) => '/covers/' + name)).toEqual([cover, back]);
});

test('a book moves on its shelf by hand and by key, to another shelf and category, and its page is written', async ({ page }) => {
  const server = await desk(page);
  await shelf(page, 'Antilibrary').click();
  await expect(names(page)).toHaveText(['Beta', 'Delta', 'Epsilon', 'Gamma']);
  // Taken by its handle and put down two places on.
  const handle = (await page.getByRole('button', { name: 'Move Beta' }).boundingBox())!;
  await page.mouse.move(handle.x + 20, handle.y + 30); await page.mouse.down();
  await page.mouse.move(handle.x + 20, handle.y + 30 + 160, { steps: 10 }); await page.mouse.up();
  await expect(names(page)).toHaveText(['Delta', 'Epsilon', 'Beta', 'Gamma']);
  await page.getByRole('button', { name: 'Move Gamma' }).focus();
  await page.keyboard.press('ArrowUp');
  await expect(names(page)).toHaveText(['Delta', 'Epsilon', 'Gamma', 'Beta']);
  await expect(page.getByRole('button', { name: 'Move Gamma' })).toBeFocused();
  await page.getByRole('button', { name: /^Gamma/ }).click();
  await page.getByRole('button', { name: 'First' }).click();
  await expect(page.getByText('Its place on the shelf: 1 of 4')).toBeVisible();
  await page.getByRole('combobox', { name: 'Shelf', exact: true }).selectOption('Read');
  await expect(shelf(page, 'Read 1')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('combobox', { name: 'Category' }).last().fill('Science');
  await page.getByLabel(/A line about it/).fill('Worth it.');
  const words = page.getByLabel('Its page', { exact: true });
  await words.fill('Why');
  await page.getByRole('button', { name: 'Heading', exact: true }).click();
  await expect(words).toHaveValue('## Why');
  await words.press('End');
  await words.pressSequentially('\n\nOne');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(words).toHaveValue('## Why\n\n- One');
  // Its page, beside it, as it will be.
  const room = page.frameLocator('iframe');
  await expect(room.getByRole('heading', { name: 'Why' })).toBeVisible();
  await expect(room.getByRole('listitem')).toHaveText('One');
  await expect(room.getByText('Worth it.')).toBeVisible();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(JSON.parse(server.files['books/gamma.json'])).toEqual({ title: 'Gamma', author: 'Ada Writer', group: 'Science', status: 'read', notes: 'Worth it.' });
  expect(server.files['books/gamma.md']).toBe('## Why\n\n- One\n');
  expect((JSON.parse(server.files['library.json']) as { order: object }).order).toEqual({ want: ['gamma', 'delta', 'epsilon', 'beta'] });
  // A book is found by its ISBN, too, written either way.
  await page.getByLabel('Find a book on your shelves').fill('0-441-01359-7');
  await expect(names(page)).toHaveText(['Delta']);
  await page.getByLabel('Find a book on your shelves').fill('');
  // By title again: no list is needed.
  await shelf(page, 'Antilibrary').click();
  await page.getByLabel('Put the shelf in order').selectOption('By title');
  await expect(names(page)).toHaveText(['Beta', 'Delta', 'Epsilon']);
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(2);
  expect((JSON.parse(server.files['library.json']) as { order: object }).order).toEqual({});
});

test('a book is deleted, and brought back; what is written is kept when the page is left, and thrown away only when asked', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: /^Alpha/ }).click();
  await page.getByLabel('Pages', { exact: true }).fill('120');
  await page.getByRole('button', { name: 'Delete the book' }).click();
  await expect(names(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Not online yet: changed Alpha.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Not online yet: changed Alpha.')).toBeVisible();
  await page.getByRole('button', { name: /^Alpha/ }).click();
  await expect(page.getByLabel('Pages', { exact: true })).toHaveValue('120');
  await page.getByRole('button', { name: 'Delete the book' }).click();
  await expect(page.getByText('Not online yet: took out Alpha.')).toBeVisible();
  await page.getByRole('button', { name: 'Bring it back' }).click();
  await expect(page.getByText('The same as online.')).toBeVisible();
  await page.getByRole('button', { name: /^Alpha/ }).click();
  await page.getByRole('button', { name: 'Delete the book' }).click();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(server.sent[0].changes.map(({ file, text }) => [file, text])).toEqual([['books/alpha.json', null], ['books/alpha.md', null]]);
  await shelf(page, 'Antilibrary').click();
  await page.getByRole('button', { name: /^Beta/ }).click();
  await page.getByLabel('Pages', { exact: true }).fill('9');
  await page.getByRole('button', { name: 'Throw away' }).click();
  await expect(page.getByText('Published. The site is rebuilding')).toBeVisible();
  expect(server.sent).toHaveLength(1);
});

test('a shelf is renamed and another one made; only an empty one can go', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: 'Change the shelves' }).click();
  const dialog = page.getByRole('dialog', { name: 'The shelves' });
  await dialog.getByLabel('Its button').first().fill('Open now');
  await dialog.getByRole('button', { name: 'Add a shelf' }).click();
  await dialog.getByLabel('Its button').last().fill('Gave up');
  await expect(dialog.getByRole('button', { name: 'Delete the shelf' })).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await shelf(page, 'Antilibrary').click();
  await page.getByRole('button', { name: /^Beta/ }).click();
  await page.getByRole('combobox', { name: 'Shelf', exact: true }).selectOption('Gave up');
  await expect(page.frameLocator('iframe').getByRole('button', { name: /^Gave up 1/ })).toBeAttached();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect((JSON.parse(server.files['library.json']) as { shelves: { id: string; button: string }[] }).shelves.map(({ id, button }) => [id, button])).toEqual([['reading', 'Open now'], ['read', 'Read'], ['want', 'Antilibrary'], ['shelf-4', 'Gave up']]);
  expect(JSON.parse(server.files['books/beta.json'])).toMatchObject({ status: 'shelf-4' });
});

test('a book changed elsewhere meanwhile is not written over without asking; an older version goes into the form', async ({ page }) => {
  const server = await desk(page);
  await page.getByRole('button', { name: /^Alpha/ }).click();
  await page.getByLabel('Pages', { exact: true }).fill('120');
  server.files['books/alpha.json'] = record('Alpha', 'reading', { pages: 7 });
  await publish(page).click();
  await expect(page.getByText('Changed somewhere else since you wrote this: Alpha.')).toBeVisible();
  await page.getByRole('button', { name: 'Keep mine, over them' }).click();
  await publish(page).click();
  await expect.poll(() => server.sent.length).toBe(1);
  expect(JSON.parse(server.files['books/alpha.json'])).toMatchObject({ pages: 120 });
  await page.getByRole('button', { name: 'Older versions' }).click();
  await page.getByRole('button', { name: 'Put it in the form' }).click();
  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('Alpha, once');
  await expect(page.getByLabel('Its page', { exact: true })).toHaveValue('Older thoughts.\n');
  expect(server.sent).toHaveLength(1);
});

test('on a phone the book is drawn out when the room is looked at, though the room was hidden until then', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await desk(page);
  await page.getByRole('button', { name: /^Alpha/ }).click();
  await page.getByRole('button', { name: 'Look', exact: true }).click();
  const stage = page.frameLocator('iframe').locator('.library-stage'), book = stage.locator('.library-held.is-current .book3d-cover');
  await expect(async () => {
    const [room, out] = [(await stage.boundingBox())!, (await book.boundingBox())!];
    // In the hand, beside its words, not still in the bookcase or beside the page.
    const bookcase = (await stage.locator('.library-case').boundingBox())!;
    expect(out.x + out.width).toBeLessThan(room.x + room.width);
    expect(out.y + out.height).toBeLessThan(bookcase.y);
    expect(out.width).toBeGreaterThan(80);
  }).toPass({ timeout: 8000 });
});

test('the Library’s form can be used by everyone, day and night, also on a phone', async ({ page }) => {
  await desk(page);
  const clean = async (where: string) => expect((await new AxeBuilder({ page }).include(where).exclude('iframe').analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html.slice(0, 120), nodes[0].any[0]?.message])).toEqual([]);
  await page.getByRole('button', { name: /^Alpha/ }).click();
  for (const theme of ['light', 'dark']) {
    await page.evaluate((to) => { document.documentElement.dataset.theme = to; }, theme);
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(viewport);
      await clean('.desk');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Add a book' }).click();
    await page.getByLabel('The book’s name or ISBN').fill('dune');
    await expect(page.getByRole('button', { name: /Dune/ })).toBeVisible();
    await clean('.draw');
    await page.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Change the shelves' }).click();
    await clean('.draw');
    await page.getByRole('button', { name: 'Done' }).click();
  }
});
