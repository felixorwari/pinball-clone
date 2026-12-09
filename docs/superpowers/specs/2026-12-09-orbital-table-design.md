# Orbital table redesign: design

Working title: **Orbital Drift** (placeholder; check for name clashes before any public release).

## Goal

Evolve the prototype into a table with its own identity that borrows only the *ideas* popularised by classic space pinball: ramps, a crowd of attack bumpers and a gravity well. Everything else is original: layout, art, audio, mission names and rules. Add a local high score tracker and a large visual upgrade.

**Non-goals:** online leaderboard (later), any asset, name, text or sound taken from existing games, true 3D physics, a free camera.

## Table layout (first-pass coordinates)

Units and axes as in `src/config.ts` (table 56 x 110, origin at centre, +y up the playfield). Values below come from the agreed sketch and are tuned during the build.

| Element | Position / shape |
|---|---|
| Attack bumpers (5) | (-6.5, 42), (6.5, 42), (0, 36), (-8.5, 32), (8.5, 32); radius 2.8 |
| Gravity well | centre (0, 9); core radius 2.6; pull radius 9 |
| Docking bay | centre (0, -9.5); capture radius 2.2 |
| Left ramp | mouth (-21, -28) to exit (-16, 17), curving along the left side |
| Right ramp | mouth (15.5, -28) to exit (13.5, 16), curving along the right side |
| Flippers, return slopes, shooter lane, top arc | unchanged from the prototype |

Ramp channels have an inner width of 4.2 (ball diameter 2.7).

## Physics architecture

Stays on Rapier 2D, fixed 240 Hz step, CCD on the ball.

### Layered ramps

- Two levels: **0 = playfield**, **1 = ramp**. Implemented with Rapier interaction groups on colliders.
- Level-0 colliders (walls, bumpers, flippers, bay rim) belong to group `LOWER`. Ramp channel walls belong to group `RAMP`.
- The ball's collider filter is switched when its level changes: level 0 collides with `LOWER` only, level 1 collides with `RAMP` only. A level-0 ball therefore rolls freely *under* a ramp.
- **Gates** are segments in `table.ts`. Each ramp has a *mouth gate* (spanning the channel width) and an *exit gate*. Crossing is detected by intersecting the ball's previous-to-current position segment with the gate, so a fast ball cannot skip it.
  - Crossing the mouth gate inward: level 0 to 1. Crossing it outward: level 1 to 0 (a weak shot rolls back).
  - Crossing the exit gate outward: level 1 to 0 (the ball drops to the playfield and a `RampShot` event fires).
- Safety net: if a level-1 ball is farther from its ramp centreline than half the channel width plus a margin, it is forced to level 0.
- Ramp channel walls are generated from a centreline polyline offset left and right, reusing the thick-cuboid wall helper.
- Ramp height is cosmetic: ball and ramp mesh height follow progress along the centreline (nearest point on the polyline).

### Gravity well

A radial pull toward the centre, applied per physics step to a level-0 ball while the well is **active**: acceleration `k * (1 - d / R)` for `d < R`, with first-pass `k = 260`. Activated by missions and certain shot combos, with a visible ring when active. The ball can orbit and escape; tuning target is "capturable but never inescapable".

### Docking bay

Captures a level-0 ball whose centre is within the capture radius, holds it about 0.6 s, then ejects it up the table with a small random sideways velocity. Capture starts the next mission.

### Events

`Physics.step()` returns typed events: `BumperHit(i)`, `RampShot(left|right)`, `WellTick(inside, dt)`, `BayCapture`, `Drain`. The game and mission engine consume only these.

## Missions

A small engine consumes events. Each mission is data plus a pure progress function; timers count fixed steps so behaviour is deterministic. The bay always starts the next uncompleted mission in order (no selection UI in v1).

| Mission | Rule | Reward |
|---|---|---|
| Hello, World | any bumper hit | 1,000 |
| Eighty-Eight | left ramp then right ramp within 8.8 s | 8,800 |
| Twelve Parsecs | 12 ramp shots (either) within 45 s | 12,000 |
| Spaghettification | well active; 10 s inside the pull, resets if outside for more than 1 s | 10,000 |
| Kessler Cascade | 15 bumper hits within 20 s | 15,000 |
| Heat Death | unlocks after the other five are done in the same game; hit all five bumpers, both ramps, the well and the bay within 90 s; no ball saver | 50,000 |

Failed missions can be retried on the next bay capture. HUD banners show the mission name, progress and result.

## High scores

- `src/highscores.ts`, pure and unit-tested: top 10 entries `{initials, score, date}`, stored under `pinball:highscores:v1` in `localStorage`.
- All storage access is wrapped in try/catch; missing or corrupt data yields an empty table.
- On game over, a qualifying score opens an arcade-style initials entry: left/right flipper keys (or screen zones) change the letter, the plunger control confirms. The same input works on keyboard and touch.
- The table of scores is shown after game over.

## Visual overhaul

All art is procedural or code-generated (no external assets, no licensing questions).

- **Playfield:** generated canvas texture (deep-space gradient, nebula noise, star field, planet discs, lane arrows, rings under bumpers). Glossy clear-coat material.
- **Inserts:** emissive lamp quads (instanced) that pulse and animate with mission state.
- **Ramps:** translucent teal trough with emissive edge strips, drawn above the playfield; ball lifts as it climbs.
- **Bumpers, well, bay:** layered meshes with emissive rings; the well swirls when active.
- **Post-processing:** one bloom pass at half resolution plus a light vignette, MSAA render target. Quality toggle and an automatic fallback (drop bloom, then pixel ratio) if frames exceed about 20 ms for 2 seconds.
- **Lighting:** hemisphere plus key light, a few low-cost coloured point lights, blob shadow for the ball.
- **Framing:** static star backdrop and cabinet side rails around the table; restyled LED-style HUD in plain CSS (no external fonts).
- **Audio:** expanded synthesized effects (ramp whoosh, well hum, mission jingles).
- Draw-call budget: under 150.

## Code structure

New: `layers.ts`, `ramps.ts`, `devices.ts` (well, bay), `events.ts`, `missions.ts`, `highscores.ts`, `table-art.ts`, `ramp-mesh.ts`, `postfx.ts`. `table.ts` gains ramp, well and bay data. `renderer.ts`, `physics.ts`, `game.ts` are extended, not rewritten.

## Testing

Headless (vitest): ball launched into each ramp reaches the exit; a weak shot rolls back to level 0; a level-1 ball ignores a bumper beneath the ramp; the well pulls a ball inward and a fast ball escapes; the bay captures and ejects; each mission rule against scripted event streams; high scores (qualify, insert, sort, trim, corrupt storage). Visual quality cannot be verified in this environment, so each visual phase is checked against your screenshots.

## Risks

- Ramp feel and narrow-channel tunnelling: mitigated by CCD, channel width 4.2, and the safety net.
- Well and bay tuning: constants live in `config.ts`.
- Bloom cost on low-end devices: quality toggle and automatic fallback.

## Delivery phases (each playable)

1. New layout, five attack bumpers, first visual upgrade (art, materials, bloom).
2. Layered ramps and their meshes.
3. Gravity well and docking bay.
4. Mission engine, HUD banners, sounds.
5. High score tracker.
6. Visual and audio polish.
