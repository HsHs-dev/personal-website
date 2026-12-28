# Journeys

Nine walks through the code, in the order in which things really happen. The interactive map plays them step by step; here they are to read. Each step names one file.

The quickest way to learn a codebase is not to read it file by file. It is to pick one thing that happens, and follow it.

## Somebody types /library

1. `scripts/render-routes.mjs` It starts days earlier. During the build, this wrote `dist/library/index.html` with every book in it.
2. `public/_headers` Cloudflare finds that file and sends it, with the rules of this file: how long to keep it, what the page may load.
3. `index.html` The page's `<head>`. Two short scripts run before anything is drawn: day or night, full or simple. The visitor can already read the page.
4. `src/main.tsx` The code arrives. It does not start React yet. First it asks for the code of *this* page.
5. `src/site/pages.ts` The table of pages says which file `/library` needs. Only that one is downloaded.
6. `src/App.tsx` React draws the same page again, now alive. The `switch` picks `<Library />`.
7. `src/site/library/LibraryShelf.tsx` The bookcase listens to the wheel, a finger and the keys. A book in the hand can be turned.
8. `src/site/home/HomeRoom.tsx` When the browser has nothing to do, the hall's code is fetched quietly. The visitor will probably go there next.

## They click Garden

1. `src/site/useRoute.ts` The pointer rests on the link. That is enough: the garden's code starts loading, before the click.
2. `src/site/pages.ts` It finds the files of the garden, and downloads them once.
3. `src/site/useRoute.ts` The click. The browser wanted to load a new page; `preventDefault` says no. The address changes with `history.pushState`, and the scroll position is noted for the way back.
4. `src/site/pages.ts` "Is the code here?" The old page stays on screen until the answer is yes.
5. `src/App.tsx` The place changes, and `<GardenIndex />` is drawn. Title, link preview and focus change with it.
6. `src/content/metadata.ts` The title and description of the new address come from here, the same function the build used.
7. `src/site/garden/GardenIndex.tsx` The garden grows.

## Walking through a door

1. `src/site/home/HomeRoom.tsx` The label over the door is an ordinary link. Pressing it, or pressing the 3D door, comes to the same place.
2. `src/components/doors/DoorGallery.tsx` The door is chosen, the others stop listening, and the walk begins.
3. `src/site/sound.ts` The door's own sound, exactly at the start: `play('door:library')`.
4. `src/site/pages.ts` The room's code loads *during* the walk. The animation hides the loading.
5. `src/components/doors/scene.ts` Each picture: a little further. The camera moves, the door turns.
6. `src/components/doors/transition.ts` How far along? A pure function: progress in, position and veil out. It has tests without any 3D.
7. `src/components/doors/plates.ts` While the camera moves, the kept pictures are of no use. This draws the hall in full until it stands still.
8. `src/site/useRoute.ts` The doorway fills the screen: `navigate('/library')`. From here it is the journey *They click Garden*.
9. `src/App.tsx` The hall is not thrown away. It is hidden and paused, so coming back is instant.

## Pulling the lamp

1. `src/site/home/HomeRoom.tsx` The chain in 3D has a real button lying over it.
2. `src/site/pullChain.ts` The hand pulls. At 22 pixels the switch clicks over, not when it is let go.
3. `src/site/sound.ts` The click, on the same moment as the light.
4. `src/site/theme.ts` One value changes from `light` to `dark`. It is kept in the browser, written on `<html>`, and everyone who listens is told.
5. `src/site/night.css` Every page's colours follow by themselves, since they hang on `data-theme`.
6. `src/components/doors/DoorGallery.tsx` The scene is told that the mood has changed.
7. `src/components/doors/scene.ts` `setMood` changes the lights, the lamp, the materials and the window.
8. `src/components/doors/plates.ts` New light means that the kept pictures are wrong. They are made again, and the old ones fade over the new ones, so it looks like a lamp warming up.

## Signing the guest book

1. `src/site/guestbook/Editor.tsx` A finger moves. Each position becomes `[x, y, pressure, time]`.
2. `src/guestbook/render.ts` It is drawn. The strokes that are finished come from a cache.
3. `src/site/turnstile.ts` "Sign" is pressed. Cloudflare checks quietly that a person is there, and gives a token.
4. `src/guestbook/api.ts` One request with everything: the name, the page as JSON, its pictures, a small image of it, the token.
5. `functions/api/guestbook/[[path]].ts` The server's door. Two lines.
6. `server/guestbook.ts` `route` finds `sign`. From this site? How many pages has this visitor signed this hour?
7. `server/visitor.ts` Is the token real? Who is this, without keeping the address?
8. `src/guestbook/doc.ts` Is this a valid page? The *same* function the desk uses.
9. `server/guestbook.ts` Page and pictures are written in one transaction, and the page gets its number.
10. `src/site/guestbook/GuestBook.tsx` The book opens at the new page.

## Posting a letter

