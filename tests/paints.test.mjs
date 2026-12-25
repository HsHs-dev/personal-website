import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { files, paints } from '../scripts/paints.mjs';
import { tokens } from '../src/content/code.ts';

const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

test('the paint to take home is the paint on the walls', () => {
  for (const [path, text] of Object.entries(files())) assert.equal(readFileSync(path, 'utf8'), text, path + ' is out of date: npm run paints');
});

test('every word stays readable in every paint', () => {
  for (const [id, paint] of Object.entries(paints)) {
    assert.equal(paint.terminal.length, 16, id);
    for (const under of ['ground', 'raised']) {
      for (const word of ['ink', 'comment', 'keyword', 'string', 'function', 'number', 'type', 'error']) {
        const c = contrast(paint[word], paint[under]);
        assert.ok(c >= 4.5, `${id}: ${word} on ${under} is only ${c.toFixed(1)} to 1`);
      }
    }
    // Colour 0 is for backgrounds; the other fifteen are written with.
    for (const [i, hex] of paint.terminal.entries()) if (i) assert.ok(contrast(hex, paint.ground) >= 4.5, `${id}: terminal colour ${i}`);
  }
});

test('code is marked by kind, and stays the same code', () => {
  const samples = {
    c: ['int f(void) {\n  return 0x1F; // yes\n}', { type: 'int', function: 'f', keyword: 'return', number: '0x1F', comment: '// yes' }],
    ts: ['const a = await get(`/x`);', { keyword: 'const', function: 'get', string: '`/x`' }],
    py: ['def f(x):\n    return "no" # why', { keyword: 'def', function: 'f', string: '"no"', comment: '# why' }],
    sh: ['echo "$HOME" # here', { keyword: 'echo', string: '"$HOME"' }],
    sql: ["SELECT * FROM t WHERE id = 3", { keyword: 'SELECT', number: '3' }],
    json: ['{ "a": "b", "n": 1 }', { type: '"a"', string: '"b"', number: '1' }],
    css: ['.a { color: #fff; }', { type: '.a', function: 'color', number: '#fff' }],
    html: ['<a href="/x">x</a>', { keyword: '<a', type: 'href', string: '"/x"' }],
  };
  for (const [lang, [text, kinds]] of Object.entries(samples)) {
    const found = tokens(text, lang);
    assert.equal(found.map((token) => token.text).join(''), text, lang);
    for (const [kind, word] of Object.entries(kinds)) assert.equal(found.find((token) => token.kind === kind)?.text, word, `${lang}: ${kind}`);
  }
  assert.deepEqual(tokens('anything (at all)', 'whatever'), [{ text: 'anything (at all)' }]);
  for (const lang of ['c', 'ts', 'py', 'lua', 'html']) assert.equal(tokens('"never closed /* <!-- [[ `', lang).map((token) => token.text).join(''), '"never closed /* <!-- [[ `');
});
