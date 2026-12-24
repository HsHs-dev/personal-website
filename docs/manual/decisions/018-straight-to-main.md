# 18. Push to main, and it is live

**Status:** Accepted

## Context
One person works on the site, and wants to see a change within minutes. Preview versions meant looking at one site and changing another.

## Decision
We will push to `main` directly. The checks run locally before a push, and again on GitHub beside the deployment.

## Consequences
- Fast, and one version of the truth.
- A push that fails its tests can still be live, because the two run side by side. Going back takes seconds.
- With a second person this should change: branches, and a merge only when the checks are green.

## Compliance
“Checks” on every push. Nothing blocks a deployment.

## Notes
Hassan's choice, December 2026.
