# Publishing

## Add a book (the quick way)

In the back office: `/admin`, **Rooms**, **Library**, **Add a book**. Type its name or ISBN and pick it: it comes with its cover and its spine, and you can turn it, put it on a shelf and in a category, and write its page before anything is online. **Publish** puts it there in about three minutes. Everything about the books that are there already is changed in the same place.

Without the back office, on GitHub: open the repository's **Actions** tab, choose **Add a book**, press **Run workflow**, type the ISBN and pick the shelf (a book with no ISBN: its title, and the author too). It looks the book up, takes the sharpest cover the catalogues have (or the link you give in **cover**), gives it its spine colour, checks that the whole site builds and passes its tests, and only then publishes. If anything is wrong (an unknown ISBN, a book already on the shelves, a picture that is not a cover) it stops and nothing changes; the run's page says why.

To add many books at once, list them in `content/books-to-add.txt`, one per line (`Title — Author`, and optionally `| Group | shelf`), and commit the file (on GitHub: open it, the pencil, **Commit changes**). The **Add books** action looks each one up by title for its cover and page count (an Arabic title only takes an Arabic edition's cover), skips books already on the shelves (the run's page says which, in case one was another book by the same title), publishes, and empties the list. Books with no cover anywhere get a cloth cover with their title stamped on it; the run's page lists them, so you can give each a picture with **Change a book's cover**. On a computer: `npm run books -- content/books-to-add.txt`.

