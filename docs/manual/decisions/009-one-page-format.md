# 9. One description of a guest’s page, for browser and server

**Status:** Accepted

## Context
The desk makes pages, the book shows them, and the server must refuse anything that is not one. The server cannot trust the browser. Two separate descriptions of “a valid page” would drift apart.

## Decision
We will keep the format, its limits and its check in one file, `src/guestbook/doc.ts`, imported by both sides. A page is a list of what was done, with times, not a picture, because then it can be undone, zoomed and replayed.

## Consequences
- Browser and server always agree.
- They must be deployed together. They are.
- Old pages live for ever, so the format can be added to, but not taken from, without a conversion.

## Compliance
`tests/guestbook-doc.test.mjs`.

## Notes
22 December 2026 (`6f94d76`). The letter from the contact page follows the same pattern (`card.ts`).
