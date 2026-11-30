import { test } from 'node:test';
import assert from 'node:assert/strict';
import { googleEdition } from '../scripts/book-lookup.mjs';

test('secondary catalog keeps Arabic metadata and requires the requested edition', () => {
  const rows = [
    ['Title', 'النظرات'],
    ['Author', 'مصطفى لطفي المنفلوطي'],
    ['ISBN', '1527311120, 9781527311121'],
  ];
  const html = Buffer.from(
    '<meta charset="utf-8"><table>' +
      rows
        .map(
          ([label, value]) =>
            '<tr class="metadata_row"><td class="metadata_label">' +
            label +
            '</td><td class="metadata_value">' +
            value +
            '</td></tr>',
        )
        .join('') +
      '</table>',
  );
  assert.equal(googleEdition(html, '9781527311121').title, 'النظرات');
  assert.equal(
    googleEdition(html, '1527311120').author,
    'مصطفى لطفي المنفلوطي',
  );
  assert.equal(googleEdition(html, '9780735211292'), undefined);
});
