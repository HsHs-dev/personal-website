# 1. Pages are files, made at build time

**Status:** Accepted

## Context
A portfolio is read by people in a hurry, by search engines, and by WhatsApp when a link is shared. The last two often run no JavaScript. The content changes a few times a week, not per visitor.

## Decision
We will render every address to an HTML file during the build, with our own script (`scripts/render-routes.mjs`), because plain files are the fastest and most robust thing a server can send. React then takes over in the browser. We will not use a framework with a server, such as Next.js: nothing here needs one.

## Consequences
- Any file host will do, and the pages work without our backend.
- 163 lines are ours to maintain, where a framework would bring them.
- Every change to the content needs a build of a few minutes.
- What depends on the visitor (night, window size) is not known at build time, so React replaces the markup instead of hydrating it. The page's DOM is built twice.

## Compliance
`tests/browser/website.spec.ts` opens every page directly. The build stops if a page has no link preview.

## Notes
29 November 2026 (`0827ab5`). Earlier plan: learn Next.js only if a feature truly needs it. None has so far.
