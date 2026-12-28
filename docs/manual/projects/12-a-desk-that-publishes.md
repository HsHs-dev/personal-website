# Project 12: A desk that publishes

**In short:** a form that changes a website by making a real git commit. No database for the content, a history of everything for free, and somebody who has never heard of git can use it.

**Size:** two weeks. **Language:** TypeScript, with one small server function. **You need first:** HTTP and JSON, and what a commit is. **In the site:** [chapter 10](../10-letters-and-the-desk.md).

## What you are building

You sign in and see the pages of a site. You change one in a form, look at the preview, and press **Publish**. A minute later the site has changed. In the repository stands a commit that says what happened, and every old version is one click away.

## The idea

A site made of files already has the best database for text: git. It keeps every version, says who and why, and can go back. All it lacks is a way in for people who don't use a terminal. GitHub offers one over HTTP, with git's own four pieces:

- **blob:** the content of one file.
- **tree:** a folder, as a list of names and what each points to.
- **commit:** a tree, plus its parent, an author and a message.
- **ref:** a name, such as `main`, that points to one commit.

To change files is to make new blobs, a new tree on top of the old one, a new commit on top of the old one, and then to **move the name**. Until that last step nobody sees anything. So the whole change happens, or none of it.

## Build it in this order

1. **By hand, without GitHub.** In an empty folder, make a commit with `git hash-object -w`, `git mktree`, `git commit-tree` and `git update-ref` alone. *Check:* `git log` shows it. An hour, and git is never a mystery again.
2. **A key.** A *fine-grained* token for one test repository, with only "Contents: read and write". It lives in an environment variable on the server.
3. **One file**, with the simple contents endpoint. *Check:* a script changes a line, and the commit is there.
4. **Three files in one commit.** The long way round:

   ```text
   GET   git/ref/heads/main          → the commit that main points to
   GET   git/commits/{commit}        → its tree
   POST  git/trees                   → a new tree: base_tree, and the changed files
   POST  git/commits                 → a new commit: message, tree, parents
   PATCH git/refs/heads/main         → move the name, with force: false
   ```

   *Check:* stop the script before the last line. Nothing has changed for anyone.
5. **Somebody else was faster.** Commit something else between the first line and the last. GitHub refuses to move the name, because your commit's parent is no longer the newest. Fetch again, look, and try once more on top.
6. **But look properly.** If the other person changed the *same file*, trying again would erase their work. Remember what each file was when the form opened, and if it differs now, show both and ask.
7. **The form.** One kind of page, with fields. Then the rule that saves you: write the file, read it again, and compare. What a form can't read back, it may not save.
8. **The preview**, with the site's own components, and never an imitation of them.
9. **Going back.** The list of commits for one file, an old version beside today's, and **Restore**, which is a *new* commit. History is never rewritten.
10. **Pictures.** Make them small in the browser, send each as a blob first, then name them all in one tree.

## Traps

- **The key.** Never in the browser, never in a log. It opens one repository and nothing else.
- **The sign-in is now the front door of the site.** Do [project 7](07-attack-your-own-door.md) first.
- **Paths from a form.** `../../.github/workflows/x.yml` must be impossible. Build the path yourself from a clean name.
- **Line endings and the last new line.** Get them wrong, and every save changes the whole file.
- **Emoji in base64.** `btoa` takes bytes, not text. Encode to UTF-8 first.
- **"Published" is a promise.** The site still has to build. Look at the build, and say so if it failed.

## How you know it works

A pretend GitHub in memory: a table of blobs, trees, commits and refs, about a hundred lines. With it you can test the race in step 5 by letting a second writer in at exactly the wrong moment, a thousand times. Real GitHub only for one last check.

**Done when:** a friend who has never used git changes a page of *their* site, and the history reads as if a person wrote it.

## Make it yours

A draft is a branch, and a review is a pull request. Two sites, one desk. A desk for one trade only, such as small restaurants: a menu, opening hours, nothing else. That last one could be sold.

## Then compare with the site

`commit` in `server/github.ts` is the whole of steps 4 and 5 in under thirty lines. In `server/filesRoom.ts`, look for `clash`: that is step 6. The pretend GitHub is `tests/fixtures/github.mjs`.

## Sources, in this order

- [Git internals](https://git-scm.com/book/en/v2/Git-Internals-Plumbing-and-Porcelain) and [Git objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects) in Pro Git: step 1.
- [Using the REST API to interact with your Git database](https://docs.github.com/en/rest/guides/using-the-rest-api-to-interact-with-your-git-database), then [Git trees](https://docs.github.com/en/rest/git/trees): step 4.
- [Managing your personal access tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens): step 2.
- [What is Git made of?](https://zserge.com/posts/git/), Serge Zaitsev: a tiny git in Go. [Write yourself a Git](https://wyag.thb.lt), Thibault Polge: the long version. You built `Gitlet`, so both will feel like home.
- [Decap CMS](https://decapcms.org/): a finished desk of this kind. Use it for an hour, and write down what annoys you.
