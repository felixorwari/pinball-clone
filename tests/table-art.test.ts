import { describe, expect, it } from 'vitest';
import { generateStars, mulberry32, tableToCanvas } from '../src/table-art';

describe('table art helpers', () => {
  it('mulberry32 is deterministic and in range', () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 5; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('generateStars returns the requested count within bounds', () => {
    const stars = generateStars(7, 200);
    expect(stars).toHaveLength(200);
    for (const s of stars) {
      expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThan(1);
      expect(s.y).toBeGreaterThanOrEqual(0); expect(s.y).toBeLessThan(1);
      expect(s.size).toBeGreaterThanOrEqual(0.5); expect(s.size).toBeLessThanOrEqual(2.5);
      expect(s.brightness).toBeGreaterThanOrEqual(0.3); expect(s.brightness).toBeLessThanOrEqual(1);
    }
  });

  it('generateStars is deterministic per seed and differs across seeds', () => {
    expect(generateStars(7, 50)).toEqual(generateStars(7, 50));
    expect(generateStars(7, 50)).not.toEqual(generateStars(8, 50));
  });

  it('tableToCanvas maps the table onto the plane', () => {
    expect(tableToCanvas(0, 0, 512, 1024)).toEqual({ cx: 256, cy: 512 });
    expect(tableToCanvas(-28, 56, 512, 1024)).toEqual({ cx: 0, cy: 0 });
  });
});
