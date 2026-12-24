# 20. The rooms are changed from the back office, through GitHub

**Status:** Accepted

## Context
Hassan wants to change any page with a form, not in a file. The pages are files made at build time ([1](001-prerendered-files.md)), and content lives in git ([4](004-content-is-files.md)). A form needs somewhere to save to.

## Decision
We will let the back office make commits. The server holds a GitHub key that can write to this one repository, and publishes a room by committing its file, because then the site stays what it was: plain files, with every version kept. The form is only another way to write the same words.

## Consequences
- Pages are as fast and as robust as before, and work without the database.
- Undo, history and backups come free, from git.
- A change takes about three minutes to be online, not a second.
- A key that can write to the repository now lies in Cloudflare. It runs out and has to be renewed.
- The back office's password is worth more than before. So the server accepts only the words of a room and small pictures, never code.
- Each room needs a form of its own.

## Compliance
“only whoever is signed in reads or publishes a room, and only from this site”, “a change made elsewhere is never written over”, “what the site could not be built from is refused, in words”, “the desk writes the file as it was”.

## Notes
24 December 2026. Also considered: storing rooms in D1 and drawing them on request (fast to change, but every page would hang on the database), and a ready-made editor for files in git, such as [Decap](https://decapcms.org/) (it cannot show this room beside the form).
