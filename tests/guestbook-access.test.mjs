import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
// The guest book's admin login check (server/guestbook.ts), with Cloudflare Access's keys faked.
const bundle = await build({ entryPoints: ['server/guestbook.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
const { admin } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const { subtle } = globalThis.crypto;
const b64 = (buf) => Buffer.from(buf).toString('base64url');
const pair = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const other = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' };
globalThis.fetch = async (url) => { assert.equal(String(url), 'https://hassan.cloudflareaccess.com/cdn-cgi/access/certs'); return new Response(JSON.stringify({ keys: [jwk] })); };
const env = { ACCESS_TEAM_DOMAIN: 'hassan.cloudflareaccess.com', ACCESS_AUD: 'aud123', ADMIN_EMAIL: 'officialhassansmail@gmail.com' };
async function token(claims, key = pair.privateKey, header = { alg: 'RS256', kid: 'k1' }) {
  const h = b64(JSON.stringify(header)), b = b64(JSON.stringify(claims));
  const sig = await subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(h + '.' + b));
  return `${h}.${b}.${b64(sig)}`;
}
const good = { aud: ['aud123'], exp: Date.now() / 1000 + 600, iss: 'https://hassan.cloudflareaccess.com', email: 'OfficialHassansMail@gmail.com' };
const req = (t) => new Request('https://hshsdev.pages.dev/api/guestbook/admin/pages', { headers: t ? { 'cf-access-jwt-assertion': t } : {} });
test('a real Access login is let in', async () => assert.equal(await admin(req(await token(good)), env), good.email));
test('forged, stale, foreign or someone else\'s logins are not', async () => {
  assert.equal(await admin(req(await token(good, other.privateKey)), env), null, 'wrong key');
  assert.equal(await admin(req(await token({ ...good, exp: Date.now() / 1000 - 5 })), env), null, 'expired');
  assert.equal(await admin(req(await token({ ...good, aud: ['other'] })), env), null, 'another app');
  assert.equal(await admin(req(await token({ ...good, iss: 'https://evil.cloudflareaccess.com' })), env), null, 'another team');
  assert.equal(await admin(req(await token({ ...good, email: 'someone@else.com' })), env), null, 'another person');
  assert.equal(await admin(req(await token(good, pair.privateKey, { alg: 'none', kid: 'k1' })), env), null, 'alg none');
  assert.equal(await admin(req(null), env), null, 'no token');
  assert.equal(await admin(req(await token(good)), { ...env, ACCESS_AUD: undefined }), null, 'not configured: shut');
});
