/**
 * The API tests (tests/*-api.mjs) against the site's own functions, in Cloudflare's local runtime with a
 * new, empty database.
 *   npm run test:api
 * It runs from a copy in a temporary folder: the runtime reads .dev.vars wherever it starts, and one of
 * your own, with a real email key in it, must never be used by a test.
 */
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Exactly this version, so that a new one cannot break the tests by itself. (Fetched by npx the first time.)
const wrangler = 'wrangler@4.177.0';
const password = 'local-test-password-123';
const windows = process.platform === 'win32';
const root = fileURLToPath(new URL('../', import.meta.url));

const files = readdirSync(join(root, 'tests')).filter((name) => name.endsWith('-api.mjs')).map((name) => join(root, 'tests', name));
if (!files.length) throw new Error('There are no API tests in tests/ (…-api.mjs).');

const port = await new Promise((resolve, reject) => {
  const probe = createServer().once('error', reject).listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => resolve(port)); });
});
const url = `http://127.0.0.1:${port}`;

const folder = mkdtempSync(join(tmpdir(), 'site-api-'));
let runtime;
// However this ends, the runtime stops and the folder goes.
process.once('exit', () => {
  if (runtime?.pid && windows) spawnSync('taskkill', ['/pid', String(runtime.pid), '/t', '/f'], { stdio: 'ignore' });
  else if (runtime?.pid) try { process.kill(-runtime.pid, 'SIGKILL'); } catch { /* it has ended by itself */ }
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (error) { console.warn('Left behind:', folder, error.message); }
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => process.exit(1));

for (const part of ['functions', 'server', 'src']) cpSync(join(root, part), join(folder, part), { recursive: true });
for (const part of ['site/garden/about-this-garden', 'tmp']) mkdirSync(join(folder, part), { recursive: true });
// A site with one note in it. With a 404 page of its own, as the real one, it says when a page isn't there.
for (const page of ['index.html', '404.html', 'garden/about-this-garden/index.html']) writeFileSync(join(folder, 'site', page), '<!doctype html><title>API tests</title>');
writeFileSync(join(folder, '.dev.vars'), `GUESTBOOK_DEV=1\nADMIN_PASSWORD=${password}\n`);
// With settings of its own here, the runtime does not look for any in the folders above.
writeFileSync(join(folder, 'wrangler.json'), JSON.stringify({ name: 'api-tests', pages_build_output_dir: 'site', compatibility_date: '2026-12-17' }));

// (Through a shell: on Windows npx is a script. A group of its own elsewhere, to stop all of it at the end.)
runtime = spawn(`npx --yes ${wrangler} pages dev site --d1 GUESTBOOK --ip 127.0.0.1 --port ${port} --persist-to data --show-interactive-dev-session=false`, {
  cwd: folder, shell: true, detached: !windows, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CLOUDFLARE_INCLUDE_PROCESS_ENV: 'false', TMPDIR: join(folder, 'tmp'), TEMP: join(folder, 'tmp'), TMP: join(folder, 'tmp') },
});
let said = '', ended = false;
for (const stream of [runtime.stdout, runtime.stderr]) stream.on('data', (text) => { said += text; });
runtime.once('exit', () => { ended = true; });

/** Whether the runtime answers, within three minutes: the first time it has to be downloaded. */
async function ready() {
  for (const until = Date.now() + 180_000; Date.now() < until && !ended;) {
    const res = await fetch(url + '/api/guestbook/config', { signal: AbortSignal.timeout(5000) }).catch(() => null);
    if (res?.ok) return true;
    await new Promise((resolve) => { setTimeout(resolve, 300); });
  }
  return false;
}

let code = 1;
if (await ready()) {
  const tests = spawn(process.execPath, ['--test', ...files], { stdio: 'inherit', env: { ...process.env, GUESTBOOK_URL: url, ADMIN_PASSWORD: password } });
  code = await new Promise((resolve) => { tests.once('exit', (status) => resolve(status ?? 1)); });
} else console.error('Cloudflare’s local runtime did not start.');
if (code) console.error('\nWhat the runtime said:\n' + said.slice(-6000));
process.exit(code);
