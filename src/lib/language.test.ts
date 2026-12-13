import { describe, expect, it } from 'vitest';
import { languageName } from './language';

describe('languageName', () => {
  it('names any language', () => {
    expect(languageName('en')).toBe('English');
    expect(languageName('es')).toBe('Spanish');
    expect(languageName('ru')).toBe('Russian');
    expect(languageName('haw')).toBe('Hawaiian');
    expect(languageName('ja')).toBe('Japanese');
    expect(languageName('pt-BR')).toBe('Brazilian Portuguese');
  });
  it('shows the code when it is not a language', () => {
    expect(languageName('zz9')).toBe('ZZ9');
    expect(languageName('')).toBe('Unknown');
  });
});

describe('language choices', () => {
  it('lists common languages by name, English among them', async () => {
    const { commonLanguages } = await import('./language');
    const list = commonLanguages();
    expect(list.find((l) => l.code === 'en')?.name).toBe('English');
    expect(list.map((l) => l.name)).toEqual([...list.map((l) => l.name)].sort((a, b) => a.localeCompare(b)));
  });

  it('checks typed codes', async () => {
    const { isLanguageCode } = await import('./language');
    expect(['en', 'haw', 'pt-BR'].every(isLanguageCode)).toBe(true);
    expect(['', 'English', 'e', '12'].some(isLanguageCode)).toBe(false);
  });
});
