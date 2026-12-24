# 3. A page’s code is loaded before the page changes

**Status:** Accepted

## Context
Each page is its own download. React's usual partner for that is `Suspense`, which shows a fallback while loading. But the visitor is already looking at a readable, prerendered page.

## Decision
We will load first and change the page afterwards (`preloadRoute`), because a page that stays for another 200 ms feels faster than a blank one that comes at once.

## Consequences
- No loading states between rooms.
- On a slow connection a click seems to do nothing for a moment. Loading on hover hides most of it.
- Every new page must be registered in `src/site/pages.ts`.

## Compliance
`tests/browser/broken-load.spec.ts`: what happens when the code never arrives.

## Notes
22 December 2026 (`917ba64`): the main file went from 171 to 92 KB. The clock's close-up had shown the problem before (`3f0d19d`): `Suspense` can hold new content back for up to 300 ms.
