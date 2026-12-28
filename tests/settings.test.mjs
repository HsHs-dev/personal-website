import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
// The settings that no other test would miss: how long things are kept, and which Node everything runs on.

test('every picture, sound and drawing in public/ has a rule for how long it is kept', () => {
  const rules = [];
  let path = '';
  for (const line of readFileSync('public/_headers', 'utf8').split(/\r?\n/)) {
    if (line.startsWith('/')) path = line.trim();
    if (/^\s+Cache-Control:/.test(line)) rules.push(new RegExp('^' + path.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$'));
  }
  const files = readdirSync('public', { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile() && /\.(webp|png|jpe?g|svg|gif|avif|ico|mp3|pdf)$/.test(entry.name))
    .map((entry) => (entry.parentPath + '/' + entry.name).replaceAll('\\', '/').replace(/^public/, ''));
  assert.ok(files.length > 500);
  // (A note's drawings and pictures go in folders that are still empty.)
  assert.deepEqual([...files, '/garden/covers/a-note.png', '/garden/images/a-drawing.png', '/garden/previews/a-note.png'].filter((file) => !rules.some((rule) => rule.test(file))), []);
});

test('one version of Node, said once: the workflows read it, the guide names it, and older ones are warned', () => {
  const version = readFileSync('.nvmrc', 'utf8').trim();
  assert.match(version, /^\d+$/);
  assert.ok(readFileSync('README.md', 'utf8').includes('Node ' + version));
  for (const name of readdirSync('.github/workflows')) {
    const text = readFileSync('.github/workflows/' + name, 'utf8');
    assert.equal(text.match(/node-version-file: \.nvmrc/g)?.length, text.match(/actions\/setup-node@/g)?.length, name);
    assert.doesNotMatch(text, /node-version:/, name);
  }
  const { engines } = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(engines?.node, '>=22.19');
  assert.deepEqual(JSON.parse(readFileSync('package-lock.json', 'utf8')).packages[''].engines, engines);
});

test('the short addresses lead to my other houses, where the site says they are', async () => {
  const { me } = await import('../src/content/me.ts'), { readFile } = await import('node:fs/promises');
  const ways = new Map((await readFile('public/_redirects', 'utf8')).split(/\r?\n/).filter((line) => line.startsWith('/')).map((line) => { const [from, to, status] = line.split(/\s+/); return [from, to + ' ' + status]; }));
  for (const name of ['github', 'linkedin', 'x']) for (const from of ['/' + name, `/${name}/`]) assert.equal(ways.get(from), me.links[name] + ' 302', from);
});

test('every typeface comes in its two parts (scripts/fonts.py), so that a page loads only the letters it shows', () => {
  const files = readdirSync('src', { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile() && /\.(tsx?|css)$/.test(entry.name)).map((entry) => (entry.parentPath + '/' + entry.name).replaceAll('\\', '/'));
  assert.deepEqual(files.filter((file) => !file.startsWith('src/fonts/') && readFileSync(file, 'utf8').includes('@fontsource')), [], 'import src/fonts/<name>.css instead: scripts/fonts.py makes it');
  for (const file of files.filter((name) => name.startsWith('src/fonts/'))) for (const [, own] of readFileSync(file, 'utf8').matchAll(/url\(\.\/([^)]+)\)/g)) assert.ok(existsSync('src/fonts/' + own), file + ' asks for ' + own);
});

test('the colophon tells the truth: its colours are used on the site, and every typeface of the site is on it', () => {
  const code = readdirSync('src', { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile() && /\.(css|tsx?)$/.test(entry.name))
    .map((entry) => readFileSync(entry.parentPath + '/' + entry.name, 'utf8').toLowerCase()).join('\n');
  const { colors } = JSON.parse(readFileSync('docs/design/tokens.json', 'utf8'));
  assert.deepEqual(Object.keys(colors).filter((name) => !code.includes(colors[name].toLowerCase())), []);
  const wall = readFileSync('src/site/colophon/Colophon.tsx', 'utf8').toLowerCase();
  const packages = Object.keys(JSON.parse(readFileSync('package.json', 'utf8')).dependencies).filter((name) => name.startsWith('@fontsource'));
  assert.ok(packages.length > 5);
  assert.deepEqual(packages.map((name) => name.split('/')[1].replaceAll('-', ' ')).filter((name) => !wall.includes(name)), []);
});
