# The hall's doors

The 3D hall (four doors, the side wall's clock and lamp, the guest book's lectern) lives in
**`src/components/doors/`**. The home page (`src/site/home/HomeRoom.tsx`) is its only user: it renders one
`DoorGallery` in hall mode and draws the floor, rug, sign and chalk around it.

## Using it

```tsx
import { DoorGallery } from '../../components/doors';

<DoorGallery
  hall={{ floorSpace: (width, stacked) => (stacked ? 520 : 330) }}
  hrefForDoor={(door) => '/' + door}
  onEnter={(door) => navigate('/' + door)}
  onHallLayout={(report) => {/* where the floor line, clock, lamp and lectern fell */}}
/>
```

`onEnter` receives `'about' | 'work' | 'library' | 'garden'` once, after the camera has walked into the
doorway and the veil is opaque. The labels are real links (`hrefForDoor`), so Cmd/Ctrl-click, middle-click
and the keyboard all work without the animation.

## Props worth knowing

| Prop | Purpose |
|---|---|
| `hall` | Stands the doors in a room and keeps `floorSpace` pixels of floor in front of them. |
| `onHallLayout(report)` | Where the scene put the floor line, the stacked/row layout, the side wall, clock, lamp and lectern. |
| `onEnterStart(door)` | Fired as a door starts to open: play its sound, preload its page. Do not navigate here. |
| `onTravel(t)` | Each frame of a doorway move, 0 in the hall to 1 in the doorway (the page moves its floor with it). |
| `resetKey`, `exitFrom` | Keep the hall mounted across pages; on return, the door just left closes behind the camera. |
| `reducedMotion` | Omit to follow the system setting; `true` swaps camera travel for a short fade. |
| `maxPixelRatio` | Resolution cap (the hall uses 1.5). |
| `onError(error)` | Called when WebGL can't start: the page then lays the hall out as plain links (`data-scene="none"`). |

A `DoorGalleryHandle` ref exposes `reset`, the lamp chain (`pullChain`, `holdChain`, `releaseChain`), the clock
(`setClockAway`), and the lectern (`hoverLectern`, `setGuests`), and the red button (`hoverNuke`, `armNuke`).

## What's in the folder

- `DoorGallery.tsx`: React lifecycle, the accessible labels, entry and exit, and the WebGL fallback.
- `scene.ts`: camera, lighting, layout, picking, animation and cleanup (loaded on demand: the hall starts it
  at once, other pages only when the browser is idle).
- `art/`: the procedural models and painted textures (doors, side wall, clock, lamp, lectern).
- `catalog.ts`: the doors' names and descriptions. `doors.css`: the labels' styles.

The hall's first paint (before the scene has measured anything) comes from `src/site/home/home-first-paint.css`,
generated from `home.css` by `scripts/hall-first-paint.mjs` on every build, so the page doesn't jump when
the scene reports its layout.

## Checking it

```sh
npm run build && npm run lint && npm test
npx playwright test tests/browser/doors.spec.ts
```

The browser tests use your installed Chrome (`channel: chrome`) on a separate Vite server (port 5176):
entering every door, focus and return, Escape cancelling an entry, label layout on phones, the rug's code, and
the hall without WebGL. The GitHub "Browsers" workflow runs the same suite in Chromium, Firefox, WebKit and Edge.
