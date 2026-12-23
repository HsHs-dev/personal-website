import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cleanReadme, parseProfile, slugOf } from '../scripts/readme.mjs';

test('the profile README becomes sections, projects and courses', () => {
  const { groups, building } = parseProfile(`# Hi

## Explore by domain <img src="x.svg" />

### Graphics and games

Drawing with math.

| Project | What it is |
| :-- | :-- |
| **[Pytri](https://github.com/HsHs-dev/pytri)**<br><sub>Python, Pygame</sub> | A rotating triangle. [Play](https://example.com/) |
| **[Hassan's thing](https://github.com/HsHs-dev/thing)** | A thing. |

**Courses:** [CS50](https://github.com/HsHs-dev/cs50-games) · [Other](https://example.com)

### Empty

Nothing yet.

## On my workbench

- **Building:** Figmouse, an app.
`);
  assert.deepEqual(groups.map((g) => [g.name, g.line, g.projects.length, g.courses.length]), [['Graphics and games', 'Drawing with math.', 2, 2], ['Empty', 'Nothing yet.', 0, 0]]);
  assert.deepEqual(groups[0].projects[0], { name: 'Pytri', line: 'A rotating triangle.', tech: ['Python', 'Pygame'], source: 'https://github.com/HsHs-dev/pytri', live: 'https://example.com/', open: 'Play' });
  assert.equal(slugOf("Hassan's thing"), 'hassans-thing');
  assert.equal(building, 'Figmouse, an app.');
  assert.throws(() => parseProfile('# Nothing here'), /Explore by domain/);
});

test('a README becomes a page: practical sections, badges, markup and emoji stay on GitHub', () => {
  const { body, images } = cleanReadme(`# 🚀 Tool

[![build](https://img.shields.io/x)](https://ci) A tool that <b>does</b> a thing,
over two lines. See [the guide](docs/guide.md) and [the top](#tool).

![Tool](./shot.png)

## ✨ Features

* **🍅 Fast** — very.
  still the same item.
* Small

| File | What |
| :-- | :-- |
| **\`main.c\`** | The start |

## Getting Started

### Prerequisites

gcc

\`\`\`bash
# not a heading
make
\`\`\`

## Empty

## Example

\`\`\`sh
$ tool
\`\`\`

## License

MIT
`, { title: 'Tool', base: 'https://github.com/me/tool/blob/HEAD/' });
  assert.equal(body, `A tool that does a thing, over two lines. See [the guide](https://github.com/me/tool/blob/HEAD/docs/guide.md) and the top.

![Tool](picture:shot.png)

## Features

- **Fast** — very. still the same item.
- Small

- **main.c**: The start

## Example

\`\`\`sh
$ tool
\`\`\`
`);
  assert.deepEqual(images, ['shot.png']);
});

