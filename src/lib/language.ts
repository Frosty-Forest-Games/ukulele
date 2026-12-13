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
