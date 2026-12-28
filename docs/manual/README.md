# The manual

**For Hassan.** After this you should be able to understand, change, remove, extend and speed up every part of this website without asking anyone.

It is a course, not a reference. Every chapter starts from a few lines that anyone could write, breaks them, and repairs them until they have become the real code. The ideas come from *Fundamentals of Software Architecture* by Mark Richards and Neal Ford; the examples are all yours.

## How to use it

- **To learn**, read a chapter in an evening, in order, with the site running (`npm run dev`) and the files open. Do the *Try it* part. It is where the learning happens.
- **To change something now**, use the table below.
- **To see how things hang together**, open the interactive map: `npm run manual`, then open `.tmp/manual.html`. It shows the house, follows a request through it step by step, and for every file who uses it and whom it uses.

## The house in one picture

```
 You                                   A visitor
  │ git push                              │ /library
  ▼                                       ▼
┌─ The workshop ───────┐    ┌─ The house (their browser) ─────────────────┐
│ content/  words      │    │  index.html   day or night? simple or full? │
│ scripts/  tools      │    │  main.tsx     starts React                  │
│ vite, render-routes  │──► │  App.tsx      which room?                   │
│ → one HTML per page  │    │  ├ the hall      doors/ + home/             │
└──────────────────────┘    │  ├ the rooms     about/ library/ garden/ …  │
      dist/ on Cloudflare   │  └ the wiring    router, sound, light       │
                            └───────────────┬─────────────────────────────┘
                                            │ /api/…  (only the guest book,
                                            ▼          letters, the desk)
                            ┌─ The cellar (Cloudflare) ───────────────────┐
                            │  functions/ → server/ → the D1 database     │
                            └─────────────────────────────────────────────┘
```

Three facts explain most of the rest. The pages are **files**, made before anyone asks for them. The house works **without the cellar**. And each room is a **folder**.

## The chapters

| | Chapter | You learn |
|---|---|---|
| 1 | [One page, from your keyboard to a stranger's screen](01-a-page.md) | building, prerendering, routing, caching |
| 2 | [The hall](02-the-hall.md) | 3D behind an ordinary page |
| 3 | [Drawing it cheaply](03-drawing-it-cheaply.md) | performance, baking light, measuring |
| 4 | [Things in the hall](04-things-in-the-hall.md) | plug-ins, stores, small state machines |
| 5 | [Sound](05-sound.md) | gestures, cohesion |
| 6 | [About and Library](06-about-and-library.md) | timelines and springs, input |
| 7 | [Garden, Work, CV and the rest](07-rooms-of-words.md) | parsing, registries, partitioning |
| 8 | [The guest book](08-the-guest-book.md) | data over pictures, a shared contract |
| 9 | [The server](09-the-server.md) | SQL, races, sessions, strangers |
| 10 | [Letters and the desk](10-letters-and-the-desk.md) | what to save first |
| 11 | [When things break](11-when-things-break.md) | layers, debugging, the simple site |
| 12 | [Checks, publishing, running it](12-checks-and-publishing.md) | tests as rules, deploys, rollback |
| 13 | [Thinking like an architect](13-thinking-like-an-architect.md) | qualities, coupling, risk, what to untie next |
| 14 | [Pieces worth building by themselves](14-build-it-apart.md) | thirteen projects from this site: the search, the Markdown parser, the books and more |
| 15 | [The hall, taken apart](15-the-hall-taken-apart.md) | layers, cameras, and how to explain your own work |
| | [The decisions](decisions/README.md) | what was decided, why, and what it cost |

How the **content** gets in, room by room: [About](06-about-and-library.md#how-your-story-gets-in), [the Library](06-about-and-library.md#how-a-book-gets-in), [Work](07-rooms-of-words.md#how-a-project-gets-in), [the Garden](07-rooms-of-words.md#how-a-note-gets-in).

## I want to…

| | |
|---|---|
| add, move or delete a page | [1](01-a-page.md#do-it-yourself) |
| change how the hall looks, or add something to it | [2](02-the-hall.md#do-it-yourself) |
| find out why it is slow | [3](03-drawing-it-cheaply.md#find-out-why-it-is-slow) |
| add a channel to the screen | [4](04-things-in-the-hall.md#add-a-channel) |
| give a button a sound | [5](05-sound.md#give-a-new-button-its-sound) |
| change a room with a form | [10](10-letters-and-the-desk.md#step-7-changing-a-room-without-touching-a-file) |
| add a year to my story | [6](06-about-and-library.md#add-a-stop-to-your-story) |
| add, arrange or delete a book, add a shelf | [6](06-about-and-library.md#add-change-or-delete-a-book) |
| plant a note, add a phase, a stamp or a section | [7](07-rooms-of-words.md#plant-a-note-add-a-phase-a-stamp-or-a-section) |
| add, move or delete a project, change my CV | [7](07-rooms-of-words.md#add-change-or-delete-a-project) |
| add a drawing to a project's page | [7](07-rooms-of-words.md#add-a-drawing-to-a-projects-page) |
| add a sticker, a pen, a tool | [8](08-the-guest-book.md#do-it-yourself) |
| look into the database, or bring it back | [9](09-the-server.md#look-into-the-real-database) |
| add an API route or a column | [9](09-the-server.md#add-a-route) |
| add a field to the contact form | [10](10-letters-and-the-desk.md#add-a-field-to-the-letter) |
| find a bug | [11](11-when-things-break.md#find-a-fault-by-yourself) |
| undo a bad release | [12](12-checks-and-publishing.md#undo-a-bad-release) |
| change a password, update packages, move to my own domain | [12](12-checks-and-publishing.md#running-the-site) |
| build a piece of this site as its own project | [14](14-build-it-apart.md) |
| know what to improve next | [13](13-thinking-like-an-architect.md#knots-you-could-untie) |

## Keeping it true

Documentation rots because nothing breaks when it is wrong. Here something does. `tests/manual.test.mjs` fails when

- a source file has no entry in any chapter,
- an entry names a file that is gone,
- a quoted piece of code is no longer in its file,
- a link between chapters leads nowhere,
- a project of [chapter 14](14-build-it-apart.md) sends you to a file that is not there.

So when you add a file, add its entry in the *Pieces* of the chapter it belongs to: `### ` and the path in backticks, then what it is for and why it exists. Two sentences are enough.
