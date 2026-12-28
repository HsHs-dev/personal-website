# Project 6: A Markdown parser

**In short:** text in, a tree out. It is the friendliest way into parsing, because you know the language already and can see every mistake.

**Size:** a week for a good subset. **Language:** TypeScript or C. **You need first:** loops over text; recursion helps. **In the site:** [chapter 7](../07-rooms-of-words.md).

## What you are building

```text
## Hello *you*     →   heading(2)
                         text "Hello "
                         em
                           text "you"
```

Three programs that share the tree: one makes it, one writes it as HTML, one prints it so that you can look at it.

## The idea

Markdown is two languages, one inside the other. **Blocks** are about lines: this one starts a list, this one is code. **Inline** is about letters: here bold begins. The lines always win. So read in two passes: first the blocks, without looking inside, then the words of each block. The people who wrote the standard say the same, and even that the second pass could run on many blocks at once.

And give back a **tree**, never HTML. A program that glues strings together will one day glue in somebody's `<script>`.

## Build it in this order

1. **Paragraphs.** Lines, with empty lines between them. *Check:* two spaces and a `\r\n` don't confuse it.
2. **Headings, breaks, code blocks.** *Check:* a `#` inside a code block is not a heading. That is the first proof that you need a *state*.
3. **The printer of trees.** Do it now. You will use it every ten minutes.
4. **Code in a line, and links.** From left to right, one letter at a time.
5. **Bold and italic, the honest way.** Try `*a **b* c**`. First guess: every star opens or closes. Then read about the *delimiter stack* in the standard, and see why it exists.
6. **HTML.** Escape `&`, `<`, `>` and `"` in one place. Refuse links that begin with `javascript:`.
7. **Quotes.** A quote contains blocks. So the pass over blocks calls itself, or keeps a stack of open boxes.
8. **Nested lists.** Here the easy way stops working. For each line, ask the open boxes from the outside in: "are you still going?" A list item says yes if the line is indented as far as its words. Close those that say no, then see what the rest of the line opens.
9. **A fuzzer.** Random text from a small alphabet (`*_[]()>-#` and a new line), a million times. It may never crash and never hang. Then the shortest text that breaks it: cut it in half again and again while it still breaks.
10. **The standard's own examples.** They come as a file. Count how many pass, and let the number only ever go up.

## Traps

- **Slow for ever.** A regular expression on `[[[[[[[…` can take time that grows with the square of the length, or worse. Test with 50,000 brackets.
- **Lazy lines.** A line after `> quote` without its own `>` still belongs to the quote. It is in the standard, and it will surprise you.
- **Tabs.** They count as spaces up to the next multiple of four, and not as one.
- **`snake_case_words`.** Underscores inside a word are not italics, and stars are.

## How you know it works

Three kinds of tests: small ones you wrote, the standard's examples, and the fuzzer. The most useful one is a property: *turning a tree into Markdown and reading it again gives the same tree.*

**Done when:** it passes a good part of the CommonMark examples, and you can say why the rest are hard.

## Make it yours

`[[links]]` between notes, and the list of who links here. Tables. Your own block, such as the slips of paper in the Garden. Errors with a line number, which Markdown never gives, because to Markdown nothing is wrong.

**Where it leads:** a parser for a language of your own is the same shape with worse error messages.

## Then compare with the site

`src/content/markdown.ts` is under 200 lines because it *refuses* things: no nested lists, no lists inside quotes, one regular expression for a whole line. Find three texts where yours is right and the site's is wrong. Then ask whether the Garden would ever need them.

## Sources, in this order

- [The CommonMark spec](https://spec.commonmark.org/): the sections on blocks and inlines, then the appendix, **A parsing strategy**, before steps 5 and 8. The examples for step 10 are on the same page.
- [Crafting Interpreters](https://craftinginterpreters.com/), Robert Nystrom: chapters 4 to 6, from letters to a tree, explained better than anywhere else.
- [What is property-based testing](https://fast-check.dev/docs/introduction/) and [fuzzing with fast-check](https://fast-check.dev/docs/advanced/fuzzing/): step 9, including the cutting down.
- [md4c](https://github.com/mity/md4c): a fast and complete parser in C, to read afterwards.
