import { Sound } from './audio';
import {
  BALLS_PER_GAME, CHARGE_TIME, LAUNCH_MAX, LAUNCH_MIN, MAX_STEPS_PER_FRAME, PHYS_DT,
} from './config';
import type { Input } from './input';
import type { Physics } from './physics';
import type { Renderer } from './renderer';
import { BUMPERS } from './table';

type Phase = 'ready' | 'playing' | 'over';

export class Game {
  private phase: Phase = 'ready';
  private score = 0;
  private ballsLeft = BALLS_PER_GAME;
  private charge = 0;
  private acc = 0;
  private prevLeft = false;
  private prevRight = false;
  private prevPlunger = false;

  private readonly el = {
    score: document.getElementById('score')!,
    balls: document.getElementById('balls')!,
    message: document.getElementById('message')!,
    power: document.getElementById('power')!,
    fill: document.getElementById('power-fill')!,
  };

  constructor(
    private readonly physics: Physics,
    private readonly renderer: Renderer,
    private readonly input: Input,
    private readonly sound: Sound,
  ) {
    this.updateHud();
  }

  frame(dt: number): void {
    this.acc += Math.min(dt, 0.1);
    let steps = 0;
    while (this.acc >= PHYS_DT && steps < MAX_STEPS_PER_FRAME) {
      this.fixedUpdate();
      this.acc -= PHYS_DT;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.acc = 0;
    this.renderer.render(this.acc / PHYS_DT, dt);
  }

  private fixedUpdate(): void {
    const { left, right, plunger } = this.input.state;
    if (left && !this.prevLeft) this.sound.flipper();
    if (right && !this.prevRight) this.sound.flipper();

    if (this.phase === 'over') {
      if (plunger && !this.prevPlunger) this.newGame();
    } else {
      this.updatePlunger(plunger);
    }
    this.prevLeft = left; this.prevRight = right; this.prevPlunger = plunger;

    const res = this.physics.step(left, right);

    for (const i of res.bumperHits) {
      this.score += BUMPERS[i].points;
      this.renderer.flashBumper(i);
      this.sound.bumper();
      this.updateHud();
    }
    if (res.drained) this.onDrain();
  }

  private updatePlunger(down: boolean): void {
    const can = this.physics.ballInLane();
    if (down && can) {
      this.charge = Math.min(1, this.charge + PHYS_DT / CHARGE_TIME);
    } else {
      if (!down && this.charge > 0 && can) {
        this.physics.launch(LAUNCH_MIN + (LAUNCH_MAX - LAUNCH_MIN) * this.charge);
        this.sound.launch();
        this.phase = 'playing';
        this.updateHud();
      }
      this.charge = 0;
    }
    const showPower = this.charge > 0;
    this.el.power.style.display = showPower ? 'block' : 'none';
    if (showPower) this.el.fill.style.height = `${this.charge * 100}%`;
  }

  private onDrain(): void {
    this.sound.drain();
    this.ballsLeft--;
    this.physics.resetBall();
    this.phase = this.ballsLeft <= 0 ? 'over' : 'ready';
    this.updateHud();
  }

  private newGame(): void {
    this.score = 0;
    this.ballsLeft = BALLS_PER_GAME;
    this.phase = 'ready';
    this.physics.resetBall();
    this.updateHud();
  }

  private updateHud(): void {
    this.el.score.textContent = String(this.score);
    this.el.balls.textContent = String(Math.max(this.ballsLeft, 0));
    this.el.message.textContent =
      this.phase === 'ready' ? 'HOLD SPACE (or tap centre) · RELEASE TO LAUNCH   ·   FLIPPERS: ← → / SHIFT / TAP SIDES'
      : this.phase === 'over' ? `GAME OVER — ${this.score} · PRESS SPACE TO PLAY AGAIN`
      : '';
  }
}
