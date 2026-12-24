# 19. The About room is one text file

**Status:** Accepted

## Context
The story grows every year. It was written as TypeScript with JSX. Adding a stop took four steps in three places: the text, the drawings (found, recoloured and saved by hand), and two lists of positions. It could not be done from a phone, and a forgotten step was silent.

## Decision
We will write the whole room in `content/about.md`, and turn it into data while the site is built, with a Vite plugin (`scripts/about.ts`), because then writing a stop is only writing. Emoji stand for the drawings, because they are on every keyboard and each has a drawing in one open set, OpenMoji.

## Consequences
- A new stop is a few lines, also on GitHub from a phone. Nothing has to be run.
- Nothing made from the file is kept in git, so nothing can be out of date.
- One more package (9 MB) for building. Visitors get only the drawings in use.
- A mistake stops the whole build until it is put right. The site online stays as it was.
- The outline of a stop follows from its place, and cannot be chosen.

## Compliance
“what is wrong in the file is said in words, with its line”, “my own file has nothing wrong in it, and every drawing it asks for can be drawn”, “a long life fits too”. `npm run content:check` runs before every build.

## Notes
24 December 2026. A form in the back office came the same day, on top of this file and not in its place ([20](020-rooms-through-github.md)). Also considered: a button on GitHub as for books (nothing has to be looked up here, so there is nothing for a button to do).
