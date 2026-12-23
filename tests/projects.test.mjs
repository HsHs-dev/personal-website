import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
