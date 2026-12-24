import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { written } from '../src/content/files.ts';
import { cleanReadme, slugOf } from '../src/content/readme.ts';
import { assembled, projectFaults, repositoryOf, wayTo, workFaults } from '../src/content/workModel.ts';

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

const THING = { name: 'Thing', line: 'A thing.', tech: ['C'], source: 'https://github.com/me/thing' };
const ROOM = { lead: 'Things.', cards: ['thing'], sections: [{ id: 'things', name: 'Things', line: 'All.', colour: '#5a92e8', projects: ['thing'], courses: [] }], building: '', end: { title: 'End', line: 'Bye.' } };

test('every project is written as the desk would write it, and stands in one section', () => {
  const files = readdirSync('content/projects'), slugs = files.filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5)), plain = (file) => readFileSync('content/' + file, 'utf8').replaceAll('\r\n', '\n');
  for (const slug of slugs) { const text = plain(`projects/${slug}.json`); assert.equal(written(JSON.parse(text)), text, slug); assert.deepEqual(projectFaults(JSON.parse(text)), [], slug); }
  const room = JSON.parse(plain('work.json'));
  assert.equal(written(room), plain('work.json'));
  assert.deepEqual(workFaults(room, slugs), []);
});

test('what is wrong with a project or with the room is said in words', () => {
  assert.deepEqual([projectFaults(THING), workFaults(ROOM, ['thing'])], [[], []]);
  for (const [more, says] of [[{ name: ' ' }, /name/], [{ source: undefined }, /somewhere to look/], [{ source: 'http://x.example' }, /https/], [{ live: 'javascript:alert(1)' }, /https/], [{ first: '2026-01-01' }, /one day to another/], [{ first: '2026-02-01', last: '2026-01-01' }, /ends before/], [{ card: 'figure:unicorn' }, /drawing/], [{ icon: '../x.png' }, /icon/], [{ onclick: 'x' }, /onclick/]]) assert.match(projectFaults({ ...THING, ...more }, ['notes']).join(), says, JSON.stringify(more));
  assert.deepEqual(projectFaults({ ...THING, source: undefined, live: 'https://thing.example/' }), []);
  const [section] = ROOM.sections;
  for (const [room, there, says] of [[{}, [], /sections/], [ROOM, [], /no project thing/], [ROOM, ['thing', 'lost'], /lost is in no section/], [{ ...ROOM, sections: [section, { ...section, id: 'more' }] }, ['thing'], /two places/], [{ ...ROOM, sections: [section, { ...section, projects: [] }] }, ['thing'], /id of its own/], [{ ...ROOM, cards: ['gone'] }, ['thing'], /card/], [{ ...ROOM, sections: [{ ...section, courses: [{ name: 'X', href: 'x' }] }] }, ['thing'], /course/]]) assert.match(workFaults(room, there).join(), says);
});

test('a project leads to its page, or to its source, or to where it runs', () => {
  const [{ projects: [thing] }] = assembled(ROOM, { thing: THING }, () => true);
  assert.deepEqual([thing.title, thing.group, thing.section, wayTo(thing), wayTo({ ...thing, page: false }), wayTo({ ...thing, page: false, source: undefined, live: 'https://x.example/' })], ['Thing', 'Things', 'things', '/work/thing', 'https://github.com/me/thing', 'https://x.example/']);
  assert.deepEqual([repositoryOf('https://github.com/me/thing.git'), repositoryOf('https://github.com/me/thing/tree/main/a/b'), repositoryOf('https://x.example/me/thing')], [{ name: 'me/thing', path: '' }, { name: 'me/thing', path: 'a/b' }, null]);
  assert.equal(slugOf('Hassan’s thing'), 'hassans-thing');
});
