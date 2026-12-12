import { LANGUAGE_NAMES } from '../lib/library';

export function LanguageBadge({ code }: { code: string }) {
  return (
    <span className="lang-badge" title={LANGUAGE_NAMES[code] ?? code}>
      {code.toUpperCase()}
    </span>
  );
}

export function DifficultyDots({ level }: { level?: number }) {
  if (!level) return null;
  return (
    <span className="dots" title={`Difficulty ${level} of 5`} aria-label={`Difficulty ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= level ? 'dot on' : 'dot'} />
      ))}
    </span>
  );
}
