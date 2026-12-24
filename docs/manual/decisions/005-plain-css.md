# 5. Plain CSS, with a few tokens

**Status:** Accepted

## Context
Each room has its own palette, typeface and mood. Much of the styling is illustration: paper, wood, glass, chalk.

## Decision
We will write plain CSS, one file per room, with custom properties for what is shared, because utility classes help most when pages look alike, and these do not.

## Consequences
- Each room can be read and deleted as one file.
- Nothing stops two rooms from solving the same thing twice.
- Class names are global: each room prefixes its own (`library-`, `gb-`, `desk-`).

## Compliance
`tests/spacing.test.mjs`: every padding, margin and gap sits on the 4-pixel grid.

## Notes
Tailwind was wired in at first and removed during the redesign. The reasoning is reconstructed.
