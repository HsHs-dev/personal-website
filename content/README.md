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

Run `npm run add` in the repository root. Pick a book, project, category, or post. The command prints the new file. With `npm run dev` running, the entry appears immediately. The filename determines its permanent URL.

## Import from an ISBN or GitHub

`npm run add -- book 9780735211292` looks up the title and author and saves an available edition cover locally. Add a quoted shelf group after the ISBN to choose its category, and then `read`, `reading` or `want` to choose its shelf in the Library.

`npm run add -- project https://github.com/HsHs-dev/gitlet` imports the repository name, description, language and available homepage. Append a quoted sentence to supply your own description. If a lookup fails, the manual forms below work offline.

## Manual examples

```sh
npm run add -- book "A Wizard of Earthsea" "Ursula K. Le Guin" "Fiction"
npm run add -- project "Example project" "What someone can do with it." "https://example.com"
npm run add -- category "Fieldwork"
npm run add -- post "Making a field notebook" fieldwork "How I organize observations." "@draft.txt"
```

A post also accepts a sentence in place of a file. Edit the resulting Markdown in `content/posts`. Keep its title, category slug, and summary above the first blank line. Use blank lines for paragraphs, `##` for sections, and `[label](/garden/)` for links. The summary also appears in the page's search and social metadata.

Books need a title and author. Press Enter to use the General shelf. Each book is on one of the Library's three shelves (the Read, Reading and Want to read buttons on the Library page), set by `status` in its record: `"read"`, `"reading"` or `"want"` (want to read; new books start there). Move a book by changing that one word. Optional: `pages` (a number) sets how thick its spine is, and `spine` (a colour such as `"#7b5d2c"`) its colour; without one, a colour is picked from the title. To add a cover, place an image in `public/covers` and set `cover` in the book record to a path such as `/covers/earthsea.webp`. Add a one-line note to the optional `notes` field (it shows on the shelf beside the book, and on its page).

## Write about a book

Your reflections on a book go in a Markdown file beside its record, with the same name: `content/books/deep-work.md` for `content/books/deep-work.json`. On GitHub: open `content/books`, **Add file → Create new file**, name it, write, **Commit changes**; the site republishes on its own. It appears on the book's page under its title, and the book's card on the shelf says *Read my thoughts on it*.

Write in plain paragraphs with an empty line between them. Also understood: `## Heading` and `### Smaller heading`, `> a quote` (add a last line `> — Who said it`), lines starting with `- ` or `1. ` for lists, `---` for a break, `**bold**`, `*italic*` and `[a link](https://…)`. Arabic paragraphs read right to left by themselves. `content/books/deep-work.md` shows all of it.

Projects need a title, description and URL. A GitHub URL becomes the source link. A live URL opens the app. Edit the same JSON to add a second URL, technologies (`tech`), or a longer `detail` with a heading and explanation. Add a screenshot at `public/project-images/<slug>.webp` and set `detail.screenshot` to its alt text.

Categories have their own URLs before the first post. Entries without an order appear alphabetically before numbered entries. Set a numeric `order` field or an `Order:` header in a post to curate the list.

## Preview and publish

Run `npm run build` and then `npm run preview` to inspect the static release. The build validates entries and generates room listings, individual pages, social metadata and the sitemap. Commit the records and images together. Push a topic branch for a Cloudflare preview. Merging into `main` publishes to hshsdev.pages.dev.

ISBN lookup checks Open Library and then Google Books for an exact edition. In an interactive terminal, you can fill in missing details during the same command. Titles written entirely in Arabic use the ISBN for the URL and keep their original lettering on the shelf.
