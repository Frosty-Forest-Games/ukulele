// A ukulele chord chart: strings up and down, nut at the top, dots with finger
// numbers, ○ for open strings, × for strings not played, barres as a bar,
// and the starting fret ("5fr") when the shape is higher up the neck.
import type { Voicing } from '../lib/voicings';

const ROWS = 4;
const STRING_GAP = 20;
const FRET_GAP = 24;
const LEFT = 34;
const TOP = 22;

interface Props {
  voicing: Voicing;
  strings: string[]; // string names, e.g. G C E A
  leftHanded?: boolean;
  name?: string;
  className?: string;
}

export default function ChordDiagram({ voicing, strings, leftHanded, name, className }: Props) {
  const n = strings.length;
  // Left-handed players see the chart mirrored.
  const x = (i: number) => LEFT + (leftHanded ? n - 1 - i : i) * STRING_GAP;
  const width = LEFT + (n - 1) * STRING_GAP + 16;
  // Four frets, or more for a wide shape the owner made.
  const rows = Math.max(ROWS, Math.max(...voicing.frets) - voicing.baseFret + 1);
  const bottom = TOP + rows * FRET_GAP;
  const height = bottom + 18;
  const rowY = (fret: number) => TOP + (fret - voicing.baseFret + 0.5) * FRET_GAP;
  const { frets, fingers, barre, baseFret } = voicing;

  return (
    <svg
      className={className ? `chord-diagram ${className}` : 'chord-diagram'}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={describe(name, voicing, strings)}
    >
      {/* Frets */}
      {Array.from({ length: rows + 1 }, (_, r) => (
        <line
          key={`f${r}`}
          x1={x(0)}
          x2={x(n - 1)}
          y1={TOP + r * FRET_GAP}
          y2={TOP + r * FRET_GAP}
          className="cd-fret"
        />
      ))}
      {/* Nut (only when the chart starts at the first fret) */}
      {baseFret === 1 && (
        <line
          x1={Math.min(x(0), x(n - 1)) - 1}
          x2={Math.max(x(0), x(n - 1)) + 1}
          y1={TOP}
          y2={TOP}
          className="cd-nut"
        />
      )}
      {baseFret > 1 && (
        <text x={Math.min(x(0), x(n - 1)) - 11} y={TOP + FRET_GAP / 2 + 4} className="cd-basefret" textAnchor="end">
          {baseFret}fr
        </text>
      )}
      {/* Strings */}
      {strings.map((s, i) => (
        <g key={`s${i}`}>
          <line x1={x(i)} x2={x(i)} y1={TOP} y2={bottom} className="cd-string" />
          <text x={x(i)} y={height - 3} className="cd-name" textAnchor="middle">
            {s}
          </text>
        </g>
      ))}
      {/* Open (○) and not played (×) */}
      {frets.map((f, i) =>
        f === 0 ? (
          <circle key={`o${i}`} cx={x(i)} cy={TOP - 10} r={4.5} className="cd-open" />
        ) : f < 0 ? (
          <text key={`m${i}`} x={x(i)} y={TOP - 5} className="cd-muted" textAnchor="middle">
            ×
          </text>
        ) : null,
      )}
      {/* Barre */}
      {barre && (
        <g>
          <rect
            x={Math.min(x(barre.from), x(barre.to)) - 8}
            y={rowY(barre.fret) - 8}
            width={Math.abs(x(barre.to) - x(barre.from)) + 16}
            height={16}
            rx={8}
            className="cd-dot"
          />
          <text x={(x(barre.from) + x(barre.to)) / 2} y={rowY(barre.fret) + 4} className="cd-finger" textAnchor="middle">
            1
          </text>
        </g>
      )}
      {/* Finger dots */}
      {frets.map((f, i) => {
        if (f <= 0) return null;
        if (barre && f === barre.fret && i >= barre.from && i <= barre.to) return null;
        return (
          <g key={`d${i}`}>
            <circle cx={x(i)} cy={rowY(f)} r={8} className="cd-dot" />
            <text x={x(i)} y={rowY(f) + 4} className="cd-finger" textAnchor="middle">
              {fingers[i] || ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const ORDINAL = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

/** Words for screen readers: "C chord: G open, C open, E open, A 3rd fret". */
function describe(name: string | undefined, v: Voicing, strings: string[]): string {
  const parts = v.frets.map((f, i) => `${strings[i]} ${f < 0 ? 'not played' : f === 0 ? 'open' : `${ORDINAL(f)} fret`}`);
  return `${name ? `${name} chord: ` : ''}${parts.join(', ')}`;
}
