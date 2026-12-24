import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { finish, parseAbout, readDraft, readOutline, whatChanged, writeDraft, writeOutline } from '../src/content/aboutModel.ts';
import { asOutline } from '../src/site/admin/pad.ts';
import { drawingSet, drawKeepsake, findArt, readAbout } from '../scripts/about.ts';

const page = (...stops) => ['# Hi.', '', 'Walk with me.', '', ...stops, '## Where to next?', '', '🧭', '', 'Who knows.'].join('\n');
const one = (keepsakes, story = 'A story.') => page('## 2003: Najran', '', ...keepsakes, '', story, '');
const kept = (...lines) => { const { stops, problems } = parseAbout(one(lines), findArt); assert.deepEqual(problems, []); return stops[0].keepsakes; };
const wrong = (source) => parseAbout(source, findArt).problems.join('\n');

test('the About room is read from its file: greeting, stops with their years, and the open end', () => {
  const about = parseAbout(page('## 2003: Najran', '', '🎮 A game controller', '⚽', '', 'Born in **Najran**.', '', 'And more.', ''), findArt);
  assert.deepEqual(about.problems, []);
  assert.equal(about.greeting, 'Hi.');
  assert.equal(about.intro, 'Walk with me.');
  assert.deepEqual(about.stops.map(({ year, place }) => [year, place]), [['2003', 'Najran'], [undefined, 'Where to next?']]);
  assert.equal(about.stops[0].story.length, 2);
  assert.deepEqual(about.stops[0].keepsakes, [{ art: '/about/keepsakes/video-game.svg', label: 'A game controller' }, { art: '/about/keepsakes/soccer-ball.svg', label: 'Soccer ball' }]);
});

test('a keepsake is an emoji (flags and people too), several, a drawing by name, a picture of my own, or a note', () => {
  assert.deepEqual(kept('🇸🇩 Home', '🧑🏽‍💻 Me', '🖥️ A computer').map(({ art }) => art), ['flag-sudan', 'technologist-medium-skin-tone', 'desktop-computer'].map((name) => `/about/keepsakes/${name}.svg`));
  assert.equal(kept('🎮 ⚽⛵ 🎒').length, 4);
  assert.deepEqual(kept(':desk-lamp: A reading lamp'), [{ art: '/about/keepsakes/desk-lamp.svg', label: 'A reading lamp' }]);
  assert.deepEqual(kept('~~done in 2 years~~', '"again"').map(({ note, crossed }) => [note, crossed]), [['done in 2 years', true], ['again', false]]);
  const mine = parseAbout(one(['camel.png My uncle’s camel']), (what) => (what.kind === 'file' ? { src: '/about/keepsakes/' + what.what, name: '' } : findArt(what)));
  assert.deepEqual(mine.stops[0].keepsakes, [{ art: '/about/keepsakes/camel.png', label: 'My uncle’s camel' }]);
});

test('a stop may have no keepsakes, and a story may be in Arabic', () => {
  const { stops, problems } = parseAbout(page('## 2025: الرياض', '', 'كتبت أول خادم لي.', ''), findArt);
  assert.deepEqual(problems, []);
  assert.deepEqual(stops[0].keepsakes, []);
});

test('what is wrong in the file is said in words, with its line', () => {
  assert.match(wrong(page('## 2024 Riyadh', '', 'A story.', '')), /line 5: a stop is its year and its name, as "## 2003: Najran"/);
  assert.match(wrong('# Hi.\n\n## 2003: Najran\n\nA story.'), /end the file with a heading that has no year/);
  assert.match(wrong(one(['🎮 A game', 'I was born in Najran.'])), /line 8: the keepsakes and the story need an empty line between them/);
  assert.match(wrong(one(['🎉 I graduated from medical school that summer, and then I did something else entirely.'])), /put an empty line before it/);
  assert.match(wrong(one([':flying-camel: Mine'])), /OpenMoji has no drawing called flying-camel/);
  assert.match(wrong(one(['camel.png My uncle’s camel'])), /there is no camel\.png in public\/about\/keepsakes/);
  assert.match(wrong(page('## 2003: Najran', '', '🎮', '')), /"Najran" has no story yet/);
  assert.match(wrong(one([], '### A part')), /has no headings of its own/);
  assert.match(wrong('## 2003: Najran\n\nA story.\n\n## Next\n\nMore.'), /begins with the greeting/);
  assert.match(parseAbout(page('## 2010: Later', '', 'One.', '', '## 2003: Earlier', '', 'Two.', ''), findArt).warnings.join(), /2003 comes after 2010/);
});

