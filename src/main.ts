import { Sound } from './audio';
import { Game } from './game';
import { Input } from './input';
import { Physics } from './physics';
import { Renderer } from './renderer';

async function main(): Promise<void> {
  const host = document.getElementById('app')!;
  const physics = await Physics.create();
  const renderer = new Renderer(host, physics);
  const sound = new Sound();
  const input = new Input(host, () => sound.unlock());
  const game = new Game(physics, renderer, input, sound);

  let last = performance.now();
  const loop = (now: number) => {
    game.frame((now - last) / 1000);
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

void main();
