import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createHmac } from 'node:crypto';
// The guest book's back-office check (server/guestbook.ts): only a cookie signed with the password lets in.
const bundle = await build({ entryPoints: ['server/guestbook.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
const { admin } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

const PASSWORD = 'correct horse battery staple';
const env = { ADMIN_PASSWORD: PASSWORD };
const cookie = (exp, password = PASSWORD) => `hds_admin=${exp}.${createHmac('sha256', 'hds-guestbook-admin|' + password).update(String(exp)).digest('hex')}`;
const req = (c) => new Request('https://hshsdev.pages.dev/api/guestbook/admin/pages', { headers: c ? { cookie: c } : {} });
const later = Date.now() + 60_000;

test('a cookie signed with the password lets Hassan in', async () => {
  assert.equal(await admin(req(cookie(later)), env), 'hassan');
  assert.equal(await admin(req('theme=dark; ' + cookie(later) + '; x=1'), env), 'hassan', 'among other cookies');
});
test('forged, stale or old-password cookies do not', async () => {
  assert.equal(await admin(req(null), env), null, 'no cookie');
  assert.equal(await admin(req(cookie(later, 'guess')), env), null, 'signed with another password');
  assert.equal(await admin(req(cookie(Date.now() - 1000)), env), null, 'expired');
  assert.equal(await admin(req(cookie(later).replace(/\d+\./, String(later + 1e9) + '.')), env), null, 'expiry changed after signing');
  assert.equal(await admin(req('hds_admin=abc.def'), env), null, 'nonsense');
});
test('with no password, or one under 11 characters, the back office stays shut', async () => {
  assert.equal(await admin(req(cookie(later)), {}), null);
  assert.equal(await admin(req(cookie(later, 'short')), { ADMIN_PASSWORD: 'short' }), null);
});
