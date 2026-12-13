import { Link } from 'react-router-dom';
import { Flame } from 'lucide-react';
import { useLibrary } from '../lib/library';
import { calendarWeeks, dailyTotals, dateKey, formatDuration, songTotals, streak } from '../lib/practiceLog';
import { useDeviceData } from '../lib/store';

const WEEKS = 18;
const DAY_NAMES = ['Mon', '', 'Wed', '', 'Fri', '', ''];

/** Streak, this week, a calendar heat-map and the most practised songs. */
export default function PracticeLog() {
  const data = useDeviceData();
  const { findSong } = useLibrary();
  const totals = dailyTotals(data.log);
  const today = dateKey();
  const weeks = calendarWeeks(WEEKS);
  const thisWeek = weeks[weeks.length - 1].reduce((sum, d) => sum + (totals.get(d) ?? 0), 0);
  const days = streak(totals);
  const monthStart = today.slice(0, 8) + '01';
  const top = [...songTotals(data.log, monthStart)]
    .filter(([id]) => id !== '_' && findSong(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const level = (s: number) => (s <= 0 ? 0 : s < 10 * 60 ? 1 : s < 20 * 60 ? 2 : s < 40 * 60 ? 3 : 4);

  return (
    <div className="practice-log">
      <div className="log-stats">
        <div className="log-stat">
          <Flame size={22} aria-hidden />
          <strong data-testid="streak">{days}</strong>
          <span className="muted small">{days === 1 ? 'day in a row' : 'days in a row'}</span>
        </div>
        <div className="log-stat">
          <strong data-testid="this-week">{formatDuration(thisWeek)}</strong>
          <span className="muted small">this week</span>
        </div>
        <div className="log-stat">
          <strong>{formatDuration(totals.get(today) ?? 0)}</strong>
          <span className="muted small">today</span>
        </div>
      </div>

      <div className="heatmap-wrap">
        <div className="heatmap" role="img" aria-label={`Practice over the last ${WEEKS} weeks`}>
          <div className="heatmap-days" aria-hidden>
            {DAY_NAMES.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          {weeks.map((week) => (
            <div key={week[0]} className="heatmap-week">
              {week.map((d) => {
                const s = totals.get(d) ?? 0;
                return (
                  <span
                    key={d}
                    className={`heat heat-${level(s)}${d === today ? ' today' : ''}${d > today ? ' future' : ''}`}
                    title={`${new Date(d + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}: ${s ? formatDuration(s) : 'no practice'}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <p className="heat-legend muted small" aria-hidden>
          Less <span className="heat heat-0" /> <span className="heat heat-1" /> <span className="heat heat-2" />{' '}
          <span className="heat heat-3" /> <span className="heat heat-4" /> More
        </p>
      </div>

      <h3>Most practiced this month</h3>
      {top.length ? (
        <ol className="top-songs">
          {top.map(([id, s]) => (
            <li key={id}>
              <Link to={`/song/${encodeURIComponent(id)}`}>{findSong(id)!.meta.title}</Link>{' '}
              <span className="muted">{formatDuration(s)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted small">
          Nothing yet. On a song page, tap <strong>Practice</strong> to time yourself; the chord trainer counts too.
        </p>
      )}
    </div>
  );
}
