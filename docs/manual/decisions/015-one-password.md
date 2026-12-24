# 15. One password guards the back office

**Status:** Accepted, supersedes [13](013-cloudflare-access.md)

## Context
There is one user. A login service has more parts than the desk it protects.

## Decision
We will use one long password, kept only as a Cloudflare secret, and a signed cookie for a week, because that needs no list of users, no list of sessions, and no other service.

## Consequences
- Changing the password signs every browser out. That is the emergency brake.
- It is our own security code, so it is tested more than anything else.
- It fits one user. With a second one, this decision has to be made again.

## Compliance
“no part of the back office answers without the password”, “fifty guesses sent at once are still only five guesses”, `tests/guestbook-admin.test.mjs`.

## Notes
22 December 2026 (`21c7ec8`).
