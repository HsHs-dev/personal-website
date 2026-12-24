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

Each book has a spring: 0 on the shelf, 1 in front of you. The shelf itself has one for where it stands. The draw loop does three things: step every spring, compute each book's CSS transform from its number, and **stop when nothing moves**.

```ts src/site/library/LibraryShelf.tsx
      if (moving) frame = requestAnimationFrame(draw);
      else last = 0;
```

Choosing another book only changes two targets: the old book's to 0, the new one's to 1. No code says how they cross. If you press the arrow key five times fast, five books are at five different points of going back, and it looks right by itself.

React does not take part in this. It knows *which* book is chosen. Where each book is at this instant lives outside React, in refs. Sixty state changes a second would re-render a hundred books each time.

### Step 4: a book from six flat pieces

`Book3D` is CSS, not Three.js. A cover, a spine, pages, a top and a back, each a flat element, turned and pushed into place with `transform-style: preserve-3d`. For a hundred boxes this is enough, the text stays real text, and the browser does the drawing. Choosing the smaller tool here saved a second 3D scene.

## Pieces

### `src/site/about/AboutJourney.tsx`
The room: measuring, the timeline, the input, the lantern at night. With reduced motion it is one finished page that scrolls.

### `src/site/about/journey.tsx`
**Your story.** The stops: year, place, shape, text, keepsakes. This is the file to edit.

### `src/site/about/ink.ts`
Geometry of the pen: the path, the shapes, the tremble. Pure functions.

### `src/site/about/about.css`
The paper, the ink, the dark.

### `src/site/library/LibraryShelf.tsx`
The room: springs, wheel, drag, swipe, keys, the index, the details card, and the puff of dust.

### `src/site/library/Book3D.tsx`, `src/site/library/book3d.css`
One book. Covers are fetched only for books near the one that is out.

### `src/site/library/books.ts`
From a book's record to how it stands: which shelf, how thick, what ink colour is readable on its spine, whether it reads from the right.

### `src/site/library/LibrarySearch.tsx`, `src/site/library/shelf.css`
The search with this room's wording, and the room's look.

### `src/site/library/Reflection.tsx`, `src/site/library/reflection.css`
Your essay on a book, shown on its page.

## Do it yourself

### Add a stop to your story
Add an object to `stops` in `journey.tsx`. Pick a `shape` from the type `Shape` and icons that exist in `public/about/keepsakes`. In `plan`, the two lists `xs` hold one horizontal place per stop, for phones and for wide screens: **give both one more number**. Nothing warns you if you forget; the new stop then has no place to stand. That is a weak spot worth fixing: see *Try it*.

### Change the feel of the shelf
`SPRING_BOOK = 9` and `SPRING_PAN = 6.5`. Higher is quicker. Change one, by one or two, and use it for a minute before judging.

### Change what a book shows when it is out
The `library-card` part of `LibraryShelf.tsx`.

### Remove the special scrolling
In About, make `still` always `true`: it becomes the plain page that reduced-motion visitors get. In the Library, remove the wheel effect; keys, clicks and the index stay.

### Make it faster
The Library's weight is covers. Look at the Network panel: only a handful should load at the start. If the shelf stutters with many more books, draw only those near the middle: at 300 books each has six pieces, and that is 1800 elements in 3D.

## The idea from the book

Chapter 4 separates characteristics you were asked for from *implicit* ones: things nobody writes down but everyone expects. Here the implicit one is **accessibility**. Taking over the scroll wheel is a debt. You then owe the visitor arrow keys, Page Up and Down, Home and End, pinch zoom that still zooms, a version without motion, and a way for a screen reader to read everything in order. All of that is in these two files, and it is a good part of their length. Whenever you replace something the browser does for free, list first what else it was doing.

## Try it

1. Set `SPRING_BOOK` to 9 and replace `- 2 * k * s.v` with `- 0.4 * k * s.v`. What is this called?
2. Make the forgotten number in `xs` impossible: compute the places from `entries.length` instead of listing them. Even stops left, odd stops right, first and last near the middle.
3. In the Library's draw loop, replace the spring with `s.x += (s.to - s.x) * 0.1`. Then set your screen to 144 Hz, or slow the CPU down in DevTools. What changed, and why does the spring not have that problem?

## Check yourself

<details><summary>You want a menu that slides in and can be closed halfway. Timeline or spring?</summary>

Spring. The visitor can change the target while it moves.
</details>

<details><summary>Why does the spring take four small steps per frame instead of one?</summary>

The step assumes that the force is constant during `dt`. After a slow frame `dt` is large, the assumption is bad, and a stiff spring overshoots further each time until it explodes. Smaller steps keep it stable. Games solve the same problem with a fixed timestep.
</details>
