import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontMatter, parseMarkdown, plainText, wikiLinks } from '../src/content/markdown.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { findPaintings, PAINTBOX, paintedAt } from '../src/content/paintbox.ts';
import { MARKS } from '../src/content/writing.ts';
import { dayAfter, monthsOf, plantOf, readYear, workOn } from '../src/content/year.ts';
import { journey } from '../src/demos/latency/journey.ts';
import { written } from '../src/content/files.ts';
import { buildGarden, gardenFaults, noteFaults, notesOf, picturesOfNote, plainRoom, readNote, writeNote } from '../src/content/gardenModel.ts';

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
  assert.equal(pathology.stage.id, 'seedling', 'a note with no stage is a seedling');
  assert.equal(pathology.kind.id, 'note');
  assert.deepEqual(differential.backlinks.map((b) => b.slug), ['pathology']);
  assert.deepEqual(pathology.backlinks.map((b) => b.slug), ['differential']);
  assert.deepEqual(garden.bookMentions.get('deep-work').map((m) => m.slug), ['differential']);
  assert.equal(garden.resolve('debugging is a differential DIAGNOSIS')?.href, '/garden/differential', 'titles match whatever their case');
  assert.deepEqual(garden.notes.map((n) => n.slug), ['differential', 'broken', 'pathology'], 'newest tended first');
  assert.deepEqual(garden.topics.map((t) => t.id), ['medicine']);
  assert.ok(garden.problems.some((p) => /broken\.md: kind is one of essay, note, log, trail, not "poem"/.test(p)));
  assert.ok(garden.problems.some((p) => /broken\.md: tended is before planted/.test(p)));
  assert.ok(garden.warnings.some((w) => /\[\[Not planted yet\]\]/.test(w)));
  assert.ok(garden.warnings.some((w) => /"stray" is not the name of a note/.test(w)));
});

test('every note, and the room, is written as the desk would write it, and nothing is wrong with them', () => {
  const plain = (file) => readFileSync('content/' + file, 'utf8').replaceAll('\r\n', '\n'), room = JSON.parse(plain('garden.json'));
  assert.equal(written(room), plain('garden.json'));
  assert.deepEqual(gardenFaults(room), []);
  for (const name of readdirSync('content/garden')) { const text = plain('garden/' + name); assert.equal(writeNote(readNote(text).draft), text, name); assert.deepEqual(noteFaults(readNote(text).draft, room), [], name); }
});

test('a note goes into a form and comes out the same, whatever is in it', () => {
  const draft = { ...readNote('---\ntitle: x\nplanted: 2026-12-01\n---\nWords.').draft, title: '[Brackets]: and "quotes"', kind: 'essay', stage: 'budding', topics: ['Medicine', 'علوم الحاسوب'], stamps: ['exam-week'], summary: 'true', sure: '"Said"', colour: '#aa3344', paper: 'ruled', cover: '/garden/covers/x--a1.webp', grew: [{ date: '2026-12-16', stage: 'budding', text: 'More: words' }, { date: '2026-12-09', stage: '', text: 'Linked' }], other: { mood: 'calm', reads: ['a', 'b'] }, body: '---\n\n## Not a header\n' };
  assert.deepEqual(readNote(writeNote(draft)).draft, draft);
  // What somebody typed over several lines stays in its place in the header.
  assert.equal(readNote(writeNote({ ...draft, title: 'One\nplanted: 1999-01-01' })).draft.planted, '2026-12-01');
});

const ROOM = { ...plainRoom, topics: [{ id: 'medicine', name: 'Medicine and me' }], stamps: [{ id: 'exam', words: 'Exam week', colour: '#b3372c', shape: 'box' }] };
test('phases, topics and stamps are the room’s; a section has the notes chosen for it, or those that fit', () => {
  const note = (title, more, day) => `---\ntitle: ${title}\n${more}planted: 2026-12-0${day}\n---\nWords.\n`;
  const { notes, topics, problems } = buildGarden({ a: note('A', 'kind: essay\nstage: evergreen\ntopics: [Medicine]\nstamps: [exam]\n', 1), b: note('B', 'topics: [Zebras]\n', 2), c: note('C', 'kind: essay\n', 3), d: note('D', 'stage: rotten\nstamps: [none]\n', 4) }, { room: ROOM });
  assert.deepEqual(topics.map(({ id, name }) => [id, name]), [['medicine', 'Medicine and me'], ['zebras', 'Zebras']]);
  const of = (section) => notesOf({ id: 'x', name: 'X', look: 'list', ...section }, notes).map(({ slug }) => slug);
  assert.deepEqual([of({}), of({ notes: ['c', 'gone', 'a'] }), of({ of: { kind: 'essay' } }), of({ of: { kind: 'essay', stage: 'evergreen' } }), of({ of: { stamp: 'exam' } }), of({ of: { topic: 'zebras' } }), of({ most: 2 })], [['d', 'c', 'b', 'a'], ['c', 'a'], ['c', 'a'], ['a'], ['a'], ['b'], ['d', 'c']]);
  assert.match(problems.join(), /d\.md: stage is one of seedling, budding, evergreen, not "rotten"/);
  assert.match(problems.join(), /d\.md: there is no stamp "none"/);
});

