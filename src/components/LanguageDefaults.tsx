import { useState } from 'react';
import { useLibrary } from '../lib/library';
import { commonLanguages, languageName } from '../lib/language';
import { PRON_LABELS, TRANS_LABELS, languageDefaults, pronChoices, transChoices } from '../lib/pronounce';
import { updateSettings, useDeviceData, type PronMode, type TransMode } from '../lib/store';

/** Pronunciation and translation shown by default, per song language. */
export default function LanguageDefaults() {
  const data = useDeviceData();
  const { songs } = useLibrary();
  const [extra, setExtra] = useState<string[]>([]);
  const langs = [
    ...new Set([...songs.map((s) => s.meta.language), ...Object.keys(data.settings.langDefaults), ...extra]),
  ]
    .filter(Boolean)
    .sort((a, b) => (a === 'en' ? -1 : b === 'en' ? 1 : languageName(a).localeCompare(languageName(b))));
  const set = (lang: string, change: { pron?: PronMode; trans?: TransMode }) =>
    updateSettings({
      langDefaults: { ...data.settings.langDefaults, [lang]: { ...data.settings.langDefaults[lang], ...change } },
    });

  return (
    <div className="lang-defaults">
      <h3>Pronunciation and translation</h3>
      <p className="muted small">
        Shown under the words of songs in each language, when the song has them. Each song can still be switched on its
        own page (or with the P key).
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Language</th>
            <th scope="col">Say it</th>
            <th scope="col">Meaning</th>
          </tr>
        </thead>
        <tbody>
          {langs.map((lang) => {
            const d = languageDefaults(lang, data);
            const name = languageName(lang);
            return (
              <tr key={lang}>
                <th scope="row">{name}</th>
                <td>
                  <select
                    aria-label={`Pronunciation for ${name} songs`}
                    value={d.pron}
                    onChange={(e) => set(lang, { pron: e.target.value as PronMode })}
                  >
                    {pronChoices(lang).map((c) => (
                      <option key={c} value={c}>
                        {PRON_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <select
                    aria-label={`Translation for ${name} songs`}
                    value={d.trans}
                    onChange={(e) => set(lang, { trans: e.target.value as TransMode })}
                  >
                    {transChoices(lang).map((c) => (
                      <option key={c} value={c}>
                        {TRANS_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <label className="small add-lang">
        <span>Set up another language: </span>
        <select
          aria-label="Add a language"
          value=""
          onChange={(e) => e.target.value && setExtra([...extra, e.target.value])}
        >
          <option value="">Choose…</option>
          {commonLanguages()
            .filter((l) => !langs.includes(l.code))
            .map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}
