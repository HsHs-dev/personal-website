import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
// What the guest book accepts as a page (src/guestbook/doc.ts): the last word on what a stranger may send.
const { outputFiles } = await build({ entryPoints: ['src/guestbook/doc.ts'], bundle: true, format: 'esm', write: false, logLevel: 'silent' });
const { cleanName, imagesOf, LIMIT, MAX_IMAGES, MAX_ITEMS, MAX_POINTS, validate } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const good = {
  stroke: { type: 'stroke', t: 0, pen: 'pencil', color: '#222222', size: 4, points: [[0, 0, 0.5, 0], [10, -12, 1, 16]] },
  shape: { type: 'shape', t: 1, shape: 'arrow', color: '#7B2d26', size: 3, fill: false, x1: 0, y1: 0, x2: 50, y2: 50 },
  text: { type: 'text', t: 2, text: 'مرحبا 👋', font: 'caveat', color: '#7b2d26', size: 32, x: 10, y: 60, rotate: -3 },
  sticker: { type: 'sticker', t: 3, sticker: 'rug', x: 5, y: 5, scale: 1, rotate: 0 },
  image: { type: 'image', t: 4, image: 'abc123', x: 0, y: 0, w: 200, h: 150, rotate: 4, frame: 'polaroid', caption: 'me' },
};
const page = (...items) => ({ v: 1, paper: 'lined', frame: false, items });

test('a page with one of everything is accepted, and so is one at the very edges', () => {
  assert.equal(validate(page(...Object.values(good))), null);
  assert.equal(validate(page()), null);
  assert.equal(validate(page({ ...good.sticker, x: LIMIT, y: -LIMIT, scale: 10, rotate: 180 }, { ...good.text, text: '👋'.repeat(500), size: 400 }, { ...good.image, caption: 'x'.repeat(80), w: 4000, h: 8 })), null);
});
test('what is no page is refused', () => {
  for (const [doc, why] of [
    [null, 'not a page'], ['page', 'not a page'], [{}, 'unknown version'], [{ ...page(), v: 2 }, 'unknown version'], [{ ...page(), paper: 'gold' }, 'unknown paper'],
    [{ ...page(), frame: 'yes' }, 'bad frame'], [{ ...page(), items: {} }, 'too many things on the page'], [page(null), 'bad item'], ...[-1, undefined, '0', 1e8 + 1].map((t) => [page({ ...good.stroke, t }), 'bad time']), [page({ type: 'script', t: 0 }), 'unknown item'],
  ]) assert.equal(validate(doc), why, JSON.stringify(doc));
});
test('one wrong thing in any item refuses the page', () => {
  const wrong = {
    stroke: { pen: ['crayon'], color: ['red', '#12345', 'url(x)', '#222222;x', 'x#222222', 5], size: [0, 201, NaN, '4'], points: [[], 'x'] },
    shape: { shape: ['star'], color: ['red'], size: [0, 101], fill: ['no', undefined], x1: [LIMIT + 1, null], y1: [-LIMIT - 1], x2: ['5'], y2: [Infinity] },
    text: { text: ['x'.repeat(501), 5], font: ['arial'], color: ['red', undefined], size: [7, 401], x: [LIMIT + 1], y: ['0'], rotate: [181, -181] },
    sticker: { sticker: ['toString', 'skull'], x: [-LIMIT - 1], y: [NaN], scale: [0, 11], rotate: [181, -181] },
    image: { image: ['../../secret1', 'secret1/..', 'abc', 'a'.repeat(25), 'ABC123', 5], frame: ['none'], caption: ['x'.repeat(81), null], x: [LIMIT + 1], y: [undefined], w: [7, 4001], h: [7, 4001], rotate: [181, -181] },
  };
  for (const [kind, fields] of Object.entries(wrong)) for (const [field, values] of Object.entries(fields)) for (const value of values) {
    assert.equal(validate(page({ ...good[kind], [field]: value })), 'bad ' + kind, `${kind}.${field} = ${String(value).slice(0, 20)}`);
  }
  for (const point of [[0, 0, 0.5], [0, 0, 1.1, 0], [0, 0, 0.5, -1], [0, 0, 0.5, 0, 0], [LIMIT + 1, 0, 0.5, 0], [0, '0', 0.5, 0], 'xxxx']) assert.equal(validate(page({ ...good.stroke, points: [point] })), 'bad point', JSON.stringify(point));
});
test('there is a limit to things, ink and pictures', () => {
  assert.equal(validate(page(...Array(MAX_ITEMS).fill(good.sticker))), null);
  assert.equal(validate(page(...Array(MAX_ITEMS + 1).fill(good.sticker))), 'too many things on the page');
  // The ink is counted over the whole page, not a stroke at a time.
  const half = { ...good.stroke, points: Array(MAX_POINTS / 2).fill([0, 0, 0.5, 0]) };
  assert.equal(validate(page(half, half)), null);
  assert.equal(validate(page(half, half, good.stroke)), 'too much ink');
  const pictures = Array.from({ length: MAX_IMAGES + 1 }, (_, i) => ({ ...good.image, image: 'image' + i }));
  assert.equal(validate(page(...pictures)), 'too many pictures');
  // The same picture twice is one picture.
  const twice = page(...pictures.slice(1), pictures[1]);
  assert.equal(validate(twice), null);
  assert.deepEqual(imagesOf(twice), pictures.slice(1).map((p) => p.image));
});
test('a name is one tidy line of up to 40 characters, or no name', () => {
  assert.equal(cleanName('  Leila \n  Hassan\u200b\u202e '), 'Leila Hassan');
  assert.equal(cleanName('Leila\nHassan'), 'Leila Hassan');
  assert.equal(cleanName('👋'.repeat(40)), '👋'.repeat(40));
  for (const none of ['', '   ', '\u200b', 'x'.repeat(41), null, 5]) assert.equal(cleanName(none), null);
});
