import { useEffect } from 'react';
import { useWakeLock } from './useWakeLock';

/** Pixels per second for each step of the speed slider. */
export const PX_PER_SPEED_STEP = 3;

/**
 * Scrolls the page smoothly while `playing` is true and keeps the screen awake.
 * Calls `onEnd` when the bottom of the page is reached.
 */
export function useAutoScroll(playing: boolean, speed: number, onEnd: () => void) {
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let carry = 0; // fractions of a pixel, so slow speeds still move
    let frame = 0;
    const step = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      carry += speed * PX_PER_SPEED_STEP * seconds;
      const whole = Math.floor(carry);
      if (whole >= 1) {
        window.scrollBy(0, whole);
        carry -= whole;
      }
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        onEnd();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [playing, speed, onEnd]);
  // Keep the screen from switching off while scrolling.
  useWakeLock(playing);
}
