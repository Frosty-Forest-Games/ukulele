// Language names for any language code ("es" → Spanish, "haw" → Hawaiian),
// using the list built into every browser.

let names: Intl.DisplayNames | null = null;
try {
  names = new Intl.DisplayNames(['en'], { type: 'language' });
} catch {
  names = null; // very old browser: show the code instead
}

export function languageName(code: string): string {
  if (!code) return 'Unknown';
  try {
    const name = names?.of(code);
    if (name && name.toLowerCase() !== code.toLowerCase()) return name;
  } catch {
    // Not a valid language code: fall through.
  }
  return code.toUpperCase();
}

// Quick choices in menus. Any other language can still be typed as a code.
const COMMON_CODES = [
  'en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'uk', 'be', 'pl', 'cs', 'sk', 'nl', 'sv', 'no', 'da', 'fi', 'is',
  'ga', 'cy', 'gd', 'he', 'yi', 'ar', 'fa', 'tr', 'el', 'ro', 'hu', 'sr', 'hr', 'bg', 'lt', 'lv', 'et', 'ka',
  'hy', 'hi', 'th', 'ja', 'ko', 'zh', 'vi', 'id', 'haw', 'la', 'eo',
];

/** Common languages as { code, name }, sorted by name. */
export function commonLanguages(): { code: string; name: string }[] {
  return COMMON_CODES.map((code) => ({ code, name: languageName(code) })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Whether a typed language code looks valid ("en", "haw", "pt-BR"). */
export function isLanguageCode(code: string): boolean {
  if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(code)) return false;
  try {
    return Intl.getCanonicalLocales(code).length === 1;
  } catch {
    return false;
  }
}
