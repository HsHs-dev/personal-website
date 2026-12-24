# 12. Deleted means erased, after 30 days in a bin

**Status:** Accepted

## Context
“Delete” only hid a guest's page. People expect delete to mean gone. But a slip of the finger should be forgivable. And nothing on Pages Functions runs by the clock.

## Decision
We will keep a deleted page for 30 days, then erase everything of it: pictures, stamps, reports, and what the history quoted. It is emptied whenever a copy of the server starts and whenever the desk is opened. “Erase now” does it at once, after asking twice.

## Consequences
- Undo works, and delete is true.
- The 30 days are “at least”: with no visitors at all, a page waits for the next one.
- Cloudflare's own backups hold it a few days longer.
- The name of a *letter's* sender still stays in the history.

## Compliance
Three tests with a real database, and one in the real runtime: “a deleted page comes back from the bin, and an erased one never does”.

## Notes
24 December 2026 (`ba6a9bb`).
