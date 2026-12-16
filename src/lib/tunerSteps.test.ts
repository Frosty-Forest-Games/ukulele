import { describe, expect, it } from 'vitest';
import { needleAngle, nextUntuned } from './tunerSteps';

describe('tuner steps', () => {
  it('finds the next string to tune', () => {
    expect(nextUntuned([true, false, false, false], 0)).toBe(1);
    expect(nextUntuned([false, true, true, true], 3)).toBe(0);
    expect(nextUntuned([true, true, true, true], 1)).toBeNull();
  });
  it('turns cents into a needle angle, limited to the dial', () => {
    expect(needleAngle(0)).toBe(0);
    expect(needleAngle(-25)).toBe(-30);
    expect(needleAngle(400)).toBe(60);
  });
});
