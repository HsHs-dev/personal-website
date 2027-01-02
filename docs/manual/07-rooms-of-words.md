# 7. Rooms of words: Garden, Work, CV, and the rest

**In short:** these rooms turn text files into pages. In all of them, content and code are strictly apart, and small interactive drawings are placed into the text by name.

*How the content gets in: [notes](#how-a-note-gets-in) and [projects](#how-a-project-gets-in) below, [About](06-about-and-library.md#how-your-story-gets-in) and [the Library](06-about-and-library.md#how-a-book-gets-in) in chapter 6.*

## Build it up

### Step 1: text in a file

```md
---
title: Debugging is a differential diagnosis
stage: budding
---
The first thing you learn on a ward is to **not** guess.
```

Vite can import every file of a folder at build time with [`import.meta.glob`](https://vite.dev/guide/features#glob-import). So a new note needs no code: put a file in the folder.

### Step 2: Markdown to React, not to HTML

The common way is Markdown → HTML string → `dangerouslySetInnerHTML`. The prop has that name for a reason: whatever ends up in the string becomes part of the page. `markdown.ts` never makes a string. It makes *data*:

```ts src/content/markdown.ts
export type Block =
  | { kind: 'heading'; level: 2 | 3; content: Inline[]; plain: string; id: string }
  | { kind: 'paragraph'; lines: Inline[][] }
```

and `Markdown.tsx` turns each kind into an element with a `switch`. React escapes all text. There is no place where markup could slip in.

A second gift: the same data answers other questions. How long is the note? Which notes does it link to? What are its headings? Each is a short function over blocks, and no HTML is parsed again. If you have written an interpreter, you know this shape: a parser, a tree, and several walks over it.

### Step 3: links that know both ends

`[[Another note]]` is resolved by title or file name. While building the Garden, each link is also written down at its *target*: that is where "Notes that link here" comes from. A link to a note that does not exist is not an error. It shows as *not planted yet*, because writing the link first is how gardens grow.

### How a note gets in

A note is one file: a header with what is *about* it, and its words. The room is another file, `content/garden.json`.

```
content/garden/*.md ──┐
content/garden.json ──┼─ gardenModel.ts: is it right? who links to whom? which section? ─→ house.ts ─→ the room, the feed, the previews
public/garden/**  ────┘
```

Why is a note one file, when a book is a record and a page beside it? Because of who writes it. Notes also come from other programs, and nearly all of them (Obsidian, for one) write a header on top of Markdown. One file can be opened anywhere, and carried away from here one day.

The interesting part is what is *not* in the notes. A note says `stage: budding`, and nothing about what budding is called, how it is drawn, or which phase comes after it. That is in the room, once. So a phase can be renamed for a hundred notes by changing one line, and a new one needs no code. It used to be code: a type with three names in it, and components that knew them (`'Budding' ? … : …`). When something that you want to change lives in a `switch`, it is data that has not moved out yet.

The price: the compiler no longer knows the phases, so `stage: buding` is not a red line in the editor any more. Something else has to notice, and `noteFaults` does, at the desk, on the server and in the build. Moving a rule out of the types means writing a check. [Decision 23](decisions/023-the-garden-is-data.md).

Two small things that took thought:

- **Any colour, and still readable.** You choose a colour for a phase. Pale yellow words on pale paper can't be read, so the CSS takes your colour's hue and sets its lightness itself: `oklch(from var(--tint) min(l, 0.46) c h)`. By night it is the other way round.
- **A stamp is never straight, and never moves.** Its tilt is computed from the names of the note and the stamp. `Math.random()` would tilt it anew on every visit, and the page drawn at build time would not match the one in the browser.

### Step 4: a drawing in the middle of a text

A project's page is Markdown too. A picture whose address starts with `figure:` is not a picture:

```md
![Press them.](figure:notes)
```

`Figure.tsx` looks the name up in one object, `figures`, and renders a React component there. The text does not know React, and the component does not know which page it is on. Add a name to the object, and every page can use it.

### How a project gets in

A project is a record (`content/projects/pytri.json`), a page beside it if it has something to say (`pytri.md`), and a folder of pictures. `content/work.json` holds the room: the sections, what is in each, the cards at the top, and the words around them. It is the Library's shape again, for the Library's reasons.

```
content/work.json ────────┐
content/projects/*.json ──┼─ workModel.ts: is it right? in which section? ─→ house.ts ─→ the room, the CV, the previews
content/projects/*.md ────┘                                        └─────→ work/pages.ts ─→ the pages
public/work/**  ─→ scripts/pictures.ts: how large is each? ─→ pictures.ts
```

It was not always so. The room used to be *generated* from your GitHub profile, and every run wrote the list anew. That is pleasant until you want something GitHub has no place for: another order, a client's project without a public source, a better line. Two owners for one text means that one of them loses. Now the site owns the room, and GitHub is something you *bring from*, when you ask: a new project with its README, or the new dates of an old one. [Decision 22](decisions/022-the-site-owns-the-work-room.md).

One thing still follows. A page with `"readme": true` in its record is its README, and is brought up to date with it. Change one word at the desk and the mark goes, because now it is yours.

`readme.ts` turns a README into a page: practical sections stay on GitHub, tables become lists, badges and emoji go. It is plain text in and out, so the test for it is one long string.

And why does a script measure the pictures? A browser that knows the size of a picture keeps the place free for it, so nothing jumps when it arrives. Written by hand such numbers go wrong; measured while the site is built, they can't.

### Step 5: a PDF that is also a page

The CV exists once, as a PDF. `src/site/cv/read.ts` reads out of it every line with its exact place, size, weight and link. The page draws the same sheet from that. Then `model.ts` searches the *words* for claims it can prove: where the CV says "finite state machine", a click opens a playable one. If a new CV no longer says it, the mark is simply gone. The PDF stays the single source, and nothing has to be kept in step by hand.

## Pieces

### `src/content/markdown.ts`
The parser: text to blocks and inline pieces, the header between `---` lines, `wikiLinks`, `plainText`. A tooltip, `[words]{what pops up}`, is a kind like any other: its card holds inline pieces of its own. No imports, so the site and the scripts share it.

### `src/site/Markdown.tsx`
Blocks to elements. A room can show pictures its own way through the `picture` prop. In the feed nothing can pop up, so `plain: true` in its links puts a tooltip's words in brackets instead.

### `src/site/Tip.tsx`, `src/site/tip.css`
A tooltip: words with dots under them, or a star, and a card. The card is a *popover*: the browser puts it over everything, and closes it with Escape or a click elsewhere. What is left for us is where it stands (above the words, below them when there is no room, and never over the edge) and the mouse: it opens after 90 ms, so that passing over doesn't, and stays for 220 ms after you leave, so that you can reach a link on it. A tap, Enter and Space open it too. The words are a `<span role="button">`, because a real button can't go on over the end of a line.

### `src/site/Demo.tsx`, `src/site/demos.ts`, `src/site/demo.css`
Something to play with in the middle of a text: `![What to do with it](demo:name)`. `demos.ts` finds every file in `src/demos` by itself (`import.meta.glob`), and each becomes a piece of code of its own that is fetched only when the reading comes near. `Demo.tsx` is the card around it. If the demo breaks, only the card says so, and the note stays. The demos themselves are not described here: they belong to the notes they are in.

### `src/site/CopyCode.tsx`, `src/site/copy.css`
The button on every piece of code. If the browser won't copy (an old one, or a page that isn't https), it selects the code and says to press Ctrl C.

### `src/content/code.ts`, `src/site/Code.tsx`, `src/site/code.css`
Colours for the code in a note. `tokens` cuts the code into comments, strings, numbers, keywords, types and functions, with one regular expression a language; it is not a parser, and doesn't need to be. The name after the three backticks chooses the language: c, cpp, java, js, ts, python, sh, sql, lua, asm, css, html, json. Any other is shown in one colour. The colours are in `code.css`, and only the Garden has them.

### `src/site/uses/Uses.tsx`, `src/site/uses/DeskDrawing.tsx`, `src/site/uses/theDesk.ts`, `src/site/uses/uses.css`
My desk, at `/uses`: one drawing, and the same things in words under it for whoever can't or won't point. The words are in `content/hall.json` (`desk`), changed in the back office under the hall. The drawing is SVG, 1366 by 800; each thing is a function (`Laptop`, `Glasses`, …) that draws itself. At night one dark shape is laid over the table, and what glows by itself, the screen and the keyboard, is drawn after it. The keyboard's keys are computed from `ROWS`, and carry the codes of real keys: that is how yours press them. **To add a thing:** its name in `ON_DESK` (`hallModel.ts`), a function that draws it, a `thing('…')` line where it stands, and its place for the card in `OVER`.

### `src/site/uses/touch.ts`
What makes a thing jump when it is touched, and also what stands on the drawn screen: the drawing imports this file twice, once as code and once as text (`?raw`). So keep it short enough for the screen: 11 lines of 60 letters.

### `src/content/gardenModel.ts`
All notes at once: reads each header (`readNote`) and writes it back letter for letter (`writeNote`), says what is wrong with a note or with the room, resolves links, collects backlinks and topics, and puts the notes into their sections (`notesOf`). `problems` stop the build; `warnings` only tell. `bedOf` gives a note without a drawing one of the four painted beds, from its name, so it is the same every time.

### `src/site/garden/GardenIndex.tsx`, `src/site/garden/GardenNote.tsx`, `src/site/garden/GardenFollow.tsx`
The front page with its sections and filters, one note with its margins, and how to follow by feed. The first two take a `garden`, so the desk can show them one that isn't online yet.

### `src/site/garden/NowPage.tsx`
The page at `/now`: what I'm doing these days, from `now.letters` in `content/garden.json`. It exists once there is one; the older ones can still be read there. The Now card's lines and the open book stand beside it.

### `src/site/garden/GardenSearch.tsx`, `src/site/garden/Plants.tsx`, `src/site/garden/garden.css`
The search's wording and shortcut; the plants, the phases' labels, the rubber stamps, a note's cover and the small paintings beside the headings (`Drawing`, `Titled`); the look. The green over the top of the pages and the meadow under them are backgrounds of the room itself, `--paint-top` and `--paint-end` in `garden.css`, with other pictures at night. In a note, `---` is a small bed of plants.

### `src/site/garden/Contents.tsx`
What is in a note. In the margin it rests as a stem with a twig for every heading; the green on it is how far you have read, and the leaf is where you are. Come near and the names unfold. On a phone, or a window without a margin, it is a slip over the text that opens with a tap. It is one list in the page: only `garden.css` knows of the two shapes. On a screen of 1840 pixels or more there is room for the names, so they are always there; the same place in `garden.css` makes a note wider and its letters larger as the screen grows, so a line stays about 80 letters long.

### `src/content/paintbox.ts`
The Paintbox's list: every small painting there is, its name, its group, and the words it is found by. The page, the desk's picker, the Markdown and the checks of a note all read this one.

### `src/site/garden/Painting.tsx`, `src/site/garden/painting.css`
One painting in a page. Both pictures are named in its style, by day and by night, and CSS takes the one that fits: nothing has to be known while the page is drawn on the server.

### `src/site/garden/Paintbox.tsx`, `src/site/garden/paintbox.css`
The page at `/garden/paintbox`, and `PaintingSheets`, which the desk shows too. The browser is told to skip the sheets that aren't on the screen (`content-visibility`), so their pictures wait. The pictures are WebP to be light; whoever downloads one gets a PNG, made in the browser from the large one. `/garden/paintbox#carrot` opens the carrot.

### `src/content/water.ts`
How many cans bring a plant into flower, and what is said there.

### `src/site/garden/Watering.tsx`, `src/site/garden/watering.css`
Beside every note, in the margin that comes along while you read; on a phone, under the text. A can, a plant with eleven steps side by side in one picture, and how many people have watered it: one visitor is one, however many cans, and nothing is shown before the first. A tap is one can, holding pours on, ten bring the flower and somebody to look at it. `pouring` is one loop that does the work, sixty times a second: it lifts, pours, puts down, and tells the drops and the sound, so they can't drift apart. React hears only of whole cans. The browser remembers a visitor's own cans (`localStorage`); the server counts the people. The scene is drawn at 300 by 320 and made smaller with `--small`, so `rose.ts` always works in the same pixels.

### `src/site/garden/rose.ts`
The water itself, on a canvas: every drop leaves with a speed of its own, falls faster and faster, and splashes on the earth or on a leaf. It says when drops land, and that is when the rain is heard.

### `src/site/garden/Year.tsx`, `src/site/garden/year.css`, `src/content/year.ts`
The year's bed: a section of the Garden's front page with a plot for every day of the last twelve months, a column for every week. What comes up depends on how much GitHub counted that day (`plantOf`): bare earth, a sprout, leaves, a flower, a large flower. The plants are one strip of thirteen pictures, and a label stands where a note was planted here. React makes an element only for the days with something in them. The whole bed is one slider for the keyboard and for screen readers: the arrow keys go from day to day, and the line under it says which. A press (or Enter) opens a slip of paper with everything pushed on that day, project by project; its commits are asked for only then. Where the numbers come from is in [the server's chapter](09-the-server.md).

### `scripts/paintbox.py`
Paints them: a function for each, on a square of 100 by 100, by day and by night, 1000 pixels wide and small. The brushes are in `garden-paint.py`, but `Card.wash` is watercolour that can be looked at closely: a sharp wet edge where the pigment dries last, back-runs where the water stood, and the tooth of the paper. `--sheet out.png` puts all of them on one sheet. All of them take about a quarter of an hour. `python3 scripts/paintbox.py sign` paints the wooden board that leads back to the Garden (`BackSign` in `Plants.tsx`), and `watering` the can and the growing plant, `year` the year's bed and its plants, `about` the drawing over “About this garden” and the one in it: a scene put together out of finished icons (`put` in `scene`), to start from for a cover of your own.

### `scripts/garden-paint.py`
Paints all of it, into `public/garden/paint`, by day and by night: `python3 scripts/garden-paint.py` for everything, or with names (`meadow snail`) for some. No photograph or stock drawing is in it. A plant is a function with a few outlines, `Sheet.wash` fills an outline like watercolour does (thin in the middle, dark at the rim, grain from the paper), and a pen goes round it, a little beside the colour. The same seed gives the same hand, so the night is the same picture under other paints: `DAY` and `NIGHT`, at the top.

### `src/site/search/search.ts`
Matching and ranking. Text is *folded* first: no accents, no tashkeel, one form of alef. Each folded letter remembers where it came from, so the right letters of the original can be marked.

### `src/site/search/SearchDialog.tsx`, `src/site/search/search.css`
The dialog, shared by Library and Garden. It is generic: it takes a `run` function and a way to show a row.

### `src/site/work/grow.ts`
A project's icon grows into its page, and back. The browser makes the movement (`document.startViewTransition`): it moves whatever has the same `view-transition-name` before and after a change. The names are given for that half second only, because a name must be the only one of its kind on a page. `useRoute` asks it at every change of page; anywhere but in Work it changes nothing. How it moves is at the end of `work.css`.

### `src/site/work/Work.tsx`, `src/site/work/Project.tsx`, `src/site/work/Rows.tsx`, `src/site/work/Back.tsx`
The room, a project's page, and the list of projects as apps.

### `src/content/workModel.ts`
A project's record and the room's file: their types, everything that can be wrong with them in words (`projectFaults`, `workFaults`), and the room put together (`assembled`). Used by the site, the desk, the server and the commands.

### `src/content/readme.ts`
A README as a page of this site (`cleanReadme`), and an address from a name (`slugOf`).

### `src/site/work/pages.ts`
Loads the project pages with the Work room's code, not with the whole site.

### `scripts/pictures.ts`, `src/site/pictures.ts`, `src/site/Moving.tsx`
The size of every picture in `public/work` and `public/garden/images`, and its recording if it has one, measured while the site is built; and where the rooms ask for them. The desk puts pictures there that are not online yet (`Borrowed`). `Moving` plays a recording, unless less motion was asked for.

### `src/site/work/Figure.tsx`
The registry of drawings (step 4), plus recordings with a pause button.

### `src/site/work/figures/ladder.tsx`, `src/site/work/figures/KeyPad.tsx`, `src/site/work/figures/Digits.tsx`, `src/site/work/figures/RequestTrace.tsx`, `src/site/work/figures/History.tsx`, `src/site/work/figures/Triangle.tsx`, `src/site/work/figures/Projection.tsx`, `src/site/work/figures/LiveFrame.tsx`
The drawings. `ladder.tsx` holds six small ones built from bars. `Digits` runs your RISC-V network's real weights in the browser. `RequestTrace` walks one request through your assembly server. `KeyPad` plays Memory Sequence on a photograph.

### `src/site/work/figures/note.ts`, `src/site/work/figures/colours.ts`, `src/site/work/figures/keypad.json`
The game's notes made with Web Audio, the nine colours every figure uses, and where the keys are in the photograph.

### `src/site/work/AppIcon.tsx`, `src/site/work/Glass.tsx`, `src/site/work/GlassStrip.tsx`, `src/site/work/work.css`
Icons (a new project gets its first letter), the glass bar, the drop that flows to the section you tap, and the look.

### `src/site/work/lens.ts`
Why the bar looks like glass and not like fog. Blur alone is frost. Real glass is clear, and shows its shape by *bending* what is behind it, most at the rim. So the bar has three layers: a clear sheet whose rim bends, frost over the middle where the names are, and light on top that follows the pointer.

The bending is a picture. For every point of the pill, its red and green say how far to the side the page is seen there, and an SVG `feDisplacementMap` does the rest. Only Chrome, Edge and their relatives run such a filter behind an element ([Safari and Firefox don't yet](https://bugs.webkit.org/show_bug.cgi?id=245510)); elsewhere `bends()` says no, and the frost goes all the way to the edge.

`RIM` is how wide the bent part is, `BEND` how strongly. How clear the middle is, is `--tint` in `work.css`: lower is clearer. It cannot go much lower at night: with white letters passing under it, the names are at 4.6 to 1, and 4.5 is the least that counts as readable.

### `src/site/cv/Cv.tsx`, `src/site/cv/cv.css`
The sheet, the *lenses* (Typography shows the type sizes, Responsive narrows the page) and the panel with a proof.

### `src/site/cv/model.ts`
Where claims are found. The phrases it looks for are in the list `claims`.

### `src/site/cv/proofs.tsx`, `src/site/cv/Answers.tsx`
What opens for each claim.

### `src/site/cv/read.ts`
From a PDF to blocks and lines, and why a PDF can't be the CV. It is used twice: by the build, and by the desk, which reads a new CV in the browser before you publish it.

### `src/site/cv/cv.json`, `scripts/cv.mjs`
The sheet as data (**generated**, never edit it) and the script that reads the PDF.

### `src/site/colophon/Colophon.tsx`, `src/site/colophon/colophon.css`
The wall of posters. Many numbers on it are counted from the real content, so they stay true.

### `scripts/record.ts`
The house record on that wall: the first day, how many changes since, and the last one, read from git in every build. A host may fetch only the newest changes, so the build asks for the rest; if it doesn't get them, the card says less, never something wrong.

### `src/site/lost/Lost.tsx`, `src/site/lost/lost.css`
The 404. It compares the wrong address with every real one by *edit distance*, the number of single-letter changes, and offers the nearest.

### `scripts/keypad-shots.py`, `scripts/keypad-pack.py`
How the keypad's photographs were made in Blender, and cut to size.

## Do it yourself

### Write a demo of your own, and put it in a note
1. Make `src/demos/my-idea.tsx`. The file's name is the demo's name. What it exports by default is a React component, and it can do whatever React can:

```tsx
import { useState } from 'react';

export default function MyIdea() {
  const [cups, setCups] = useState(3);
  return (
    <>
      <p>After {cups} cups of coffee I sleep {Math.max(0, 8 - cups)} hours.</p>
      <label>Coffee: {cups}<input type="range" min={0} max={8} value={cups} onChange={(event) => setCups(+event.target.value)} /></label>
      <button type="button" onClick={() => setCups(0)}>Water, please</button>
    </>
  );
}
```

2. Write `![Drink some.](demo:my-idea)` on a line of its own in the note. What is between the brackets stands under it.
3. `npm run dev`, open the note, and change the code: the page follows while you save.
4. Push it. From then on the desk has it too, under *Demo…*.

That is all: there is no list to add it to. Plain buttons, sliders, labels and lists look right by themselves (`demo.css`), by day and by night; for more, import a CSS file next to it, and begin its class names with the demo's name. Use the room's colours (`var(--ink)`, `--muted`, `--line`, and `--demo-1` to `--demo-3` for what has to be told apart), then night comes for free. A demo that grows gets a folder: `src/demos/my-idea/index.tsx`, with its other files beside it. `src/demos/latency` is one of those, to look at or to start from: what it calculates is in a file without React, so that a test can check it.

Three things to keep in mind. Somebody uses it with a keyboard, so use real buttons and inputs. Somebody gets sick of movement, so ask `matchMedia('(prefers-reduced-motion: reduce)')` before you move things. And what it starts (a timer, a frame, a listener), its effect stops again in the function it returns.

### See everything a note can be made of
`content/garden/about-this-garden.md` uses all of it, its header too, and shows beside each thing what was typed. A test keeps it complete: teach the Markdown something new, and it asks for it there.

### Put a tooltip in a note
Write `[these words]{what pops up}`, or `[*]{a side note}` after a sentence for a star. **Bold**, links and `[[notes]]` work on the card. At the desk, choose the words and press *Tooltip*. It stays on one line, and there are no `{` or `}` on a card.

### Paint a new icon
Write a function in `scripts/paintbox.py` with `@draws` over it: `s.fill` for a shape, `s.round` for an oval, `s.line` for the pen or a broad stroke, `s.glint` for a light. Look at it with `python3 scripts/paintbox.py --sheet look.png name`, then without `--sheet` to keep it. Give it a line in `src/content/paintbox.ts`. A test fails if one of the two is missing.

### Put an icon in a note
`:carrot:` in a line, or alone on one to have it large. At the desk: the *Icon* button. A note's title and every section have one of their own there too.

### Move the year's bed, or take it away
It is a section like the others: at the desk, the Garden, *The sections*. As the first of them it stands right under the page's title, above the filters; anywhere else it stands among the notes. Its name and its line are there too. What it takes for a larger plant is `PLANTS` in `src/content/year.ts`.

### Change the watering can, or take it away
Its two lines are small words at the desk, under the Garden: with the first one empty there is no can. How long a can takes and how fast it is lifted are `CAN` and `LIFT` at the top of `Watering.tsx`; how much water comes, `PER_SECOND` in `rose.ts`. For more or fewer cans to a flower, change `CANS` in `src/content/water.ts` *and* `STEPS` in `scripts/paintbox.py` (one more than the cans), then paint again.

### Move or change a painting
The icons at the headings are chosen at the desk. A flower in the meadow: its line in `meadow` in `scripts/garden-paint.py`, then run the script with `meadow`.

Browsers keep a painting for a day without asking again. After painting one anew, raise its number where the CSS names it (`meadow.webp?v=3`): a new address, so everybody sees it at once.

### Plant a note, add a phase, a stamp or a section
At the desk: `/admin`, **Rooms**, **Garden**. By hand: the files above, as the [content guide](../../content/README.md#the-garden) says.

### Give the Garden another plant, stamp shape or look
A plant: its strokes in `drawings` and its name in `PLANTS`, in `Plants.tsx`. A shape: `STAMP_SHAPES` in `gardenModel.ts`, its name in `GardenForms.tsx`, and `.rubber--mine` in `garden.css`. A look for sections: `LOOKS`, its name, and a `case` in `Notes` in `GardenIndex.tsx`. TypeScript asks for the ones you forget.

### Add, change or delete a project
At the desk: `/admin`, **Rooms**, **Work**. By hand: the files above, as the [content guide](../../content/README.md#the-work-room) says.

### Give projects a new field
In `workModel.ts`: the type `ProjectRecord`, `KEYS`, and one line in `projectFaults`. In `workFiles.ts`: `KEYS` again (the order in the file). Then a field in `ProjectForm.tsx`, and wherever it should show: `Rows.tsx`, `Project.tsx`.

### Add a drawing to a project's page
1. Write `src/site/work/figures/Mine.tsx`, exporting `Mine`. Take colours from `colours.ts`. Real buttons, real labels.
2. In `Figure.tsx`, add `mine: () => <Mine />` to `figures`, and what it is to `FIGURES`: now the desk offers it too.
3. At the desk: the project, *Drawing…*. Or in `content/projects/<project>.md`: `![What to do with it](figure:mine)`.

### Teach the CV a new proof
Add `['name', /the words on the CV/, 'the same words']` to `claims` in `model.ts` (the last is what the desk says when they are gone), and a case for `name` in `proofs.tsx`.

### Add something to the Markdown
Say, `==highlight==`. One alternative in `inlinePattern`, one kind in the type `Inline`. TypeScript now fails in every `switch` that does not handle it. Follow the errors, then add a case to `tests/garden.test.mjs` and an example to `src/content/writing.ts`, which is the help at the desk.

### Remove a room
Its page ([chapter 1](01-a-page.md#remove-a-page)), its door (`DOOR_IDS` in `doors/catalog.ts`, `rooms` in `content/catalog.ts`, `DOORS` in `placeHall.ts`), and its folder. The hall lays out any number of doors. Keep the order: a door's looks come from its place in `DOOR_IDS`. Then take new photographs.

### Change a project's icon
At the desk: a picture, or **Make one** (a colour, a letter or an emoji, and whatever you draw over them). Or a few SVG shapes in `AppIcon.tsx`, sharp at every size.

## A good first change

The search dialog opens a page with `window.location.assign(...)`. That works, but it is a full page load: the hall is thrown away and built again. The router already offers `navigate(href)`. Replace it in `SearchDialog.tsx`, close the dialog after, and check: search in the Garden, choose a note, press Back. Does the hall still appear at once?

It is two lines, it touches a shared piece, and you will feel the difference. That makes it a better first change than any exercise.

## Build it apart

Three pieces of this chapter are projects of their own: [the search](projects/09-a-search-that-forgives.md), [the Markdown parser](projects/06-a-markdown-parser.md) and [the colours for code](projects/10-colours-for-code.md).

## The idea from the book

Chapter 8 compares two ways of cutting a system at the top. *Technical partitioning* puts all components together, all styles together, all data together. *Domain partitioning* puts everything about one subject together. This site is cut by domain: `about/`, `library/`, `garden/`, each with its components, its CSS and its logic. To change the Library you open one folder, and to remove it you delete one.

The price is some repetition. The Library and the Garden each wire up `Ctrl K` in nearly the same way. The search *dialog* is shared, because it is large and really is the same thing. The shortcut is not, because twelve repeated lines cost less than a wrong abstraction. When a third room wants search, that sum changes.

## The commands that exist today

This part will change. Until then: `npm run book` (one book), `npm run books` (a list), `npm run cover` (a new cover), `npm run plant` (a note), `npm run cv` (to see a new CV before it is published). Each is explained in [content/README.md](../../content/README.md).

### `scripts/content.mjs`, `scripts/add-books.mjs`, `scripts/book-lookup.mjs`, `scripts/cover.mjs`
The content commands. Not documented further here on purpose.

## Check yourself

<details><summary>Someone writes &lt;script&gt;alert(1)&lt;/script&gt; in a note. What shows?</summary>

Those characters, as text. The parser has no kind for markup, so it is a paragraph, and React escapes it.
</details>

<details><summary>Why is a missing link a warning, but a missing title an error?</summary>

The page can be shown honestly without the link's target. Without a title there is no page, no search entry and no preview.
</details>
