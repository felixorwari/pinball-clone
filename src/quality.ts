export type QualityLevel = 'high' | 'medium' | 'low';

const ORDER: QualityLevel[] = ['high', 'medium', 'low'];
const WINDOW_MS = 2000;
const OUTLIER_MS = 250; // a backgrounded tab returns with a huge frame; don't judge on it
const SLOW_MS = 20;

/**
 * Watches frame times. A window is 2000 ms of accumulated frame time; when it closes,
 * if more than half of it was spent in frames slower than 20 ms, drop one level.
 */
export class QualityController {
  level: QualityLevel = 'high';
  private elapsed = 0;
  private slow = 0;

  /** Returns the new level if it changed, otherwise null. */
  update(frameMs: number): QualityLevel | null {
    if (!(frameMs > 0) || frameMs > OUTLIER_MS) return null;
    this.elapsed += frameMs;
    if (frameMs > SLOW_MS) this.slow += frameMs;
    if (this.elapsed < WINDOW_MS) return null;

    const mostlySlow = this.slow / this.elapsed > 0.5;
    this.resetWindow();
    if (!mostlySlow) return null;
    const i = ORDER.indexOf(this.level);
    if (i >= ORDER.length - 1) return null;
    this.level = ORDER[i + 1];
    return this.level;
  }

  setLevel(level: QualityLevel): void {
    this.level = level;
    this.resetWindow();
  }

  cycle(): QualityLevel {
    this.setLevel(ORDER[(ORDER.indexOf(this.level) + 1) % ORDER.length]);
    return this.level;
  }

  private resetWindow(): void {
    this.elapsed = 0;
    this.slow = 0;
  }
}

export function pixelRatioFor(level: QualityLevel, devicePixelRatio: number): number {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(dpr, level === 'low' ? 1 : 2);
}

export function bloomEnabled(level: QualityLevel): boolean {
  return level === 'high';
}
