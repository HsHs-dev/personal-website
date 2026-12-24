# 6. Light the hall once, then mix

**Status:** Accepted

## Context
The hall is never still: a tree's shadow moves over the walls. Lighting it fully took 19 ms a frame on an Intel laptop. A 60 Hz frame has 16.7.

## Decision
We will keep two finished pictures, one with the window's light off and one with it on, and mix them per pixel each frame, because light adds up, and everything in between is a point on the line between the two.

## Consequences
- About ten times cheaper per frame, with the same picture.
- Five screen-sized textures of memory, and about 300 lines that must be understood.
- Whatever moves by itself must be registered as a mover with a correct rectangle. Forgetting it leaves a trail.
- It leans on details of Three.js. Updates need care.

## Compliance
Test: “walking in fills the whole screen, also once the lamp has been pulled”.

## Notes
22 December 2026 (`0468a86`). Alternatives considered in the code: fewer shadows (visible), a lower frame rate (visible).
