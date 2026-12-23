# Hassan’s Digital Space

A React/TypeScript personal website organized around four rooms: About, Work, Library, and Garden. The homepage leads into them through Three.js doors, with plain links alongside for direct navigation.

## Development

Use Node 24 and npm:

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5175
```

The Work room (`src/site/work`) shows each project as an app: an icon, a name and a line. Its list comes from my GitHub profile and each page from the project's README, brought over by `npm run projects` ([how](content/README.md#the-work-room)).

Rooms use ordinary paths such as `/work/gitlet` and `/library/deep-work`. The production build renders each published route to its own HTML file and supplies a 404 document.

## Where things live

- `src/App.tsx` — route selection, theme, page metadata, and the homepage.
- `src/site/` — header, rooms, reading pages, and the small client-side router (`useRoute.ts`).
- `src/components/doors/` — reusable Three.js doors with accessible link controls. See [the door guide](docs/DOOR_COMPONENTS.md).
- `src/content/` and `content/` — published content index and the records it reads.
- `src/index.css` — site palette, typography, and layout in plain CSS with custom properties.
- `docs/design/` — identity research and studies for the upcoming redesign.

## Checks and production build

```sh
npm run lint
npm test
npm run test:doors
npm run build
```

Browser tests use installed Google Chrome and start an isolated Vite server on port 5176. They cover every route on phone and desktop, theme, touch targets, metadata, and door navigation from the real homepage (including keyboard, reduced motion, and WebGL failure). Production files are generated in `dist/`; `npm run preview` serves that build locally.

The lazy-loaded Three.js chunk exceeds Vite’s 500 kB advisory threshold. It loads after the page is usable, but it remains a performance consideration.

Font licenses live beside their assets. Journals under `docs/STORY.md` and `docs/JOURNEY.md` remain local and ignored.

## Publishing

Run `npm run add` to add a book, project, garden category, or post. [Content guide](content/README.md)
