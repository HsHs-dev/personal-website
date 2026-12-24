# 4. Content lives in files, in git

**Status:** Accepted, under review

## Context
One person writes. The content is books, notes and projects. It should survive any service, be readable without the site, and be writable from a phone.

## Decision
We will keep every record as a small file in `content/`, because git already gives history, undo and a web editor.

## Consequences
- No database, no login and no costs for content.
- Each change is a commit and a build.
- Mistakes are caught by a check before the build, not by a form while typing.

## Compliance
`npm run content:check` runs before every build.

## Notes
The *pipelines* that write these files are going to be redesigned room by room. This record is about where content lives, and will be reviewed then.
