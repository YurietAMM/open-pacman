# AGENTS.md

Vanilla JS Pac-Man clone (HTML canvas, no build tools, no dependencies, no tests). Source lives in `src/`.

## Workflow
- Spec-driven development is the point of this repo (see `README.md`). Skills `spec` and `spec-impl` are vendored in `.agents/skills/` and tracked in `skills-lock.json`; specs go in `specs/NN-slug.md` (none exist yet — start at `01-`).
- Comments and UI text are in Spanish; keep new strings/comments consistent.

## Running / verifying
- No npm, bundler, linter, or test runner. Open `src/index.html` directly in a browser (or serve `src/` statically). Verify changes manually in the browser — there is no automated check.
- `src/index.html` loads scripts as classic globals in a fixed order: `js/maze.js` → `js/game.js` → `js/render.js` → `js/main.js`. There are no ES modules or imports; files communicate via globals attached to `window` (`MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`, `createGame`, `update`, `DIRS`, `draw`). Preserve load order and the window-export pattern when adding files.

## Architecture / gotchas
- `src/js/maze.js`: maze is 31 strings of 28 chars parsed to a numeric `MAZE` matrix (tile codes: `1` wall, `2` dot, `3` ghost-pen door, `0` empty). `MAZE` is pristine — never mutate it; `createGame()` copies it to `game.grid`, and rendering/rules read `game.grid` so eaten dots disappear.
- `src/js/game.js`: pure state/rules (`createGame`, `update`), no DOM. Coordinates are in cells with fractional positions. Movement only turns/decides at aligned cells, so speeds must keep cells aligned: `PACMAN_SPEED = 0.125` (1/8 cell/frame) and `GHOST_SPEED = 0.1` (1/10); `aligned()` tolerance is `1e-3`. Changing tile size/speeds can desync turning and dot pickup.
- Tunnel wrapping is special-cased to `TUNNEL_ROW` (row 14); ghost-pen door (`3`) blocks Pac-Man but not ghosts. Ghost AI picks `'hunter'` (shortest Manhattan distance) vs `'random'`.
- `src/js/render.js`: draws from `game.grid` on canvas (`TILE = 20`, grid 560×620); depends on `DIRS` from `game.js`.
- `src/js/main.js`: `requestAnimationFrame` loop, keyboard input (`Arrow*`, sets `pacman.nextDir` only while `state === 'playing'`), overlay/start/win/lose screens; `game.state` is `'start' | 'playing' | 'won' | 'lost'`.
