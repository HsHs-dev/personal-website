import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
// The back office's words and its Gmail links (src/site/admin/desk.ts).
const { ago, gmailLink, greeting, told } = await import('data:text/javascript;base64,' + Buffer.from((await build({ entryPoints: ['src/site/admin/desk.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' })).outputFiles[0].contents).toString('base64'));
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
  assert.equal(ago(1000, 31_000), 'just now'); assert.equal(ago(0, 86_400_000), 'yesterday');
});
