# 13. Reading your site like an architect

**In short:** the ideas from *Fundamentals of Software Architecture*, applied to code you own. Read it last. The words mean much more once you have seen the thing they name.

*Your copy of the book is an excerpt: chapters 9 to 17, on the styles, are only in its index and its self-test questions. What is said here about styles is general knowledge, not taken from your file.*

## What did this site need to be?

The book's method (chapters 4 and 5): list the qualities the system *must* have, keep the list short, and let it decide. Ask for the top three. If everything is important, nothing is.

| Quality | Why it matters here | What it decided |
|---|---|---|
| **Performance** (first picture, smoothness) | a recruiter gives you seconds | prerendering, photographs of the hall, baking |
| **Fault tolerance** | a personal site has nobody on call at night | layers, files that need no server |
| **Extensibility** | "it grows as I grow" | rooms as folders, channels and figures as plug-ins |

What is *not* on the list matters as much. **Scalability** is not: files on Cloudflare's network scale by themselves, and the guest book does not have to serve a million people. **Changing the content without a deployment** is not either: a new note takes a commit and three minutes. Those two absences are why there is no CMS, no queue and no cache server here.

## Which style is it?

Real systems are mixtures. This one is:

- **At the top, two quanta**: files, and a small service with its database ([chapter 9](09-the-server.md)).
- **The files are a modular monolith**, cut by *domain*: a folder per room, one deployment.
- **The build is a pipeline**: content in, filters one after the other, HTML out.
- **Two microkernels inside**: the screen with its channels, the Work room with its figures ([chapter 4](04-things-in-the-hall.md)).

Would microservices be better? Try to argue for it. Different scaling needs? No. Different teams? One person. Different release times? Everything goes out together, on purpose, since browser and server share `doc.ts`. The honest answer to "why not microservices?" is a list of costs with nothing on the other side.

## Measuring it

Chapter 3 gives you numbers. For a module, count who uses it (*afferent*, Ca) and whom it uses (*efferent*, Ce). *Instability* is `Ce / (Ca + Ce)`: 0 means everybody leans on it, 1 means nobody does.

The rule that follows: **lean on stable things.** A file with an instability near 0 should change rarely and be simple. One near 1 may be as wild as you like.

The interactive map computes this for every file from the real imports. Look at three:

- `src/content/me.ts`: used by seven files, uses nothing. Stable, and it should be: a few constants.
- `src/site/home/HomeRoom.tsx`: uses more than twenty files, and almost nothing uses it. Free to change every week, and it does.
- `src/site/sound.ts`: used by more than twenty files *and* some 500 lines long. That is the combination to watch: a big file that everybody leans on. It is not wrong today. It is where a careless change hurts most.

## Risk

Chapter 20 rates risk as *impact* times *likelihood*, each from 1 to 3. An honest table for this site:

| Risk | Impact | Likelihood | | What helps |
|---|---|---|---|---|
| a Three.js update changes how the hall looks | 2 | 3 | **6** | update alone, look by eye, photographs show the old state |
| `scene.ts` (over 1000 lines) can only be changed by someone who knows it | 2 | 2 | **4** | chapters 2 and 3; split off `placeMovers` and `setMood` first |
| the guest book fills with rubbish overnight | 2 | 2 | **4** | person check, limits, three reports hide a page |
| a bad push is live before the checks finish | 2 | 2 | **4** | run them before pushing; rollback in seconds |
| the back office's password leaks | 3 | 1 | 3 | long, only in Cloudflare; changing it signs everyone out. Whoever has it can change the words of a room, never code, and every version can be brought back |
| Cloudflare ends the free plan or closes the account | 3 | 1 | 3 | all but the backend are plain files: any host will do |
| the database is lost | 2 | 1 | 2 | 7 days of time travel; an export once a month would make it 1 |

Do this again in half a year, by yourself, *before* looking at this one. The book is firm about that: identify risks alone first, or you only agree with the last person who spoke.

## Knots you could untie

Nothing here is broken. These are places where the code is more tangled than it has to be, easiest first. Each is a good evening:

1. **Search reloads the page.** `SearchDialog.tsx` uses `location.assign`; the router offers `navigate` ([chapter 7](07-rooms-of-words.md#a-good-first-change)).
2. **Two lists that must agree** about which addresses have no simple version: `index.html` and `simple/mode.ts`. A test that compares them would turn a silent rule into a loud one.
3. **The desk lives in the guest book.** Login, history and the routes for letters are in `server/guestbook.ts`. Give them `server/desk.ts`.
4. **`Editor.tsx`, some 900 lines.** The pointer logic (what does a touch mean?) could be a hook with its own tests. It is the hard part, and it is buried between buttons.
5. **`scene.ts`, over 1000 lines.** Judge, movers and mood are three separate subjects sharing one function's variables. Untying them means first deciding what each needs to know. That is real design work, so do it last.

Before each, write one paragraph: context, decision, consequences. If you cannot name a consequence you dislike, you have not understood the decision yet.

## The architect's questions

Ask these about anything you are about to add:

1. What gets *worse*? (If nothing does, look again.)
2. Who has to know about it? Can it be fewer?
3. What happens when it fails?
4. How will I notice that it broke?
5. How do I take it out again?

## Test yourself with the book

The self-test questions at the end of your copy work well on your own code. Try these:

<details><summary>Chapter 4: which is more important, availability or performance?</summary>

A trick question: it depends on the system. For this site, availability was cheap (files), so performance got the effort. For the letterbox it is the other way round: nobody minds waiting two seconds, but a lost letter is a lost job offer.
</details>

<details><summary>Chapter 7: a user interface and four services with their own databases. How many quanta?</summary>

It depends on how they talk. If the interface must call all four, and wait, before it can show anything, they fail together, and that is one quantum in practice. Compare: your pages show without the guest book's database, so they are two.
</details>

<details><summary>Chapter 8: when is technical partitioning the better choice?</summary>

When most changes go across all subjects in one technical layer. If you redesigned every page's look each month and never touched a room's logic, a folder with all styles would suit you better.
</details>

<details><summary>Chapter 19: what makes a decision architecturally significant?</summary>

It touches structure, the qualities on your short list, dependencies, interfaces, or how things are built. Look through [your decisions](decisions/README.md) and say for each which of the five it is.
</details>
