# 7. The hall is a photograph first

**Status:** Accepted

## Context
The 3D code is the largest download of the site and takes seconds on a phone. The hall is the first thing most people see.

## Decision
We will show photographs of the real scene, placed by a few lines inside the page itself, and fade the 3D in over them, because a picture of the hall is worth more than a spinner in front of it.

## Consequences
- The hall is there before any script file has loaded.
- Page and scene must agree to the pixel. This forced the plan into one shared file, `layout.ts`, which is the best thing that came out of it.
- After every visible change the photographs have to be taken again, by hand.

## Compliance
Test: “the hall is there at once, before any script file has loaded, and nothing moves when the 3D takes over”.

## Notes
22 December 2026 (`1372f4f`).
