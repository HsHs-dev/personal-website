# Project 1: A static site generator

**In short:** a program that turns a folder of notes into a folder of web pages, and does as little work as possible the second time.

**Size:** a weekend, or two in C. **Language:** Go is comfortable, C teaches more. **You need first:** reading and writing files, a hash table. **In the site:** [chapter 1](../01-a-page.md).

## What you are building

```text
notes/                     site/
  about.md        →          about/index.html
  posts/fire.md   →          posts/fire/index.html
  template.html              index.html   (made from all the others)
```

`ssg notes site` builds it. `ssg --watch notes site` builds again whenever you save.

## The idea

Every page goes through the same pipe: **read → split the header from the body → Markdown to a tree → tree to HTML → put it into the template → write**. That part is easy. The interesting part is a graph: which outputs depend on which inputs? `about/index.html` depends on `about.md` *and* on `template.html`. The index depends on the title and date of every note, and not on their words. A build tool is nothing more than that graph and one question asked of each arrow: "is this one still fresh?"

## Build it in this order

1. **Copy.** Walk the folder and write each `.md` as an `.html` with the same words inside. *Check:* folders inside folders work, and a second run gives the same files.
2. **Template.** One file with `{{title}}` and `{{body}}`. *Check:* a title with `<` in it shows as `<`, and doesn't break the page.
3. **Header.** The lines between two `---` at the top: title, date, draft. Leave drafts out. *Check:* a note without a header still builds.
4. **Markdown.** Use a library first, such as [md4c](https://github.com/mity/md4c) in C, or your own from [project 6](06-a-markdown-parser.md) if it is ready.
5. **The index.** Read all headers first, then write the pages. You now have two passes, and you know why every generator has them.
6. **Only what changed.** Compare the time of each output with the times of *all* its inputs. *Check:* touching one note writes one page. Touching the template writes all of them.
7. **Then break it.** Rename a note, or restore an old copy of one. The time says "old", the content is new. Read the first source below, and replace times with a small file of hashes.
8. **Watch.** `inotify` on Linux, or `fsnotify` in Go. Editors save a file in several steps, so wait 50 milliseconds after the last event before building.

## Traps

- **Deleted notes.** Their pages stay for ever unless you remember what you wrote last time.
- **Half a file.** Write to `page.html.tmp`, then rename it. A rename happens all at once, so nobody ever reads half a page.
- **Order.** The system lists a folder in any order it likes. Sort, or two builds of the same notes will differ.
- **Links.** `/about` works at home and fails under `/blog/`. Decide early how an address is made, and make it in one function.

## How you know it works

Build twice into two folders and run `diff -r`: no difference. Then a test with a clock: 1000 generated notes, the first build, then a second with nothing changed. Write both numbers in the README.

**Done when:** your own small site is made with it, a build with no changes takes a few milliseconds, and changing the template builds everything.

## Make it yours

A list of links that lead nowhere. An RSS feed. A page for each topic. Building on all cores, and measuring how much that really gives. A server that refreshes the browser after each build.

## Then compare with the site

`scripts/render-routes.mjs` does the same for React pages: a list of addresses, one render each, one template. It never asks what changed, because it builds everything in seconds. Is that lazy, or right? Write down your answer.

## Sources, in this order

- [How to make your own static site generator](https://gaultier.github.io/blog/how_to_make_your_own_static_site_generator.html), Philippe Gaultier: one person's own generator, from a Makefile to 50 ms rebuilds. The closest to this project.
- [mtime comparison considered harmful](https://apenwarr.ca/log/20181113), Avery Pennarun: everything that goes wrong in step 6.
- [n2: revisiting Ninja](https://neugierig.org/software/blog/2022/03/n2.html), by the author of Ninja: how a serious build tool thinks about the same question.
- [makesite](https://github.com/afcarl/makesite): a complete small generator in Python, to read *after* yours works.