test('what is wrong with the room is said in words', () => {
  assert.deepEqual(gardenFaults(ROOM), []);
  const [stage] = ROOM.stages, [section] = ROOM.sections;
  for (const [more, says] of [[{ stages: [] }, /at least one phase/], [{ stages: [stage, stage] }, /same id/], [{ stages: [{ ...stage, ink: 'gold' }] }, /its ink/], [{ kinds: [{ id: 'Essay', name: 'Essay', many: 'Essays' }] }, /can’t be the id/], [{ stamps: [{ id: 'x', words: '', colour: 'red', shape: 'box' }] }, /no name[\s\S]*colour/], [{ sections: [] }, /“all”/], [{ sections: [section, { id: 'x', name: 'X', look: 'cards', of: { stamp: 'lost' } }] }, /asks for a stamp/], [{ now: { ...ROOM.now, items: [{ label: '', text: 'x' }] } }, /Now card/], [{ now: { ...ROOM.now, letters: [{ date: '2026-12-25', text: ' ' }] } }, /Now page needs/], [{ now: { ...ROOM.now, letters: [{ date: '2026-12-25', text: 'a' }, { date: '2026-12-25', text: 'b' }] } }, /same day/], [{ topics: [{ id: 'a', name: 'A, B' }] }, /no commas/], [{ words: {} }, /small words/]]) assert.match(gardenFaults({ ...ROOM, ...more }).join('\n'), says, JSON.stringify(more));
  assert.ok(gardenFaults({}).length);
});

test('the pictures a note asks for are known by their names', () => {
  assert.deepEqual(picturesOfNote('---\ntitle: X\nplanted: 2026-12-01\ncover: /garden/covers/x--a.webp\npreview: /garden/previews/x--b.jpg\n---\n![](/garden/images/x/one-a1.webp)\n\n![Old](old.png "A line")\n\n![](https://elsewhere.example/y.png)\n'), ['covers/x--a.webp', 'previews/x--b.jpg', 'images/x/one-a1.webp', 'images/old.png']);
});

test('words with a card behind them, and a star with an aside; links on a card count', () => {
  assert.deepEqual(parseMarkdown('A [wild *idea*]{Not **yet** [[Moss]].} here.[*]{By the way.} An [x] {y}, [a](/b){c}, []{d}.')[0].lines[0], [
    { kind: 'text', text: 'A ' }, { kind: 'tip', text: 'wild *idea*', note: [{ kind: 'text', text: 'Not ' }, { kind: 'strong', text: 'yet' }, { kind: 'text', text: ' ' }, { kind: 'wiki', target: 'Moss', text: 'Moss' }, { kind: 'text', text: '.' }] },
    { kind: 'text', text: ' here.' }, { kind: 'tip', text: '', note: [{ kind: 'text', text: 'By the way.' }] },
    { kind: 'text', text: ' An [x] {y}, ' }, { kind: 'link', text: 'a', href: '/b' }, { kind: 'text', text: '{c}, []{d}.' },
  ]);
  assert.deepEqual(wikiLinks(parseMarkdown('A [word]{See [[Moss]].}')).map(({ target }) => target), ['Moss']);
});

