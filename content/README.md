# Publishing

## Add a book (the quick way)

From anywhere, no computer needed: on GitHub, open the repository's **Actions** tab, choose **Add a book**, press **Run workflow**, type the ISBN and pick the shelf. It looks the book up, takes the sharpest cover the catalogues have (or the link you give in **cover**), gives it its spine colour, checks that the whole site builds and passes its tests, and only then publishes. If anything is wrong (an unknown ISBN, a book already on the shelves, a picture that is not a cover) it stops and nothing changes; the run's page says why.

To add many books at once, list them in `content/books-to-add.txt`, one per line (`Title — Author`, and optionally `| Group | shelf`), and commit the file (on GitHub: open it, the pencil, **Commit changes**). The **Add books** action looks each one up by title for its cover and page count (an Arabic title only takes an Arabic edition's cover), skips books already on the shelves, publishes, and empties the list. Books with no cover anywhere get a cloth cover with their title stamped on it; the run's page lists them, so you can give each a picture with **Change a book's cover**. On a computer: `npm run books -- content/books-to-add.txt`.

To give many books their covers at once, list them in `content/covers-to-set.txt` (`book | link`, the book's file name in `content/books`) and commit it: the same action sets each one.

To change a cover later, use **Change a book's cover** the same way: the book's file name (for example `deep-work`) and a link to a picture, or no link to look again for a sharper one.

From a terminal in the repository:

```sh
npm run book -- 9780134092669 want          # by ISBN: want, reading or read
npm run book -- 9780134092669 reading "CS"  # and a group, in any order
npm run book -- "النظرات" "مصطفى لطفي المنفلوطي" read --cover photo.jpg   # no ISBN: title, author, your own cover
npm run cover -- deep-work cover.jpg        # a new cover from a file or a link
npm run cover -- deep-work                  # or the sharpest the catalogues have, if sharper than now
```

Covers are saved as WebP up to 900 px tall; anything under 600 px is flagged as soft. Books with Arabic (or other right-to-left) titles stand with their spine on the right, and take their spine colour from the cover's right edge.

Then commit the new file in `content/books` and its cover in `public/covers`, and push.

Run `npm run add` in the repository root. Pick a book or project (Garden notes: see *The Garden* below). The command prints the new file. With `npm run dev` running, the entry appears immediately. The filename determines its permanent URL.

## Import from an ISBN or GitHub

`npm run add -- book 9780735211292` looks up the title and author and saves an available edition cover locally. Add a quoted shelf group after the ISBN to choose its category, and then `read`, `reading` or `want` to choose its shelf in the Library.

`npm run add -- project https://github.com/HsHs-dev/gitlet` imports the repository name, description, language and available homepage. Append a quoted sentence to supply your own description. If a lookup fails, the manual forms below work offline.

## Manual examples

```sh
npm run add -- book "A Wizard of Earthsea" "Ursula K. Le Guin" "Fiction"
npm run add -- project "Example project" "What someone can do with it." "https://example.com"
```

Books need a title and author. Press Enter to use the General shelf. Each book is on one of the Library's three shelves (the Read, Reading and Want to read buttons on the Library page), set by `status` in its record: `"read"`, `"reading"` or `"want"` (want to read; new books start there). Move a book by changing that one word. Optional: `pages` (a number) sets how thick its spine is, and `spine` (a colour such as `"#7b5d2c"`) its colour; without one, a colour is picked from the title. To add a cover, place an image in `public/covers` and set `cover` in the book record to a path such as `/covers/earthsea.webp`. Add a one-line note to the optional `notes` field (it shows on the shelf beside the book, and on its page).

## Write about a book

Your reflections on a book go in a Markdown file beside its record, with the same name: `content/books/deep-work.md` for `content/books/deep-work.json`. On GitHub: open `content/books`, **Add file → Create new file**, name it, write, **Commit changes**; the site republishes on its own. It appears on the book's page under its title, and the book's card on the shelf says *Read my thoughts on it*.

It is written in the same Markdown as the Garden's notes (below): `content/books/deep-work.md` shows it, and `[[links]]` to notes work here too.

Projects need a title, description and URL. A GitHub URL becomes the source link. A live URL opens the app. Edit the same JSON to add a second URL, technologies (`tech`), or a longer `detail` with a heading and explanation. Add a screenshot at `public/project-images/<slug>.webp` and set `detail.screenshot` to its alt text.

Entries without an order appear alphabetically before numbered entries. Set a numeric `order` field to curate a list.

## The Garden

Each note is one Markdown file in `content/garden`, named the way its web address will read: `content/garden/debugging-as-diagnosis.md` is `/garden/debugging-as-diagnosis`. Start one with

```sh
npm run plant -- "Debugging is a differential diagnosis" essay Medicine Systems
```

(on GitHub: **Add file → Create new file** in `content/garden`, and copy the header below). A note starts with a short header between two `---` lines; only `title` and `planted` are needed:

```markdown
---
title: Debugging is a differential diagnosis
kind: essay              # essay, note, log or trail (note if left out)
stage: budding           # seedling, budding or evergreen (seedling if left out)
topics: [Medicine, Systems]
planted: 2026-12-02
tended: 2026-12-16       # the last time you worked on it (else the newest "grew" date, else planted)
summary: One line for the index and for links (else the note's first lines).
sure: How sure I am, and what it rests on. (Shown at the top as "How sure I am".)
featured: true           # shown large at the top of the Garden
grew:
  - 2026-12-16 budding: Added the three habits
  - 2026-12-09: Linked the pathology note
---

The note, in Markdown.
```

Everything you see on a note's page comes from this: the stage's stamp, the kind and topics, the dates and reading time, *How sure I am*, *How it has grown* (from `grew`, ending where it was planted), *In this note* (from its `##` headings), and *Notes that link here* (found by itself, from the other notes' links). When a note grows, change `stage`, and add a `grew` line saying what changed.

**Writing.** Plain paragraphs with an empty line between them, and:

| Write | For |
|---|---|
| `## Heading`, `### Smaller heading` | sections (each `##` goes into *In this note*) |
| `[[Another note]]` or `[[another-note\|its words]]` | a link to another note, by its title or file name; or to a book in the Library, by its title. Pointing at it shows a peek at the note. A link to a note not written yet shows as *not planted yet* |
| `> a quote` and a last line `> — Who said it` | a quote |
| `- a list`, `1. a numbered list` | lists |
| three backticks and a language (```` ```c ````), the code, three backticks | code, kept exactly as written |
| `` `code` `` | code inside a sentence |
| `![What it shows](drawing.png "A caption")` on its own line | a picture from `public/garden/images` |
| `**bold**`, `*italic*`, `[a link](https://…)`, `---` | the usual |

Arabic paragraphs and headings read right to left by themselves.

**Drawings.** An essay's header is a drawing named like the note: `public/garden/covers/debugging-as-diagnosis.png` (or `.jpg`, `.webp`, `.svg`). Drop it in and it appears, on the note's page and on its card; until then the card shows a sketch saying a drawing is coming. Export drawings about 1600 px wide (the check warns about files over 900 KB). Pictures inside notes go in `public/garden/images`.

**Link previews.** Every note gets its own picture for when its link is shared (WhatsApp, Telegram, iMessage, X): its title, summary, stage and the date it was last tended, beside its drawing (or the sketch, until it is drawn). The build draws them; adding a drawing in `public/garden/covers` puts it on the preview too. To design a note's preview yourself, draw it whole at 1200 x 630 px and save it as `public/garden/previews/<note>.png` (or `.jpg`): that note's link then shows your picture instead. Keep the important part in the middle 630 px, since some apps crop to a square. The other pages' previews are listed in `src/content/share.ts` and drawn by `scripts/share-cards.mjs`.

**Now.** `content/now.md` is the *Now* card on the Garden's front page: an `updated: 2026-12-18` line, then one `Label: what` per line. What you're reading comes from the Library's *Reading* shelf by itself.

**Checks.** `npm run content:check` (it also runs before every build) stops on a mistake in a note's header, saying which file and line, and notes links to notes that don't exist yet. The Garden's feed is `/garden/feed.xml`.

## Preview and publish

Run `npm run build` and then `npm run preview` to inspect the static release. The build validates entries and generates room listings, individual pages, social metadata and the sitemap. Commit the records and images together. Push a topic branch for a Cloudflare preview. Merging into `main` publishes to hshsdev.pages.dev.

ISBN lookup checks Open Library and then Google Books for an exact edition. In an interactive terminal, you can fill in missing details during the same command. Titles written entirely in Arabic use the ISBN for the URL and keep their original lettering on the shelf.
