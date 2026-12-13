import { useEffect } from 'react';
import { useWakeLock } from './useWakeLock';

/** Pixels per second for each step of the speed slider. */
export const PX_PER_SPEED_STEP = 3;

/** Where a looped section starts on the screen, as a share of its height. */
export const LOOP_LINE = 0.3;

/**
 * Scrolls the page smoothly while `playing` is true and keeps the screen awake.
 * Calls `onEnd` when the bottom of the page is reached.
 * With `getLoop`, scrolls through that one section, then jumps back to its start.
 */
export function useAutoScroll(
  playing: boolean,
  speed: number,
  onEnd: () => void,
  getLoop?: () => HTMLElement | null,
) {
  useEffect(() => {
    if (!playing) return;
    const pxPerSecond = speed * PX_PER_SPEED_STEP;
    let last = performance.now();
    let carry = 0; // fractions of a pixel, so slow speeds still move
    let frame = 0;
    let loopStart = 0;
    const jumpBack = (el: HTMLElement, now: number) => {
      const line = window.innerHeight * LOOP_LINE;
      window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - line);
      loopStart = now;
      carry = 0;
    };
    const first = getLoop?.();
    if (first) jumpBack(first, last);

    const step = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      carry += pxPerSecond * seconds;
      const whole = Math.floor(carry);
      if (whole >= 1) {
        window.scrollBy(0, whole);
        carry -= whole;
      }
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const loop = getLoop?.();
      if (loop) {
        const r = loop.getBoundingClientRect();
        // The time it takes to scroll past the section is the time to play it.
        const played = (now - loopStart) / 1000 >= r.height / pxPerSecond;
        if (played && (atBottom || r.bottom <= window.innerHeight * LOOP_LINE)) jumpBack(loop, now);
      } else if (atBottom) {
        onEnd();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [playing, speed, onEnd, getLoop]);
  // Keep the screen from switching off while scrolling.
  useWakeLock(playing);
}
