# Mahjong 13 Tiles — online

Firebase multiplayer rebuild of the original Android game. Vite + React + TypeScript.

## Run locally

```sh
cd mahjong/radiasi
bun install
bun run dev
```

Then open:

- `http://localhost:5173/` — lobby (create / join a room)
- `http://localhost:5173/gallery` — static gallery of every visual in the room
- `http://localhost:5173/room/<code>` — a game room

Vite hot-reloads on save, so edits to `src/tuning.ts` or `src/styles.css` show up in the
browser immediately without a rebuild.

## Tune the visuals

All tile sizes, glyph scales, face regions, margins, action buttons and the chi panel live in
[`src/tuning.ts`](src/tuning.ts). Edit a number, save, and the browser reloads with the new value.
`applyTuning()` in `src/main.tsx` writes each value as a CSS custom property on `:root`, and
`src/styles.css` reads those properties.

## Build and deploy

```sh
bun run build      # tsc -b && vite build -> dist/
bun run preview    # serve the production build locally
```

Hosting target `mahjong` in the repo root `firebase.json` points at `mahjong/radiasi/dist`.
