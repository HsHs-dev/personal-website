# 12. Checks, publishing, and running the site

**In short:** a push to `main` is live a few minutes later. What makes that safe is a set of checks that turn decisions into tests. This chapter is also the handbook for running the site: publish, undo, update, secrets.

## Build it up

### Step 1: four kinds of question

| Question | Command | How long |
|---|---|---|
| Is it consistent? (types, unused code, hook rules) | `npm run lint`, `npm run typecheck` | seconds |
| Does the logic hold? | `npm test` | seconds |
| Does the server hold, in the real runtime? | `npm run test:api` | under a minute |
| Does it work for a person in a browser? | `npx playwright test about` | minutes |

Run the cheap ones all the time and the expensive ones for what you touched. `npx playwright test` with a word runs only the files with that name; `-g "words"` runs only the tests with those words in their name.

### Step 2: put the fake at the edge

`tests/fixtures/d1.mjs` stands in for the database: 32 lines over Node's own SQLite. So the server's tests run real SQL and real transactions, without Cloudflare. It copies one odd limit on purpose, 100 values per query, because that limit once broke the back office when the book grew past a hundred pages.

A stand-in can also be too good. This one used to answer instantly, so two requests never overlapped, and the test for fifty guesses at once passed *even when the race was put back into the code*. It was found while writing this manual, by doing the exercise in [chapter 9](09-the-server.md#try-it). Now each answer takes a moment, like a real trip, and the test fails when it should. That is why you must see a test fail once before you trust it.

The rule: replace what you do not own (network, clock, other people's services), as close to the edge as you can. Replace nothing you wrote.

### Step 3: tests that guard decisions

Most tests ask "does it work?". Some here ask "is it still what we decided?":

| The decision | The test that guards it |
|---|---|
| spacing sits on a 4-pixel grid | `tests/spacing.test.mjs` reads every CSS file |
| every kind of file has a rule for how long it is kept | `tests/settings.test.mjs` reads `_headers` |
| no part of the back office answers without the password | `tests/guestbook-server.test.mjs` |
| the pages meet WCAG 2.2 AA | `tests/browser/accessibility.spec.ts` |
| no publishing workflow can lose somebody else's push | `tests/workflows.test.mjs` runs their git commands on a made-up repository |
| this manual describes every file, and quotes code that exists | `tests/manual.test.mjs` |

The book calls these *fitness functions*. A rule in a document is a wish. A rule in a test is a rule.

### Step 4: from push to live

```
git push ─┬─► Cloudflare Pages: npm run build ─► live (even if the checks fail!)
          └─► GitHub "Checks": lint, types, tests, API, build, and "did the build change a file?"
```

Look at that first line again. The two run side by side. A push that builds but fails a test **is live**. That is a choice for speed, and it works because you run the checks before you push. If you ever want a gate: push to a branch, open a pull request, and merge when it is green. Cloudflare then gives the branch its own preview address.

## Pieces

### `.github/workflows/ci.yml`
"Checks", for every push and pull request.

### `.github/workflows/browsers.yml`
The browser suite in Chromium, Firefox, WebKit and Microsoft Edge, with screenshots at nine sizes. Started by hand, before something big.

Passing is not the same as working. In December 2026 this suite was green while nobody with Firefox could click into the letter's name or email: the tests *filled* the boxes, which needs no mouse. What catches that is to ask the page what is under the pointer, `document.elementFromPoint(x, y)`, in both browsers, and to compare. And look at the pictures side by side: Firefox draws CSS 3D its own way (the shelf in `shelf.css` says how), and says nothing in the console.

### `.github/workflows/add-book.yml`, `.github/workflows/add-books.yml`, `.github/workflows/change-cover.yml`
The content buttons on GitHub. Each builds and tests before it publishes. (These belong to the pipelines that will change.)

### `package.json`
The commands. `prebuild` and `postbuild` run by themselves around `build`.

### `playwright.config.ts`, `eslint.config.js`, `knip.json`
Settings of the browser tests, of the linter, and of [knip](https://knip.dev/), which finds unused files and exports: `npx knip`.

### `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`
TypeScript's settings: the site, and Vite's own config. The server has its own in `functions/`.

### `tests/fixtures/d1.mjs`, `tests/fixtures/fake-catalogue.mjs`, `tests/fixtures/github.mjs`, `tests/fixtures/about.md`
The stand-ins: the database, the book catalogues, a GitHub with one repository in memory, and an About room that never changes. The tests use that one, so what you publish can never make them fail.

### `scripts/manual.mjs`, `docs/manual/map.html`
Builds the interactive version of this manual: reads these chapters and the real imports in the code, and puts both into the page `map.html`.

### The tests, one by one

| File | What it looks after |
|---|---|
| `tests/content.test.mjs`, `tests/garden.test.mjs`, `tests/projects.test.mjs`, `tests/book-lookup.test.mjs` | the content: records, the Markdown parser, importing projects, finding a book's details |
| `tests/about.test.mjs` | the About room's file: what can be written in it, and what it says about a mistake |
| `tests/doors-transition.test.mjs` | the timing of the walk through a door, without any 3D |
| `tests/guestbook-doc.test.mjs` | what a guest's page may contain |
| `tests/guestbook-server.test.mjs`, `tests/guestbook-admin.test.mjs`, `tests/guestbook-many.test.mjs` | the guest book's rules, the password, and a book of hundreds of pages |
| `tests/rooms-server.test.mjs` | rooms published from the desk: who may, what is refused, and that nobody's push is lost |
| `tests/library.test.mjs` | the Library's rules, publishing books, and the catalogues |
| `tests/garden-server.test.mjs` | publishing the Garden, its drawings, and what is refused |
| `tests/hall.test.mjs` | the hall's newspaper: its blanks, its rules in words, and printing it |
| `tests/dress.test.mjs` | what the hall wears on which day |
| `tests/record.test.mjs` | the house record on the colophon, out of a history made for it |
| `tests/connection.test.mjs` | who gets the hall fetched ahead of time, and who doesn't |
| `tests/code.test.mjs` | the kinds of words in code, and that it stays the same code |
| `tests/work.test.mjs` | publishing the Work room, its pictures and the CV, and reading my projects from GitHub |
| `tests/contact.test.mjs`, `tests/desk.test.mjs` | letters, and what the desk makes of them |
| `tests/guestbook-api.mjs`, `tests/contact-api.mjs` | both services in Cloudflare's own runtime (`npm run test:api`) |
| `tests/share.test.mjs`, `tests/settings.test.mjs`, `tests/spacing.test.mjs`, `tests/workflows.test.mjs`, `tests/manual.test.mjs` | rules: link previews, caching, the grid, the workflows, this manual |
| `tests/browser/website.spec.ts`, `tests/browser/links.spec.ts`, `tests/browser/loading.spec.ts`, `tests/browser/broken-load.spec.ts` | every page opens; going back; links; loading; what happens when it fails |
| `tests/browser/sound.spec.ts` | what is silent stays silent (scrolling, a held key), and what is touched is heard once |
| `tests/browser/demo.spec.ts` | a demo in a note: fetched only near it, a mouse, keys, a phone |
| `tests/browser/year.spec.ts` | the year's bed by mouse, keys and without GitHub, and the button that copies code |
| `tests/browser/watering.spec.ts` | the can beside a note: a tap, a hold, a key, what is remembered, how many people, and that it is always in sight |
| `tests/browser/garden-water.spec.ts` | the Garden's sound: after a touch, from page to page without a break, silent when muted |
| `tests/browser/doors.spec.ts`, `tests/browser/screen.spec.ts`, `tests/browser/hall-paper.spec.ts`, `tests/browser/apart.spec.ts` | the hall, its screen, its newspaper from the desk to the hand, and the hall taken apart |
| `tests/browser/about.spec.ts`, `tests/browser/work.spec.ts`, `tests/browser/cv.spec.ts`, `tests/browser/guestbook.spec.ts`, `tests/browser/contact.spec.ts`, `tests/browser/admin.spec.ts`, `tests/browser/rooms.spec.ts`, `tests/browser/library-desk.spec.ts`, `tests/browser/work-desk.spec.ts`, `tests/browser/garden-desk.spec.ts`, `tests/browser/simple.spec.ts` | one for each room |
| `tests/browser/accessibility.spec.ts` | WCAG, on every kind of page |
| `tests/browser/matrix.spec.ts` | screenshots at nine sizes, for eyes |

## Running the site

### Publish
```sh
npm run lint && npm run typecheck && npm test && npm run build
git add -A && git commit -m "What changed, in words" && git push
```

### `scripts/hall-weight.mjs`
`npm run weight`, after a build: opens the hall in Chrome as a first visitor does and adds up what it downloads, by kind, with the five heaviest files. *Checks* on GitHub runs it too.

### If the check about the hall's weight fails
Nothing is broken, and the site is published. Something you added made a first visit heavier than `LIMIT`. The list it prints says what: usually a picture that is larger than it is shown, or a new package. Make it lighter, or raise `LIMIT` in `scripts/hall-weight.mjs` if it is worth it.

### If the check about the notes' weight fails
Nothing is broken, and the site is published. Every page carries the text of every Garden note; once they pass 30 KB together (compressed), the *Checks* on GitHub say so. Then it is time to load a note's text only when it is opened: `gardenSources` in `src/content/house.ts` is where they are read.

### Undo a bad release
**At once**: Cloudflare → *Workers & Pages* → the project → *All deployments* → the last good one → *⋯* → [*Rollback to this deployment*](https://developers.cloudflare.com/pages/configuration/rollbacks/). It takes seconds.
**Then properly**: `git revert <commit>` and push. Without this, your next push brings the fault back.
A rollback does not touch the database.

### Change a secret
Cloudflare → the project → *Settings* → *Variables and Secrets*, then redeploy: a deployment keeps the settings it was made with. Never put one in a file that git sees. The table of all settings is in the [README](../../README.md#the-backend).

### If a secret leaks
Replace it at its source first (Resend, Turnstile), then on Cloudflare, then redeploy. Deleting the commit does not help; assume that it has been read.

### Update the packages
Once a month, in small steps: `npm outdated`, then one group at a time, then all checks. Three.js deserves its own evening: `plates.ts` relies on details of how it handles blending, tone mapping and shadows. After updating it, look at the hall by day, by night, and while walking through a door.

### Once a month, five minutes
- Open the site on your phone, on mobile data. Sign the guest book. Post a letter. Did the email come?
- `/admin`: anything reported?
- Cloudflare → D1 → *Metrics*: rows read per day, and the size of the database (the free plan [allows 500 MB](https://developers.cloudflare.com/d1/platform/limits/)).

### Move to your own domain
1. Cloudflare → the project → *Custom domains*.
2. `origin` in `src/content/metadata.ts`, `SITE` in `server/contact.ts`, the address drawn in `scripts/share-cards.mjs` and `scripts/hall-card.mjs`. Find them all: `grep -rn "hshsdev.pages.dev" src server scripts public`.
3. The hostname in the Turnstile widget, or nobody can sign.
4. A redirect from the old address, and the new one in Search Console.

## The idea from the book

The book describes a decision nobody can remember the reason for, so it is discussed again and again. It calls this the *Groundhog Day* anti-pattern. The cure is a short record of each decision, with its reasons, next to the code. Yours are in [decisions/](decisions/README.md). They follow the book's form, and the last part, *Compliance*, says which test guards the decision. If you change your mind, do not edit the old record. Write a new one that *supersedes* it. In two years you will want to know what you believed today.

## Check yourself

<details><summary>The build passes on your computer and "Checks" fails at its last step. Why does that step exist?</summary>

The build writes a few files that are also in git (the CV's data, the stamps' list, the hall's first-paint CSS). If the build changes them, you committed the source and forgot the result.
</details>

<details><summary>Why are the GitHub Actions named by a long hash instead of v4?</summary>

A tag can be moved to other code by whoever owns the action. A hash cannot. These workflows can write to your repository, so they run only the code they were checked with.
</details>
