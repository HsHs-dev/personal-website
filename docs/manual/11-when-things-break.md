# 11. When things break

**In short:** the site is built in layers, and each one works when the layer above it is gone. This chapter shows the layers, the simple site, and how to find a fault by yourself.

## Build it up

### Step 1: a ladder

| What is missing | What the visitor still has | Who takes care of it |
|---|---|---|
| nothing | everything | |
| WebGL (no 3D) | the hall as a plain page: doors, book, rug | `DoorGallery`, `data-scene="none"` in `home.css` |
| the graphics card takes the drawing back | the same, and the hall is rebuilt when it returns | `builds` in `DoorGallery` |
| motion (the visitor asked for less) | finished pages instead of films | every room, `useSystemReducedMotion` |
| one page's code | that page says so, the house stays | `PageBoundary`, `NotLoaded` |
| all JavaScript | every page, to read | prerendering |
| the server | everything but the guest book and letters; both say so | `ask` in `api.ts` |

The idea is old and has a name: [progressive enhancement](https://developer.mozilla.org/en-US/docs/Glossary/Progressive_Enhancement). Start with what always works, and add. The opposite, building the full thing and catching errors later, never covers everything.

### Step 2: catch at the right height

An error boundary around the whole app turns any fault into a blank site. One around each button would be noise. Here there is one per page: small enough that the house stays, large enough that there is something sensible to say.

### Step 3: the red button

"This website is too complex." The button agrees: it keeps the content and drops the rest. The simple site is the same addresses, the same texts, the same guest book and letters, in some 300 lines of React and 40 of CSS.

How it is switched matters. The choice is one entry in `localStorage`, read by a line in `index.html` before anything else is fetched:

```js
if (localStorage.getItem('hds-simple')) document.write('…simple script…<template>');
```

Everything after `<template>` in the page, the full site's CSS and code included, becomes the inside of an inert element. The browser does not fetch it. So the simple site is not the full site hidden; the full site never arrives.

It is proof of something, too. `Simple.tsx` could be short because content was never mixed with presentation. It imports `house.ts`, `Markdown.tsx`, `api.ts`, `checkCard` and the router, and writes other HTML around them.

## Pieces

### `src/simple/mode.ts`
Is this browser on the simple site? Which addresses have no simple version (`/admin` and the drawing desk)? **The same pattern stands in `index.html`**: change both.

### `src/simple/Simple.tsx`, `src/simple/main.tsx`, `src/simple/simple.css`
The simple site, its start, and its look.

## Find a fault by yourself

Do not start by changing code. Start by making the fault happen when *you* want it to.

1. **Reproduce it.** What exactly did you do before it? The corner bug of 24 December looked random. It happened only after the lamp had been pulled once. That one fact led straight to the cause.
2. **Ask which layer.** Open the console (red text?), the Network panel (a red line? what does the answer say?), then switch layers off: does it happen with the network cut, in a private window, with less motion, on the simple site?
3. **Halve it.** Comment out half of the suspects. `git bisect` does this over time: give it a good and a bad commit, and it finds the one that broke it in a few steps.
4. **Say why, before you fix.** "Now it works" is not a reason. If you cannot explain why your change helps, you have moved the bug.
5. **Write the test that would have caught it.** Make it fail first, on the old code. A test that never failed proves nothing.

### Symptoms and where to look

| You see | Look at |
|---|---|
| a new page is "not found" when typed, but works when clicked | `entries` in `house.ts` |
| it works on the full site and is missing on the simple one | `Simple.tsx` has its own list of pages |
| the hall shows an old picture for a second | take new photographs ([chapter 2](02-the-hall.md#change-something-you-can-see)) |
| something in the hall leaves a trail or is cut off | its rectangle in `placeMovers` |
| the hall is right by day and wrong after the lamp | `setMood`: something it forgets to change back |
| styles are right locally and wrong live | the order of CSS files: `pageAssets` in `render-routes.mjs` |
| the first sound is late or missing | `preload`, and whether there was a gesture yet |
| the guest book "is not open yet" | a setting is missing on Cloudflare |
| 403 "Not from here" | the request came from another address: `fromHere` |
| the build fails at "What the build writes is up to date" | run `npm run build` and commit what changed |
| the build fails at "Pages with no link preview" | `share.ts` |

### Where the messages are
- **Browser**: the console.
- **Server**: Cloudflare dashboard → *Workers & Pages* → the project → the deployment → *Functions* → *Real-time logs*. Every `console.error` of `server/` appears there, with a word in front (`guestbook`, `letterbox`, `turnstile`).
- **Build**: the deployment's build log, or the *Checks* run on GitHub.

## Do it yourself

### Add a page to the simple site
A small function in `Simple.tsx` and a `case` in `page`. Without it, visitors on the simple site see "Nothing here". Ask each time you add a page: what is its content, without the fuss?

### Remove the simple site
The `src/simple` folder, the line in `index.html`, the plug-in in `vite.config.ts` and its second `input`, the block in `render-routes.mjs`, `NukeButton.tsx` with `countdown.ts` and `blast.ts`, `art/nuke.ts` and its lines in `scene.ts`.

### Keep it accessible
Four habits that cover most of it: real buttons and links; everything reachable with Tab, with a visible ring; words for everything that is only a picture; and `prefers-reduced-motion`. `npx playwright test accessibility` checks every kind of page with [axe](https://github.com/dequelabs/axe-core). A machine finds perhaps half of the problems. The other half you find by using your own site for five minutes without a mouse.

## The idea from the book

Chapter 4 warns against wanting every good quality at once, and tells of the *Vasa*, a warship with so much on it that it sank on its first trip. This site carries a lot too. What keeps it afloat is that almost nothing on board is *load-bearing*. The clock, the screen, the orbs, the sounds: throw any of them into the sea and the ship sails on. When you add something, ask that question first. If the site cannot work without it, it had better be very simple.

## Try it

In DevTools' Network panel, block these one at a time, reloading in between: `scene-*.js`, then `*.css`, then `/api/*`. Before each reload, write down what you expect. Every time you are wrong, you have learned something about your site.

## Check yourself

<details><summary>Why is the simple site chosen in index.html and not in App.tsx?</summary>

By the time `App.tsx` runs, the full site's code has been downloaded. The point was not to download it.
</details>
