# 14. Pieces worth building by themselves

**In short:** thirteen pieces of this site are worth building again, alone and from nothing, and four small ones fill an evening each. Every one has its own page: the idea, the steps in order with a check for each, the traps, how to test it, when it is done, and sources to read.

**Start with [number 5](projects/05-a-128-by-128-machine.md), in C, in January.** It fits your return to C, it leads towards your engine, every evening ends with something moving on screen, and you already know what the result should look like. If you want something for the job hunt first, take [number 4](projects/04-a-board-that-remembers.md): people understand it in five seconds, and it is yours to show. And if you have only this weekend, take [number 9](projects/09-a-search-that-forgives.md), the search of the Library and the Garden: it is small, it is useful to others, and finding Arabic well gives it a reason to exist.

| | Project | In the site it is | Teaches | Size | Fits |
|---|---|---|---|---|---|
| 1 | [A static site generator](projects/01-a-static-site-generator.md) | how every page becomes a file | files, templates, what frameworks do | a weekend | web |
| 2 | [Light it once](projects/02-light-it-once.md) | the hall's kept light | GPU, textures, colour | 2 weeks | graphics |
| 3 | [A spring and a clock](projects/03-a-spring-and-a-clock.md) | the Library's shelf, the buttons | numerical integration | an evening or two | games |
| 4 | [A board that remembers](projects/04-a-board-that-remembers.md) | the guest book | data models, undo, replay | 2 weeks | **job hunt** |
| 5 | [A 128 by 128 machine](projects/05-a-128-by-128-machine.md) | the screen in the hall | C, memory, pixels, time | 2 to 4 weeks | **January** |
| 6 | [A Markdown parser](projects/06-a-markdown-parser.md) | every note in the Garden | parsing, fuzzing | a week | compilers |
| 7 | [Attack your own door](projects/07-attack-your-own-door.md) | the desk's sign-in | concurrency, security | a weekend | bug bounty |
| 8 | [The PDF that answers](projects/08-the-pdf-that-answers.md) | the CV page | formats, product thinking | 3 weeks | indie |
| 9 | [A search that forgives](projects/09-a-search-that-forgives.md) | the search of the Library and the Garden | text, ranking, indexes | a weekend | **start small** |
| 10 | [Colours for code](projects/10-colours-for-code.md) | the code in your notes | scanning, state machines | a weekend | compilers |
| 11 | [A book you can turn](projects/11-a-book-you-can-turn.md) | every book on the shelf | 3D in plain CSS | a weekend | web, to show |
| 12 | [A desk that publishes](projects/12-a-desk-that-publishes.md) | the back office | git's insides, APIs | 2 weeks | indie |
| 13 | [Documentation that cannot lie](projects/13-documentation-that-cannot-lie.md) | this manual | syntax trees, tests, graphs | a week | tools |
| + | [Four small ones](projects/14-one-evening-each.md) | a barcode, a drawn line, a calendar, a newspaper photo | one idea each | an evening each | any day |

## How to work on one

1. **Read "The idea" and stop.** Write down how *you* would do it. Ten minutes, on paper.
2. **Make its own folder and repository.** The site's code stays closed until the end.
3. **Follow the steps, and don't skip the checks.** Each step ends with something that you can see. If a check fails, the next step will not repair it.
4. **Open a source when you are stuck, or when the step names it.** Not all of them on the first evening.
5. **When it is done, compare with the site.** Then the site's code is an answer to a question that you really have.
6. **Publish it, however small,** and keep a note of what surprised you. That is the article.

One at a time. A finished small one teaches more than three beginnings.

## Which one leads to which

- **Towards the engine:** [3](projects/03-a-spring-and-a-clock.md) → [5](projects/05-a-128-by-128-machine.md) → [2](projects/02-light-it-once.md), and then your path tracer bakes the light.
- **Towards compilers:** [10](projects/10-colours-for-code.md) → [6](projects/06-a-markdown-parser.md) → [1](projects/01-a-static-site-generator.md) → [13](projects/13-documentation-that-cannot-lie.md). Each uses the one before.
- **Towards a job:** [4](projects/04-a-board-that-remembers.md), [9](projects/09-a-search-that-forgives.md) and [11](projects/11-a-book-you-can-turn.md) can be tried by anyone in ten seconds.
- **Towards servers and security:** [7](projects/07-attack-your-own-door.md) → [12](projects/12-a-desk-that-publishes.md).
- **Towards something of your own to sell:** [8](projects/08-the-pdf-that-answers.md) or [12](projects/12-a-desk-that-publishes.md), after talking to five people who would use it.

## What is made by hand here, and what isn't

The hall is drawn with Three.js, the About path moves with GSAP, sounds play through Howler, the guest book's pen gets its shape from perfect-freehand, pdf.js opens the CV, and the generator lets Vite and React make the pages it writes. The parser, the search, the code colours, the CSS books, the springs, the pictures on the screen and the guest book's list of strokes are this site's own code.

## Not worth building again

Being honest about the rest: the router, the theme store and the sound module are good *here* because they are small and fit this house. Alone, each would be the hundredth of its kind. Read them, understand them, and spend your evenings on the ones above.
