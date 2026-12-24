# 11. Guest pages go up at once

**Status:** Accepted

## Context
Pages can be checked before they appear, or after. Checking first is safe, but a guest who signs and sees nothing has no reason to come back.

## Decision
We will publish at once and defend the door instead: a person check, limits per visitor, reports from three different people that hide a page, and a desk where everything can be undone.

## Consequences
- Signing feels like signing.
- Something bad can be seen for a while. How long depends on readers, and on Hassan.
- A page that Hassan has put back is never hidden by reports again. His decision wins.

## Compliance
`tests/guestbook-server.test.mjs`: “three homes hide a page”, “a page Hassan has looked at and kept is not hidden by reports”.

## Notes
Hassan's choice, 22 December 2026.
