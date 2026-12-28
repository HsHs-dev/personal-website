# Project 10: Colours for code

**In short:** text in, pieces out, each with a kind: comment, string, number, word. It is the first part of every compiler, and you can see it work.

**Size:** a weekend for one language, a week for the interesting part. **Language:** any; C is a good fit. **You need first:** a loop and a `switch`. **In the site:** [chapter 7](../07-rooms-of-words.md).

## What you are building

```text
int n = 7; // days     →   [type "int"] [" n = "] [number "7"] ["; "] [comment "// days"]
```

As a command it colours a file in the terminal. As a function it gives a web page its pieces.

## The idea

A scanner walks through the text once, from left to right, and always knows one thing: *what am I inside of?* Inside a string, `//` is no comment. Inside a comment, `"` is no string. That knowledge is called a state, and a machine with a few states and rules for changing between them is the whole project.

One law keeps it honest: **the pieces joined together are the text you were given, letter for letter.** A highlighter may be wrong about a colour. It may never lose a letter.

## Build it in this order

1. **Two kinds.** Comments and everything else, for C. *Check:* the law.
2. **Strings**, with `\"` inside them. *Check:* `"a // b"` is one string, and `// "a` is one comment.
3. **Numbers and words.** `0xFF`, `1.5e-3`, `42u`. A word is read to its end first, and only then looked up in the list. *Check:* `format` doesn't begin with a blue `for`.
4. **The terminal.** Colours are `\x1b[31m` and back with `\x1b[0m`. You have a tool you can use.
5. **Things that never end.** A string without its closing quote stops at the end of the line, a comment runs to the end of the file. People paste half programs.
6. **A second language**, JavaScript. Now find out what is *the same* in both, and make that the engine and the rest a table.
7. **The stack.** In JavaScript, `` `a ${ b + `c` } d` `` is a string with code in it, with a string in *that*. One state is not enough: push when you go in, pop when you come out. This is the exact place where regular expressions give up.
8. **The slash.** `a / b` divides, `/b/` is a pattern. Which one it is depends on the piece *before*. Solve it well enough, and write down the case that you get wrong.
9. **Line by line.** An editor colours a file again at each key. If you keep the state at the end of every line, you can start at the changed line, and stop as soon as the state is what it was before. *Check:* a 10,000-line file, one letter typed, and count the lines you looked at.

## Traps

- **Longest first.** `>>=` before `>>` before `>`.
- **Regular expressions that hang.** `(a+)+b` on a long row of `a` can take hours. If you use them, know which ones grow like that.
- **HTML.** Give back pieces, and let the page escape them. Put it together yourself, and somebody's `<script>` in a code example will run.
- **Two scanners in one.** HTML with JavaScript inside with CSS beside it. Leave it for later, or it eats the weekend.

## How you know it works

The law, on random text, a hundred thousand times. Then pictures: colour ten real files, look at them, and keep them as the expected result. A change shows up as a difference that you can judge with your eyes.

**Done when:** it colours its own source, and you can point at a line it gets wrong and say why.

## Make it yours

A theme from your own site. Colours for a language that nobody covers: the assembly dialect of your web server, or Arabic pseudocode. Pairs of brackets in the same colour, which is the first thing a scanner alone can't really do.

**Where it leads:** [project 6](06-a-markdown-parser.md) turns pieces into a tree. With both you have the front half of a compiler.

## Then compare with the site

`src/content/code.ts` has a dozen languages in about a hundred lines, with one regular expression for each. It can't do step 7, and it doesn't pretend to. `tests/code.test.mjs` checks the law. Which languages in it would break first, and does it matter in a garden of short notes?

## Sources, in this order

- [Scanning](https://craftinginterpreters.com/scanning.html), chapter 4 of Crafting Interpreters: steps 1 to 5, by hand, slowly.
- [Lexical scanning in Go](https://go.dev/talks/2011/lex.slide), Rob Pike, with [the video](https://www.youtube.com/watch?v=HxaD_trXwRE): states as functions that return the next state. A beautiful idea, whatever language you use.
- [Performance of coroutine-style lexers](https://eli.thegreenplace.net/2022/performance-of-coroutine-style-lexers-in-go/), Eli Bendersky: that idea, measured against a plain loop.
- [A simple scanner in Go](https://www.sfu.ca/~tjd/383fall2019/go/go-scanner.html): a complete one on a single page, to compare with yours.