for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name]; // (run from a git hook, these would point at this project)
process.env.GIT_ALLOW_PROTOCOL = 'file'; // (git no longer fetches from a folder by itself; the test's GitHub is one)
test('a page is only taken away when its README is really gone, not when GitHub cannot be reached', () => {
  const here = mkdtempSync(join(tmpdir(), 'projects-')), github = join(here, 'github'), clones = join(here, 'clones'), site = join(here, 'site');
  const git = (folder, ...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' });
  const commit = (name, files) => {
    const folder = join(github, name);
    if (!existsSync(folder)) { mkdirSync(folder, { recursive: true }); git(folder, 'init', '-q'); git(folder, 'config', 'uploadpack.allowFilter', 'true'); }
    for (const file of readdirSync(folder)) if (file !== '.git') rmSync(join(folder, file));
    for (const [file, content] of Object.entries(files)) writeFileSync(join(folder, file), content);
    git(folder, 'add', '-A'); git(folder, 'commit', '-q', '-m', 'A change');
  };
  // As the script clones: the history and the names of the files, but each file only when it is asked for.
  const clone = (name) => { rmSync(join(clones, name), { recursive: true, force: true, maxRetries: 5 }); mkdirSync(clones, { recursive: true }); execFileSync('git', ['clone', '-q', '--filter=blob:none', '--no-checkout', pathToFileURL(join(github, name)).href, join(clones, name)], { stdio: 'pipe' }); };
  const gone = (name) => git(join(clones, name), 'remote', 'set-url', 'origin', pathToFileURL(join(here, 'unreachable')).href);
  const run = () => spawnSync(process.execPath, [resolve('scripts/projects.mjs'), '--from', clones], { cwd: site, encoding: 'utf8' });
  const page = join(site, 'content/projects/thing.md'), picture = join(site, 'public/work/thing/shot.webp');
  const readme = `# Thing\n\n${'A thing that does what it says. '.repeat(8)}\n\n![Thing](shot.png)\n\n![Elsewhere](../elsewhere.png)\n`, shot = readFileSync('public/apple-touch-icon.png');
  try {
    mkdirSync(join(site, 'content'), { recursive: true });
    commit('HsHs-dev', { 'README.md': '# Hi\n\n## Explore by domain\n\n### Things\n\nThings.\n\n| Project | What it is |\n| :-- | :-- |\n| **[Thing](https://github.com/HsHs-dev/thing)** | A thing. |\n' });
    commit('thing', { 'README.md': readme, 'shot.png': shot });
    clone('HsHs-dev'); clone('thing');
    const first = run();
    assert.equal(first.status, 0, first.stderr);
    assert.ok(existsSync(page) && existsSync(picture), 'a page and its picture');

    // GitHub goes away before the README could be read; and then, before the picture could be.
    clone('thing'); gone('thing');
    const stopped = run();
    assert.notEqual(stopped.status, 0, 'no README: said, not guessed');
    assert.match(stopped.stderr, /unreachable/, 'and why');
    assert.match(stopped.stderr, /Run it again/);
    assert.ok(existsSync(page) && existsSync(picture), 'nothing was taken away');
    clone('thing'); git(join(clones, 'thing'), 'show', 'HEAD:README.md'); gone('thing');
    assert.notEqual(run().status, 0, 'no picture: said, not guessed');
    assert.ok(existsSync(page) && existsSync(picture), 'nothing was taken away');

    // On Windows git may hand the page out with other line endings; it is still a README's page, and follows it.
    writeFileSync(page, readFileSync(page, 'utf8').replaceAll('\n', '\r\n'));
    commit('thing', { 'README.md': readme + '\n\nA new last line.\n', 'shot.png': shot }); clone('thing');
    assert.equal(run().status, 0);
    assert.match(readFileSync(page, 'utf8'), /A new last line\./);

    // The README was really deleted: the project is a row that leads to GitHub.
    commit('thing', { 'main.c': 'int main;' }); clone('thing');
    const last = run();
    assert.equal(last.status, 0, last.stderr);
    assert.ok(!existsSync(page) && !existsSync(picture));
    assert.equal(JSON.parse(readFileSync(join(site, 'content/work.json'), 'utf8')).projects.thing.page, false);
  } finally { rmSync(here, { recursive: true, force: true, maxRetries: 5 }); }
});

test('the list, the pages and the pictures agree', () => {
  const work = JSON.parse(readFileSync('content/work.json', 'utf8'));
  const slugs = work.groups.flatMap((g) => g.projects);
  assert.deepEqual([...slugs].sort(), Object.keys(work.projects).sort());
  const files = readdirSync('content/projects').map((f) => f.slice(0, -3));
  for (const slug of files) assert.ok(work.projects[slug], `content/projects/${slug}.md has no row in the profile`);
  const known = readFileSync('src/site/work/Figure.tsx', 'utf8');
  for (const [slug, project] of Object.entries(work.projects)) {
    if (!project.page) continue;
    const text = readFileSync(`content/projects/${slug}.md`, 'utf8');
    assert.doesNotMatch(text, /\]\((readme|picture):/, `${slug} still waits for a picture: npm run projects`);
    for (const [, src] of text.matchAll(/!\[[^\]]*\]\((\/work\/[^)\s]+)/g)) { assert.ok(existsSync('public' + src), src); assert.ok(work.pictures[src], src + ' has no size'); }
    for (const [, name] of text.matchAll(/(?:figure:|^card: )([\w-]+)/gm)) assert.ok(name === 'live' ? project.live : new RegExp(`\\b${name}: \\(\\)`).test(known), `${slug} asks for a drawing called ${name}`);
  }
});
