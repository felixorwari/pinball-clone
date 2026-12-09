import { describe, expect, it } from 'vitest';
import { BALL_RADIUS, LANE, TABLE, WALL_T } from '../src/config';
import { BUMPERS } from '../src/table';

describe('attack bumper layout', () => {
  it('has five attack bumpers', () => {
    expect(BUMPERS).toHaveLength(5);
  });

  it('leaves a gap wider than the ball between every pair', () => {
    for (let i = 0; i < BUMPERS.length; i++) {
      for (let j = i + 1; j < BUMPERS.length; j++) {
        const a = BUMPERS[i], b = BUMPERS[j];
        const gap = Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
        expect(gap, `bumpers ${i} and ${j}`).toBeGreaterThan(2 * BALL_RADIUS);
      }
    }
  });

  it('keeps the ball able to pass the top arc', () => {
    const arcCy = TABLE.halfH - TABLE.halfW;
    for (const [i, b] of BUMPERS.entries()) {
      const d = Math.hypot(b.x, b.y - arcCy);
      expect(d + b.r + 2 * BALL_RADIUS, `bumper ${i}`).toBeLessThan(TABLE.halfW - WALL_T / 2);
    }
  });

  it('stays clear of the shooter lane', () => {
    for (const [i, b] of BUMPERS.entries()) {
      expect(b.x + b.r + 2 * BALL_RADIUS, `bumper ${i}`).toBeLessThan(LANE.minX);
    }
  });
});
