import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
// The back office's words and its Gmail links (src/site/admin/desk.ts).
const { ago, gmailLink, greeting, merge, readDesk, told } = await import('data:text/javascript;base64,' + Buffer.from((await build({ entryPoints: ['src/site/admin/desk.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' })).outputFiles[0].contents).toString('base64'));
const letter = { name: 'Leila Osman', email: 'leila+site@example.com', message: 'One line.\nAnother & more?', created: Date.UTC(2026, 11, 20, 12) };

test('the Gmail link carries the address, the answer and what they wrote', () => {
  const q = new URL(gmailLink(letter, 'Hi Leila')).searchParams;
  assert.equal(q.get('to'), 'leila+site@example.com');
  assert.equal(q.get('body'), 'Hi Leila\n\nOn 20 December you wrote:\n> One line.\n> Another & more?');
});
test('a long letter is cut short in the link, never the answer', () => {
  const url = gmailLink({ ...letter, message: 'سلام '.repeat(400) }, 'x'.repeat(500));
  assert.ok(url.length < 7000);
  assert.ok(new URL(url).searchParams.get('body').startsWith('x'.repeat(500) + '\n\nOn'));
  assert.ok(gmailLink(letter, 'م'.repeat(3000)).includes(encodeURIComponent('م'.repeat(3000))));
});
test('an answer opens in the language of the letter', () => {
  assert.match(greeting(letter), /^Hi Leila,\n\n\n\nHassan$/);
  assert.match(greeting({ name: 'محمد عبدالله', message: 'السلام عليكم حسن' }), /^مرحبًا محمد،\n\n\n\nحسن$/);
});
test('the history is told in words', () => {
  const say = (entry) => told({ id: 1, at: 0, page: 'x', actor: 'hassan', detail: null, name: 'Sam', ...entry });
  assert.equal(say({ action: 'hide' }), 'You hid Sam’s page');
  assert.equal(say({ action: 'hide', actor: 'reports' }), 'Sam’s page was hidden by itself: three people reported it');
  assert.equal(say({ action: 'reply', detail: 'Thanks!' }), 'You left a note on Sam’s page: “Thanks!”');
  assert.equal(say({ action: 'letter:delete', name: null, detail: 'Omar' }), 'You deleted Omar’s letter');
  assert.equal(say({ action: 'erase', name: null }), 'You erased a page for good');
  assert.equal(say({ action: 'reply', name: null }), 'You changed the note on a page');
  assert.equal(ago(1000, 31_000), 'just now'); assert.equal(ago(0, 86_400_000), 'yesterday');
});

/** The desk as it is read with these answers from the server. */
async function read(t, answers) {
  t.mock.method(globalThis, 'fetch', async (url) => { const [status, body] = answers[url.split('/').pop()]; return new Response(JSON.stringify(body), { status }); });
  return readDesk();
}
const good = { messages: [200, { messages: [{ id: 'a' }], canSend: true }], pages: [200, { pages: [{ id: 'p' }], reports: [{ page: 'p' }] }], log: [200, { log: [{ id: 1 }] }] };
test('one part of the desk that cannot be read is named, and never passed off as empty', async (t) => {
  const desk = await read(t, { ...good, pages: [500, { error: 'No' }] });
  assert.equal(desk.pages, null); assert.deepEqual(desk.unread, ['The guest book']);
  assert.equal(desk.letters.length, 1); assert.equal(desk.log.length, 1);
});
test('signed out, or nothing readable at all, is an error and not a desk', async (t) => {
  await assert.rejects(read(t, { ...good, log: [401, { error: 'Sign in first' }] }), { status: 401 });
  await assert.rejects(read(t, { messages: [500, {}], pages: [500, {}], log: [500, {}] }), { status: 500 });
});
test('a part that could not be read again stays as it was, and what was read is new', async (t) => {
  const was = await read(t, good), now = await read(t, { ...good, messages: [500, {}], pages: [500, {}], log: [200, { log: [] }] });
  const desk = merge(was, now);
  assert.deepEqual([desk.letters, desk.canSend, desk.pages, desk.reports, desk.log], [was.letters, true, was.pages, was.reports, []]);
  assert.equal(merge(null, now).pages, null);
});
