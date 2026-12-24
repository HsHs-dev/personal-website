# 2. A router of our own

**Status:** Accepted

## Context
The house needs three things from a router: the hall must stay alive while a room is open, a page's code must be loaded *before* the page changes, and links written in Markdown must work like any other link.

## Decision
We will write our own (`src/site/useRoute.ts`, 88 lines) that listens for clicks on ordinary links, because those three needs shape the whole router, and the rest of what a library offers is not used.

## Consequences
- No `<Link>` component. Any `<a href>` works.
- Scroll position, races between two moves, and modified clicks (Ctrl, middle button) are our own problem. All three have been bugs.
- If the site ever needs nested layouts or data loading per route, a library becomes the better choice.

## Compliance
Tests: “a page is found where it was left”, “leaving a page that could not start opens the next one as usual”, “a link out of the house opens in a new tab”.

## Notes
The reason at the time is not written down; this is reconstructed from the code.
