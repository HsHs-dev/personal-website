import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { build } from 'esbuild';

// The letterbox (server/contact.ts, src/site/contact/card.ts): what a card may hold, and the email it becomes.
const load = async (entry) => import('data:text/javascript;base64,' + Buffer.from((await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' })).outputFiles[0].contents).toString('base64'));
const { checkCard } = await load('src/site/contact/card.ts');
const { letter, handleContact } = await load('server/contact.ts');
const STAMP = JSON.parse(readFileSync('src/site/contact/stamps.json', 'utf8')).SD[0][0];
const good = { message: 'Hello', name: 'Leila', email: 'leila@example.com', stamp: STAMP };

test('a card needs words and a name; an address is up to them, but must be a whole one', () => {
  assert.deepEqual(checkCard(good).card, good);
  assert.equal(checkCard({ ...good, email: '' }).card.email, '');
  assert.deepEqual(Object.keys(checkCard({ message: ' \n ', name: '', email: 'leila@' }).problems), ['message', 'name', 'email']);
  for (const email of ['a@b', 'a b@c.com', 'a@b.com, c@d.com', '<a@b.com>', 'a@b.c']) assert.ok(checkCard({ ...good, email }).problems.email, email);
  for (const email of ['a+tag@mail.co.uk', "o'neil@example.sa", 'سلام@example.com']) assert.ok(checkCard({ ...good, email }).card, email);
  assert.ok(checkCard({ ...good, message: 'x'.repeat(2001) }).problems.message);
  assert.equal(checkCard({ ...good, stamp: 'nope' }).card.stamp, '');
  assert.equal(checkCard({ message: 1, name: {}, email: [] }).card, null);
});

test('nothing in a card can add a line to the email’s headers, or markup to its body', () => {
  const { card } = checkCard({ message: 'one\r\ntwo\u0000 <b>hi</b>', name: 'Eve\r\nBcc: all@example.com', email: 'eve@example.com' });
  assert.equal(card.name, 'Eve Bcc: all@example.com');
  assert.equal(card.message, 'one\ntwo <b>hi</b>');
  const mail = letter(card, 'SA');
  assert.ok(!/[\r\n]/.test(mail.subject));
  assert.ok(mail.html.includes('&lt;b&gt;hi&lt;/b&gt;') && !mail.html.includes('<b>'));
  assert.equal(mail.reply_to, 'eve@example.com');
  assert.deepEqual(mail.to, ['officialhassansmail@gmail.com']);
  assert.ok(!('reply_to' in letter({ ...card, email: '' }, null)));
});

test('only this site’s own pages may post', async () => {
  const send = (headers, method = 'POST') => handleContact(new Request('https://hshsdev.pages.dev/api/contact', { method, headers }), {});
  assert.equal((await send({ origin: 'https://evil.example' })).status, 403);
  assert.equal((await send({ origin: 'null' })).status, 403);
  assert.equal((await send({})).status, 403);
  assert.equal((await send({}, 'PUT')).status, 405);
  // Reading says which country's stamp to use, and nothing when that isn't known.
  assert.deepEqual(await (await send({}, 'GET')).json(), { country: null });
  assert.equal((await send({ origin: 'https://hshsdev.pages.dev' })).status, 503);
});

test('every stamp has a country, a year and words of its own, and the email shows the one that was used', () => {
  const list = JSON.parse(readFileSync('src/site/contact/stamps.json', 'utf8')), names = new Intl.DisplayNames(['en'], { type: 'region' });
  assert.ok(list.GB?.length, 'the first stamp in the world is what everyone else gets');
  for (const [country, stamps] of Object.entries(list)) {
    assert.notEqual(names.of(country), country, country);
    assert.equal(new Set(stamps.map(([id]) => id)).size, stamps.length, country);
    for (const [id, year, name] of stamps) { assert.match(id, /^[0-9a-f]{8}$/); assert.ok(year >= 1840 && year <= 1992, name); assert.ok(name); }
  }
  const mail = letter(good, 'SD');
  assert.ok(mail.text.includes('The Camel Post, Sudan, 1898') && mail.html.includes(`/stamps/${STAMP}-s.webp`));
});
