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

test('catalogue titles are tidied for the shelf', async () => {
  const { tidyTitle } = await import('../src/content/libraryModel.ts');
  assert.equal(tidyTitle("Computer Systems: A Programmer's Perspective (3rd Edition)"), 'Computer Systems: A Programmer’s Perspective');
  assert.equal(tidyTitle('Clean Code [Revised]'), 'Clean Code');
  assert.equal(tidyTitle('The Elements of Computing Systems, second edition'), 'The Elements of Computing Systems, second edition');
  assert.equal(tidyTitle('النظرات'), 'النظرات');
});

test('an SVG cover is drawn at full height', async () => {
  const { rasterise } = await import('../scripts/cover.mjs'), { COVER_HEIGHT } = await import('../src/content/libraryModel.ts');
  const sharp = (await import('sharp')).default;
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="270pt" height="360pt" viewBox="0 0 270 360"><rect width="270" height="360" fill="#e8d6a8"/><path d="M40 60 H230 V90 H40 Z" fill="#222"/></svg>');
  const png = await rasterise(svg);
  const { format, height } = await sharp(png).metadata();
  assert.equal(format, 'png');
  assert.equal(height, COVER_HEIGHT);
});
