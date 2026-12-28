# 8. The guest book: a drawing you can replay

**In short:** a page is not saved as a picture. It is saved as a list of what the guest did, with the time of each thing. One file says what such a list may contain, and one function draws it. The editor, the book, the replay and the server all use those two.

After this chapter you can add a tool to the desk, and you know what makes that change big or small.

## Build it up

### Step 1: save the canvas

```js
const png = canvas.toDataURL();
```

Simple, and a dead end. You cannot undo, zoom in without blur, erase one stroke, or watch it being drawn.

### Step 2: save what was done

```ts
{ type: 'stroke', pen: 'brush', color: '#9e2b25', size: 14, t: 5200,
  points: [[10, 12, 0.5, 0], [11, 14, 0.6, 16]] }   // x, y, pressure, time
```

Now a page is data, and a drawing is a *function* of it. Undo is an older version of the list. Zoom is drawing again, larger. The replay is drawing the list *up to a moment*. Editors, version control and databases work this way. You have built one: Gitlet stores what happened and computes the rest.

### Step 3: one format, in one file

`src/guestbook/doc.ts` says what a page may be: the kinds of item, every limit, and `validate`, which checks a whole page.

It is imported by the browser *and* by the server. This is the most important arrangement in the guest book. The server must never trust what a browser sends: anyone can send a request without opening the site. So it checks everything again. If the two checks were written twice, one day they would differ, and guests would draw for an hour to be told "bad stroke".

### Step 4: one function that draws

`drawItems(ctx, items, pictures, time)` in `render.ts` draws for four readers: the desk, the book's pages, the small picture used in link previews, and the replay. `time` is infinite for all but the last.

Two canvases lie on top of each other: paper below, ink above. The eraser removes ink with a blend mode, and because the paper is on another canvas, it never rubs a hole in the lines.

### Step 5: drawing without lag

Working out the outline of a stroke is the slow part. A finished stroke never changes, so its outline is kept in a `WeakMap`, with the stroke itself as the key. When the stroke is gone, its entry goes by itself. Only the stroke under your pen is computed again on every move.

Pens and fast mice report more positions than there are frames. `getCoalescedEvents()` hands over the ones the browser had merged, so quick curves stay round.

### Step 6: many fingers

The hardest part of the desk is not drawing. It is knowing what a touch *means*. One finger draws, but a second one landing a moment later means that you wanted to zoom. So the state from before the first finger is kept, and when the second lands, everything the first did is taken back. A palm that rests beside a pen is no finger at all. Each of these rules has a test with its own sentence in `tests/browser/guestbook.spec.ts`. Read those names as the specification.

## Pieces

### `src/guestbook/doc.ts`
The format, all limits, `validate`, `cleanName`. **Shared with the server.** A change here is a change to the contract.

### `src/guestbook/render.ts`
From data to pixels: papers, pens, shapes, text, stickers, pictures, and `bounds`, the box a page fills.

### `src/guestbook/stickers.ts`
The sticker sheet as SVG.

### `src/guestbook/api.ts`
Every request to the guest book's server, with its types. Components call these functions and never `fetch` themselves.

### `src/site/guestbook/Editor.tsx`
The desk. Some 900 lines, the largest component of the site: tools, history, pointer logic, panels, the sign sheet. It works and it is well tested, and it is the first place to split if it grows.

### `src/site/guestbook/GuestBook.tsx`
The book: the cover, turning leaves, reading more pages before you reach the end, stamps and reports.

### `src/site/guestbook/Viewer.tsx`
One page held up: move, zoom, replay. It shortens long pauses, since nobody wants to watch someone think.

### `src/site/guestbook/copy.tsx`
**The words** on the book's first two pages. Edit them here.

### `src/site/guestbook/guestbook.css`
The leather, the paper, the desk.

### `src/site/turnstile.ts`
The check that a person is there, for the guest book and the letterbox. It stays out of sight unless it has something to ask, and it gives up politely when the service is silent.

## Do it yourself

### Add a sticker
Its name in `stickers` in `doc.ts`, its drawing in `stickerArt`, its label in `stickerNames` (both in `stickers.ts`). TypeScript asks for the second and third once you have done the first.

### Add a pen
Its name in `pens` (`doc.ts`), its look in `penStyle` (`render.ts`), its button and default size in `Editor.tsx`.

### Add a new kind of item
Say, a speech bubble. This is the change to study, because it touches the contract:

1. `doc.ts`: a type, add it to `Item`, a `case` in `validate`. Set a limit on everything a stranger can choose.
2. `render.ts`: a `case` in `drawItems` and one in `bounds`.
3. `Editor.tsx`: a tool, `itemBox`, `shifted`, `scaled`.
4. A page with one in `tests/guestbook-doc.test.mjs`.

Old pages do not have it, so nothing has to be converted: you *added* something. That is why this is safe.

### Change or remove something in the format
This is the dangerous direction. Pages that were signed last year still contain it. Keep reading the old form for ever, or raise `VERSION` and convert old pages when they are read. Never simply delete a `case` from `drawItems`: it would erase that part of what guests gave you.

### Make it lighter
A long page can hold 150,000 points. Two cheap wins, in order: drop points closer than half a unit to the last one while drawing, and round to whole units when zoomed out. Measure `JSON.stringify(doc).length` before and after.

## The idea from the book

Chapter 3 names *connascence of algorithm*: two places must compute the same thing the same way. Its example is a hash that both client and server need. Here the algorithm is "what is a valid page?". There are three answers:

1. Write it twice, and be careful. It fails quietly.
2. Let only the server decide. The guest learns about a problem after the work is done.
3. **Share the code.** What was chosen here. It works because both sides speak TypeScript.

The price of the third: site and server must be deployed together. That is free here, since they live in one repository and go out in one deployment. In a company with an app in every pocket, it would not be. See [decision 9](decisions/009-one-page-format.md).

## Try it

1. Open the desk and draw something. In the console: `JSON.parse(localStorage.getItem('hds-guestbook-draft'))`. Find your stroke. Find its pressure.
2. Change one `x` to `99999`, save it back, reload and sign. Who stops you, and with what words? Look the words up in `doc.ts`.

## Check yourself

<details><summary>Why does every item carry its own time, when the list already has an order?</summary>

Order is enough to draw the page. Time is needed to draw it *at the guest's own pace*.
</details>

<details><summary>Undo keeps up to 81 older versions of the list. Is that not a lot of memory?</summary>

Each version is a new list, but the items in it are the same objects, not copies. A step costs one pointer per item. This is structural sharing, and it is what makes undo by snapshots cheap.
</details>

## Build it apart

A drawing board with replay is a project people understand in five seconds. See [project 4](14-build-it-apart.md#4-a-board-that-remembers).
