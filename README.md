# pinball-clone
A clone of the popular PC game, built using AI.

Browser pinball: **TypeScript + Vite + Three.js (WebGL2) + Rapier 2D physics + Web Audio**.
The table is simulated in 2D (fixed 240 Hz timestep, CCD on the ball) and rendered in 3D from a fixed tilted camera.
The table has five attack bumpers in the upper arc; all art is generated in code (no external assets).
Bloom is on at `high`; the game drops bloom, then pixel ratio, automatically if frames run slow.

## Run
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # headless physics tests
npm run build    # typecheck + production build
```

## Controls
| Action | Keyboard | Touch |
|---|---|---|
| Left flipper | Left Arrow / Shift (left) / Z / A | tap left 40% of screen |
| Right flipper | Right Arrow / Shift (right) / / / L / D | tap right 40% |
| Plunger | hold Space / Down, release to launch | hold the centre 20% |
| Graphics quality | Q cycles high / medium / low | n/a |

## Layout
- `src/config.ts` – tunables (gravity, flipper speeds, launch power, ...)
- `src/table.ts` – table layout as data (walls, bumpers, flippers)
- `src/physics.ts` – Rapier world, fixed-step simulation, bumper kicks
- `src/renderer.ts` – Three.js scene, fixed camera that auto-fits any viewport
- `src/game.ts` – state, scoring, plunger, fixed-timestep loop with interpolation
- `src/table-art.ts` – seeded, procedural playfield and starfield art
- `src/bumper-mesh.ts` – attack bumper meshes
- `src/postfx.ts` – bloom over an MSAA target
- `src/quality.ts`, `src/viewport.ts` – automatic quality fallback and viewport guards
- `tests/` – physics tests (vitest)
