# 21. The Library keeps a file for each book, and one for the shelves

**Status:** Accepted

## Context
Books are what is added most often, and after About they were next to get a form in the back office. They already had a file each, with an order number in a few of them. The three shelves were written in the code, in five places. The desk has to read all of it, and a workflow on GitHub adds books too, at any time.

## Decision
We will keep one record for each book, because two changes to two books then never collide, and put what books have in common, the shelves and the order on them, in `content/library.json`, because an order belongs to no single book. A change is published with the fingerprint of the file it was made from, file by file.

## Consequences
- Moving a book changes one line in one file. A shelf without an order goes by title.
- Shelves can be renamed, added and removed without code.
- The desk compares fingerprints and fetches only what changed since the site was built, so it opens quickly with a thousand books.
- A shelf's `id` can never change, or its books are lost to it. The build says so.
- Finding a book depends on three catalogues that owe us nothing. One of them, Goodreads, has no official API any more. If all fail, a book is added by hand.
- The server fetches pictures from addresses it is given. It is only for whoever is signed in, and takes nothing but pictures.

## Compliance
“every record is written as the desk would write it”, “a file changed elsewhere is not written over”, “what is no book is refused, in words, and nothing else can be written”, “a picture comes through the desk only if it is one”. `npm run content:check` checks every record before every build.

## Notes
24 December 2026. Also considered: one file for all books, like About (every added book would collide with the desk), and an order number in each record (moving one book changes many).
