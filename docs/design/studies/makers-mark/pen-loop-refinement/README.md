# Pen-loop refinement

**Status: refinement study, not an approved identity.** Hassan chose direction A, the pen loop. This round keeps that direction and compares two ways to make its shape cleaner at small sizes.

## Proofs

- [Editable Figma refinement board](https://www.figma.com/design/iCL6hwqjKY5TXJzODSKcAr/Hassans-Digital-Space-Makers-Mark-Studies?node-id=9-3)
- [Figma board image](./figma-refinement-board.png)
- [Responsive browser comparison](./index.html)
- [Desktop proof image](./browser-refinement-board.png)
- [Phone proof image](./browser-refinement-mobile.png)

| Proof | Change from selected A | Question to check |
| --- | --- | --- |
| A0 · Current | The shape Hassan selected, unchanged | Does the original still feel most personal when seen as a tiny browser icon? |
| A1 · Cleaned fill | Removes the small inner nib-like cut; keeps the solid, tapered silhouette | Is the simpler counter clearer without losing the handmade character? |
| A2 · Single stroke | Replaces the solid silhouette with one round-capped line | Does the more cable-like line feel distinctive enough to stand as a maker’s mark? |

The English wordmark, sample copy, desk drawing, temporary navy and warm paper stay the same. Each option appears at 16, 32, 48 and 64 px, in an avatar, a social banner, and a Library share card. These are stress tests, not final export specifications. The palette, Arabic typeface, dark-mode pair and full asset kit remain open.

## Why these sizes and checks

Google’s Search Central guide requires a square favicon of at least 8 px and recommends more than 48 px for quality across surfaces. The proof includes the common tiny 16/32 px contexts, checks 48 px, and adds 64 px; final exports will be decided after the mark is selected. [Google Search Central: favicon guidelines](https://developers.google.com/search/docs/appearance/favicon-in-search)

The vector is tested as both filled and stroked artwork. The single-stroke option is visually lighter, while the solid shapes hold more weight at 16 px. `web.dev` shows that an SVG favicon can carry light and dark color-scheme styles; that implementation choice should wait until the site’s semantic light and dark palette is settled. [web.dev: Building an adaptive favicon](https://web.dev/articles/building/an-adaptive-favicon)

The final check is visual, not just geometric. Josh Comeau’s optical-alignment example is a useful reminder that centering a text or mark by its bounding box can still look off. Compare the symbol against the wordmark and against the circle at actual display sizes. [Josh Comeau: Chasing the Pixel-Perfect Dream](https://www.joshwcomeau.com/css/pixel-perfection/)

## Files

- `cleaned-fill.svg` — filled option with the inner cut removed.
- `single-stroke.svg` — one-path outline option.
- `index.html` — browser-sized comparison using the existing wordmark and desk illustration.

## Browser check

The responsive proof was opened in Chrome at 1680 px and 390 px widths. It renders three cards at both widths, has no horizontal page overflow, and all images load. The first mobile render placed the desk drawing over text, and the original 64 px sample extended past its tile; both were corrected before saving the proof images. The application itself was not changed.

The current baseline remains `../loop.svg`. Nothing in this directory replaces production favicons or changes the live site.
