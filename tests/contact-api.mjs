import assert from 'node:assert/strict';
import test from 'node:test';
// The letterbox against Cloudflare's local runtime (run as tests/guestbook-api.mjs is). No email leaves:
// there is no Resend key locally, so a card is kept and marked "not emailed".
const base = process.env.GUESTBOOK_URL ?? 'http://127.0.0.1:8788', origin = new URL(base).origin;
const ip = () => `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const post = (body, from = ip()) => fetch(base + '/api/contact', { method: 'POST', headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': from }, body: JSON.stringify({ message: 'Hello from the tests', name: 'Tester', email: 'tester@example.com', stamp: '67a348a9', turnstile: 'XXXX.DUMMY.TOKEN.XXXX', ...body }) });

test('a card is posted, waits in the back office behind the password, and can be thrown away', async () => {
  const mark = 'card ' + Date.now();
  assert.equal((await post({ message: mark })).status, 201);
  assert.equal((await fetch(base + '/api/guestbook/admin/messages')).status, 401);
  const login = await fetch(base + '/api/guestbook/admin/login', { method: 'POST', headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': ip() }, body: JSON.stringify({ password: process.env.ADMIN_PASSWORD ?? 'local-test-password-123' }) });
  const cookie = login.headers.get('set-cookie').split(';')[0], list = async () => (await (await fetch(base + '/api/guestbook/admin/messages', { headers: { cookie } })).json()).messages;
  const mine = (await list()).find((m) => m.message === mark);
  assert.equal(mine.email, 'tester@example.com'); assert.equal(mine.mailed, 0); assert.equal(mine.seen, null); assert.ok(!('ip' in mine));
  const act = (body, headers = { cookie }) => fetch(base + '/api/guestbook/admin/messages/' + mine.id, { method: 'POST', headers: { origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const now = async () => (await list()).find((m) => m.id === mine.id);
  assert.equal((await act({ action: 'delete' }, {})).status, 401);
  assert.equal((await act({ action: 'burn' })).status, 400);
  await act({ action: 'seen' }); assert.ok((await now()).seen);
  await act({ action: 'unseen' }); assert.equal((await now()).seen, null);
  assert.equal((await act({ action: 'answer', text: '  ' })).status, 400);
  assert.equal((await act({ action: 'answer', text: 'Hi', send: true })).status, 503, 'nothing can be sent without a domain');
  assert.equal((await act({ action: 'answer', text: 'Hi Tester' })).status, 200);
  assert.equal((await now()).answer, 'Hi Tester'); assert.ok((await now()).seen);
  assert.equal((await act({ action: 'delete' })).status, 200);
  const log = (await (await fetch(base + '/api/guestbook/admin/log', { headers: { cookie } })).json()).log.filter((l) => l.page === mine.id);
  assert.deepEqual(log.map((l) => [l.action, l.detail]), [['letter:delete', 'Tester'], ['letter:answer', 'Tester']]);
  assert.ok(!(await list()).some((m) => m.id === mine.id));
});
test('what is refused: no person, no words, too much', async () => {
  assert.equal((await post({ turnstile: 'made-up' })).status, 403);
  assert.equal((await post({ message: '' })).status, 400);
  assert.equal((await post({ message: 'x'.repeat(20000) })).status, 413);
});
test('three cards an hour from one visitor', async () => {
  const me = ip();
  for (const want of [201, 201, 201, 429]) assert.equal((await post({}, me)).status, want);
});
