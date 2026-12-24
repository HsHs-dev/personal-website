# 14. Build it apart

**In short:** eight pieces of this site are worth building again, alone and from nothing. Each has a smallest version, a "done when", and a place to start reading.

**Start with [number 5](#5-a-128-by-128-machine), in C, in January.** It fits your return to C, it leads towards your engine, every evening ends with something moving on screen, and you already know what the result should look like. If you want something for the job hunt first, take [number 4](#4-a-board-that-remembers): people understand it in five seconds, and it is yours to show.

Rules for all of them. Write it without looking at the site's code. Compare *after* it works. Publish it, however small. And keep a note of what surprised you: that is the article.

| | Project | Teaches | Size | Fits |
|---|---|---|---|---|
| 1 | A static site generator | files, templates, what frameworks do | a weekend | web |
| 2 | Light it once | GPU, textures, colour | 2 weeks | graphics |
| 3 | A spring and a clock | numerical integration | an evening or two | games |
| 4 | A board that remembers | data models, undo, replay | 2 weeks | **job hunt** |
| 5 | A 128 by 128 machine | C, memory, pixels, time | 2 to 4 weeks | **January** |
| 6 | A Markdown parser | parsing, fuzzing | a week | compilers |
| 7 | Attack your own door | concurrency, security | a weekend | bug bounty |
| 8 | The PDF that answers | formats, product thinking | 3 weeks | indie |

## 1. A static site generator

**The seed:** `scripts/render-routes.mjs` and `src/content/markdown.ts` ([chapter 1](01-a-page.md)).
**Smallest version:** a program that reads `*.md` from a folder, puts each into a template, and writes `*.html`.
**Then:** an index page made from the headers, rebuilding only what changed (compare modification times, like `make`), and a watch mode.
**Done when:** it builds a small site of your own, and a second build with no changes takes a few milliseconds.
**A good twist:** write it in C or Go. File handling, strings and a dependency graph are exactly what you want to practise.

## 2. Light it once

**The seed:** `src/components/doors/plates.ts` ([chapter 3](03-drawing-it-cheaply.md)).
**Smallest version:** plain WebGL2, no Three.js. A room of five rectangles, one light with a moving shadow, drawn the slow way. Then two kept pictures and a shader that mixes them.
**Then:** a switch between the two ways with the milliseconds of each on screen. Then mix the colours the wrong way, without converting to light first, and show the difference.
**Done when:** a stranger can press the switch, see no difference, and read that one is ten times cheaper.
**Start here:** [WebGL2 Fundamentals](https://webgl2fundamentals.org/), up to [Render to Texture](https://webgl2fundamentals.org/webgl/lessons/webgl-render-to-texture.html).
**Where it leads:** your path tracer can compute the kept pictures. Then you have a lightmapper, which is a real part of real engines.

## 3. A spring and a clock

**The seed:** `stepSpring` in `LibraryShelf.tsx`, `src/site/boop.ts`.
**Smallest version:** one ball, one target, two sliders for stiffness and damping.
**Then:** draw four versions side by side at 144, 60, 30 and 10 steps a second. Find the stiffness at which each explodes. Then solve the equation exactly instead of stepping it, and watch the explosion disappear.
**Done when:** the page explains by itself why `x += (to - x) * 0.1` is wrong.
**Start here:** [Damped Springs](https://www.ryanjuckett.com/damped-springs/) by Ryan Juckett, [Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/) by Glenn Fiedler, and [the spring roll-call](https://theorangeduck.com/page/spring-roll-call) by Daniel Holden.

## 4. A board that remembers

**The seed:** `src/guestbook/` ([chapter 8](08-the-guest-book.md)).
**Smallest version:** one pen, one colour, undo, and a replay button. Save the list, never the picture.
**Then:** export the replay as a video (`canvas.captureStream`), share a drawing as a link, and two people on one board.
**Done when:** you can send a friend a link and they watch you draw.
**The hard, interesting part:** two people at once. Both add to the end of the list at the same moment: what is the order? That question is the door to [CRDTs](https://crdt.tech/) and to your distributed-systems year.
**For your portfolio:** it says "I model data, I do not only style components", and it can be tried in ten seconds.

## 5. A 128 by 128 machine

**The seed:** `src/site/tv/` ([chapter 4](04-things-in-the-hall.md)).
**Smallest version:** a C program with one array, `uint32_t pixels[128 * 128]`, shown in a window. Write one pixel. Then a line.
**Then, one evening each:** the triangle with three weights (you wrote `pytri`, this is its big brother), Life, [the fire](https://fabiensanglard.net/doom_fire_psx/), the pixel font, the orbs, Mandelbrot. Same contract as here: `void draw(Pixels *p, float t, float dt)`.
**Then the machine:** load channels as shared libraries, so that you can change one *while the program runs*. That is a trick from Handmade Hero, and it will spoil you for ever.
**Done when:** a key changes the channel, all eight run at 60 pictures a second, and `perf` can tell you which one costs the most.
**Start here:** [SDL's streaming texture example](https://examples.libsdl.org/SDL3/renderer/07-streaming-textures/) for the window. Later throw SDL out and open the window yourself.
**Where it leads:** straight to your engine. You will have a framebuffer, a clock, input and hot reloading, which is its first month.

## 6. A Markdown parser

**The seed:** `src/content/markdown.ts`: 168 lines, a deliberate subset.
**Smallest version:** headings, paragraphs, bold. Output a tree, not text.
**Then:** nested lists (this is where the easy way stops working), and a *fuzzer*: feed it random text a million times. It may never crash and never hang.
**Done when:** it passes a good part of the [CommonMark](https://spec.commonmark.org/) examples, and you can say why the rest are hard.
**Where it leads:** [Crafting Interpreters](https://craftinginterpreters.com/), and your compiler year. A parser for a language of your own is the same shape with worse error messages.

## 7. Attack your own door

**The seed:** `login` in `server/guestbook.ts` ([chapter 9](09-the-server.md#step-5-the-race)).
**Smallest version:** a tiny server *on your own computer* that allows five guesses, written the wrong way: count, then write. A script that sends fifty at once. How many get through?
**Then:** fix it three ways (one SQL statement, a transaction, a lock) and measure what each costs.
**Done when:** you have a table: way, guesses let through, requests per second.
**Start here:** [Race conditions](https://portswigger.net/web-security/race-conditions) at PortSwigger, with free labs.
**One rule:** your own machine, their labs, or programs that invite you in writing. Never the live site of anyone else.

## 8. The PDF that answers

**The seed:** `scripts/cv.mjs` and `src/site/cv/model.ts` ([chapter 7](07-rooms-of-words.md)).
**Smallest version:** a page where someone drops their CV as a PDF and gets the same sheet back as a real web page, with working links. It all happens in their browser, nothing is uploaded.
**Then:** they pick a phrase and attach a proof to it: a link, a picture, a running demo.
**Done when:** three people who are not you have used it for an application.
**Why this one could be a product:** everyone has a CV, nobody likes the tools, and you have the hard part, reading a PDF's lines with their exact places, working already.
**First ask, then build:** show five friends your own `/cv` and ask what they would pay for. If the answer is "nothing", you have saved three weeks.

## Not worth building again

Being honest about the rest: the router, the theme store and the sound module are good *here* because they are small and fit this house. Alone, each would be the hundredth of its kind. Read them, understand them, and spend your evenings on the eight above.
