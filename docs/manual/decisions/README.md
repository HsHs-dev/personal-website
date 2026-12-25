# The decisions

What was decided, why, and what it cost. The form is the *architecture decision record* from chapter 19 of the book: context, decision, consequences, and *compliance*, which says what would notice if the decision were broken.

They were written on 24 December 2026, after the fact, from the commits, the comments in the code and what Hassan asked for. Where the reason at the time was not recorded, the notes say so.

| | Decision | Status |
|---|---|---|
| 1 | [Pages are files, made at build time](001-prerendered-files.md) | Accepted |
| 2 | [A router of our own](002-our-own-router.md) | Accepted |
| 3 | [A page’s code is loaded before the page changes](003-code-before-the-page.md) | Accepted |
| 4 | [Content lives in files, in git](004-content-is-files.md) | Accepted, under review |
| 5 | [Plain CSS, with a few tokens](005-plain-css.md) | Accepted |
| 6 | [Light the hall once, then mix](006-light-the-hall-once.md) | Accepted |
| 7 | [The hall is a photograph first](007-the-hall-as-a-picture.md) | Accepted |
| 8 | [Everything 3D has a real control](008-real-links-beside-the-3d.md) | Accepted |
| 9 | [One description of a guest’s page, for browser and server](009-one-page-format.md) | Accepted |
| 10 | [The backend is functions beside one database](010-functions-and-a-database.md) | Accepted |
| 11 | [Guest pages go up at once](011-publish-first.md) | Accepted |
| 12 | [Deleted means erased, after 30 days in a bin](012-the-bin.md) | Accepted |
| 13 | [Cloudflare Access guards the back office](013-cloudflare-access.md) | Superseded by 15 |
| 14 | [The screen’s channels are plug-ins](014-channels-as-plugins.md) | Accepted |
| 15 | [One password guards the back office](015-one-password.md) | Accepted, supersedes 13 |
| 16 | [A letter is saved before it is emailed](016-save-the-letter-first.md) | Accepted |
| 17 | [The simple site has the same addresses](017-the-simple-site.md) | Accepted |
| 18 | [Push to main, and it is live](018-straight-to-main.md) | Accepted |
| 19 | [The About room is one text file](019-about-is-one-file.md) | Accepted |
| 20 | [The rooms are changed from the back office, through GitHub](020-rooms-through-github.md) | Accepted |
| 21 | [The Library keeps a file for each book, and one for the shelves](021-a-file-for-each-book.md) | Accepted |
| 22 | [The site owns the Work room, and brings from GitHub what it is asked for](022-the-site-owns-the-work-room.md) | Accepted |
| 23 | [The Garden's phases, stamps and sections are data](023-the-garden-is-data.md) | Accepted |
| 24 | [The newspaper fills itself in](024-the-paper-fills-itself-in.md) | Accepted |

## Write one yourself

When? If you will ask yourself in a year “why on earth is it like this?”, write one. A colour does not need one. A new service, a new dependency, or a rule that others have to follow does.

Copy this, take the next number, and keep it under a page:

```md
# 24. A short sentence that says what we do

**Status:** Proposed | Accepted | Superseded by [22](022-….md)

## Context
What is the situation? Which forces pull in different directions?

## Decision
We will … because …

## Consequences
What gets better. What gets worse. (If nothing gets worse, think again.)

## Compliance
Which test or check notices if this is broken?

## Notes
Date, commit, what else was considered.
```

Never rewrite an old one when you change your mind. Write a new one, and mark the old one as superseded. Number 13 shows why: it lived for a few hours, and it still saves you from trying it again.
