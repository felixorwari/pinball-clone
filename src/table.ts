import { TABLE } from './config';

export type Vec = [number, number];
export interface Wall { a: Vec; b: Vec }
export interface BumperDef { x: number; y: number; r: number; points: number }
export interface FlipperDef {
  id: 'left' | 'right';
  px: number; py: number;
  length: number; thickness: number;
  rest: number; active: number; // radians
  dir: 1 | -1; // +1 extends toward +x from the pivot, -1 toward -x
}

const { halfW, halfH } = TABLE;
const arcCy = halfH - halfW;

function arcPoints(cx: number, cy: number, r: number, a0: number, a1: number, n: number): Vec[] {
  const pts: Vec[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}
const topArc = arcPoints(0, arcCy, halfW, 0, Math.PI, 28);

/** Wall centre-lines; each is given thickness WALL_T by the physics/render layers. */
export const WALLS: Wall[] = [
  { a: [-halfW, -30], b: [-halfW, arcCy] },
  { a: [halfW, -52], b: [halfW, arcCy] },
  ...topArc.slice(1).map((p, i) => ({ a: topArc[i], b: p })),
  { a: [-halfW, -30], b: [-11.5, -43.5] }, // left return slope
  { a: [21.5, -30], b: [11.5, -43.5] }, // right return slope
  { a: [21.5, -52], b: [21.5, 24] }, // shooter-lane divider
  { a: [21.5, -52], b: [halfW, -52] }, // shooter-lane floor
];

export const BUMPERS: BumperDef[] = [
  { x: -6.5, y: 42, r: 2.8, points: 100 },
  { x: 6.5, y: 42, r: 2.8, points: 100 },
  { x: 0, y: 36, r: 2.8, points: 100 },
  { x: -8.5, y: 32, r: 2.8, points: 100 },
  { x: 8.5, y: 32, r: 2.8, points: 100 },
];

const flipperBase = { py: -44, length: 10, thickness: 2.2, rest: -0.52, active: 0.52 };
export const FLIPPERS: FlipperDef[] = [
  { id: 'left', px: -11, ...flipperBase, dir: 1 },
  { id: 'right', px: 11, ...flipperBase, rest: 0.52, active: -0.52, dir: -1 },
];
