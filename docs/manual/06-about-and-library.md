# 6. Two rooms that move: About and Library

**In short:** both rooms take over scrolling and turn it into steps. About plays a *timeline* somebody wrote. The Library runs a small *simulation*. Knowing which of the two you need is most of animation work.

After this chapter you can add a stop to your story, change how a book comes out, and choose between a timeline and a spring on purpose.

## Build it up

### Step 1: the two kinds of motion

A **timeline** is a film: at 0.4 s the year is written, at 0.6 s the story appears. You decide everything in advance. It is right when the order tells a story.

A **spring** is a thing with a position, a speed and somewhere it wants to be. Each frame a force pulls it there. You decide nothing about *when*. It is right when the visitor can change their mind halfway.

```js
const a = -k * k * (x - to) - 2 * k * v;   // pull towards `to`, minus friction
v += a * dt;
x += v * dt;
```

With exactly this much friction (`2k`) it is *critically damped*: it arrives as fast as possible without overshooting. If the target changes on the way, the speed carries over, so nothing ever jumps. A CSS transition cannot do that.

### Step 2: About is a film

`AboutJourney.tsx` first *lays out*, then *plays*:

1. The story cards are ordinary HTML, already readable. They get a width, and their heights are measured.
2. `plan` places checkpoints and cards so that no two cards touch.
3. `ink.ts` draws the path between checkpoints as a curve with a slight tremble, always the same tremble, so that resizing does not redraw your life.
4. One [GSAP](https://gsap.com/docs/v3/GSAP/Timeline/) timeline is built, paused, with a label at each rest: `s0`, `s1`, …
5. A flick of the wheel does not scroll. It plays the film to the next label. Going back plays it backwards, faster.

What sounds hard is step 5's other half: *what is one flick?* A mouse sends one event per notch. A trackpad sends sixty, and goes on for a second after your fingers have left. So a new step needs a pause of 180 ms, or a push clearly stronger than the fading tail.

### Step 3: the Library is a simulation

Each book in the hand has a spring: 0 in its place, 1 in front of you. The bookcase has one for how far it has run up. The draw loop does three things: step every spring, compute each book's CSS transform from its number, and **stop when nothing moves**.

```ts src/site/library/LibraryShelf.tsx
      if (moving) frame = requestAnimationFrame(draw);
      else last = 0;
```

Choosing another book only changes two targets: the old book's to 0, the new one's to 1. No code says how they cross. If you press the arrow key five times fast, five books are at five different points of going back, and it looks right by itself.

React does not take part in this. It knows *which* book is chosen. Where each book is at this instant lives outside React, in refs. Sixty state changes a second would re-render a hundred books each time.

### Step 4: a book from flat pieces

`Book3D` is CSS, not Three.js. A cover, a spine, pages, a top and a back, each a flat element, turned and pushed into place with `transform-style: preserve-3d`. For a book or two this is enough, the text stays real text, and the browser does the drawing. Choosing the smaller tool here saved a second 3D scene.

### Step 5: the cheapest book is a flat one

The Library was first one long shelf with every book in 3D, spine out. Two hundred faces pressed together, and for the browser each pair is a question: *which of these two is in front?* Browsers answered it differently. Firefox drew hidden covers over spines and painted a shadow twice, and in Chrome some books could not be clicked. Each was repaired by hand.

Now the books are in a bookcase with their covers to you, and all of those questions are gone, because of one decision: **a book in the case is a flat picture in a grid, and only a book in the hand is in 3D.** The two are different elements. At the first instant of its way the 3D book has exactly the place and the size of its picture, which then disappears, so nobody sees the change:

- `measure` writes down where each cover is, and how large.
- `holdFor` says where the book goes: under its details, or beside them where `shelf.css` keeps a place. It takes what room is left there, so a long title makes the book smaller and never covers it.
- `draw` goes between the two with one number, 0 to 1. The book is laid out at the size it has *in the hand*, and made smaller for the shelf. The other way round it would be blurred just when you look at it.

What was left of the old faults is one rule: the shadow is the first thing in the hand's layer, so that Firefox can't cut it with the faces of the book.

The keys had a question of the same kind: *whom is Enter for?* The arrows go from book to book without moving the focus, so the focus may still be on a book chosen long ago. Enter opens the one that is out; only on another link or button is it theirs.

### How your story gets in

It used to be TypeScript: an array of objects with JSX in them, drawings that had to be fetched and recoloured by hand, and two lists of positions that had to grow with it. You could forget a step, and nothing said so. Now:

```
content/about.md ──► aboutModel.ts ──► about.ts ──► the About room
   what you write      is it right?     draws the     and the simple site
                       which line?      keepsakes
```

Three ideas in it are worth keeping:

1. **It runs while the site is built, not in the browser.** `scripts/about.ts` is a [Vite plugin](https://vite.dev/guide/api-plugin). When the room says `import about from '…/about.md'`, the plugin answers with finished data. The visitor never downloads the parser, nor the 4,500 drawings that it chooses from.
2. **Nothing it makes is kept.** The drawings are made at each build and never committed, so they cannot be out of date. Compare the CV, whose `cv.json` *is* in git and has to be remembered.
3. **The layout computes what it used to be told.** Where a stop stands follows from its number and how many there are. A list that must always be as long as another list is a mistake waiting for its day.

### A sheet larger than the screen

The path used to run down the middle of the screen. Now the sheet is about one and a half screens wide (two on a phone), and `plan` lets the path wander over it. Three problems came with that, each with a small answer:

1. **Nothing may lie over anything else**, whatever you write and on any screen. `plan` tries: it draws the next line and puts the next story at the nearest place, looks whether ink or writing touches other writing, and if so moves 24 pixels down and looks again. Simple, and always right, because the page can grow downwards for ever.
2. **Two things want to move the sheet**: the walk, and your hand. If both wrote to the same number, they would fight. So there are two elements, one inside the other: the walk moves `.journey-map`, the hand moves `.journey-sheet` around it. Neither knows of the other, and "back to the walk" is only: hand, go to zero.
3. **A finger can mean two things.** The sheet follows it from the first moment, and what was meant is decided at the end: quick and short was a flick, and walks on; anything else has moved the sheet. Deciding late costs nothing, because following the finger was right in both cases.

With reduced motion there is no sheet: the calm page of before, no wider than the screen.

### How a book gets in

A book is three small files at most: its record (`content/books/dune.json`), your thoughts on it beside that (`dune.md`), and its cover. A fourth, `content/library.json`, holds what the books have in common: which shelves there are, and the order on each.

```
content/library.json ─┐
content/books/*.json ─┼─ libraryModel.ts: is it right? on which shelf, where? ─→ house.ts ─→ the room, the pages, the search
content/books/*.md  ──┘
```

Why one file for each book, when About is one file for everything? Because of how they change. A story is read and written as a whole. Books are changed one at a time, by you at the desk and by a workflow on GitHub, sometimes in the same minute. Two changes to two files never collide.

And why is the order not in the records, as a number? Because the order belongs to none of the books. Moving one from place 40 to place 3 would change 38 records. As a list it changes one line in one file. A shelf that you never arranged has no list and goes by title, so new books find their place by themselves.

Everything that can change these files uses the same rules, `libraryModel.ts`: the desk, the server, the commands and the site. It knows nothing of React, files or the network, so all of them can.

## Pieces

### `src/site/about/AboutJourney.tsx`
The room: measuring, the timeline, the input, the lantern at night. With reduced motion it is one finished page that scrolls.

### `src/content/aboutModel.ts`
Reads `content/about.md`, **your story**, and says in words what is wrong in it, with the line. It knows nothing of files or drawings: whoever calls it hands it a function that finds them. That is why its tests need no setup.

### `src/content/ink.ts`
The blue ink: how a drawing of the set becomes one of the notebook. Shared by the build and the back office.

### `scripts/about.ts`
The pipeline ([below](#how-your-story-gets-in)): finds and draws the keepsakes, and lets the site `import` the finished room.

### `src/site/about/ink.ts`
Geometry of the pen: the path, the shapes, the tremble. Pure functions.

### `src/site/about/about.css`
The paper, the ink, the dark.

### `src/content/libraryModel.ts`
The Library's rules: what a record holds and what is wrong with one, how books stand, when two books are the same book, the address of a new one, the colour of a spine.

### `src/site/library/LibraryShelf.tsx`
The room: the bookcase, springs, wheel and trackpad, taking hold of it, turning the book in your hand, swipe, keys (the wheel reads along the shelves, book by book; left and right are the next book, up and down the next shelf, Enter opens the page of the book that is out), the shelves and categories that choose which books come out, the index, the details card, and the puff of dust.

### `src/site/library/left.ts`
How the Library was left: the book that was out, the shelf and category, how far down. So the way back from a book's page leads to that book, and not to the first. In memory, for one visit.

### `src/site/library/Book3D.tsx`, `src/site/library/book3d.css`
One book: cover, spine, pages and back. `PlainCover` is also what stands in the bookcase until a picture has arrived. A book with no picture of its cover or its back gets a cloth one.

### `src/site/library/barcode.ts`
The bars on a book's back, from its ISBN ([EAN-13](https://en.wikipedia.org/wiki/International_Article_Number)). A scanner reads them.

### `src/site/library/books.ts`
From a book's record to how it looks: how thick, what ink colour is readable on its spine, whether it reads from the right.

### `src/site/library/LibrarySearch.tsx`, `src/site/library/shelf.css`
The search with this room's wording, and the room's look. How large the books are and how high a shelf is: `--h`, `--board` and `--row` at the top of `shelf.css`. How many stand beside each other follows from the width.

### `scripts/wood.py`
Makes the bookcase's wood, `public/hall/oak.webp`: one small grey tile without a seam. `shelf.css` colours it (`--oak` and its three shades), light by day and walnut by night.

### `src/site/library/Reflection.tsx`, `src/site/library/reflection.css`
Your essay on a book, shown on its page.

## Do it yourself

### Add a stop to your story
Write it in `content/about.md`:

```markdown
## 2027: Networks

🌐 The internet
"it's just packets"

I wrote my own TCP, and nothing worked for a month.
```

Commit. That is all: on GitHub, from a phone, too. Or do it without the file, in the form at `/admin` ([chapter 10](10-letters-and-the-desk.md#step-7-changing-a-room-without-touching-a-file)), which writes the same words. Everything that can be written there is in the [content guide](../../content/README.md#the-about-room).

### Change or remove a stop
Edit it, or delete it from its `##` to the next. Nothing else knows how many there are.

### Add, change or delete a book
At the desk: `/admin`, **Rooms**, **Library** ([chapter 10](10-letters-and-the-desk.md#step-8-a-room-of-many-files)). By hand: the files above, as the [content guide](../../content/README.md#add-a-book-the-quick-way) says.

### Add a shelf
At the desk: **Change the shelves**. Or an entry in `content/library.json`: an `id` that never changes (the books name it as their `status`), and its three texts, with a fourth (`about`) if its name needs a card that explains it. The room, the search and the simple site follow. There is room for six.

### Give books a new field
In `libraryModel.ts`: the type, `KEYS`, and one line in `bookFaults`. Then a field in `BookForm.tsx`, and wherever it should show: `LibraryShelf.tsx` (beside the book) or `src/site/Rooms.tsx` (its page).

### Change the look of all of them
The outlines take turns: `SHAPES` and `shapeAt` in `aboutModel.ts`, drawn in `ink.ts`. A new one is a name in `SHAPES`, its strokes in `shapeStrokes`, and where the walker stands on it (`shapeTop`, `shapeBottom`); TypeScript asks for all of them, and the form offers it by itself. The highlighters: `SUNRISE`. The ink of the keepsakes: `inks` in `scripts/about.ts`. Where the walk wanders: `WANDER`, one number for each stop from the left of the sheet (0) to its right (1). How it gets there: `way` in `plan`, a swing, waves or a loop.

### Give a keepsake a new way to be written
One more case in `keepsakesIn` and in `writeDraft`, both in `aboutModel.ts`, one test in `tests/about.test.mjs`, one row in the content guide.

### Change the feel of the bookcase
`SPRING_BOOK = 9` and `SPRING_PAN = 6.5`. Higher is quicker. Change one, by one or two, and use it for a minute before judging.

### Change what a book shows when it is out
The `library-card` part of `LibraryShelf.tsx`.

### Remove the special scrolling
In About, make `still` always `true`: it becomes the plain page that reduced-motion visitors get. In the Library, remove the wheel effect; keys, clicks and the index stay.

### Make it faster
The Library's weight is covers. Look at the Network panel: at the start only the shelves in sight and the next ones should load, and running to the end should not load what you rush past (`fetch` in `LibraryShelf.tsx`). With many hundreds of books, make small pictures for the shelf and keep the large ones for the hand.

## Build it apart

The books are plain CSS, and a good weekend by themselves: see [project 11](projects/11-a-book-you-can-turn.md). The springs under the shelf are [project 3](projects/03-a-spring-and-a-clock.md).

## The idea from the book

Chapter 4 separates characteristics you were asked for from *implicit* ones: things nobody writes down but everyone expects. Here the implicit one is **accessibility**. Taking over the scroll wheel is a debt. You then owe the visitor arrow keys, Page Up and Down, Home and End, pinch zoom that still zooms, a version without motion, and a way for a screen reader to read everything in order. All of that is in these two files, and it is a good part of their length. Whenever you replace something the browser does for free, list first what else it was doing.

## Try it

1. Set `SPRING_BOOK` to 9 and replace `- 2 * k * s.v` with `- 0.4 * k * s.v`. What is this called?
2. Run `npm run dev`, open `/about`, and write a stop in `content/about.md` with a mistake in it: no year, or an emoji line glued to the story. Read what the page says. Then find the line in `aboutModel.ts` that said it.
3. In the Library's draw loop, replace the spring with `s.x += (s.to - s.x) * 0.1`. Then set your screen to 144 Hz, or slow the CPU down in DevTools. What changed, and why does the spring not have that problem?

## Check yourself

<details><summary>You want a menu that slides in and can be closed halfway. Timeline or spring?</summary>

Spring. The visitor can change the target while it moves.
</details>

<details><summary>Why does the spring take four small steps per frame instead of one?</summary>

The step assumes that the force is constant during `dt`. After a slow frame `dt` is large, the assumption is bad, and a stiff spring overshoots further each time until it explodes. Smaller steps keep it stable. Games solve the same problem with a fixed timestep.
</details>
