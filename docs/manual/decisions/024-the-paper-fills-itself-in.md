# 24. The newspaper fills itself in

**Status:** Accepted

## Context
A newspaper lies on the hall's floor, so that whoever stays in the hall sees that the place is alive. A page of news that is written by hand is old within a month, and an old paper says the opposite.

## Decision
We will write each story once, with blanks such as `{book}` in it, and fill them in from what the rooms already say, because then the paper is right without anybody looking after it. A story whose blank has nothing to say is left out. The stories, their order and everything about the paper are data (`content/hall.json`), changed at the desk like a room.

## Consequences
- The date and the edition are filled in when the page opens, in the time zone where I live; the rest when the site is built; the last guest when the guest book has answered.
- The paper on the floor and the one in the hand are the same page. Everything on it is measured in parts of its own width, so it only grows. On a narrow screen it is set again in one column.
- A story can only use the blanks of what it is about. `hallFaults` says so in the desk, on the server and in the build.
- On phones the floor is longer by as much as the paper needs (`WITH_PAPER` in `placeHall.ts`), so the doors keep their size.

## Compliance
“the paper fills its blanks from the rooms, and leaves out what has nothing to say”, “what is wrong with the paper is said in words”, “the paper is printed with its picture in one commit”, “the newspaper is picked up, read and put back”.

## Notes
25 December 2026. Also considered: a page written by hand (see above), and a feed of everything that changes, newest first (true, but nobody's front page).
