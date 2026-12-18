import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// The site's spacing is a 4px base on an 8-point rhythm (the --space-* steps in src/index.css). Every
// padding, margin and gap in px is a multiple of 4, or a 1–2px hairline. Negative margins are left out:
// they place things (centring a shape on its middle, an overlap) rather than space them. The 3D books
// are a drawing, measured in their own units, and are left out too.
const files = ['src/index.css', 'src/site/night.css',
  ...readdirSync('src/site', { withFileTypes: true }).filter((entry) => entry.isDirectory())
    .flatMap((dir) => readdirSync(join('src/site', dir.name)).filter((name) => name.endsWith('.css')).map((name) => join('src/site', dir.name, name)))]
  .filter((file) => !file.endsWith('book3d.css'));

const spacing = /(?<![\w-])((?:padding|margin|gap|row-gap|column-gap|scroll-padding|scroll-margin)(?:-[a-z-]+)?)\s*:\s*([^;}]+)/g;
const px = /(?<![\w.#-])(\d+(?:\.\d+)?)px/g;

test('every padding, margin and gap sits on the 4px grid', () => {
  const off = [];
  for (const file of files) {
    const css = readFileSync(file, 'utf8');
    for (const [, property, value] of css.matchAll(spacing)) {
      for (const [, n] of value.matchAll(px)) {
        const v = Number(n);
        if (v % 4 !== 0 && v !== 1 && v !== 2) off.push(`${file}: ${property}: ${value.trim()}`);
      }
    }
  }
  assert.deepEqual(off, [], 'Off the grid (use a --space-* step, or 1–2px for a hairline):\n' + off.join('\n'));
});

test('content pages share one frame: its padding comes from the frame tokens, not from each page', () => {
  const index = readFileSync('src/index.css', 'utf8');
  assert.match(index, /\.page-shell \{[^}]*padding: var\(--page-top\) var\(--page-x\) var\(--page-bottom\)/);
  const garden = readFileSync('src/site/garden/garden.css', 'utf8');
  assert.doesNotMatch(garden, /\.garden(?:-note|-follow)? \{[^}]*padding/, 'Garden pages sit in the frame; they add no padding of their own');
});
