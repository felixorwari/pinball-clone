import { describe, expect, it } from 'vitest';
import { QualityController, bloomEnabled, pixelRatioFor, type QualityLevel } from '../src/quality';
import { safeAspect } from '../src/viewport';

function feed(q: QualityController, frameMs: number, totalMs: number): QualityLevel[] {
  const changes: QualityLevel[] = [];
  for (let t = 0; t < totalMs; t += frameMs) {
    const r = q.update(frameMs);
    if (r) changes.push(r);
  }
  return changes;
}

describe('QualityController', () => {
  it('starts at high', () => {
    expect(new QualityController().level).toBe('high');
  });

  it('drops one level after a mostly slow window', () => {
    const q = new QualityController();
    expect(feed(q, 25, 2000)).toEqual(['medium']);
    expect(q.level).toBe('medium');
  });

  it('keeps the level when frames are fast', () => {
    const q = new QualityController();
    expect(feed(q, 16, 10000)).toEqual([]);
    expect(q.level).toBe('high');
  });

  it('never drops below low', () => {
    const q = new QualityController();
    feed(q, 25, 20000);
    expect(q.level).toBe('low');
  });

  it('ignores outlier frames', () => {
    const q = new QualityController();
    expect(q.update(3000)).toBeNull();
    expect(feed(q, 16, 10000)).toEqual([]);
    expect(q.level).toBe('high');
  });

  it('cycle goes high, medium, low, high', () => {
    const q = new QualityController();
    expect([q.cycle(), q.cycle(), q.cycle()]).toEqual(['medium', 'low', 'high']);
  });

  it('setLevel restarts the window', () => {
    const q = new QualityController();
    feed(q, 25, 1900);
    q.setLevel('high');
    feed(q, 25, 200);
    expect(q.level).toBe('high');
  });
});

describe('quality helpers', () => {
  it('caps pixel ratio by level and never upscales', () => {
    expect(pixelRatioFor('high', 3)).toBe(2);
    expect(pixelRatioFor('medium', 3)).toBe(2);
    expect(pixelRatioFor('low', 3)).toBe(1);
    expect(pixelRatioFor('low', 0.75)).toBe(0.75);
    expect(pixelRatioFor('high', 1)).toBe(1);
  });

  it('enables bloom only at high', () => {
    expect(bloomEnabled('high')).toBe(true);
    expect(bloomEnabled('medium')).toBe(false);
    expect(bloomEnabled('low')).toBe(false);
  });
});

describe('safeAspect', () => {
  it('falls back to 1 for unusable sizes', () => {
    expect(safeAspect(0, 0)).toBe(1);
    expect(safeAspect(800, 0)).toBe(1);
    expect(safeAspect(NaN, 500)).toBe(1);
  });
  it('returns width over height otherwise', () => {
    expect(safeAspect(1000, 500)).toBe(2);
  });
});
