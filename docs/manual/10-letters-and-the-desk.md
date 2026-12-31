# 10. Letters, and the desk where you read them

**In short:** a letter is written down first and emailed second, so a broken email service never loses one. You read letters, look after the guest book and see the history at `/admin`.

## Build it up

### Step 1: a form that sends an email

Browser → server → email service. If the service answers with an error, what do you tell the visitor? "It failed", and the words are gone? "Thanks!", and they never arrive?

### Step 2: write it down first

```ts server/contact.ts
  if (await mail(card, country, key, env)) await db.prepare('UPDATE messages SET mailed = 1 WHERE id = ?').bind(key).run();
```

The letter is in the database before this line runs. The email only tells you about it. If it fails, `mailed` stays 0, and the desk shows the letter as "not emailed". The visitor is told the truth in both cases: it was received.

In general: **decide which system holds the truth, write there first, and let the others follow.**

### Step 3: the same letter twice

A shaky connection may repeat a request to the email service. The request carries an *idempotency key* made from the letter's id: "if you have seen this key, do nothing". Payment services work the same way, for the same reason.

### Step 4: checked on both sides, once written

`card.ts` holds `checkCard`: what a letter may be. The page uses it to say "Tell me who it's from" at once. The server uses the same function to refuse. The name may not contain a line break, because it becomes part of an email's subject, and a line break there could add [headers of someone else's choosing](https://owasp.org/www-community/attacks/Email_Header_Injection).

### Step 5: the envelope

What the visitor sees is a letter folding itself into an envelope. The order in the code matters. The letter is packed while the request is on its way, so nobody waits for an animation. But it is dropped through the slot only *after the server has said yes*. If the server refuses, the letter comes back out, with everything still written on it. The animation tells the truth about what is happening.

### Step 6: the desk

`/admin` reads three things: letters, guest pages, history. `Promise.allSettled` instead of `Promise.all`: if one fails, the other two are still shown, and the missing one is *named*. An empty list and a list that could not be read look the same on screen and mean opposite things, so the code keeps them apart (`[]` and `null`).

### Step 7: changing a room without touching a file

In the *Rooms* tab, *About* is a form over `content/about.md`. You could store what is written there in the database, and let the page read it from there. Then every visitor would wait for a query, search engines would see an empty page, and the room would be gone when the database is ([chapter 9](09-the-server.md#the-idea-from-the-book) calls this tying two quanta together).

So the form does what you would do by hand: it makes a **commit**. GitHub has an API for that, and the server asks it six small questions:

```
where is main?  →  is the file still the one you opened?  →  here are the new pictures
→  here is the new tree  →  here is the commit  →  move main to it, if nobody moved it meanwhile
```

The last one is step 5 of chapter 9 again. *Check, then act* would lose somebody's push. "Move main only from here to there" is one step, done by GitHub.

Three things keep it safe. The key can write to this repository and to nothing else. The server writes one file of words and small pictures, and never code, whatever it is sent. And the text is checked with the same function as in the form and in the build, so nothing goes out that the site could not be built from. [Decision 20](decisions/020-rooms-through-github.md).

### Step 8: a room of many files

The Library is a hundred files. Three questions come up that About never asked.

**How does the desk read a hundred files quickly?** It hardly reads any. The site was *built* from those files, so the page already has them. Git names every file by a fingerprint of its contents (`sha1("blob " + length + "\\0" + contents)`), and `gitName` computes the same one in the browser. The desk asks once for all the fingerprints as they are now, compares, and fetches only what differs: usually nothing.

**What if two people change the room at once?** With About, any other change is a collision. Here every change says which fingerprint *that file* had when you began. Two changes to two books never meet. [Optimistic locking](https://en.wikipedia.org/wiki/Optimistic_concurrency_control), and the smaller the thing you lock, the less often anybody waits.

**What does undo undo?** The desk keeps two things: what is online, and your edits as whole files. The form, the list, the frame and the bar at the top are all computed from those two. So undo is putting the old edits back, "throw away" is no edits, and nothing can disagree with anything else.

Covers come from other sites, and a browser may show such a picture but not read its pixels ([CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)). The desk needs the pixels: for a smaller copy, and for the colour of the spine. So the server fetches it and hands it on. Something that fetches any address it is given deserves care: only for whoever is signed in, only `https`, only pictures, only so large, and marked so that nothing in it can run. [Decision 21](decisions/021-a-file-for-each-book.md).

### Step 9: the second one is the general one

Work is a room of many files as well. The first plan was to copy the Library's desk and change the names. But the second time you write something, you can see which part of it was never about books: what is online, what is edited, clash, undo, publish. That part moved into `useRoomFiles.tsx` and, on the server, `filesRoom.ts`. A room now says only what is its own: where its files are, which pictures they ask for, what may be wrong.

Why not write the general one first? Because with one example you guess what will vary, and guess wrong. Two real ones tell you. (Some wait for [the third](https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)); here the common part was large, and a mistake in a copy of it would lose your work.)

Work also brought large pictures: a recording can be 4 MB, and a README may show ten. In one request that is too much. So each picture goes by itself, before the change that uses it, and GitHub answers with its fingerprint. The commit then only names fingerprints. A picture that was sent and never used belongs to no commit, and git throws it away in time.

The Garden was the third, and the rule held: `filesRoom.ts` needed one new word (`single`: a thing is one file here, not a record with a page beside it), and `useRoomFiles.tsx` one new idea, keeping something back. Writing is not like filing books. A note takes days, and while it waits, a spelling mistake in another one should not have to. So *ready* is what you see minus what you hold, and Publish, the checks and the summary all work on *ready*. One set, computed in one place, and four things agree.

## Pieces

### `src/site/contact/Contact.tsx`, `src/site/contact/contact.css`
The door, the letter and the journey of the envelope. The states have names: `writing`, `sending`, `open`, `sealed`, `ready`, `marked`, `dropping`, `posted`.

### `src/site/contact/card.ts`
What a letter may be. **Shared with the server.**

### `src/site/contact/stamps.txt`, `src/site/contact/stamps.json`, `src/site/contact/stamps.ts`
The collection. You edit the `.txt`; `npm run stamps` makes the `.json` and fetches the pictures.

### `src/site/contact/StampView.tsx`, `src/site/contact/StampAlbum.tsx`, `src/site/contact/Elsewhere.tsx`
A stamp held up, the album, and the bells to your other houses.

### `scripts/stamps.mjs`, `scripts/stamp-cut.mjs`
Fetch each scan once from Wikimedia, cut the stamp out along its perforations, and keep it in the project. Builds never depend on Wikimedia being reachable.

### `src/site/admin/Admin.tsx`, `src/site/admin/desk.ts`, `src/site/admin/admin.css`
The desk's frame and password; what it reads and does, without any React, so it has fast tests; its look.

### `src/site/admin/Letters.tsx`, `src/site/admin/GuestPages.tsx`, `src/site/admin/History.tsx`
Three of the tabs. A deleted guest page waits 30 days in the bin, then nothing of it is left ([decision 12](decisions/012-the-bin.md)).

### `src/site/admin/Rooms.tsx`, `src/site/admin/rooms.css`
The fourth tab: which rooms there are to change, and how their forms look.

### `src/site/admin/roomParts.tsx`, `src/site/admin/Words.tsx`, `src/site/admin/Reorder.tsx`
What the forms share: the room in a frame, the rebuilding, the older versions, how to get a key; the box for longer words, with its buttons; and the six dots that a row is dragged by.

### `src/site/admin/PaintingPicker.tsx`
The Paintbox as a window to choose an icon from, and `IconChoice`: which icon a title or a heading has, with a way to another, to none, or back to the usual one.

### `src/content/writing.ts`, `src/site/admin/WritingHelp.tsx`
*How to write it*, over every box of words: each mark, an example, and what it becomes. The examples are data and go through the real parser and the real page, so the help can't show something that isn't so. A new kind in `markdown.ts` without an example there fails a test.

### `src/site/admin/AboutRoom.tsx`
About at the desk: what is online, what you are writing, what is wrong with it, Publish. What you write is kept in the browser until it is published.

### `src/site/admin/AboutForm.tsx`, `src/site/admin/formDraft.ts`
The About room as a form. It changes a plain object (`AboutDraft`) and knows nothing of files or GitHub.

### `src/content/files.ts`
How a record is written, what git calls it (`gitName`), and what a change does, in words for the history.

### `src/site/admin/roomFiles.ts`, `src/site/admin/useRoomFiles.tsx`
What every room of many files does at the desk (step 9): `online`, `edits`, and all that follows from the two; reading, keeping in the browser, clash, undo, publish, and the bar that says how it stands. Words are kept in `localStorage`; pictures are too large for it, so they are in [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API).

### `src/site/admin/LibraryRoom.tsx`, `src/site/admin/bookFiles.ts`
The Library at the desk, and what can be done to its files. `bookFiles.ts` has no React in it.

### `src/site/admin/HallRoom.tsx`, `src/site/admin/DeskForm.tsx`, `src/site/admin/hallFiles.ts`
The hall's newspaper: its stories in a list, a form for each with the blanks it knows, and the paper itself. It is a room of many files with only one file; the pictures it brings are asked for by that file (`own`).

### `src/site/admin/WorkRoom.tsx`, `src/site/admin/workFiles.ts`
The Work room at the desk, and what can be done to its files: a project into a section, the whole room as one list to drag in, a new address.

### `src/site/admin/ProjectRows.tsx`, `src/site/admin/ProjectForm.tsx`, `src/site/admin/WorkForms.tsx`
The list with its headings; one project as a form; and the two windows for the rest: the sections, and the page itself with the cards and the CV.

### `src/site/admin/cvReading.ts`, `src/site/admin/cvChanges.ts`, `src/site/admin/CvCheck.tsx`
A new CV before it is online. The first reads the PDF in the browser exactly as the build will, and refuses one that would stop the build. The second compares it with the one online: which proofs and skills are gone or new, which projects Work doesn't have, whether a telephone number would show. The third says it. The preview then shows the page itself.

### `src/site/admin/GardenRoom.tsx`, `src/site/admin/noteFiles.ts`
The Garden at the desk, and what can be done to its files: a note that grows (which is written down, once a day), one from a Markdown file, new addresses and ids. An id follows its name only for as long as nothing uses it.

### `src/site/admin/NoteRows.tsx`, `src/site/admin/NoteForm.tsx`, `src/site/admin/PlantNote.tsx`, `src/site/admin/GardenForms.tsx`
The list; one note as a form; a new one; and the five windows for the rest of the room. `Things`, in the last, is any list of things with a form each: phases, stamps, sections, kinds and topics are all made of it.

### `src/site/admin/AddProject.tsx`, `src/site/admin/fromGitHub.ts`
Your projects on GitHub to choose from, and one of them made into a record and a page. A picture that the page has already keeps its address, so a README that did not change changes nothing.

### `src/site/admin/PictureTools.tsx`, `src/site/admin/workPictures.ts`
A picture from this computer or a link, made no larger than a page shows it. One that moves stays as it is and gets a still.

### `src/site/admin/BookRows.tsx`, `src/site/admin/BookForm.tsx`, `src/site/admin/BookTurn.tsx`
A shelf as a list; one book as a form; and the book itself, to turn in the hand.

### `src/site/admin/AddBook.tsx`, `src/site/admin/covers.ts`, `src/site/admin/ShelvesForm.tsx`
Finding a book by its name or ISBN; making a picture into a cover, with the colour of its spine; and the shelves themselves.

### `src/site/admin/RoomPreview.tsx`
The real room in a frame, at `/admin?room=about`, `?room=library`, `?room=work` or `?room=garden`. The form sends it each new edition with `postMessage`. It is a frame because the room listens to the whole window: scroll, keys, screen width. In a frame it has a window of its own, as wide as a phone.

### `src/site/admin/DrawingPicker.tsx`, `src/site/admin/drawings.ts`
The window with 4,500 drawings. The list comes first, the shapes a hundred at a time, only when they are to be seen.

### `src/site/admin/DrawingPad.tsx`, `src/site/admin/pad.ts`
A sheet to draw on, with the guest book's pens (`drawItems`, unchanged). A keepsake becomes a small picture, and so does a project's icon, on a colour and with a letter behind it, or a note's drawing, on a sheet of any size. A shape for the path stays *lines*, so the pen can trace them: `asOutline` brings them to the usual size and drops every point that says nothing (the [Ramer-Douglas-Peucker algorithm](https://en.wikipedia.org/wiki/Ramer%E2%80%93Douglas%E2%80%93Peucker_algorithm), nine lines).

### `server/filesRoom.ts`
What the rooms of many files are asked, whichever they are: the list of fingerprints, one file, the older versions, a picture, and a change. It says no to every file that is not the room's.

### `server/repos.ts`
Reads your public projects from GitHub: which there are, and one with its README, its languages, its first commit and its last. (GitHub gives commits in pages. Asked for one on each page, the number of the last page is how many there are, and what is on it is the first.) A private project is never shown, even to you: what is chosen here ends up online.

### `server/picture.ts`
A picture from somewhere else on the web, through here.

### `server/rooms.ts`, `server/about.ts`, `server/library.ts`, `server/work.ts`, `server/garden.ts`, `server/hall.ts`
The door to all of them, then one for each room: what may be read, what is refused, what changes.

### `server/catalogue.ts`
Asks Goodreads, Open Library and Google Books together, and makes one list of their answers. Any of them may be asleep. An e-book has an ISBN of its own that they rarely know; O'Reilly's page for it says which printed book it is, and then they are asked again.

### `server/github.ts`
Reads this project on GitHub and puts one commit on `main`, whole or not at all. When the site has been rebuilt the desk sees by itself: each build writes its commit into `/built.json`. It has to be *your* commit, or a later one. The first version of this only asked whether anything had changed, and took somebody else's build for yours.

## Do it yourself

### Give another room its form
1. A model like `aboutModel.ts` or `libraryModel.ts`: read the files, write them back **letter for letter** (test that first), and say what is wrong.
2. A file like `server/work.ts`, and its name in `ROOMS` in `server/rooms.ts`. For a room of many files that is a description (a `FilesRoom`) and its `check`: what else changes with it, or why not.
3. The same for the desk: a `RoomOfFiles`, given to `useRoomFiles`. Then a form, and its name in `ROOMS` in `src/site/admin/Rooms.tsx`. The frame, the older versions, the dragging and the box for words are there already. The room itself needs to accept what is being written as a prop, and a line in `RoomPreview.tsx`.
4. Tests: the round trip, and what the server must refuse.

### Renew the key to GitHub
When it has run out, the desk says so. Make a new one with the same rights ([fine-grained tokens](https://github.com/settings/personal-access-tokens)), replace `GITHUB_KEY` on Cloudflare, and retry the newest deployment.

### Change what the email looks like
`letter()` in `contact.ts`. Everything a visitor wrote goes through `escape`. Keep it that way.

### Answer from the site itself
Today answers open in Gmail, because the email service may only write to your own address until it knows a domain of yours. When you have one: verify it at Resend, then set `MAIL_FROM` on Cloudflare. The button changes by itself (`canSend`).

### Add a field to the letter
`Card` and `checkCard`, the form in `Contact.tsx` **and in `src/simple/Simple.tsx`**, a column (see [chapter 9](09-the-server.md#add-a-column)), the insert, `letter()`, and `Letters.tsx`.

### Add stamps
A line in `stamps.txt`, `npm run stamps`, commit the text, the JSON and the pictures.

### Remove the stamps
Take `stamp` out of `Card`, and `StampView`, `StampAlbum`, `stamps.*` and `public/stamps` with it: about 400 pictures. Do the same in `server/contact.ts`, `Letters.tsx` and `src/simple/Simple.tsx`; `npm run typecheck` names every place you forgot. The letter still works.

## Build it apart

A desk that publishes with real commits is [project 12](projects/12-a-desk-that-publishes.md).

## The idea from the book

Chapter 9 lists the *fallacies of distributed computing*, things people wrongly take for granted. The first is "the network is reliable". The letterbox makes four trips over a network: visitor to server, server to Turnstile, server to database, server to email. For each one, ask what happens if it never answers. The code has an answer each time: the draft stays in the browser; the check has 30 seconds; nothing is promised before the database has it; the email has 10 seconds and is allowed to fail.

A good habit for any code that calls another machine: write the failure first.

## Try it

Start the local backend without `RESEND_API_KEY` and post a letter. What does the visitor see? What does the desk say? Now stop the backend completely and post another. Is your text still there after a reload?

## Check yourself

<details><summary>Why not email first, and save only if that failed?</summary>

If the server stops between the two steps, the letter exists nowhere. Saved first, the worst case is a letter that you find at the desk instead of in your inbox.
</details>
