# 10. The backend is functions beside one database

**Status:** Accepted

## Context
The guest book and the letterbox need to remember things. The wish at the start was “managed services, no backend code of my own”. No ready-made guest book had drawing, replay and moderation.

## Decision
We will write a small backend as Cloudflare Pages Functions over one D1 database, because it is deployed with the site, sleeps when nobody comes, and leaves no server to look after.

## Consequences
- One push deploys both.
- Nothing can run by the clock (see [decision 12](012-the-bin.md)).
- We depend on Cloudflare for this part. `server/` uses ordinary `Request` and `Response`, so a move would mean replacing the database calls.
- The free plan's limits are ours to watch.

## Compliance
`npm run test:api` runs it in Cloudflare's real local runtime, on every push.

## Notes
22 December 2026 (`6f94d76`).
