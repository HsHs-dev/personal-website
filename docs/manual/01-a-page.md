# 1. One page, from your keyboard to a stranger's screen

**In short:** at build time, Node runs your React app once for every address and saves the result as an HTML file. Cloudflare hands out those files. In the browser, React starts, replaces the saved page with a live one, and takes over all further moves inside the site.

After this chapter you can add, move or delete a page, and you know what each file on that path is for.

## Build it up

### Step 1: one file

The smallest website is `index.html` on a server. It is fast, any machine can read it, and it never breaks. Everything below tries to keep those three qualities while adding a living page.

### Step 2: many pages, one app

You know this version from any React project:

```tsx
function App() {
  const [path, setPath] = useState(location.pathname);
  if (path === '/about') return <About />;
  if (path === '/work') return <Work />;
  return <Hall />;
}
```

Moving between rooms is now instant and the hall can stay alive in the background. But two things broke:

- The server only has `index.html`, with an empty `<div id="root">`. Until the JavaScript arrives, the visitor sees nothing. WhatsApp and many crawlers never run it, so they see nothing at all.
- `/about` typed in the address bar is not a file, so it is a 404.

### Step 3: run the app at build time

React can render to a string without a browser. So the build does what the browser would do, once per address:

```js
for (const path of routes) {
  const html = renderToString(createElement(App, { initialPath: path }));
  await writeFile(`dist${path}/index.html`, template.replace('<div id="root"></div>', `<div id="root">${html}</div>`));
}
```

