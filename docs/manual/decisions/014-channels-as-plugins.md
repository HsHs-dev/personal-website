# 14. The screen’s channels are plug-ins

**Status:** Accepted

## Context
The screen in the hall started with five channels and was going to get more.

## Decision
We will describe a channel by two things, a name in words and a function that draws, and keep all channels in one list, because then adding one touches nothing else.

## Consequences
- A new channel is ten minutes of work.
- The contract is hard to change now, since every channel depends on it. So it stays tiny.
- A channel that crashes takes the screen's frame with it. Nothing catches it yet.

## Compliance
Test: “the screen in the wall changes its channel at a press, all the way round, and says what is on”. TypeScript checks the contract.

## Notes
23 December 2026 (`2f4334f`). The countdown of the red button uses the same contract.
