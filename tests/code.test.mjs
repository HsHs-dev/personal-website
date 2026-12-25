import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokens } from '../src/content/code.ts';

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
