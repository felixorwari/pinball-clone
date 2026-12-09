import RAPIER from '@dimforge/rapier2d-compat';
import {
  BALL_RADIUS, BUMPER_COOLDOWN, BUMPER_KICK, DRAIN_Y, FLIPPER_DOWN_SPEED, FLIPPER_UP_SPEED,
  GRAVITY, LANE, MAX_BALL_SPEED, PHYS_DT, WALL_T,
} from './config';
import { BUMPERS, FLIPPERS, WALLS, type FlipperDef } from './table';

export interface FlipperState {
  def: FlipperDef;
  body: RAPIER.RigidBody;
  angle: number;
  prevAngle: number;
}
export interface StepResult { bumperHits: number[]; drained: boolean }

const NO_HITS: number[] = [];

export class Physics {
  readonly world: RAPIER.World;
  readonly ball: RAPIER.RigidBody;
  readonly flippers: FlipperState[] = [];
  x: number = LANE.startX;
  y: number = LANE.startY;
  prevX: number = LANE.startX;
  prevY: number = LANE.startY;
  private readonly cooldowns: number[] = BUMPERS.map(() => 0);

  static async create(): Promise<Physics> {
    await RAPIER.init();
    return new Physics();
  }

  private constructor() {
    const world = new RAPIER.World({ x: 0, y: -GRAVITY });
    world.timestep = PHYS_DT;
    this.world = world;

    for (const w of WALLS) {
      const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1];
      const len = Math.hypot(dx, dy);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(len / 2 + WALL_T / 2, WALL_T / 2)
          .setTranslation((w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2)
          .setRotation(Math.atan2(dy, dx))
          .setRestitution(0.35)
          .setFriction(0.1),
        body,
      );
    }

    for (const b of BUMPERS) {
      world.createCollider(
        RAPIER.ColliderDesc.ball(b.r).setTranslation(b.x, b.y).setRestitution(0.6).setFriction(0.1),
      );
    }

    for (const def of FLIPPERS) {
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(def.px, def.py).setRotation(def.rest),
      );
      const r = (def.thickness / 2) * 0.95;
      world.createCollider(
        RAPIER.ColliderDesc.roundCuboid(def.length / 2 - r, def.thickness / 2 - r, r)
          .setTranslation((def.dir * def.length) / 2, 0)
          .setRestitution(0.25)
          .setFriction(0.6),
        body,
      );
      this.flippers.push({ def, body, angle: def.rest, prevAngle: def.rest });
    }

    this.ball = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(LANE.startX, LANE.startY)
        .setCcdEnabled(true)
        .setCanSleep(false)
        .setLinearDamping(0.01),
    );
    world.createCollider(
      RAPIER.ColliderDesc.ball(BALL_RADIUS).setDensity(1).setRestitution(0.4).setFriction(0.15),
      this.ball,
    );
  }

  step(left: boolean, right: boolean): StepResult {
    this.prevX = this.x;
    this.prevY = this.y;

    for (const f of this.flippers) {
      f.prevAngle = f.angle;
      const pressed = f.def.id === 'left' ? left : right;
      const target = pressed ? f.def.active : f.def.rest;
      const speed = pressed ? FLIPPER_UP_SPEED : FLIPPER_DOWN_SPEED;
      const maxStep = speed * PHYS_DT;
      f.angle += Math.max(-maxStep, Math.min(maxStep, target - f.angle));
      f.body.setNextKinematicRotation(f.angle);
    }

    this.world.step();

    const t = this.ball.translation();
    this.x = t.x;
    this.y = t.y;

    const v = this.ball.linvel();
    const speed = Math.hypot(v.x, v.y);
    if (speed > MAX_BALL_SPEED) {
      const k = MAX_BALL_SPEED / speed;
      this.ball.setLinvel({ x: v.x * k, y: v.y * k }, true);
    }

    let hits = NO_HITS;
    for (let i = 0; i < BUMPERS.length; i++) {
      this.cooldowns[i] -= PHYS_DT;
      const b = BUMPERS[i];
      const dx = this.x - b.x, dy = this.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (this.cooldowns[i] <= 0 && dist < b.r + BALL_RADIUS + 0.2 && dist > 1e-6) {
        this.ball.setLinvel({ x: (dx / dist) * BUMPER_KICK, y: (dy / dist) * BUMPER_KICK }, true);
        this.cooldowns[i] = BUMPER_COOLDOWN;
        if (hits === NO_HITS) hits = [];
        hits.push(i);
      }
    }

    return { bumperHits: hits, drained: this.y < DRAIN_Y };
  }

  resetBall(): void {
    this.ball.setTranslation({ x: LANE.startX, y: LANE.startY }, true);
    this.ball.setLinvel({ x: 0, y: 0 }, true);
    this.ball.setAngvel(0, true);
    this.x = this.prevX = LANE.startX;
    this.y = this.prevY = LANE.startY;
  }

  launch(speed: number): void {
    this.ball.setLinvel({ x: 0, y: speed }, true);
  }

  ballInLane(): boolean {
    return this.x > LANE.minX && this.y < LANE.maxY;
  }
}