test('my own file has nothing wrong in it, and every drawing it asks for can be drawn', () => {
  const { stops, problems } = readAbout();
  assert.deepEqual(problems, []);
  const own = readdirSync('public/about/keepsakes');
  for (const { keepsakes } of stops) for (const { art } of keepsakes) {
    const name = art?.split('/').at(-1);
    if (name && !own.includes(name)) assert.match(drawKeepsake(name.replace('.svg', '')), /^<svg /, name);
  }
});

test('a keepsake is drawn in blue ink, a little unsteady, and the same way every time', () => {
  const drawing = drawKeepsake('laptop');
  assert.equal(drawing, drawKeepsake('laptop'));
  assert.match(drawing, /feDisplacementMap/);
  assert.match(drawing, /#25307a/);
  assert.doesNotMatch(drawing, /#000\b/);
  assert.match(readFileSync('public/about/keepsakes/LICENSE.txt', 'utf8'), /CC BY-SA 4\.0/);
});

test('the desk writes the file as it was: read and written again, nothing moves', () => {
  const source = readFileSync('tests/fixtures/about.md', 'utf8').replaceAll('\r\n', '\n');
  assert.equal(writeDraft(readDraft(source).draft), source);
  // My own file may be written by hand, and less tidily; put in order once, it stays so.
  const mine = writeDraft(readDraft(readFileSync('content/about.md', 'utf8')).draft);
  assert.equal(writeDraft(readDraft(mine).draft), mine);
  // Whatever is typed in the form is read back as it was meant.
  const draft = { greeting: 'Hi\nthere', intro: '', stops: [
    { year: '2024', place: ' Riyadh ', keepsakes: [], story: '🎉 I graduated!\n\n\n\n- one\n- two' },
    { year: '2025', place: 'الرياض', keepsakes: [{ kind: 'emoji', what: '🎮', label: '' }, { kind: 'name', what: 'desk-lamp', label: 'A lamp' }, { kind: 'file', what: 'me-1a.webp', label: 'Me' }, { kind: 'note', what: 'again', label: '' }, { kind: 'crossed', what: 'never', label: '' }], story: '“I quit,” I said.' },
    { year: '', place: 'Next', keepsakes: [], story: '"All in quotes"' },
  ] };
  const { draft: again, faults } = readDraft(writeDraft(draft));
  assert.deepEqual(faults, []);
  assert.equal(again.greeting, 'Hi there');
  assert.deepEqual(again.stops.map(({ year, place, story }) => [year, place, story]), [['2024', 'Riyadh', '🎉 I graduated!\n\n- one\n- two'], ['2025', 'الرياض', '“I quit,” I said.'], ['', 'Next', '"All in quotes"']]);
  assert.deepEqual(again.stops.map(({ keepsakes }) => keepsakes.map(({ kind, what, label }) => [kind, what, label])), [[], draft.stops[1].keepsakes.map(({ kind, what, label }) => [kind, what, label]), []]);
  assert.equal(writeDraft(again), writeDraft(draft));
});

test('a story that would be read as a stop of its own is refused in the form', () => {
  const { draft } = readDraft(page('## 2003: Najran', '', 'A story.', ''));
  draft.stops[0].story = 'A story.\n## 2004: Smuggled in';
  assert.match(finish(draft, findArt).faults.map(({ stop, words }) => stop + ' ' + words).join(), /^0 a story has no headings/);
});

test('the history says what was changed', () => {
  const was = readDraft(page('## 2003: Najran', '', '🎮', '', 'Born.', '', '## 2010: Computer', '', 'It arrived.', '')).draft;
  const now = structuredClone(was);
  assert.equal(whatChanged(was, structuredClone(was)), 'changed the order');
  now.stops.splice(2, 0, { year: '2027', place: 'Networks', keepsakes: [], story: 'Packets.' });
  now.stops[0].keepsakes = [];
  assert.equal(whatChanged(was, now), 'changed 2003 Najran, added 2027 Networks');
  now.stops.splice(1, 1); now.greeting = 'Hello.';
  assert.equal(whatChanged(was, now), 'changed the greeting, changed 2003 Najran, added 2027 Networks, took out 2010 Computer');
  const renamed = structuredClone(was); renamed.stops[1].place = 'The first computer';
  assert.equal(whatChanged(was, renamed), 'changed 2010 The first computer');
});

test('every drawing the desk offers can be written, and is found again', () => {
  const { groups, drawings } = drawingSet();
  assert.ok(drawings.length > 4000);
  assert.equal(new Set(drawings.map(([name]) => name)).size, drawings.length);
  for (const [name, emoji, group] of drawings) {
    assert.ok(groups[group]);
    const [keepsake] = readDraft(page('## 2003: Najran', '', (emoji || `:${name}:`) + ' A label', '', 'Story.', '')).draft.stops[0].keepsakes;
    assert.equal(keepsake.label, 'A label', name);
    assert.equal(findArt(keepsake)?.src, `/about/keepsakes/${name}.svg`, name);
  }
});

test('a stop has the outline of its place, or the one chosen for it', () => {
  const { stops, problems } = parseAbout(page('## 2003: Najran', '', 'One.', '', '## 2010: Computer {star}', '', 'Two.', '', '## 2014: Sakaka', '', 'Three.', ''), findArt);
  assert.deepEqual(problems, []);
  assert.deepEqual(stops.map(({ place, shape }) => [place, shape]), [['Najran', 'flag'], ['Computer', 'star'], ['Sakaka', 'circle'], ['Where to next?', 'x']]);
  assert.match(writeDraft(readDraft(page('## 2003: Najran {heart}', '', 'One.', '')).draft), /^## 2003: Najran \{heart\}$/m);
  assert.match(wrong(page('## 2003: Najran {banana}', '', 'One.', '')), /line 5: there is no outline called banana\. There are: flag, dome/);
});

test('an outline drawn by hand is written as its points, no larger or finer than its place on the path', () => {
  const at = (points) => parseAbout(page(`## 2003: Najran {${points}}`, '', 'One.', ''), findArt);
  assert.deepEqual(at('-20,14 0,-25.5 20,14; -9,2 9,2').stops[0].shape, [[[-20, 14], [0, -25.5], [20, 14]], [[-9, 2], [9, 2]]]);
  const source = page('## 2003: Najran {-20,14 0,-25.5; -9,2 9,2}', '', 'One.', '');
  assert.match(writeDraft(readDraft(source).draft), /\{-20,14 0,-25\.5; -9,2 9,2\}/);
  for (const bad of ['1,2', '900,0 1,1', '1,2 3', Array(500).fill('1,2').join(' '), '1,1 2,2; <b>1</b>']) assert.match(at(bad).problems.join(), /drawn outline cannot be read/, bad);
});

test('what is drawn on the pad becomes an outline of the usual size, with its corners', () => {
  const dense = (...corners) => ({ points: corners.slice(1).flatMap(([x2, y2], i) => Array.from({ length: 50 }, (_, k) => [corners[i][0] + ((x2 - corners[i][0]) * k) / 49, corners[i][1] + ((y2 - corners[i][1]) * k) / 49, 0.5, k])) });
  const [square] = asOutline([dense([100, 100], [300, 100], [300, 300], [100, 300], [100, 100])]);
  assert.deepEqual(square, [[-25, -32], [25, -32], [25, 18], [-25, 18], [-25, -32]]);
  // As large when it was drawn small, and never more points than are read again.
  assert.deepEqual(asOutline([dense([10, 10], [30, 10], [30, 30], [10, 30], [10, 10])]), [square]);
  const scribble = { points: Array.from({ length: 4000 }, (_, i) => [200 + Math.sin(i) * 150, 200 + Math.cos(i * 1.7) * 150, 0.5, i]) };
  assert.ok(readOutline(writeOutline(asOutline([scribble]))));
  assert.equal(asOutline([{ points: [[5, 5, 0.5, 0]] }]), null);
});
