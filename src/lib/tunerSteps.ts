// Tuner helpers: holding a string in tune ticks it off; the next string to tune.

/** How long a string must stay in tune before it is ticked off. */
export const HOLD_MS = 1000;

/** The next string that isn't ticked off yet, after `from` (wrapping), or null when all are done. */
export function nextUntuned(tuned: boolean[], from: number): number | null {
  for (let k = 1; k <= tuned.length; k++) {
    const i = (from + k) % tuned.length;
    if (!tuned[i]) return i;
  }
  return null;
}

/** Needle angle in degrees for a cents reading: −50 → −60°, 0 → 0°, +50 → +60°. */
export function needleAngle(cents: number): number {
  return Math.max(-50, Math.min(50, cents)) * 1.2;
}
