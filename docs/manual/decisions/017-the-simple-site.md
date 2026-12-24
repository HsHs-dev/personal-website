# 17. The simple site has the same addresses

**Status:** Accepted

## Context
The red button promises to strip the site to its minimum. The first version was one page, `/plain/`, for the “survivors”. It was a joke with nothing behind it.

## Decision
We will build the same pages at the same addresses without 3D, pictures, sounds or fonts, chosen by one entry in the browser and read before anything else loads, because a simple site is only worth having if it is a *whole* site.

## Consequences
- Links keep working in both.
- The full site's code is never downloaded there.
- Every new page needs a simple twin. This is easy to forget.
- The list of addresses without one stands in two places (`index.html`, `mode.ts`).

## Compliance
`tests/browser/simple.spec.ts` visits every room.

## Notes
23 December 2026 (`567c41b`). `/plain/` was never published.
