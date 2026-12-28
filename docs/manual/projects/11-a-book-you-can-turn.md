# Project 11: A book you can turn

**In short:** a book in the browser with real thickness, made of nothing but CSS, that you can take in your hand and turn over to its barcode.

**Size:** a weekend for one book, a second for the shelf. **Language:** HTML, CSS, a little JavaScript. **You need first:** `position: absolute`, CSS variables. **In the site:** [chapter 6](../06-about-and-library.md).

## What you are building

Type an ISBN, and the book stands there: its cover, its spine with the title, the edges of its pages, its back. Drag to turn it.

## The idea

A box is six flat pieces of paper. Put them all into the middle of the same spot, turn each one to face its own way, and push each outwards *along the way it now faces*. The order matters: first turn, then push. With `transform-style: preserve-3d` on the parent, the browser keeps them in one shared space, and then you only ever turn the parent.

For a book of width `--w`, height `--h` and thickness `--t`:

| Side | Its size | Turn, then push |
|---|---|---|
| front | `--w` by `--h` | `translateZ(calc(var(--t) / 2))` |
| back | `--w` by `--h` | `rotateY(180deg) translateZ(calc(var(--t) / 2))` |
| spine | `--t` by `--h` | `rotateY(-90deg) translateZ(calc(var(--w) / 2))` |
| pages | `--t` by `--h` | `rotateY(90deg) translateZ(calc(var(--w) / 2))` |
| top | `--w` by `--t` | `rotateX(90deg) translateZ(calc(var(--h) / 2))` |

The narrow ones have to stand in the middle first: `left: calc(50% - var(--t) / 2)`.

## Build it in this order

1. **A box** with five colours, `perspective: 1200px` on its parent, and a slow turn. *Check:* change `--t` alone, and every side follows.
2. **Drag.** Sideways turns it round, up and down tips it, and not past 80 degrees. *Check:* catch it while it is still turning. [Project 3](03-a-spring-and-a-clock.md) lets it swing out by itself.
3. **Paper.** The page edges are a `repeating-linear-gradient` of very thin lines, a little smaller than the cover. A dark line down the front beside the spine, where a cover bends. This is the moment when it stops being a box.
4. **Light.** One gradient over each side that changes with the angle. Small, or it looks like plastic.
5. **The right cover** from Open Library, by its ISBN. *Check:* no cover, a tiny cover, and no network all still give a book.
6. **The book without a picture.** Cloth, a frame, the title set well. Try *It* and *The Structure and Interpretation of Computer Programs*. Container units (`cqw`) let the letters follow the size of the cover.
7. **The barcode.** Worked out, not a picture: the steps are in [one evening each](14-one-evening-each.md#a-barcode-from-thirteen-digits). *Check:* a phone reads it from the screen.
8. **Arabic.** The spine is on the other side, and the book opens the other way.
9. **A bookcase.** Fifty books with their covers to you, and one flies into your hand when you click it. Draw the ones that stand there *flat*, and only the one in the hand in 3D. The trick is the first instant: the same place, the same size.

## Traps

- **Flat for no reason.** `overflow: hidden`, `opacity` under 1, or a `filter` on the element with `preserve-3d` flattens everything inside it. This will cost you an hour. Look here first.
- **Blurred letters.** Pushing the front towards the eye makes it larger than drawn. Push the whole book back by half its thickness.
- **Mirror writing.** `backface-visibility: hidden` on both covers.
- **Clicks that hit something else.** Browsers don't agree on which side is under the pointer when two lie at the same depth. Keep a pixel between sides, and put the click on a plain flat element around the book. This site had to repair that twice, and in the end stopped drawing books in 3D that nobody holds.
- **Two hundred books** in 3D are more than a thousand elements. Flat ones are two hundred pictures.

## How you know it works

Look, in three browsers, at four angles. Then the keyboard: can the book be turned without a mouse? Then `prefers-reduced-motion`. And with a hundred books, the performance panel while the bookcase runs.

**Done when:** somebody types the ISBN of a book beside them and smiles.

## Make it yours

A record, a cassette, a game box, a stack of letters. As a small package, or as one HTML file that people can put into a blog post. Publishers and authors need exactly such pictures.

**For your portfolio:** one look is enough to understand it.

## Then compare with the site

`src/site/library/Book3D.tsx` and `src/site/library/book3d.css`: five sides, because the bottom is never seen. Compare your spine with `.book3d-spine`: how does the text stay readable on a thin one? Then read `measure`, `holdFor` and `draw` in `src/site/library/LibraryShelf.tsx`: a book's way from the bookcase to the hand.

## Sources, in this order

- [Intro to CSS 3D transforms: the cube](https://3dtransforms.desandro.com/cube), David DeSandro, and the page after it, *Box*: steps 1 and 2, with demos to change.
- [`transform-style`](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-style) and [using CSS transforms](https://developer.mozilla.org/docs/Web/CSS/Guides/Transforms/Using) at MDN.
- [Introduction to CSS 3D transforms](https://raw.org/software/graphics/introduction-to-css-3d-transforms/), Robert Eisele: the mathematics under it, and a designer for boxes.
- [Open Library covers](https://openlibrary.org/dev/docs/api/covers): step 5, free and without a key. Read their rules for polite use.
