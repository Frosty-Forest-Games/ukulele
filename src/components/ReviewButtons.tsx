import { useState } from 'react';
import { rusty, stillGotIt } from '../lib/practice';
import { getDeviceData } from '../lib/store';

const gapText = (days: number) =>
  days < 14 ? `${Math.round(days / 7)} week` : days < 60 ? `${Math.round(days / 7)} weeks` : `${Math.round(days / 30)} months`;

/** "Still got it" / "Rusty" for a Learned song due for a refresh. */
export default function ReviewButtons({ id, onDone }: { id: string; onDone?: (message: string) => void }) {
  const [done, setDone] = useState<string | null>(null);
  const finish = (message: string) => {
    setDone(message);
    onDone?.(message);
  };
  if (done) return <span className="muted small" role="status">{done}</span>;
  return (
    <span className="review-buttons">
      <button className="chip-button small-chip" onClick={() => finish(`Great! Back for a check in ${gapText(stillGotIt(id, getDeviceData()))}.`)}>
        Still got it
      </button>
      <button
        className="chip-button small-chip"
        onClick={() => {
          rusty(id);
          finish('Moved back to Learning.');
        }}
      >
        Rusty
      </button>
    </span>
  );
}
