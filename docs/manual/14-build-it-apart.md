# 14. Pieces worth building by themselves

**In short:** thirteen pieces of this site are worth building again, alone and from nothing, and four small ones fill an evening each. Every project has a smallest version, a "done when", and the file it comes from.

**Start with [number 5](#5-a-128-by-128-machine), in C, in January.** It fits your return to C, it leads towards your engine, every evening ends with something moving on screen, and you already know what the result should look like. If you want something for the job hunt first, take [number 4](#4-a-board-that-remembers): people understand it in five seconds, and it is yours to show. And if you have only this weekend, take [number 9](#9-a-search-that-forgives), the search of the Library and the Garden: it is small, it is useful to others, and finding Arabic well gives it a reason to exist.

Rules for all of them. Write it without looking at the site's code. Compare *after* it works. Publish it, however small. And keep a note of what surprised you: that is the article.

| | Project | In the site it is | Teaches | Size | Fits |
|---|---|---|---|---|---|
| 1 | [A static site generator](#1-a-static-site-generator) | how every page becomes a file | files, templates, what frameworks do | a weekend | web |
| 2 | [Light it once](#2-light-it-once) | the hall's kept light | GPU, textures, colour | 2 weeks | graphics |
| 3 | [A spring and a clock](#3-a-spring-and-a-clock) | the Library's shelf, the buttons | numerical integration | an evening or two | games |
| 4 | [A board that remembers](#4-a-board-that-remembers) | the guest book | data models, undo, replay | 2 weeks | **job hunt** |
| 5 | [A 128 by 128 machine](#5-a-128-by-128-machine) | the screen in the hall | C, memory, pixels, time | 2 to 4 weeks | **January** |
| 6 | [A Markdown parser](#6-a-markdown-parser) | every note in the Garden | parsing, fuzzing | a week | compilers |
| 7 | [Attack your own door](#7-attack-your-own-door) | the desk's sign-in | concurrency, security | a weekend | bug bounty |
| 8 | [The PDF that answers](#8-the-pdf-that-answers) | the CV page | formats, product thinking | 3 weeks | indie |
| 9 | [A search that forgives](#9-a-search-that-forgives) | the search of the Library and the Garden | text, ranking, indexes | a weekend | **start small** |
| 10 | [Colours for code](#10-colours-for-code) | the code in your notes | scanning, state machines | a weekend | compilers |
| 11 | [A book you can turn](#11-a-book-you-can-turn) | every book on the shelf | 3D in plain CSS | a weekend | web, to show |
| 12 | [A desk that publishes](#12-a-desk-that-publishes) | the back office | git's insides, APIs | 2 weeks | indie |
| 13 | [Documentation that cannot lie](#13-documentation-that-cannot-lie) | this manual | syntax trees, tests, graphs | a week | tools |

Not all of it is made by hand here, and you should know which part is. The hall is drawn with Three.js, the About path moves with GSAP, sounds play through Howler, the guest book's pen gets its shape from perfect-freehand, pdf.js opens the CV, and the generator lets Vite and React make the pages it writes. The parser, the search, the code colours, the CSS books, the springs, the pictures on the screen and the guest book's list of strokes are this site's own code.

## 1. A static site generator

- **The seed:** `scripts/render-routes.mjs` and `src/content/markdown.ts` ([chapter 1](01-a-page.md)).
- **Smallest version:** a program that reads `*.md` from a folder, puts each into a template, and writes `*.html`.
- **Then:** an index page made from the headers, rebuilding only what changed (compare modification times, like `make`), and a watch mode.
- **Done when:** it builds a small site of your own, and a second build with no changes takes a few milliseconds.
- **A good twist:** write it in C or Go. File handling, strings and a dependency graph are exactly what you want to practise.

## 2. Light it once

- **The seed:** `src/components/doors/plates.ts` ([chapter 3](03-drawing-it-cheaply.md)).
- **Smallest version:** plain WebGL2, no Three.js. A room of five rectangles, one light with a moving shadow, drawn the slow way. Then two kept pictures and a shader that mixes them.
- **Then:** a switch between the two ways with the milliseconds of each on screen. Then mix the colours the wrong way, without converting to light first, and show the difference.
- **Done when:** a stranger can press the switch, see no difference, and read that one is ten times cheaper.
- **Start here:** [WebGL2 Fundamentals](https://webgl2fundamentals.org/), up to [Render to Texture](https://webgl2fundamentals.org/webgl/lessons/webgl-render-to-texture.html).
- **Where it leads:** your path tracer can compute the kept pictures. Then you have a lightmapper, which is a real part of real engines.

## 3. A spring and a clock

- **The seed:** `stepSpring` in `LibraryShelf.tsx`, `src/site/boop.ts`.
- **Smallest version:** one ball, one target, two sliders for stiffness and damping.
- **Then:** draw four versions side by side at 144, 60, 30 and 10 steps a second. Find the stiffness at which each explodes. Then solve the equation exactly instead of stepping it, and watch the explosion disappear.
- **Done when:** the page explains by itself why `x += (to - x) * 0.1` is wrong.
- **Start here:** [Damped Springs](https://www.ryanjuckett.com/damped-springs/) by Ryan Juckett, [Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/) by Glenn Fiedler, and [the spring roll-call](https://theorangeduck.com/page/spring-roll-call) by Daniel Holden.

## 4. A board that remembers

- **The seed:** `src/guestbook/` ([chapter 8](08-the-guest-book.md)).
- **Smallest version:** one pen, one colour, undo, and a replay button. Save the list, never the picture.
- **Then:** export the replay as a video (`canvas.captureStream`), share a drawing as a link, and two people on one board.
- **Done when:** you can send a friend a link and they watch you draw.
- **The hard, interesting part:** two people at once. Both add to the end of the list at the same moment: what is the order? That question is the door to [CRDTs](https://crdt.tech/) and to your distributed-systems year.
- **For your portfolio:** it says "I model data, I do not only style components", and it can be tried in ten seconds.

## 5. A 128 by 128 machine

- **The seed:** `src/site/tv/` ([chapter 4](04-things-in-the-hall.md)).
- **Smallest version:** a C program with one array, `uint32_t pixels[128 * 128]`, shown in a window. Write one pixel. Then a line.
- **Then, one evening each:** the triangle with three weights (you wrote `pytri`, this is its big brother), Life, [the fire](https://fabiensanglard.net/doom_fire_psx/), the pixel font, the orbs, Mandelbrot. Same contract as here: `void draw(Pixels *p, float t, float dt)`.
- **Then the machine:** load channels as shared libraries, so that you can change one *while the program runs*. That is a trick from Handmade Hero, and it will spoil you for ever.
- **Done when:** a key changes the channel, all eight run at 60 pictures a second, and `perf` can tell you which one costs the most.
- **Start here:** [SDL's streaming texture example](https://examples.libsdl.org/SDL3/renderer/07-streaming-textures/) for the window. Later throw SDL out and open the window yourself.
- **Where it leads:** straight to your engine. You will have a framebuffer, a clock, input and hot reloading, which is its first month.

## 6. A Markdown parser

- **The seed:** `src/content/markdown.ts` ([chapter 7](07-rooms-of-words.md)): under 200 lines, a deliberate subset. It never makes HTML. It makes a list of blocks, and `src/site/Markdown.tsx` turns those into elements.
- **Smallest version:** headings, paragraphs, bold. Output a tree, not text.
- **Then:** nested lists (this is where the easy way stops working), and a *fuzzer*: feed it random text a million times. It may never crash and never hang.
- **Done when:** it passes a good part of the [CommonMark](https://spec.commonmark.org/) examples, and you can say why the rest are hard.
- **Where it leads:** [Crafting Interpreters](https://craftinginterpreters.com/), and your compiler year. A parser for a language of your own is the same shape with worse error messages.

## 7. Attack your own door

- **The seed:** `login` in `server/guestbook.ts` ([chapter 9](09-the-server.md#step-5-the-race)).
- **Smallest version:** a tiny server *on your own computer* that allows five guesses, written the wrong way: count, then write. A script that sends fifty at once. How many get through?
- **Then:** fix it three ways (one SQL statement, a transaction, a lock) and measure what each costs.
- **Done when:** you have a table: way, guesses let through, requests per second.
- **Start here:** [Race conditions](https://portswigger.net/web-security/race-conditions) at PortSwigger, with free labs.
- **One rule:** your own machine, their labs, or programs that invite you in writing. Never the live site of anyone else.

## 8. The PDF that answers

- **The seed:** `scripts/cv.mjs` and `src/site/cv/model.ts` ([chapter 7](07-rooms-of-words.md)).
- **Smallest version:** a page where someone drops their CV as a PDF and gets the same sheet back as a real web page, with working links. It all happens in their browser, nothing is uploaded.
- **Then:** they pick a phrase and attach a proof to it: a link, a picture, a running demo.
- **Done when:** three people who are not you have used it for an application.
- **Why this one could be a product:** everyone has a CV, nobody likes the tools, and you have the hard part, reading a PDF's lines with their exact places, working already.
- **First ask, then build:** show five friends your own `/cv` and ask what they would pay for. If the answer is "nothing", you have saved three weeks.

## 9. A search that forgives

- **The seed:** `src/site/search/search.ts` and `src/site/search/SearchDialog.tsx` ([chapter 7](07-rooms-of-words.md)). It is one engine: the Library, the Garden and two lists at the desk only tell it what to look in.
- **Smallest version:** a function that takes a list of titles and a query. Fold both to the same plain letters (lower case, no accents), and return the titles that hold every word.
- **Then, in this order:** a score, so that a word at the start of a title beats one in the middle. The matched letters marked in the *original* text, which is harder than it sounds, because folding can change how many letters there are. Then Arabic: the tashkeel comes off, and the letters that people write in more than one way (alef, yaa, taa marbuta) become one.
- **What the site's own version cannot do, so yours can:** forgive a typing mistake ("lerning" finds nothing here), and know that النظرات and نظرات are one word with an article. It finds the second only because its letters happen to be inside the first.
- **Then make it fast:** the site compares the query with every entry, one after the other. That is right for a shelf, and wrong for a hundred thousand notes. Build an inverted index, measure both, and find the size where it starts to pay.
- **Done when:** it is a package with no dependencies, with a page where people type into it, and a table of queries with the answer you expect for each.
- **Start here:** the first two chapters of [Introduction to Information Retrieval](https://nlp.stanford.edu/IR-book/), free online. For typing mistakes, [how MiniSearch does it](https://lucaongaro.eu/blog/2019/01/30/minisearch-client-side-fulltext-search-engine.html). For the box people type in, the [combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/).
- **A good twist:** the engine again in C, over your own notes, as a command in the terminal.

## 10. Colours for code

- **The seed:** `src/content/code.ts` ([chapter 7](07-rooms-of-words.md)): one regular expression a language, and about a hundred lines for all of them.
- **Smallest version:** one language, C, and three kinds: comments, strings, everything else. Give back pieces, not HTML.
- **The rule that keeps it honest:** the pieces joined together are the text you were given, letter for letter. Test exactly that, with random text.
- **Then:** throw the regular expression away and write the scanner by hand: one loop, one letter at a time. Compare the two for speed and for clearness. Then something a regular expression cannot do: code inside a `${…}` inside a JavaScript string, inside another.
- **Done when:** it colours its own source, and you can point at a line it gets wrong and say why.
- **Start here:** [Scanning](https://craftinginterpreters.com/scanning.html) in Crafting Interpreters.
- **Where it leads:** a scanner is the first part of every compiler. Do this one before or after number 6, and you have both halves of the front.

## 11. A book you can turn

- **The seed:** `src/site/library/Book3D.tsx`, `book3d.css` and `src/site/library/barcode.ts` ([chapter 6](06-about-and-library.md)). No WebGL: five flat sides (the bottom is never seen) and `preserve-3d`.
- **Smallest version:** a box made of six elements that turns with the pointer. One variable for its thickness, and every side follows.
- **Then:** a cover, a spine with its title, pages drawn with a gradient, and a back with a real barcode, worked out from the number and not a picture. Then a cover for a book that has no picture.
- **The hard, interesting part:** a whole shelf. Two hundred books are more than a thousand elements in 3D, and browsers do not agree on which of them is under the pointer. This site had to repair that twice.
- **Done when:** someone types an ISBN and gets their book to hold, and a phone can read the barcode from the screen.
- **Start here:** [`transform-style`](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-style) at MDN, which has a cube to play with.
- **For your portfolio:** a small component other people can use, and a picture that needs no explanation.

## 12. A desk that publishes

- **The seed:** `commit` in `server/github.ts` ([chapter 10](10-letters-and-the-desk.md)): the back office changes a page by making a real commit, with no database for the content.
- **Smallest version:** a script that changes one file in a test repository through GitHub's API, without git installed. Then the same for three files *in one commit*, which needs git's own pieces: blob, tree, commit, ref.
- **Then:** a page with a form that does it, a preview before publishing, and the list of old versions with a way back.
- **The hard, interesting part:** somebody else commits while you are writing. Move the branch only if it is still where you left it, or else start again on top. That is the same question as in number 7, in another coat.
- **Done when:** a friend who has never used git changes a page of their site, and the history on GitHub reads as if a person wrote it.
- **Start here:** [Using the REST API to interact with your Git database](https://docs.github.com/en/rest/guides/using-the-rest-api-to-interact-with-your-git-database), then [Git Internals](https://git-scm.com/book/en/v2/Git-Internals-Plumbing-and-Porcelain) in Pro Git.
- **One rule:** the key stays on the server, and it can open one repository and nothing else.
- **Where it leads:** a way for people who don't write code to run a site made of files. That can be a product.

## 13. Documentation that cannot lie

- **The seed:** `scripts/manual.mjs` and `tests/manual.test.mjs` ([chapter 12](12-checks-and-publishing.md)).
- **Smallest version:** a program that reads the Markdown in a folder and fails if a file it names is gone, or if a piece of code it quotes is no longer in the source.
- **Then:** fail when a source file is described nowhere. Then read the imports and draw the map: who uses whom. Here a library reads the Markdown and TypeScript reads the code. With numbers 1 and 6 finished, half of that is yours already.
- **Done when:** you run it on a project you did not write, it finds a real mistake in the documentation, and you send them the repair.
- **Start here:** [Using the Compiler API](https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API), the part that walks through a file's tree.
- **Where it leads:** a first contribution to a large open project. Repairing documentation is the usual door.

## One evening each

Small, finished in one sitting, and each teaches one real idea.

| Build | From | The idea |
|---|---|---|
| A barcode from thirteen digits | `src/site/library/barcode.ts` | the first digit has no bars: it is hidden in *how* the next six are drawn |
| A hand-drawn line with fewer points | `plain` in `src/site/admin/pad.ts` | [Ramer, Douglas and Peucker](https://en.wikipedia.org/wiki/Ramer%E2%80%93Douglas%E2%80%93Peucker_algorithm): recursion you can see |
| A calendar that knows Ramadan | `src/content/dress.ts` | the browser already has the Umm al-Qura calendar, and a day that begins at sunset breaks every assumption about dates |
| A photograph printed in dots | `src/site/paper/paper.css` | a pattern of dots and a strong contrast turn any picture into newsprint, with no script |

## Not worth building again

Being honest about the rest: the router, the theme store and the sound module are good *here* because they are small and fit this house. Alone, each would be the hundredth of its kind. Read them, understand them, and spend your evenings on the ones above.
