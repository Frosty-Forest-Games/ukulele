import { updateSettings, useDeviceData } from '../lib/store';
import { TUNINGS, type TuningId } from '../lib/voicings';

/** Tuning and left-handed, right where the diagrams are (also in More → Settings). */
export default function InstrumentSettings() {
  const { settings } = useDeviceData();
  return (
    <div className="instrument-settings">
      <label>
        <span>Tuning</span>
        <select
          aria-label="Tuning"
          value={settings.tuning}
          onChange={(e) => updateSettings({ tuning: e.target.value as TuningId })}
        >
          {TUNINGS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={settings.leftHanded}
          onChange={(e) => updateSettings({ leftHanded: e.target.checked })}
        />
        <span>Left-handed</span>
      </label>
    </div>
  );
}
