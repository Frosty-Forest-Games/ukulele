import { useMemo, useState } from 'react';
import { commonLanguages, isLanguageCode, languageName } from '../lib/language';

/** Pick a language from a list, or type any language code under "Other". */
export default function LanguageField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const list = useMemo(commonLanguages, []);
  const known = list.some((l) => l.code === value);
  const [other, setOther] = useState(!known && value !== '');
  const [typed, setTyped] = useState(known ? '' : value);
  const typedOk = isLanguageCode(typed.trim());

  return (
    <div className="language-field">
      <select
        aria-label="Language"
        value={other ? '__other' : value}
        onChange={(e) => {
          if (e.target.value === '__other') {
            setOther(true);
            return;
          }
          setOther(false);
          onChange(e.target.value);
        }}
      >
        {!value && <option value="">Choose…</option>}
        {list.map((l) => (
          <option key={l.code} value={l.code}>
            {l.name}
          </option>
        ))}
        <option value="__other">Other…</option>
      </select>
      {other && (
        <span className="language-other">
          <input
            type="text"
            aria-label="Language code"
            placeholder="Code, e.g. mi"
            value={typed}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => {
              setTyped(e.target.value);
              const code = e.target.value.trim();
              if (isLanguageCode(code)) onChange(code);
            }}
          />
          <span className={typedOk ? 'muted small' : 'error-text small'}>
            {typed.trim() ? (typedOk ? languageName(typed.trim()) : 'Not a language code') : 'Two or three letters'}
          </span>
        </span>
      )}
    </div>
  );
}
