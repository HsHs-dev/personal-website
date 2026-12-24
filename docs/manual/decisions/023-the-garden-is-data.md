# 23. The Garden's phases, stamps and sections are data

**Status:** Accepted

## Context
The Garden had three stages and four kinds, written into the types and the components, and a front page with two fixed parts. Its gardener wanted to add phases, press stamps on notes, and arrange the page in sections of his own, without code. Notes were Markdown files with a header already, planted with a command.

## Decision
We will keep a note as one Markdown file with a header, because every other program that writes notes does the same, and put everything the notes share, the phases, kinds, topics, stamps, sections and words, into `content/garden.json`, because what somebody wants to change should not be in a type.

## Consequences
- A phase, a stamp or a section is added at the desk, seen in the room at once, and published like a note.
- Notes name things by their `id`. Names change freely; an `id` in use never does, and nothing in use can be deleted at the desk.
- TypeScript no longer catches a wrong phase. `noteFaults` and `gardenFaults` do, in the desk, on the server and in the build.
- Any colour can be chosen, so the CSS decides how light it may be. That needs relative colours (`oklch(from …)`), which browsers have had since 2024; in an older one the plants lose their own colour, and nothing else.
- Deleting a phase by hand while a note still uses it stops the build, and the site stays as it was.

## Compliance
“every note, and the room, is written as the desk would write it”, “what is wrong with the room is said in words”, “what the site could not be built from is refused”, and by day and by night: “the desk and what it makes can be used by everybody”.

## Notes
24 December 2026. Also considered: a record beside each note, as in the Library (then notes from elsewhere have to be taken apart), and phases as free words in each note (then a rename is a hundred changes, and a typing mistake is a new phase).
