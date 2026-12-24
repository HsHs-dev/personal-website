# 8. Everything 3D has a real control

**Status:** Accepted

## Context
A canvas is one element. It has no links, no focus and no names. Keyboard and screen reader users, and search engines, would find an empty room.

## Decision
We will lay ordinary HTML controls over whatever can be used in the scene, because then the browser gives us focus, names, new tabs and touch targets for free.

## Consequences
- The hall works without WebGL, and without a mouse.
- The scene has to report where things are, after every change of size.
- Each new thing in the hall costs a little more work.

## Compliance
`tests/browser/accessibility.spec.ts`; “door labels are real links with destinations”; “WebGL failure leaves real door controls available”.

## Notes
In the first plan of the site: the doors stay, with ordinary accessible navigation as the fallback.
