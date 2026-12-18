import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createRenderer } from '../scripts/share-cards.mjs';

const door = () => '<rect width="60" height="96" fill="#7a4a2b"/>';
const sketch = () => ({ lines: ['M20 170H520', 'M20 120H520'], dots: [[100, 100]] });
const cards = await createRenderer();

test('a link preview is a 1200x630 JPEG', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'share-'));
  const card = { path: '/library/x', palette: 'library', eyebrow: 'Library · Want to read', title: 'Deep Work', text: 'by Cal Newport', picture: { kind: 'cover', aspect: 0.66, spine: '#6b4a2e', title: 'Deep Work' } };
  await cards.render(card, join(dir, 'x.jpg'), { door, sketch });
  const { width, height, format } = await sharp(await readFile(join(dir, 'x.jpg'))).metadata();
  assert.deepEqual([width, height, format], [1200, 630, 'jpeg']);
});

test('a long title is set smaller, in three lines at most, none running into the picture', () => {
  const fit = cards.fitTitle('Top 10 Games You Can Play in Your Head, By Yourself, and Several More Besides', 640);
  assert.ok(fit.size < 76 && fit.lines.length <= 3);
  for (const line of fit.lines) assert.ok(cards.width(line, fit.font, fit.shown) <= 640);
});

test('Arabic is shaped and set in Aref Ruqaa, a mixed line keeping every letter', () => {
  const fit = cards.fitTitle('الداء والدواء', 640);
  assert.equal(fit.font, 'Aref Ruqaa:700');
  // Joined letters are narrower than the same letters apart: the shaping ran.
  assert.ok(cards.width('بب', 'Aref Ruqaa:700', 40) < 2 * cards.width('ب', 'Aref Ruqaa:700', 40));
  // "by" and an Arabic name: both halves drawn (a missing letter would measure nothing).
  assert.ok(cards.width('by مصطفى', 'Bricolage Grotesque:400', 28) > cards.width('by ', 'Bricolage Grotesque:400', 28) + 20);
});
