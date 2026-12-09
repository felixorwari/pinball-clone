import * as THREE from 'three';
import { LANE, TABLE } from './config';
import { BUMPERS } from './table';

export interface Star { x: number; y: number; size: number; brightness: number }

/** Small deterministic PRNG so generated art is identical on every load. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateStars(seed: number, count: number): Star[] {
  const rng = mulberry32(seed);
  const stars: Star[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({ x: rng(), y: rng(), size: 0.5 + rng() * 2, brightness: 0.3 + rng() * 0.7 });
  }
  return stars;
}

/** Table units (+y up) to canvas pixels over the playfield plane (2*halfW wide, 2*halfH+2 tall). */
export function tableToCanvas(x: number, y: number, w: number, h: number): { cx: number; cy: number } {
  return {
    cx: ((x + TABLE.halfW) / (2 * TABLE.halfW)) * w,
    cy: ((TABLE.halfH + 1 - y) / (2 * TABLE.halfH + 2)) * h,
  };
}

function drawStars(ctx: CanvasRenderingContext2D, w: number, h: number, stars: Star[]): void {
  for (const s of stars) {
    ctx.fillStyle = `rgba(255,255,255,${s.brightness})`;
    ctx.fillRect(s.x * w, s.y * h, s.size, s.size);
  }
}

export function paintPlayfield(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const px = w / (2 * TABLE.halfW); // pixels per table unit
  const at = (x: number, y: number) => tableToCanvas(x, y, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0b0a2e');
  grad.addColorStop(0.5, '#1a1450');
  grad.addColorStop(1, '#0a0824');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Nebula clouds
  const rng = mulberry32(3);
  const tints = ['120,90,255', '40,200,190', '255,90,130'];
  for (let i = 0; i < 6; i++) {
    const x = rng() * w, y = rng() * h, r = (0.18 + rng() * 0.22) * h;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${tints[i % 3]},0.22)`);
    g.addColorStop(1, `rgba(${tints[i % 3]},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  drawStars(ctx, w, h, generateStars(7, 400));

  // Planet discs
  for (const [x, y, r, rgb] of [[-14, 0, 8, '60,190,200'], [12, -14, 5, '255,190,90']] as const) {
    const c = at(x, y);
    const g = ctx.createRadialGradient(c.cx - r * px * 0.3, c.cy - r * px * 0.3, 0, c.cx, c.cy, r * px);
    g.addColorStop(0, `rgba(${rgb},0.55)`);
    g.addColorStop(1, `rgba(${rgb},0.08)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, r * px, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rings under each bumper
  ctx.strokeStyle = 'rgba(140,120,255,0.35)';
  ctx.lineWidth = 2;
  for (const b of BUMPERS) {
    const c = at(b.x, b.y);
    for (const k of [1.6, 2.2, 2.9]) {
      ctx.beginPath();
      ctx.arc(c.cx, c.cy, b.r * k * px, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Clip everything outside the table outline so the plane never pokes out past the walls
  const arcCy = TABLE.halfH - TABLE.halfW;
  const edge: [number, number][] = [
    [TABLE.halfW, -52], [21.5, -52], [21.5, -30], [11.5, -43.5], [3, -51],
    [-3, -51], [-11.5, -43.5], [-TABLE.halfW, -30],
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = '#000'; // opaque: destination-in multiplies existing alpha by the source alpha
  ctx.beginPath();
  const arc = at(0, arcCy);
  ctx.arc(arc.cx, arc.cy, TABLE.halfW * px, Math.PI, 2 * Math.PI);
  for (const [x, y] of edge) { const c = at(x, y); ctx.lineTo(c.cx, c.cy); }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Shooter lane strip and chevrons
  const laneL = at(LANE.minX, 24), laneR = at(TABLE.halfW - 1, -52);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(laneL.cx, laneL.cy, laneR.cx - laneL.cx, laneR.cy - laneL.cy);
  ctx.strokeStyle = 'rgba(255,210,92,0.7)';
  ctx.lineWidth = 3;
  for (const y of [-30, -12, 6]) {
    const c = at(LANE.startX, y);
    ctx.beginPath();
    ctx.moveTo(c.cx - px, c.cy + px * 0.6);
    ctx.lineTo(c.cx, c.cy - px * 0.6);
    ctx.lineTo(c.cx + px, c.cy + px * 0.6);
    ctx.stroke();
  }
}

function canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlayfieldTexture(): THREE.CanvasTexture {
  const tex = canvasTexture(512, 1024, (ctx) => paintPlayfield(ctx, 512, 1024));
  tex.anisotropy = 4;
  return tex;
}

export function createSpaceBackdrop(): THREE.CanvasTexture {
  return canvasTexture(1024, 1024, (ctx) => {
    ctx.fillStyle = '#02020a';
    ctx.fillRect(0, 0, 1024, 1024);
    drawStars(ctx, 1024, 1024, generateStars(21, 900));
  });
}