That is the heart of `scripts/render-routes.mjs`. The real file also writes each page's title, description, link preview, the sitemap and the Garden's feed, because they all come from the same list of pages. This technique is called *prerendering* or [static site generation](https://web.dev/articles/rendering-on-the-web).

The list of addresses is `entries` in `src/content/house.ts`. **An address that is not in `entries` does not exist**: it gets no HTML file, no place in the sitemap, and the app shows the 404 for it.

### Step 4: hand over to React

When `src/main.tsx` runs, there is already a page on the screen. It must not flash away. So it first loads the code of the page you are on, and only then starts React:

```ts src/main.tsx
void preloadRoute(location.pathname).then(start, keep);
```

If that code does not arrive (a dropped connection), `keep` leaves the prerendered page standing, stops its forms from submitting into nowhere, and shows a small notice. The page can still be read.

Notice `createRoot`, not `hydrateRoot`. [Hydration](https://react.dev/reference/react-dom/client/hydrateRoot) reuses the HTML that is there, but it requires that the first render in the browser be exactly the one from the build. Here it often cannot be: the build does not know whether you chose night, muted the sound, or how wide your window is. The site replaces the markup with an identical-looking one instead. The price is that React builds the page's DOM a second time.

### Step 5: send only the code a page needs

One bundle with everything means the CV downloads Three.js. `src/site/pages.ts` gives each page its own file with a dynamic `import()`. The usual partner of that is `<Suspense>`, which shows a fallback while the code loads. We do not want a fallback over a page that is already readable, so there is a small helper that loads first and renders after:

```ts src/site/pages.ts
  const preload = () => (loading ??= load().then((component) => { ready = component; }));
```

`??=` means the download happens once, however often it is asked for. The router awaits `preloadRoute` before it changes the page, and starts it early when a pointer rests on a link.

### Step 6: a router in under a hundred lines

`src/site/useRoute.ts` listens to every click on the document. If it is a plain click on a link inside the site, it stops the browser, changes the address with `history.pushState`, and tells React. Three details are worth stealing:

- **It never needs a `<Link>` component.** Any `<a href>` works, also one that came out of a Markdown file. It is [event delegation](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Event_bubbling#event_delegation).
- **The newest move wins.** Click *Work*, then *Library* while Work's code is still loading: Work may arrive last. Each move takes a ticket, and only the latest ticket may change the page:

```ts src/site/useRoute.ts
      const ticket = ++latest;
      // The newest move wins: an earlier page whose code arrives late never replaces it.
      const go = () => { if (ticket === latest) growing(shown, next.url, () => { if (ticket === latest) setPlace(next); }); };
```

  (`growing` lets a project's icon grow into its page; everywhere else it only calls the function it is given. It may call it a moment later, so the ticket is looked at again.)

  Remember this pattern. Every "search as you type" bug is this race.
- **It keeps your scroll position in the history entry**, so Back returns to where you were, not to the top.

### Step 7: keep files as long as is safe

Vite names built files after their content (`index-Bx3k.js`). A changed file has a new name, so the old one can be cached forever. HTML has a fixed name, so it must be asked for every time. That one idea explains all of `public/_headers`.

## The whole path

1. You push to `main`. Cloudflare Pages runs `npm run build`.
2. `prebuild` checks the content. `build` makes the hall's first-paint CSS, checks the stamps, reads the CV, checks types, and runs Vite. `postbuild` runs `render-routes.mjs`.
3. `dist/` now holds one HTML file per address, hashed JS and CSS, and everything from `public/`.
4. A visitor asks for `/library`. Cloudflare's nearest server sends `library/index.html`. Its `<head>` already links that page's CSS and code, so nothing is discovered late.
5. A one-line script in `<head>` sets day or night before the first paint.
6. `main.tsx` loads the page's code, React takes over, `useRoute` starts listening.

## Pieces

### `index.html`
The template that every page is made from. It holds what must run *before* anything else: the day/night line, and the line that asks for the simple site ([chapter 11](11-when-things-break.md)). Both are inline on purpose. A separate file would arrive after the first paint, and the page would flash.

### `src/main.tsx`
The start of everything in the browser. It loads the page's code, starts React or keeps the prerendered page, and warms up the hall's code in idle time when you landed elsewhere, unless `canFetchAhead` says no.

### `src/connection.ts`
`canFetchAhead`: whether to fetch things nobody has asked for yet. Not on a data saver, and not on a connection the browser measures as 3G or slower. Firefox and Safari don't say, so there the answer is yes.

### `src/App.tsx`
Which page is on screen, and the house around it. It holds three things:
- the `switch` from address to page;
- the page's `<head>` (title, description, canonical), rewritten after each move;
- the hall. Once built it is never unmounted, only hidden. That is why coming back is instant, and why the camera can walk back out of the door you used.

### `src/site/pages.ts`
Every page's code as its own download, and `pagesFor`, which says what an address needs. The build uses the same function (`routeSources`) to put the right `<link>` tags into each HTML file.

### `src/site/useRoute.ts`
The router. It exports `useRoute` for `App`, and `navigate(href)` for code that has to move the visitor by itself (the hall does, after the camera went through a door). It also opens every outside link in a new tab.

### `src/site/Rooms.tsx`
A thin file: the Library's page, and a book's own page (cover, title, shelf, your reflection, notes that mention it).

### `src/site/NotLoaded.tsx`
What is said when a page's code did not come, and `PageBoundary`, the [error boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary) around each page. If the Library crashes, the Library says so; the door and the lamp still work.

### `vite.config.ts`
Two small plug-ins of ours. `virtual:garden-files` lists the drawings in `public/garden` at build time, so that adding a picture needs no code. The other fills in the simple site's address during development. It also sends `/api` to the local backend on port 8788.

### `scripts/render-routes.mjs`
Step 3 above, for real. It starts Vite without a browser, renders every address, links each page's assets, and writes the sitemap, the feed, `robots.txt`, the 404 page and the link previews. It **stops the build** if a page has no link preview.

### `src/content/house.ts`
The index of everything that can be visited. It gathers books, projects and notes from their files and builds `entries`, the list that the router, the build, the sitemap and the search all read.

### `src/content/metadata.ts`
From an address to its title, description, preview picture and structured data. The build and the browser call the same function, so they never disagree.

### `src/content/share.ts`
One card per page: what its link preview shows. The picture's address carries a hash of what is on it, so apps fetch a new one when the title changes.

### `src/content/me.ts`, `src/content/catalog.ts`, `src/content/hall-card.json`, `src/content/apart-card.json`, `src/content/garden-files.d.ts`
Small facts used in many places: your name and links; the four rooms and their captions; the fingerprint of the home preview; the type of the Garden's file list.

### `src/site/Utilities.tsx`
The Accessibility page. Update its text when you change how something is reached.

### `src/site/shared.tsx`
`CopyButton`, used wherever something can be copied.

### `scripts/share-cards.mjs`, `scripts/hall-card.mjs`, `scripts/apart-card.mjs`
They draw the link previews. The first draws all of them during the build as SVG, measuring the text itself so that long and Arabic titles fit. What is on a card is in `src/content/share.ts`: a picture is a door, a cover, a screenshot, a drawing, or the Contact page's envelope. The other two photograph the real 3D hall, as it is and taken apart, and are run by hand, since the build machine has no graphics.

### `public/_headers`, `public/_redirects`
Cloudflare reads these. Headers: how long each kind of file is kept, and what other sites may do with ours. Redirects: addresses that moved. The second also holds the short addresses `/github`, `/linkedin` and `/x`, which a test compares with `src/content/me.ts`.

### `scripts/icons.py`
Makes every icon of the site from `public/brand/mark.svg`: the browser's tab, a phone's home screen, the installed app. The portrait is drawn with squares, so large icons are those squares made larger by a whole number, which keeps every edge sharp. A tab's icon is smaller than the portrait, so the script gives the dark lines more weight there, and the eyes at 16 pixels are placed by hand. To change them, change the portrait or the script, run `python3 scripts/icons.py`, and raise `?v=` in `index.html` and `public/site.webmanifest`, or browsers keep the old ones. `python3 scripts/icons.py 4096 face.png` writes the face alone, 4096 pixels high.

### `scripts/fonts.py`
Cuts every typeface in two. English letters, figures and common marks are one small file, which is all that most pages load; é and ø are in the whole file, which a browser fetches only for a page that has one (`unicode-range`). It writes `src/fonts` (**generated**, never edit it). The hall's clock has a typeface of its own there, with twelve numerals and الرياض. In the hall this took the letters from 435 KB to 226.

### `src/index.css`
The whole site's tokens (colours, type sizes, the `--space-*` steps on a 4px grid) and the frame every page sits in. Look here before inventing a number. It also names how things move: `--settle` arrives and stops, `--bounce` goes a little past and comes back, and two springs do the same more softly or more playfully. Change one there and it changes everywhere. A few scenes keep curves of their own, written where they are: sealing a letter, the guest book's pages, the clock coming down, the red button.

## Do it yourself

### Add a page

Say `/music`, what you listen to while you work.

1. Write `src/site/music/Music.tsx`, exporting `Music`. Start from `<article className="page-column prose">` and give it one `<h1 tabIndex={-1}>` (the router moves the keyboard's focus there).
2. In `src/site/pages.ts`: add `export const Music = page('src/site/music/Music.tsx', () => import('./music/Music').then((m) => m.Music));`, add it to `all`, and add a `case 'music'` in `pagesFor`.
3. In `src/App.tsx`: import it and add `case '/music': return <Music />;`.
4. In `src/content/house.ts`: add it to `entries`.
5. In `src/content/share.ts`: add its card. If you forget, the build tells you.
6. In `src/simple/Simple.tsx`: write its content once more without the fuss, and add a `case '/music'` in `page`. Forget it, and visitors who pressed the red button read "Nothing here" ([chapter 11](11-when-things-break.md#add-a-page-to-the-simple-site)).
7. Link to it from somewhere. Nothing lists pages by itself except the sitemap.
8. `npm run build`, then `npm run preview`.

### Add a typeface
1. `npm install @fontsource/its-name` (or `@fontsource-variable/its-name`).
2. Add a line to `SHEETS` in `scripts/fonts.py`, then run it: `pip install fonttools brotli`, `python3 scripts/fonts.py`.
3. Import `src/fonts/<name>.css` where it is used, and name it on the colophon. A test fails if a page imports the package itself.

### Change an address

Change it in `house.ts`, `App.tsx`, `pages.ts`, `share.ts` and `simple/Simple.tsx`, then add the old one to `public/_redirects` with `301`. Never skip the redirect: links to your site live in places you cannot edit.

### Remove a page

The steps of *Add a page* backwards. Then `npm run typecheck` (it finds imports of what is gone) and search for the address: `grep -rn "/music" src content tests`.

### Make it faster

Measure first: Chrome's Lighthouse on the live site, or the Network panel with *Slow 4G* and cache off. Then, in this order:
1. **Is something loaded that this page does not need?** Run `npm run build` and read the list of sizes. A library in the main file is the usual culprit; import it where it is used.
2. **Is something found late?** Fonts and pictures that only CSS mentions are discovered after the CSS. Preload the one that matters.
3. **Is something not cached?** Look for `max-age=0` in the Network panel and give it a rule in `_headers`. A test fails if a file type has none.

## The idea from the book

Chapter 19 calls a decision *architecturally significant* when it touches structure, the "-ilities", dependencies, interfaces or how things are built. Prerendering is one. It decides what kind of host you need (any file server), what happens when JavaScript fails, and what search engines see. The colour of a door is design; this is architecture. See [decision 1](decisions/001-prerendered-files.md) and [decision 2](decisions/002-our-own-router.md).

## Try it

Ten minutes, nothing to undo afterwards:

1. `npm run build && npm run preview`. Open the CV and switch JavaScript off (DevTools, `Ctrl Shift P`, "Disable JavaScript"). Reload. What still works, and which file made it so?
2. Switch it on. Set the network to *Slow 4G*, click *Work*, then quickly *Library*. Now delete `if (ticket === latest)` in `useRoute.ts` and try again.
3. Remove a card from `share.ts` and run the build. Read the error, then put it back.

## Check yourself

<details><summary>You add a page to App.tsx only. It works when you click to it, but typing its address gives a 404. Why?</summary>

Clicking is handled in the browser, where the app is already running. Typing asks Cloudflare for a file, and the build only writes files for addresses in `entries`.
</details>

<details><summary>Why may /assets/* be cached for a year, but /library/index.html not at all?</summary>

An asset's name contains a hash of its content, so a new version has a new name. The HTML keeps its name while its content changes, and it is what points at the new asset names.
</details>

<details><summary>What would you lose by moving the day/night script from index.html into theme.ts?</summary>

`theme.ts` arrives with the bundle, after the first paint. Someone on night would see a white flash on every load.
</details>

## Build it apart

A static site generator from nothing is a good weekend project, and it teaches what Next.js, Astro and Jekyll have in common. See [project 1](projects/01-a-static-site-generator.md).
