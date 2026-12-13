import { describe, expect, it } from 'vitest';
import { changesInSongs, pairStats, splitPair } from './trainer';
import { parseSong } from './song';

describe('trainer', () => {
  it('splits pairs, even with slash chords', () => {
    expect(splitPair('C/G+Am')).toEqual(['C/G', 'Am']);
  });

  it('gives best, last and runs per pair, newest pair first', () => {
    const stats = pairStats({ 'C+Am|100': 20, 'C+Am|300': 25, 'C+Am|200': 31, 'G+D|400': 12 });
    expect(stats.map((s) => s.pair)).toEqual(['G+D', 'C+Am']);
    expect(stats[1]).toMatchObject({ best: 31, last: 25, runs: 3, lastAt: 300 });
    expect(stats[1].history.map((h) => h.count)).toEqual([20, 31, 25]);
  });

  it('finds the most common changes in songs', () => {
    const song = parseSong('{title: X}\n[C]one [Am]two [C]three [Am]four\n[F]five [G]six [C]seven', 'x');
    expect(changesInSongs([song])[0]).toEqual(['Am', 'C']);
  });
});
