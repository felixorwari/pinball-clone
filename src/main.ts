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

  const toast = document.getElementById('quality');
  let toastTimer = 0;
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyQ' || e.repeat) return;
    const level = renderer.cycleQuality();
    if (!toast) return;
    toast.textContent = `QUALITY: ${level.toUpperCase()}`;
    toast.style.opacity = '1';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.style.opacity = '0'; }, 1500);
  });

  let last = performance.now();
  const loop = (now: number) => {
    game.frame((now - last) / 1000);
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

void main();
