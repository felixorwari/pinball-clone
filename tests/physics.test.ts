import { beforeAll, describe, expect, it } from 'vitest';
import { LAUNCH_MAX, PHYS_DT, TABLE } from '../src/config';
import { Physics } from '../src/physics';

const seconds = (s: number) => Math.round(s / PHYS_DT);

describe('physics', () => {
  let p: Physics;
  beforeAll(async () => { p = await Physics.create(); });

  it('a full-power plunge exits the lane and stays inside the table', () => {
    p.resetBall();
    p.launch(LAUNCH_MAX);
    let maxY = -Infinity;
    for (let i = 0; i < seconds(4); i++) {
      p.step(false, false);
      maxY = Math.max(maxY, p.y);
      expect(Math.abs(p.x)).toBeLessThan(TABLE.halfW + 0.5);
      expect(p.y).toBeLessThan(TABLE.halfH + 0.5);
    }
    expect(maxY).toBeGreaterThan(25); // made it round the top arc
    expect(p.x).toBeLessThan(20); // and into the playfield
  });

  it('a weak plunge falls back into the lane', () => {
    p.resetBall();
    p.launch(100);
    for (let i = 0; i < seconds(4); i++) p.step(false, false);
    expect(p.ballInLane()).toBe(true);
  });

  it('a raised flipper throws a resting ball upward', () => {
    p.resetBall();
    p.ball.setTranslation({ x: -9, y: -43.3 }, true);
    p.ball.setLinvel({ x: 0, y: 0 }, true);
    for (let i = 0; i < seconds(0.1); i++) p.step(false, false);
    let maxVy = -Infinity;
    for (let i = 0; i < seconds(0.4); i++) {
      p.step(true, false);
      maxVy = Math.max(maxVy, p.ball.linvel().y);
    }
    expect(maxVy).toBeGreaterThan(40);
  });

  it('an unflipped ball in the centre drains', () => {
    p.resetBall();
    p.ball.setTranslation({ x: 0, y: -20 }, true);
    p.ball.setLinvel({ x: 0, y: 0 }, true);
    let drained = false;
    for (let i = 0; i < seconds(6) && !drained; i++) drained = p.step(false, false).drained;
    expect(drained).toBe(true);
  });

  it('a plunged ball never gets stuck among the bumpers', () => {
    for (let power = 190; power <= LAUNCH_MAX; power += 5) {
      p.resetBall();
      p.launch(power);
      let settled = false;
      for (let i = 0; i < seconds(45) && !settled; i++) {
        const r = p.step(false, false);
        settled = r.drained || (i > seconds(3) && p.ballInLane());
      }
      expect(settled, `launch power ${power}`).toBe(true);
    }
  });

  it('a ball hitting a bumper triggers a hit event', () => {
    p.resetBall();
    p.ball.setTranslation({ x: 0, y: 30 }, true);
    p.ball.setLinvel({ x: 0, y: 80 }, true);
    let hit = false;
    for (let i = 0; i < seconds(0.2) && !hit; i++) hit = p.step(false, false).bumperHits.includes(2);
    expect(hit).toBe(true);
  });
});
