Version control, rebuilt from scratch in Java for Berkeley’s CS61B. It takes snapshots, keeps branches and merges them, with thirteen commands.

## A history you can draw

A commit remembers its files and the commit before it. A branch is only a name pointing at one. Once you see that, the rest of Git is walking along lines.

![Try the commands.](figure:history)

## It is all files

There is no database. Everything lives in one folder.

- **commits**: each one’s message, date, parent, and which version of every file it holds.
- **blobs**: the versions themselves. Each is named by a hash of its contents, so the same file is never stored twice.
- **branches**: small files, each holding one commit’s name.
- **HEAD**: the branch you are on.

## Still to come

Merging works when the two branches changed different files. Marking conflicts, when both changed the same one, is not finished.
