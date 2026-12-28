# Project 13: Documentation that cannot lie

**In short:** a tool that reads the documentation *and* the code, and fails when they no longer agree.

**Size:** a week. **Language:** TypeScript with Node. **You need first:** reading files, a test runner. **In the site:** [chapter 12](../12-checks-and-publishing.md).

## What you are building

```text
$ truedocs
docs/setup.md:14   names src/server.ts, which is gone
docs/login.md:52   quotes src/auth.ts, but the code has changed
src/queue.ts       is described nowhere
```

It ends with an error if anything is wrong, so a change that breaks the documentation can't be merged.

## The idea

Documentation rots because nothing happens when it is wrong. Code doesn't rot in the same way, because something shouts. So give the documentation something that shouts. You can't check whether a sentence is *true*. But you can check everything in it that points at something: file names, links, quoted code, commands, numbers. That is where most of the rot begins.

## Build it in this order

1. **Read the Markdown** into a tree, with a library or with [project 6](06-a-markdown-parser.md). Don't search with regular expressions: a path inside a code example is not the same as one in a sentence.
2. **Links.** Files that exist, and headings that exist. Work out a heading's address the way GitHub does. *Check:* rename a heading, and see it fail.
3. **Names of files.** Everything in backticks that looks like a path of this project. *Check:* no false alarms on your own repository. A tool that cries wolf is switched off in a week.
4. **Quoted code.** A code block that says where it is from has to be *in* that file, apart from spaces. *Check:* change one word in the source.
5. **What is described nowhere.** All source files, minus those the documentation names. Begin with a list of exceptions, and let it only ever get shorter.
6. **Commands.** Each `npm run something` in the documentation exists in `package.json`.
7. **Good messages.** File, line, what is wrong, and *what to do*. Half of the value is here.
8. **Who uses whom.** Read the imports with TypeScript's own parser: `ts.createSourceFile`, then `ts.forEachChild`. Now you have a graph.
9. **Draw it.** Files as boxes, grouped by folder, and lines only for the one you point at. Every line at once is a ball of wool, and says nothing.
10. **Its own tests**, on a small pretend project with one mistake of each kind.

## Traps

- **Addresses of headings.** Capitals, punctuation, emoji, Arabic, and the same heading twice (`-1` at the end). Test against real pages on GitHub.
- **Examples that are supposed to be wrong.** You need a way to say "not this one", and it should be visible.
- **Links to other websites** fail at random. Check them once a week, and never in the test that decides over a merge.
- **Too strict.** If every change to the code needs a change in the documentation, people quote less. Then the tool has made the documentation worse.

## How you know it works

Take five open projects you like, and run it on their documentation. Count two things: real mistakes found, and false alarms. The second number has to be near zero.

**Done when:** it finds a real mistake in a project that is not yours, and you have sent them the repair.

## Make it yours

Run the examples, and compare what they print. A picture in the documentation that is taken again when the interface changes. A page that says which chapters are the oldest compared with the code they describe.

**Where it leads:** the first contributions to a large project are often repairs to its documentation. This tool finds them for you, by the dozen. Look at each one yourself before you send it.

## Then compare with the site

`scripts/manual.mjs` and `tests/manual.test.mjs` do steps 1 to 5 and 8 for this manual, and `docs/manual/map.html` draws it. They know this one project and nothing else. What would have to become a setting?

## Sources, in this order

- [Using the compiler API](https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API), TypeScript's wiki: step 8. Look for the part with a small linter.
- [doctest](https://realpython.com/python-doctest/), at Real Python: the oldest good idea in this field, examples that are tests.
- [Testing snippets in Sphinx](https://www.sphinx-doc.org/en/master/usage/extensions/doctest.html): the same for whole books.
- [Runnable examples](https://huggingface.co/blog/huggingface/runnable-examples), Hugging Face: how a large project does it today, and why the old way wasn't enough.