To give many books their covers at once, list them in `content/covers-to-set.txt` (`book | link`, the book's file name in `content/books`) and commit it: the same action sets each one.

To change a cover later, use **Change a book's cover** the same way: the book's file name (for example `deep-work`) and a link to a picture, or no link to look again for a sharper one.

From a terminal in the repository:

```sh
npm run book -- 9780134092669 want          # by ISBN: want, reading or read
npm run book -- 9780134092669 reading "CS"  # and a group, in any order
npm run book -- "النظرات" "مصطفى لطفي المنفلوطي" read --cover photo.jpg   # no ISBN: title, author, your own cover
npm run book -- "A Title" --author "Its Author" --shelf read --group "CS"   # the same, each thing by its name
npm run cover -- deep-work cover.jpg        # a new cover from a file or a link
npm run cover -- deep-work                  # or the sharpest the catalogues have, if sharper than now
```

Covers are saved as WebP up to 900 px tall; anything under 600 px is flagged as soft. Books with Arabic (or other right-to-left) titles stand with their spine on the right, and take their spine colour from the cover's right edge.

Then commit the new file in `content/books` and its cover in `public/covers`, and push.

Run `npm run add` in the repository root. It asks about the book (Garden notes: see *The Garden* below; projects: *The Work room*). The command prints the new file. With `npm run dev` running, the entry appears immediately. The filename determines its permanent URL.

## Import from an ISBN

`npm run add -- book 9780735211292` looks up the title and author and saves an available edition cover locally. Add a quoted shelf group after the ISBN to choose its category, and then `read`, `reading` or `want` to choose its shelf in the Library.

If a lookup fails, the manual form below works offline.

## By hand

```sh
npm run add -- book "A Wizard of Earthsea" "Ursula K. Le Guin" "Fiction"
```

Books need a title and author. Press Enter to use the General shelf. Each book is on one of the Library's shelves (the buttons on the Library page), set by `status` in its record: `"read"`, `"reading"` or `"want"` (might read). New books start on the last shelf. Move a book by changing that one word. Optional: `pages` (a number) sets how thick its spine is, and `spine` (a colour such as `"#7b5d2c"`) its colour; without one, a colour is picked from the title. To add a cover, place an image in `public/covers` and set `cover` in the book record to a path such as `/covers/earthsea.webp`. `back` is a picture of its back, in the same folder; without one it gets a cloth back, with your note on it and the barcode of its ISBN. Add a one-line note to the optional `notes` field (it shows on the shelf beside the book, and on its page).

## Write about a book

Your reflections on a book go in a Markdown file beside its record, with the same name: `content/books/deep-work.md` for `content/books/deep-work.json`. On GitHub: open `content/books`, **Add file → Create new file**, name it, write, **Commit changes**; the site republishes on its own. It appears on the book's page under its title, and the book's card on the shelf says *Read my thoughts on it*.

It is written in the same Markdown as the Garden's notes (below): `[[links]]` to notes work here too.

## The shelves and their order

`content/library.json` holds the shelves, in the order they stand in the room, each with an `id` (what a book's `status` says; it never changes) and its words. `about` is optional: a card that explains the shelf's name when it is chosen. Under `order`, a shelf can have a list of its books' file names: they stand in that order, and any that are not listed come after them. A shelf without a list goes by title.

## The About room

The easiest way is the back office: `/admin`, **Rooms**. It is a form, with the room beside it as you write, and **Publish** puts it online in about three minutes. **Older versions** brings any earlier one back.

Underneath, everything in it is one file: `content/about.md`. It can be changed directly, too. Change it, commit it, and the site publishes itself. On GitHub, also from a phone: open the file, the pencil, **Commit changes**. On a computer, `npm run dev` shows each change as you save. There is no command to run.

```markdown
# Hi, I’m Hassan.

Here’s how I got here. Walk it with me.

## 2003: Najran

🎮 A game controller
⚽ A football

I was born in Najran, a small town in Saudi Arabia…

## Where to next?

🧭 A compass

And the journey’s still going…
```

- **A stop** is `## year: name`. Add one, take one out, or move it: its place on the path, its outline, its highlighter and its tab follow by themselves. To choose the outline, write it after the name: `## 2018: Sudan {star}` (`flag`, `dome`, `circle`, `triangle`, `square`, `diamond`, `star`, `heart`, `house`, `cloud`, `x`). In the back office you can also draw one; it stands there as its points. The last heading has no year; that is the X the path runs on to.
- **Keepsakes** come straight under the heading, one a line, with an empty line after them. The words are for those who cannot see the drawing; leave them out and the drawing's own name is said.

| Write | For |
|---|---|
| `🎮 A game controller` | any emoji, flags too, drawn in the notebook's blue ink |
| `🎮 ⚽ 🎒` | several at once |
| `:desk-lamp: A reading lamp` | a drawing that is no emoji, by its name on [openmoji.org](https://openmoji.org/library) |
| `camel.png My uncle’s camel` | a picture of my own, in `public/about/keepsakes` |
| `~~done in 2 years~~`, `"again"` | a handwritten note, crossed out or not |

- **The story** is written like a Garden note: paragraphs, `**bold**`, lists, links, and `[[links]]` to notes and books. Arabic takes its own lettering by itself, a few words or a whole story. Long stories work, but a short one reads better on a phone.

A mistake stops the build and says its line (`content/about.md, line 31: a stop is its year and its name…`); the site online stays as it was until it is put right. The simple site shows the same stories.

## The Work room

The quick way is the back office: `/admin`, **Rooms**, **Work**. There you add a project from GitHub or by hand, change it, move it, delete it, and change the sections, the cards at the top, the words of the page and the CV. By hand it is these files:

| File | What |
|---|---|
| `content/projects/<project>.json` | what a project is |
| `content/projects/<project>.md` | its page. No file, no page: its name leads to its source |
| `content/work.json` | the sections, what is in each and in which order, the cards, the words of the room |
| `public/work/<project>/` | its pictures |

```json
{
  "name": "Pytri",
  "line": "A rotating RGB triangle rasterized pixel by pixel.",
  "tech": ["Python", "Pygame"],
  "source": "https://github.com/HsHs-dev/pytri",
  "commits": 3,
  "first": "2026-12-13",
  "last": "2026-12-22",
  "card": "figure:triangle"
}
```

It needs a `name`, a `line`, `tech` (it may be empty), and a `source` or a `live` link. The rest is up to you: `open` (the word on the button to `live`; it is “Open” otherwise), `commits` with `first` and `last`, `result` (what came of it in a few words, shown instead of the commits), `icon` (a picture), `still` (a picture of it running), `card` (a drawing or a picture, for when its name is in `cards` in `work.json`), and `readme: true` (its page is its README, and is brought up to date with it).

**Its page** is Markdown. The first paragraph is set large. A picture is `![What it shows](/work/pytri/triangle.webp)`. If there is a `triangle-moving.webp` (or `.gif`) beside it, that one plays, and the still is for those who asked for less motion.

**Drawings** go on a line of their own, with a caption or without: `![Press them.](figure:notes)`. There are `notes`, `keypad`, `moods`, `triangle`, `projection`, `digits`, `serial`, `instruction`, `history`, `request`, `files`, `challenges`, and `live` (the project itself, running in the page). They live in `src/site/work/figures` and share one set of colours.

**From a README** come its text without the parts for somebody at a terminal (installing, building, the licence), its tables as lists, and its pictures. One with too little to say makes no page.

A mistake stops the build and says where: `content/projects/pytri.json: Its source is a link that begins with https://`.

## The CV

`public/cv.pdf` is the only source. Replace it in the back office (**Work**, **The page itself**), or replace that file (same name). Every build reads the text, places and links out of it into `src/site/cv/cv.json`, and `/cv` draws the same sheet again: `/cv` is the interactive one, `/cv?view=pdf` the file itself. In the back office a new one is read as soon as you pick it: it says what can still be clicked and what is gone, and **Look at the new page** shows it. One that the page can’t be made from is not taken.

- The PDF is served exactly as it is, **phone number included**. The page leaves the number out.
- A skill gets a line under it only when a project in the Work room uses it. It is matched by name with what the projects are written in.
- The coloured lines (the keypad, the request, the hours we share) look for their own words in the CV, such as "finite state machine". If a new CV doesn't say them, the line is simply not there. The words are in `src/site/cv/model.ts`.

## The Garden

The quick way is the back office: `/admin`, **Rooms**, **Garden**. There you plant a note (or open Markdown files from somewhere else), write it with its page beside you, let it grow into another phase, press stamps on it, draw its header; and change the phases, the stamps, the sections, the kinds, the topics and the words of the page. A note that isn’t ready can stay there while the others go online. By hand it is these files:

| File | What |
|---|---|
| `content/garden/<note>.md` | a note. Its name is its address: `debugging-as-diagnosis.md` is `/garden/debugging-as-diagnosis` |
| `content/garden.json` | the Garden itself: phases, kinds, topics, stamps, sections, the *Now* card, its words |
| `public/garden/covers`, `images`, `previews` | headers, pictures inside notes, and pictures for shared links |

`npm run plant -- "Debugging is a differential diagnosis" essay Medicine Systems` starts a note on a computer. It begins with a header between two `---` lines; only `title` and `planted` are needed:

```markdown
---
title: Debugging is a differential diagnosis
kind: essay              # the id of a kind (note if left out)
stage: budding           # the id of a phase (the first if left out)
topics: [Medicine, Systems]
stamps: [exam-week]      # the ids of stamps
planted: 2026-12-02
tended: 2026-12-16       # the last time you worked on it (else the newest "grew" date, else planted)
summary: One line for the index and for links (else the note's first lines).
sure: How sure I am, and what it rests on.
cover: /garden/covers/debugging--a1b2c.webp
preview: /garden/previews/debugging--a1b2c.jpg
colour: #3f7a4a          # its own colour, for its links, marks and sketch
paper: ruled             # plain, ruled, squared or dotted
grew:
  - 2026-12-16 budding: Added the three habits
  - 2026-12-09: Linked the pathology note
---

The note, in Markdown.
```

**Writing.** Plain paragraphs with an empty line between them, and:

| Write | For |
|---|---|
| `## Heading`, `### Smaller heading` | sections (each `##` goes into *In this note*) |
| `[[Another note]]` or `[[another-note\|its words]]` | a link to another note, by its title or file name; or to a book in the Library, by its title. Pointing at it shows a peek at the note. A link to a note not written yet shows as *not planted yet* |
| `==worth remembering==` | a highlight |
| `> [!By the way]`, then `> lines` | a slip of paper beside the thought, with any heading |
| `> a quote` and a last line `> — Who said it` | a quote |
| `- a list`, `1. a numbered list` | lists |
| three backticks and a language (```` ```c ````), the code, three backticks | code, kept exactly as written |
| `` `code` `` | code inside a sentence |
| `![What it shows](/garden/images/debugging/drawing.webp "A caption")` on its own line | a picture. One that moves has a `-moving` file beside its still |
| `**bold**`, `*italic*`, `[a link](https://…)`, `---` | the usual |

Arabic paragraphs and headings read right to left by themselves.

**The Garden itself** (`content/garden.json`):

- `stages`: the phases, from the youngest to the oldest. `plant` is a name from `src/site/garden/Plants.tsx` or an outline of points, `ink` is `dashed`, `soft` or `full`, `colour` is optional. Whatever colour you choose, the page makes it dark or light enough to be read.
- `kinds` and `topics`: names, and what is said of them. A topic that isn’t listed works too; it goes after the others.
- `stamps`: `words`, `colour`, `shape` (`box`, `oval`, `round`, `seal`, `ticket`), and maybe an emoji (`mark`) and what it `means`.
- `sections`: the front page from the top. Each has a `look` (`cards`, `list`, `shelf`, `slips`) and either `notes` (chosen, in that order) or `of` (all that fit: `{ "kind": "essay", "stage": "evergreen" }`), and maybe a `line` and `most`. The one with the id `all` is every note, and has to stay.
- `now`: the *Now* card. `reading` is the shelf of the Library whose books stand on it. `letters` is the page at `/now`: each has its `date` and its `text` (Markdown), and the newest is shown; `place` and `about` are the small words at its top.

An `id` never changes once notes use it; the name can, as often as you like.

**Drawings.** A header can also be a file named like the note, `public/garden/covers/debugging-as-diagnosis.png` (or `.jpg`, `.webp`, `.svg`), without a `cover` line. Until there is one, its card shows a sketch. About 1600 px wide is enough (the check warns about files over 900 KB).

**Link previews.** Every note gets its own picture for when its link is shared: its title, summary, phase and the date it was last tended, beside its drawing (or the sketch). To design one yourself, draw it whole at 1200 x 630 px: the desk takes it, or save it as `public/garden/previews/<note>.png` (or `.jpg`). Keep the important part in the middle 630 px, since some apps crop to a square. The other pages' previews are listed in `src/content/share.ts` and drawn by `scripts/share-cards.mjs`.

**Checks.** `npm run content:check` (it also runs before every build) stops on a mistake in a header or in `garden.json`, saying which file and what, and mentions links to notes that don't exist yet. The Garden's feed is `/garden/feed.xml`.

## The hall's newspaper

At the desk: **Rooms**, **Hall**. Or in `content/hall.json`: `paper` has its name, `lettering` (`blackletter`, `roman`, `bold`), `colour` (`newsprint`, `cream`, `salmon`, `white`), the small words around the name, how far it is turned (`tilt`), whether it is in the hall (`shown`) and on phones (`phones`), and its `stories`. The first story has the large headline.

A story has a `source`, what it is about, and its words may have blanks that fill themselves in:

| `source` | Blanks |
| --- | --- |
| `workshop` | `{name}`, `{about}` (Work's “Being built” line) |
| `now` | `{label}`, `{what}` (a line of the *Now* card) |
| `book` | `{book}`, `{author}`, `{shelf}`, `{books}` |
| `note` | `{note}`, `{summary}`, `{day}`, `{notes}` |
| `project` | `{project}`, `{line}`, `{result}`, `{day}`, `{projects}` |
| `guest` | `{guest}`, `{guests}` |
| `bell` | `{rings}` (once the doorbell says its number) |
| `words` | none: your own words |

`{date}`, `{weekday}`, `{year}` and `{edition}` work anywhere. `of` chooses one book, note or project by its address; without it, the newest. `picture` is `own` (the cover, or the project's still) or an address here. A story whose blank is empty that day is left out.

`bell` is the doorbell beside your name: whether it is there (`shown`), what its plate says before it is rung (`words`), when it is (`thanks`, with `{nth}`), on later visits (`after`, with `{count}`), and, until `from` people have rung, `early`.

`dress` is what the hall wears in Ramadan and at the Eids. `desk` is the page at `/uses`: its `title` and the line under it, the lines on the sticky `note`, the `things` that are drawn on the desk (take one out and it leaves the drawing), and what is `inside` the laptop. `apart` is the page at `/apart`, where the hall comes apart: its `title`, the line under it, and your words about each of the eight `layers`, in the order they are told. All of it can be changed in the back office, under the hall.

## Preview and publish

Run `npm run build` and then `npm run preview` to inspect the static release. The build validates entries and generates room listings, individual pages, social metadata and the sitemap. Commit the records and images together. Push a topic branch for a Cloudflare preview. Merging into `main` publishes to hshsdev.pages.dev.

ISBN lookup checks Open Library and then Google Books for an exact edition. In an interactive terminal, you can fill in missing details during the same command. A title in Arabic keeps its own lettering on the shelf, and its address is the same letters in Latin ones (`كتاب تجريبي` is `/library/ktab-tjryby`; one of the first has its ISBN instead). A second book by the same main title gets its whole title as its address, with its author's family name if need be.
