# 22. The site owns the Work room, and brings from GitHub what it is asked for

**Status:** Accepted

## Context
The Work room was generated: a script read the GitHub profile and every README, and wrote the list, the pages and the pictures anew each time. A project could only be there if it was in the profile's table, in its order and with its words. The back office was next to get a form for this room, and a form over generated files is a form whose changes are lost at the next run.

## Decision
We will keep the room in files of its own, because a text can have only one owner: a record for each project, its page beside it, and one file for the sections, the cards and the words. GitHub is asked when somebody presses a button, and what it answers is a draft like any other.

## Consequences
- Order, sections, lines and icons are changed at the desk, and a project needs neither a public source nor a row in the profile.
- The profile and the site can now say different things. That is the price, and sometimes the point.
- A page can still follow its README (`"readme": true`). It is brought up to date when asked, not by itself, and the first word changed by hand ends it.
- The Library and Work publish through the same code (`filesRoom.ts`, `useRoomFiles.tsx`). A mistake in it is a mistake in both, and so is a repair.
- Pictures travel one by one before the commit. What is sent and never published is thrown away by git.

## Compliance
“every project is written as the desk would write it, and stands in one section”, “a project comes in with its page and its pictures, into a section, in one commit”, “my projects are read from GitHub: the public ones”. `npm run content:check` checks the room before every build.

## Notes
24 December 2026. The pages were compared before and after the move: every one the same. Also considered: writing the desk's changes into the profile README, so that GitHub stays the owner (then the profile must hold what only the site needs), and marking single fields as “mine” (three owners for a record of twelve lines).
