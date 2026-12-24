import { languageName } from '../lib/library';
import type { Status } from '../lib/store';

export function LanguageBadge({ code }: { code: string }) {
  return (
    <span className="lang-badge" title={languageName(code)}>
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

const STATUS_LABEL: Record<Status, string> = {
  unlearned: 'To learn',
  learning: 'Learning',
  learned: 'Learned',
  archived: 'Archived',
};

/** Shows Learning / Learned / Archived. "To learn" is the normal state, so it shows nothing. */
export function StatusBadge({ status }: { status: Status }) {
  if (status === 'unlearned') return null;
  return <span className={`status-badge status-${status}`}>{STATUS_LABEL[status]}</span>;
}
