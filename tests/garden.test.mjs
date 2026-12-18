import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontMatter, parseMarkdown, plainText, wikiLinks } from '../src/content/markdown.ts';
import { buildGarden, parseNow } from '../src/content/gardenModel.ts';

test('the house Markdown reads blocks and inline marks, and keeps code exactly as written', () => {
  const blocks = parseMarkdown([
    '## Why I started',
    '',
    'A **bold** idea, an *aside*, `code`, a [link](https://example.com) and [[Another note|that note]].',
    '',
    '> Common things are common.',
    '> — every attending',
    '',
    '- one',
    '- two',
    '',
    '```c',
    'int main(void) {',
    '',
    '    return 0;',
    '}',
    '```',
    '',
    '![A pencil sketch](sketch.png "My first drawing")',
    '',
    '---',
    '',
    '## Why I started',
  ].join('\n'));
  assert.deepEqual(blocks.map((b) => b.kind), ['heading', 'paragraph', 'quote', 'list', 'code', 'image', 'rule', 'heading']);
  assert.equal(blocks[0].id, 'why-i-started');
  assert.equal(blocks[7].id, 'why-i-started-2', 'repeated headings get their own address');
  assert.deepEqual(blocks[1].lines[0].map((p) => p.kind), ['text', 'strong', 'text', 'em', 'text', 'code', 'text', 'link', 'text', 'wiki', 'text']);
  assert.deepEqual(blocks[1].lines[0][9], { kind: 'wiki', target: 'Another note', text: 'that note' });
  assert.equal(blocks[2].by[0].text, 'every attending');
  assert.equal(blocks[4].text, 'int main(void) {\n\n    return 0;\n}', 'the empty line inside the code stays');
  assert.deepEqual(blocks[5], { kind: 'image', alt: 'A pencil sketch', src: 'sketch.png', caption: 'My first drawing' });
  assert.equal(wikiLinks(blocks)[0].target, 'Another note');
  assert.match(plainText(blocks), /A bold idea/);
  // Snake case and maths are not italics.
  assert.deepEqual(parseMarkdown('my_var_name and 2*3*4')[0].lines[0].map((p) => p.kind), ['text']);
});

test('a note header holds text, lists, yes or no, and lists written line by line', () => {
  const { fields, body } = frontMatter('---\ntitle: "A: title"\ntopics: [Medicine, Systems]\nfeatured: true\ngrew:\n  - 2026-12-16 budding: Added the habits\n  - 2026-12-09: Linked\n---\nThe note.');
  assert.deepEqual(fields, { title: 'A: title', topics: ['Medicine', 'Systems'], featured: true, grew: ['2026-12-16 budding: Added the habits', '2026-12-09: Linked'] });
  assert.equal(body, 'The note.');
});

test('the garden links its notes both ways, to books too, and says what is wrong in a note', () => {
  const garden = buildGarden({
    'differential': '---\ntitle: Debugging is a differential diagnosis\nkind: essay\nstage: budding\ntopics: [Medicine]\nplanted: 2026-12-02\ngrew:\n  - 2026-12-16 budding: Added the habits\n---\nLike [[Pathology as a decision tree]], and [[Deep Work]] too.\n',
    'pathology': '---\ntitle: Pathology as a decision tree\nplanted: 2026-12-01\n---\nSee [[differential|the essay]] and [[Not planted yet]].\n',
    'broken': '---\ntitle: Broken\nkind: poem\nplanted: 2026-12-05\ntended: 2026-12-01\n---\n',
  }, { books: [{ slug: 'deep-work', title: 'Deep Work' }], covers: { differential: '/garden/covers/differential.png', stray: '/garden/covers/stray.png' } });
  const differential = garden.notes.find((n) => n.slug === 'differential');
  const pathology = garden.notes.find((n) => n.slug === 'pathology');
  assert.equal(differential.tended, '2026-12-16', 'last tended: the newest growth');
  assert.equal(differential.cover, '/garden/covers/differential.png');
  assert.equal(pathology.stage, 'seedling', 'a note with no stage is a seedling');
  assert.equal(pathology.kind, 'note');
  assert.deepEqual(differential.backlinks.map((b) => b.slug), ['pathology']);
  assert.deepEqual(pathology.backlinks.map((b) => b.slug), ['differential']);
  assert.deepEqual(garden.bookMentions.get('deep-work').map((m) => m.slug), ['differential']);
  assert.equal(garden.resolve('debugging is a differential DIAGNOSIS')?.href, '/garden/differential', 'titles match whatever their case');
  assert.deepEqual(garden.notes.map((n) => n.slug), ['differential', 'broken', 'pathology'], 'newest tended first');
  assert.deepEqual(garden.topics.map((t) => t.slug), ['medicine']);
  assert.ok(garden.problems.some((p) => /broken\.md: kind is essay, note, log or trail/.test(p)));
  assert.ok(garden.problems.some((p) => /broken\.md: tended is before planted/.test(p)));
  assert.ok(garden.warnings.some((w) => /\[\[Not planted yet\]\]/.test(w)));
  assert.ok(garden.warnings.some((w) => /"stray" is not the name of a note/.test(w)));
});

test('the Now card reads one "Label: what" per line', () => {
  assert.deepEqual(parseNow('# a comment\nupdated: 2026-12-18\nBuilding: Quoll\nLearning: C++\n'), { updated: '2026-12-18', items: [{ label: 'Building', text: 'Quoll' }, { label: 'Learning', text: 'C++' }] });
});
