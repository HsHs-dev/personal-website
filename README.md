# Hassan’s Digital Space

A React/TypeScript personal website organized around four rooms: About, Work, Library, and Garden. The homepage leads into them through Three.js doors, with plain links alongside for direct navigation. In the hall there is also a guest book that anyone can sign, a letterbox and a doorbell, which have a small backend; a screen with eight channels, a newspaper, and a red button that swaps the site for a plain one. `/uses` is my desk, `/now` what I am doing, and `/apart` the hall taken apart.

## Development

Use Node 24 (`.nvmrc`; 22.19 or later works too) and npm:

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5175
```

The Work room (`src/site/work`) shows each project as an app: an icon, a name and a line. Projects, their pages and the sections are changed in the back office, which can bring one over from GitHub with its README ([how](content/README.md#the-work-room)).

Rooms use ordinary paths such as `/work/gitlet` and `/library/deep-work`. The production build renders each published route to its own HTML file and supplies a 404 document.

## Where things live

How it all works, piece by piece, with the reasons: [the manual](docs/manual/README.md). `npm run manual` builds it as an interactive map of the code.

- `src/App.tsx` — route selection, theme, page metadata, and the homepage.
- `src/site/` — header, rooms, reading pages, and the small client-side router (`useRoute.ts`).
- `src/components/doors/` — reusable Three.js doors with accessible link controls. See [the door guide](docs/DOOR_COMPONENTS.md).
- `src/content/` and `content/` — published content index and the records it reads.
- `server/` — the backend: the guest book, the letterbox, and the back office’s API (`functions/` are the Cloudflare Pages Functions that lead to it).
- `src/guestbook/` — what the guest book’s pages are made of, shared by the site and the server.
- `src/site/admin/` — the back office, at `/admin`. A guest page deleted there can be restored for 30 days; then everything of it is erased.
- `scripts/` — what the `npm run` commands do; `.github/workflows/` — the checks and the publishing from GitHub.
- `src/index.css` — site palette, typography, and layout in plain CSS with custom properties.
- `docs/design/` — identity research and studies from before the redesign.

## The backend

Cloudflare Pages runs the Functions, over one D1 database (its tables are made the first time they are needed). The project's settings on Cloudflare:

| Name | What it is |
|---|---|
| `GUESTBOOK` | the D1 database (a binding) |
| `ADMIN_PASSWORD` | the back office's password, at least 11 characters; without it the back office is shut |
| `GITHUB_KEY` | publishes what is written in the back office's rooms: a fine-grained GitHub token for this repository only, with **Contents: read and write** and nothing else. Without it the rooms can only be tried there |
| `GOOGLE_BOOKS_KEY` | optional: Google Books' free API key, so that it always answers when a book is looked up in the back office |
| `TURNSTILE_SITEKEY`, `TURNSTILE_SECRET` | the person check; without them nobody can sign, write or report |
| `RESEND_API_KEY` | sends each letter on as an email; without it letters are only kept in the back office |
| `MAIL_FROM` | optional: who answers from the back office are from, once Resend knows a domain of mine |
| `IP_SALT` | optional: scrambles visitors' addresses, which are never kept as they are |

`GUESTBOOK_DEV=1` belongs only in `.dev.vars`, never on Cloudflare: it lets Cloudflare's test keys through.

## Checks and production build

```sh
npm run lint
npm run typecheck
npm test
npm run test:api
npm run test:doors
npm run build
npm run weight
```

All but the browser tests also run on GitHub for every push and pull request (the “Checks” workflow; what the publishing workflows commit is built and tested by them, and does not start it). `npm run typecheck` covers the site and the server code. `npm run test:api` starts the guest book and the letterbox in Cloudflare’s local runtime with an empty database, tests them, and stops them; the first time it downloads that runtime.

Browser tests use installed Google Chrome and start an isolated Vite server on port 5176. They cover every route on phone and desktop, theme, touch targets, metadata, and door navigation from the real homepage (including keyboard, reduced motion, and WebGL failure). The “Browsers” workflow on GitHub, started by hand, runs them in Chromium, Firefox, WebKit and Microsoft Edge. Production files are generated in `dist/`; `npm run preview` serves that build locally.

The lazy-loaded Three.js chunk exceeds Vite’s 500 kB advisory threshold. It loads after the page is usable, but it remains a performance consideration.

To use the guest book and the letterbox while developing, put `GUESTBOOK_DEV=1` and an `ADMIN_PASSWORD` of at least 11 characters in `.dev.vars` (git ignores it), run `npm run build` once, and keep this running beside `npm run dev`:

```sh
npx wrangler@4.177.0 pages dev dist --d1 GUESTBOOK --port 8788
```

Font licenses live beside their assets. Journals under `docs/STORY.md` and `docs/JOURNEY.md` remain local and ignored.

## Publishing

Every room is changed in the back office (`/admin`, **Rooms**): the About story, books, projects and the CV, garden notes. The same can be done by hand in `content/`, and `npm run add` (a book) and `npm run plant` (a note) start one on a computer. [Content guide](content/README.md)
