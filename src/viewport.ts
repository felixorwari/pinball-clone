/** Aspect ratio that survives zero-size or NaN viewports (hidden container, mid-resize). */
export function safeAspect(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 1;
  return width / height;
}
