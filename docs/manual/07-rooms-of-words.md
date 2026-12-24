# 7. Rooms of words: Garden, Work, CV, and the rest

**In short:** these rooms turn text files into pages. In all of them, content and code are strictly apart, and small interactive drawings are placed into the text by name.

*How the content gets here (planting notes, importing projects) has no chapter yet; only [About's](06-about-and-library.md#how-your-story-gets-in) and [the Library's](06-about-and-library.md#how-a-book-gets-in) are finished. The others are going to be redesigned room by room, and documenting them now would be documenting something about to change. The commands that exist today are at the end of this page.*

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

### Step 4: a drawing in the middle of a text

A project's page is Markdown too. A picture whose address starts with `figure:` is not a picture:

```md
![Press them.](figure:notes)
```

`Figure.tsx` looks the name up in one object, `figures`, and renders a React component there. The text does not know React, and the component does not know which page it is on. Add a name to the object, and every page can use it.

### Step 5: a PDF that is also a page

The CV exists once, as a PDF. `scripts/cv.mjs` reads out of it every line with its exact place, size, weight and link. The page draws the same sheet from that. Then `model.ts` searches the *words* for claims it can prove: where the CV says "finite state machine", a click opens a playable one. If a new CV no longer says it, the mark is simply gone. The PDF stays the single source, and nothing has to be kept in step by hand.

## Pieces

### `src/content/markdown.ts`
The parser: text to blocks and inline pieces, the header between `---` lines, `wikiLinks`, `plainText`. No imports, so the site and the scripts share it.

### `src/site/Markdown.tsx`
Blocks to elements. A room can show pictures its own way through the `picture` prop.

### `src/content/gardenModel.ts`
All notes at once: checks each header, resolves links, collects backlinks and topics, and returns `problems` (stop the build) apart from `warnings` (only tell). The drawing for a note without one, `sketch`, is made from the note's name, so it is the same every time.

### `src/site/garden/GardenIndex.tsx`, `src/site/garden/GardenNote.tsx`, `src/site/garden/GardenFollow.tsx`
The list with its filters, one note with its margins, and how to follow by feed.

### `src/site/garden/GardenSearch.tsx`, `src/site/garden/Plants.tsx`, `src/site/garden/garden.css`
The search's wording and shortcut; the growth stages as drawings; the look.

### `src/site/search/search.ts`
Matching and ranking. Text is *folded* first: no accents, no tashkeel, one form of alef. Each folded letter remembers where it came from, so the right letters of the original can be marked.

### `src/site/search/SearchDialog.tsx`, `src/site/search/search.css`
The dialog, shared by Library and Garden. It is generic: it takes a `run` function and a way to show a row.

### `src/site/work/Work.tsx`, `src/site/work/Project.tsx`, `src/site/work/Rows.tsx`
The room, a project's page, and the list of projects as apps.

### `src/site/work/pages.ts`
Loads the project pages with the Work room's code, not with the whole site.

### `src/site/work/Figure.tsx`
The registry of drawings (step 4), plus recordings with a pause button.

### `src/site/work/figures/ladder.tsx`, `src/site/work/figures/KeyPad.tsx`, `src/site/work/figures/Digits.tsx`, `src/site/work/figures/RequestTrace.tsx`, `src/site/work/figures/History.tsx`, `src/site/work/figures/Triangle.tsx`, `src/site/work/figures/Projection.tsx`, `src/site/work/figures/LiveFrame.tsx`
The drawings. `ladder.tsx` holds six small ones built from bars. `Digits` runs your RISC-V network's real weights in the browser. `RequestTrace` walks one request through your assembly server. `KeyPad` plays Memory Sequence on a photograph.

### `src/site/work/figures/note.ts`, `src/site/work/figures/colours.ts`, `src/site/work/figures/keypad.json`
The game's notes made with Web Audio, the nine colours every figure uses, and where the keys are in the photograph.

### `src/site/work/AppIcon.tsx`, `src/site/work/Glass.tsx`, `src/site/work/GlassStrip.tsx`, `src/site/work/work.css`
Icons (a new project gets its first letter), the glass bar, the drop that flows to the section you tap, and the look.

### `src/site/cv/Cv.tsx`, `src/site/cv/cv.css`
The sheet, the *lenses* (Typography shows the type sizes, Responsive narrows the page) and the panel with a proof.

### `src/site/cv/model.ts`
Where claims are found. The phrases it looks for are in the list `claims`.

### `src/site/cv/proofs.tsx`, `src/site/cv/Answers.tsx`
What opens for each claim.

### `src/site/cv/cv.json`, `scripts/cv.mjs`
The sheet as data (**generated**, never edit it) and the script that reads the PDF.

### `src/site/colophon/Colophon.tsx`, `src/site/colophon/colophon.css`
The wall of posters. Many numbers on it are counted from the real content, so they stay true.

### `src/site/lost/Lost.tsx`, `src/site/lost/lost.css`
The 404. It compares the wrong address with every real one by *edit distance*, the number of single-letter changes, and offers the nearest.

### `scripts/keypad-shots.py`, `scripts/keypad-pack.py`
How the keypad's photographs were made in Blender, and cut to size.

## Do it yourself

### Add a drawing to a project's page
1. Write `src/site/work/figures/Mine.tsx`, exporting `Mine`. Take colours from `colours.ts`. Real buttons, real labels.
2. Add `mine: () => <Mine />` to `figures` in `Figure.tsx`.
3. In `content/projects/<project>.md` write `![What to do with it](figure:mine)`.

### Teach the CV a new proof
Add `['name', /the words on the CV/]` to `claims` in `model.ts`, and a case for `name` in `proofs.tsx`.

### Add something to the Markdown
Say, `==highlight==`. One alternative in `inlinePattern`, one kind in the type `Inline`. TypeScript now fails in every `switch` that does not handle it. Follow the errors, then add a case to `tests/garden.test.mjs`.

### Remove a room
Its page ([chapter 1](01-a-page.md#remove-a-page)), its door (`DOOR_IDS` in `doors/catalog.ts`, `rooms` in `content/catalog.ts`, `DOORS` in `placeHall.ts`), and its folder. The hall lays out any number of doors. Keep the order: a door's looks come from its place in `DOOR_IDS`. Then take new photographs.

### Change a project's icon
A few SVG shapes in `AppIcon.tsx`.

## A good first change

The search dialog opens a page with `window.location.assign(...)`. That works, but it is a full page load: the hall is thrown away and built again. The router already offers `navigate(href)`. Replace it in `SearchDialog.tsx`, close the dialog after, and check: search in the Garden, choose a note, press Back. Does the hall still appear at once?

It is two lines, it touches a shared piece, and you will feel the difference. That makes it a better first change than any exercise.

## The idea from the book

Chapter 8 compares two ways of cutting a system at the top. *Technical partitioning* puts all components together, all styles together, all data together. *Domain partitioning* puts everything about one subject together. This site is cut by domain: `about/`, `library/`, `garden/`, each with its components, its CSS and its logic. To change the Library you open one folder, and to remove it you delete one.

The price is some repetition. The Library and the Garden each wire up `Ctrl K` in nearly the same way. The search *dialog* is shared, because it is large and really is the same thing. The shortcut is not, because twelve repeated lines cost less than a wrong abstraction. When a third room wants search, that sum changes.

## The commands that exist today

This part will change. Until then: `npm run book` (one book), `npm run books` (a list), `npm run cover` (a new cover), `npm run plant` (a note), `npm run projects` (projects from GitHub), `npm run cv` (after replacing the PDF). Each is explained in [content/README.md](../../content/README.md).

### `scripts/content.mjs`, `scripts/add-books.mjs`, `scripts/book-lookup.mjs`, `scripts/cover.mjs`, `scripts/projects.mjs`, `scripts/readme.mjs`
The content commands. Not documented further here on purpose.

## Check yourself

<details><summary>Someone writes &lt;script&gt;alert(1)&lt;/script&gt; in a note. What shows?</summary>

Those characters, as text. The parser has no kind for markup, so it is a paragraph, and React escapes it.
</details>

<details><summary>Why is a missing link a warning, but a missing title an error?</summary>

The page can be shown honestly without the link's target. Without a title there is no page, no search entry and no preview.
</details>
