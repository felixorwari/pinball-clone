export interface InputState { left: boolean; right: boolean; plunger: boolean }
type Action = keyof InputState;

const KEYS: Record<string, Action> = {
  ShiftLeft: 'left', ArrowLeft: 'left', KeyZ: 'left', KeyA: 'left',
  ShiftRight: 'right', ArrowRight: 'right', Slash: 'right', KeyL: 'right', KeyD: 'right',
  Space: 'plunger', ArrowDown: 'plunger',
};

export class Input {
  readonly state: InputState = { left: false, right: false, plunger: false };
  private readonly keys = new Set<string>();
  private readonly pointers = new Map<number, Action>();

  constructor(target: HTMLElement, private readonly onGesture: () => void) {
    window.addEventListener('keydown', (e) => {
      if (!(e.code in KEYS)) return;
      e.preventDefault();
      this.keys.add(e.code);
      this.sync();
    });
    window.addEventListener('keyup', (e) => {
      if (this.keys.delete(e.code)) this.sync();
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.pointers.clear(); this.sync(); });

    target.addEventListener('pointerdown', (e) => {
      const f = e.clientX / window.innerWidth;
      this.pointers.set(e.pointerId, f < 0.4 ? 'left' : f > 0.6 ? 'right' : 'plunger');
      target.setPointerCapture(e.pointerId);
      this.sync();
    });
    const release = (e: PointerEvent) => { if (this.pointers.delete(e.pointerId)) this.sync(); };
    target.addEventListener('pointerup', release);
    target.addEventListener('pointercancel', release);
  }

  private sync(): void {
    const held = new Set<Action>(this.pointers.values());
    for (const k of this.keys) held.add(KEYS[k]);
    this.state.left = held.has('left');
    this.state.right = held.has('right');
    this.state.plunger = held.has('plunger');
    this.onGesture();
  }
}