test('the help at the desk has an example of everything the parser knows', () => {
  const seen = new Set();
  const look = (value) => { if (Array.isArray(value)) value.forEach(look); else if (value && typeof value === 'object') { if (value.kind) seen.add(value.kind); Object.values(value).forEach(look); } };
  for (const { what, write } of MARKS) {
    const blocks = parseMarkdown(write);
    look(blocks);
    // One that says nothing special would be a mistake in the example.
    if (what !== 'Paragraph') assert.ok(!blocks.every((block) => block.kind === 'paragraph' && block.lines.flat().every(({ kind }) => kind === 'text')), what);
  }
  const known = [...readFileSync('src/content/markdown.ts', 'utf8').split('const inlinePattern')[0].matchAll(/\{ kind: ([^;}]+)/g)].flatMap(([, kinds]) => kinds.split('|').map((kind) => kind.trim().slice(1, -1)));
  assert.ok(known.length > 12);
  assert.deepEqual(known.filter((kind) => !seen.has(kind)), []);
});

test('every painting of the Paintbox is there, by day and by night, large and small, and is painted by its function', () => {
  const all = PAINTBOX.flatMap((group) => group.all.map(({ id }) => id));
  assert.equal(new Set(all).size, all.length);
  for (const id of all) for (const night of [false, true]) for (const large of [false, true]) assert.ok(existsSync('public' + paintedAt(id, { night, large })), paintedAt(id, { night, large }));
  assert.equal(readdirSync('public/garden/drawings').length, all.length * 4);
  const drawn = [...readFileSync('scripts/paintbox.py', 'utf8').matchAll(/^@draws\ndef (\w+)/gm)].map(([, name]) => name.replace(/_$/, '').replaceAll('_', '-'));
  assert.deepEqual([...drawn].sort(), [...all].sort());
  assert.deepEqual(findPaintings('turtle').flatMap((group) => group.all.map(({ id }) => id)), ['tortoise']);
  assert.deepEqual(findPaintings('RAMADAN').flatMap((group) => group.all.map(({ id }) => id)), ['dates', 'crescent', 'fanous']);
});

test('an icon in a line, and what only looks like one; at a title and at a section', () => {
  assert.deepEqual(parseMarkdown('A :carrot:, std::vector::size, 10:30:00 and `:bee:`.')[0].lines[0], [{ kind: 'text', text: 'A ' }, { kind: 'painting', name: 'carrot', text: '' }, { kind: 'text', text: ', std::vector::size, 10:30:00 and ' }, { kind: 'code', text: ':bee:' }, { kind: 'text', text: '.' }]);
  const source = '---\ntitle: Moss\nplanted: 2026-12-18\nicon: snail\n---\n\nWords.\n';
  assert.equal(writeNote(readNote(source).draft), source);
  assert.equal(buildGarden({ moss: source }).notes[0].icon, 'snail');
  assert.match(buildGarden({ moss: source.replace('snail', 'unicorn') }).problems[0], /no icon "unicorn"/);
  assert.match(gardenFaults({ ...plainRoom, sections: [{ ...plainRoom.sections[0], icon: 'unicorn' }] })[0], /no icon “unicorn”/);
  assert.deepEqual(gardenFaults({ ...plainRoom, icons: { grown: '', links: 'carrot' } }), []);
});

test('highlights and slips of paper', () => {
  assert.deepEqual(parseMarkdown('A ==word or two== here, 1 == 2.\n\n> [!By the way] First.\n> Second, with [[a link]].'), [
    { kind: 'paragraph', lines: [[{ kind: 'text', text: 'A ' }, { kind: 'mark', text: 'word or two' }, { kind: 'text', text: ' here, 1 == 2.' }]] },
    { kind: 'aside', title: 'By the way', lines: [[{ kind: 'text', text: 'First.' }], [{ kind: 'text', text: 'Second, with ' }, { kind: 'wiki', target: 'a link', text: 'a link' }, { kind: 'text', text: '.' }]] },
  ]);
});

test('"About this garden" shows everything a note can be made of', () => {
  const source = readFileSync(new URL('../content/garden/about-this-garden.md', import.meta.url), 'utf8'), { body } = frontMatter(source), used = new Set();
  const look = (pieces) => pieces.forEach((piece) => { used.add(piece.kind); if (piece.note) look(piece.note); });
  for (const block of parseMarkdown(body)) {
    used.add(block.kind === 'list' && block.ordered ? 'numbered list' : block.kind === 'heading' ? 'heading ' + block.level : block.kind);
    look(block.content ?? []); (block.lines ?? block.items ?? []).forEach(look);
  }
  for (const kind of ['heading 2', 'heading 3', 'paragraph', 'quote', 'aside', 'list', 'numbered list', 'code', 'image', 'rule', 'text', 'strong', 'em', 'mark', 'link', 'wiki', 'painting', 'tip']) assert.ok(used.has(kind), kind);
});

