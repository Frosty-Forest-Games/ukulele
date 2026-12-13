import { describe, expect, it } from 'vitest';
import { loopChoices } from './loop';
import { parseSong } from './song';

describe('loopChoices', () => {
  it('names sections and numbers repeats', () => {
    const song = parseSong(
      '{title: X}\n{start_of_verse}\n[C]one\n{end_of_verse}\n{start_of_chorus}\n[F]two\n{end_of_chorus}\n{start_of_verse}\n[G]three\n{end_of_verse}\n{start_of_chorus}\n[F]two\n{end_of_chorus}',
      'x',
    );
    const names = loopChoices(song, 'chords').map((c) => c.name);
    expect(names.length).toBe(4);
    expect(names[3]).toMatch(/\(2\)$/);
    expect(new Set(names).size).toBe(4);
  });
});
