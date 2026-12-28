# Project 4: A board that remembers

**In short:** a drawing board that keeps *what you did* instead of a picture. Undo, replay, sharing and drawing together all come out of that one decision.

**Size:** two weeks alone, a third for two people at once. **Language:** TypeScript with a canvas; a small server at the end. **You need first:** pointer events, `requestAnimationFrame`. **In the site:** [chapter 8](../08-the-guest-book.md).

## What you are building

A page with a pen. You draw, press **Replay**, and it draws itself again in your rhythm. **Share** gives a link, and whoever opens it watches you draw.

## The idea

A picture is the *result*. The list of strokes is the *truth*:

```ts
type Point = [x: number, y: number, pressure: number, t: number];
type Stroke = {
  id: string; color: string; size: number; points: Point[];
};
type Board = Stroke[];
```

The canvas can always be made again from the list, so it is only a cache. Once that is clear, undo means "take the last one away", replay means "draw only what is older than `t`", and a shared board means "two people add to one list".

## Build it in this order

1. **A line.** `pointerdown`, `pointermove`, `pointerup`, with `setPointerCapture`. *Check:* leaving the window in the middle of a stroke and coming back works.
2. **The list.** Draw everything from it after each change. Reload the page from `localStorage`. *Check:* the drawing is back.
3. **Every point.** The browser joins fast movements into one event; `getCoalescedEvents()` gives you the ones between. *Check:* a fast circle is round, not a polygon.
4. **Smooth lines.** Curves through the middles between points. Then a pen that gets thicker with pressure, or thinner with speed.
5. **Undo and redo.** Two lists. A new stroke empties the second. *Check:* undo everything, redo everything: the same bytes.
6. **Replay.** A clock that runs from 0, and only points with a smaller `t`. *Check:* your pauses are there. Then cut pauses longer than a second down to one.
7. **Two canvases.** Finished strokes on one, the living stroke on the other. *Check:* with 2000 strokes the pen doesn't lag.
8. **Video.** `canvas.captureStream()` into a `MediaRecorder`, while the replay runs.
9. **A link.** Send the list to a server, get an address back. Check *everything* there: kinds, numbers, lengths. It comes from strangers.
10. **Two people.** The part below.

## The hard part: two people at once

Both add a stroke in the same instant. Whose is on top? If each screen puts its own first, the two boards are different for ever, and nobody notices for a while. Ways out, from simple to deep:

- **The server decides.** It numbers strokes as they arrive, and everybody sorts by number. Your own stroke shows at once and may move under another when its number comes.
- **Everybody can work it out.** Each stroke carries a counter and an author, and both screens sort by the same rule. No server is needed for the order. This is the door to CRDTs.
- **Undo with two people** is the best question in the whole project. Does it take back the last stroke, or *your* last stroke? Try both with a friend.

## Traps

- **Page coordinates, not screen coordinates.** Turn them round at the edge, once, or zooming breaks everything later.
- **Sharp screens.** Make the canvas `devicePixelRatio` times larger and scale it.
- **Touch.** Without `touch-action: none` the page scrolls away under the pen.
- **Size.** Round the coordinates and store differences. Measure: a drawing of a minute should be well under 100 KB.

## How you know it works

Write a function `draw(board)`, and test that `draw(load(save(board)))` gives the same picture, pixel for pixel. For two people: take two lists of actions, mix their order at random a thousand times, and check that both ends agree each time.

**Done when:** you send a friend a link, and they watch you draw.

## Make it yours

A pen that is a feather, or a stamp. A library of replays. Drawing over somebody else's page. A daily word that everyone draws.

**For your portfolio:** it says "I model data, I do not only style components", and it can be tried in ten seconds.

## Then compare with the site

`src/guestbook/doc.ts` is the whole format on one page: read `validate`, which trusts nothing. `src/guestbook/render.ts` draws it. The guest book has five kinds of things in its list, and undo still didn't need a line for each. Why?

## Sources, in this order

- [`getCoalescedEvents()`](https://developer.mozilla.org/docs/Web/API/PointerEvent/getCoalescedEvents) and the [MediaStream Recording API](https://developer.mozilla.org/docs/Web/API/MediaRecorder_API) at MDN: steps 3 and 8.
- [How Figma's multiplayer technology works](https://madebyevan.com/figma/how-figmas-multiplayer-technology-works/), Evan Wallace: why they did *not* need a full CRDT. Read it before choosing.
- [Realtime editing of ordered sequences](https://www.figma.com/blog/realtime-editing-of-ordered-sequences/): how to put something between two others when everyone is typing.
- [crdt.tech](https://crdt.tech/): the way into the theory, with papers and talks.
- [perfect-freehand](https://github.com/steveruizok/perfect-freehand), Steve Ruiz: the pen that the guest book uses. Build your own first, then read this one.