test('the demo of latency: distance and pipe add up, and the pipe matters only for what is large', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  // 10 KB over 2,000 km at 8 Mbps (1 KB in a millisecond): three times there and back, and 10 ms of pouring.
  const small = journey(2000, 8, 10);
  near(small.total, 3 * 20 + 10); near(small.pouring, 10); near(small.waiting, 60);
  for (const [km, mbps, kb] of [[9000, 20, 60], [9000, 20, 3000], [100, 1, 3000], [18000, 1000, 3000]]) {
    const { legs, total, waiting, pouring } = journey(km, mbps, kb);
    near(waiting + pouring, total); near(legs.at(-1).till, total);
    legs.slice(1).forEach((leg, i) => assert.ok(leg.from >= legs[i].from && leg.till > leg.from));
  }
  const gain = (kb) => journey(9000, 20, kb).total / journey(9000, 200, kb).total;
  assert.ok(gain(60) < 1.05); assert.ok(gain(3000) > 1.5);
});

test('a demo in a note is not taken for a picture of its', () => {
  assert.deepEqual(picturesOfNote('---\ntitle: A\nplanted: 2027-01-02\n---\n\n![Play](demo:latency)\n\n![A snail](snail.webp)\n'), ['images/snail.webp']);
});

const gitHub = (from, counts) => { const days = counts.map((contributionCount, i) => ({ date: dayAfter(from, i), contributionCount })), weeks = []; for (let i = 0; i < days.length; i += 7) weeks.push({ contributionDays: days.slice(i, i + 7) }); return { data: { user: { contributionsCollection: { contributionCalendar: { weeks } } } } }; };
test('the year’s bed reads what GitHub answers, and nothing that only looks like it', () => {
  const counts = Array.from({ length: 371 }, (_, i) => i % 5), year = readYear(gitHub('2025-12-28', counts));
  assert.deepEqual(year, { from: '2025-12-28', days: counts, repos: [], work: [] });
  assert.equal(dayAfter(year.from, 370), '2027-01-02');
  for (const wrong of [null, {}, { errors: [{}] }, gitHub('2025-12-29', counts), gitHub('2025-12-28', counts.slice(0, 20)), gitHub('2025-12-28', counts.map(() => '3'))]) assert.equal(readYear(wrong), null);
  const months = monthsOf(year);
  assert.deepEqual(months.map(({ name }) => name), ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
  assert.ok(months.every(({ week }, i) => !i || week - months[i - 1].week >= 3));
});
test('the more there was on a day, the more comes up, and always the same', () => {
  assert.equal(plantOf(0, 3), undefined);
  for (let at = 0; at < 371; at++) {
    const sizes = [1, 3, 7, 15, 400].map((count) => plantOf(count, at));
    assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b)); assert.ok(sizes[0] < 2 && sizes[1] < 4 && sizes[2] < 8 && sizes[3] < 12 && sizes[3] === sizes[4]);
  }
});
test('a day names the public projects there was work on, and never a private one', () => {
  const answer = gitHub('2025-12-28', Array.from({ length: 371 }, () => 5)), on = (nameWithOwner, isPrivate, ...days) => ({ repository: { nameWithOwner, isPrivate }, contributions: { nodes: days.map(([date, commitCount]) => ({ occurredAt: date + 'T08:00:00Z', commitCount })) } });
  answer.data.user.contributionsCollection.commitContributionsByRepository = [on('me/open', false, ['2025-12-29', 1], ['2027-01-02', 2], ['2020-01-01', 1]), on('me/secret', true, ['2027-01-02', 1]), on('me/unsaid', undefined, ['2027-01-02', 1]), on('me/other', false, ['2027-01-02', 3])];
  const year = readYear(answer);
  assert.deepEqual(year.repos, ['me/open', 'me/other']); assert.ok(!JSON.stringify(year).includes('secret'));
  assert.deepEqual(workOn(year, 370), [{ repo: 'me/other', name: 'other', commits: 3 }, { repo: 'me/open', name: 'open', commits: 2 }]);
  assert.deepEqual(workOn(year, 1), [{ repo: 'me/open', name: 'open', commits: 1 }]); assert.deepEqual(workOn(year, 2), []);
});