1. `src/site/contact/Contact.tsx` Words, a name, a stamp. The letterbox is pressed.
2. `src/site/contact/card.ts` Is anything missing? The answer comes at once, without the network.
3. `src/site/turnstile.ts` The same quiet check as in the guest book.
4. `functions/api/contact.ts` The server's second door.
5. `server/contact.ts` The checks again, then the letter is **written down first**. Meanwhile the page folds it into its envelope.
6. `server/contact.ts` Only then the email. If the email service is broken, the letter is still there.
7. `src/site/contact/Contact.tsx` The server said yes. Now, and not before, the envelope drops through the slot.
8. `src/site/admin/Letters.tsx` You read it at `/admin`, and answer.

## Pressing the red button

1. `src/site/home/NukeButton.tsx` Pressed. Nothing happens yet: a countdown that can be called off.
2. `src/site/home/countdown.ts` A channel like any other, showing the seconds.
3. `src/site/tv/television.ts` `interrupt(countdown)`: the screen shows it, without knowing that there is a button.
4. `src/site/home/blast.ts` The flash and the dust, on a canvas over everything.
5. `src/simple/mode.ts` `setSimple(true)`: one entry in the browser's storage. Then the page is loaded again.
6. `index.html` The same line as always asks: simple? This time yes, and the rest of the page is put into a `<template>`, where nothing is loaded.
7. `src/simple/main.tsx` A much smaller app starts.
8. `src/simple/Simple.tsx` The same content, without the house.

## You change a room from the desk

1. `src/site/admin/AboutRoom.tsx` The tab opens and asks for the room as it is in the repository now, not as it was when the site was built.
2. `src/content/aboutModel.ts` `readDraft` turns the file's words into an object for the form.
3. `src/site/admin/AboutForm.tsx` You write. Each change makes a new object.
4. `src/site/admin/drawings.ts` A camel, please: the shapes of its hundred are fetched and drawn in ink.
5. `src/site/admin/RoomPreview.tsx` A moment after you stop typing, the room in the frame is told, and walks to your stop.
6. `src/content/aboutModel.ts` *Publish*: `writeDraft` makes the file's words again. Only what you changed is different.
7. `server/about.ts` Signed in? Is it still the version you opened? Is it a room? Then: one commit, and `main` is moved.
8. `.github/workflows/ci.yml` From here it is an ordinary push: the next journey.

## You add a book from the desk

1. `src/site/admin/AddBook.tsx` You type a name or an ISBN. When the typing rests, it is asked.
2. `server/catalogue.ts` Three catalogues at once. The same book from two of them is one, with the covers of both.
3. `src/site/admin/LibraryRoom.tsx` You pick one: a new record, not online yet.
4. `src/site/admin/covers.ts` Its covers arrive, the best goes on, and its edge gives the spine a colour.
5. `src/site/admin/BookTurn.tsx` There it is, to turn in your hand.
6. `src/site/admin/BookForm.tsx` Its shelf, its category, a line about it, its page.
7. `server/library.ts` *Publish*: is every record right? Is every cover there? Then one commit.
8. `src/content/house.ts` In the next build, the book is one of the books.

## You add a project from GitHub

1. `src/site/admin/AddProject.tsx` The window opens and asks for your public projects. You pick one.
2. `server/repos.ts` What is it, how long did it take, and what does its README say?
3. `src/content/readme.ts` The README without what is only for somebody at a terminal.
4. `src/site/admin/workPictures.ts` Its pictures, one by one, no larger than a page shows them.
5. `src/site/admin/WorkRoom.tsx` It stands first in its section, not online yet. The frame shows its page.
6. `src/site/admin/useRoomFiles.tsx` *Publish*: the pictures go first, each by itself.
7. `server/filesRoom.ts` Is every file still the one you started from?
8. `server/work.ts` Is the room right with it? Is every picture there? Then one commit.
9. `scripts/pictures.ts` In the next build its pictures are measured, so nothing jumps when they load.

## A note grows

1. `src/site/admin/NoteRows.tsx` You open a seedling from last month.
2. `src/site/admin/NoteForm.tsx` You write on. A picture is pasted into the middle of it.
3. `src/site/admin/workPictures.ts` It is made no larger than a page shows it, and gets a name of its own.
4. `src/site/admin/noteFiles.ts` You press *Budding*. `grown` writes it down for today: the phase, and that it changed.
5. `src/content/gardenModel.ts` `writeNote` makes the file again. Only what you changed is different.
6. `src/site/admin/RoomPreview.tsx` The frame builds a whole garden from what is written here, so the links know the note too.
7. `server/garden.ts` *Publish*: is there such a phase, such a stamp? Is every picture there? Then one commit.
8. `src/content/house.ts` In the next build it is the last tended, so it is on top; and whoever follows the feed hears of it.

## You push to main

1. `.github/workflows/ci.yml` GitHub starts the checks. *At the same time* Cloudflare starts to build.
2. `package.json` `npm run build` runs a chain. If one link breaks, nothing is published.
3. `scripts/content.mjs` Is every book, note and project written correctly?
4. `src/site/cv/read.ts` The CV's PDF becomes data (`scripts/cv.mjs` calls it).
5. `vite.config.ts` TypeScript and CSS become small files with a hash in their name.
6. `scripts/render-routes.mjs` Now every page is drawn once, and written as a file. Here the sitemap and the feed are made too.
7. `src/content/share.ts` Does every page have its link preview? If not, the build stops here.
8. `public/_redirects` Cloudflare puts the new files next to the old ones, then switches over in one moment. Old addresses are sent to their new places by this file.
