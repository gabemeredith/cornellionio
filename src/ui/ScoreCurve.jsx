// "How did everyone do today": a smooth curve of today's scores with a YOU marker.
import { useEffect, useId, useMemo, useState } from 'react';
import { getScoreCurve } from '../data/api.js';
import { betterThan, smoothCurve, MIN_PLAYERS_FOR_CURVE } from '../scoring/curve.js';
import { MAX_POINTS } from '../scoring/tiers.js';

const H = 100; // svg units tall; x runs 0..700 so it lines up with points directly
const TICKS = [0, 100, 200, 300, 400, 500, 600, 700];

// `refreshKey` changes when your own score lands on the server, so the curve refetches with you in it.
export default function ScoreCurve({ dayKey, total, refreshKey }) {
  const clipId = `curve-beaten-${useId().replace(/:/g, '')}`;
  const [counts, setCounts] = useState(null); // null = loading
  useEffect(() => {
    let live = true;
    getScoreCurve(dayKey).then((c) => live && setCounts(c));
    return () => {
      live = false;
    };
  }, [dayKey, refreshKey]);

  const players = (counts ?? []).reduce((s, c) => s + Number(c.n), 0);
  const ready = players >= MIN_PLAYERS_FOR_CURVE;
  const pts = useMemo(() => (ready ? smoothCurve(counts) : []), [counts, ready]);
  const pct = ready ? betterThan(counts, total) : null;

  const you = Math.min(MAX_POINTS, Math.max(0, total));
  const yAt = (y) => H - 4 - y * (H - 12);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${yAt(p.y).toFixed(1)}`).join('');
  const area = `${line}L${MAX_POINTS},${H}L0,${H}Z`;
  // Height of the curve where you are, so the dot sits on the line.
  const yourY = pts.length ? yAt(pts[Math.round((you / MAX_POINTS) * (pts.length - 1))].y) : H - 4;
  const left = `${(you / MAX_POINTS) * 100}%`;

  return (
    <div className="curve" aria-label={pct == null ? 'score curve' : `better than ${pct}% of today's players`}>
      <div className="curve-plot">
        {ready ? (
          <svg viewBox={`0 0 ${MAX_POINTS} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <clipPath id={clipId}>
                <rect x="0" y="0" width={you} height={H} />
              </clipPath>
            </defs>
            <path d={area} className="curve-area" />
            <path d={area} className="curve-area beaten" clipPath={`url(#${clipId})`} />
            <path d={line} className="curve-line" vectorEffect="non-scaling-stroke" />
            <line x1={you} x2={you} y1={yourY} y2={H} className="curve-you" vectorEffect="non-scaling-stroke" />
            <line x1="0" x2={MAX_POINTS} y1={H - 0.5} y2={H - 0.5} className="curve-base" vectorEffect="non-scaling-stroke" />
          </svg>
        ) : (
          <div className="curve-empty">{counts == null ? 'Loading today’s climbers...' : 'The curve appears once a few more people climb today'}</div>
        )}
        {ready && <span className="curve-dot" style={{ left, top: `${(yourY / H) * 100}%` }} />}
      </div>
      <div className="curve-axis" aria-hidden="true">
        {TICKS.map((t) => (
          <span key={t} style={{ left: `${(t / MAX_POINTS) * 100}%` }} className={ready && Math.abs(t - you) < 60 ? 'hide' : ''}>
            {t}
          </span>
        ))}
        {ready && (
          <span className="curve-you-label" style={{ left }}>
            YOU
          </span>
        )}
      </div>
      <p className="curve-caption">
        {pct == null ? ' ' : (
          <>
            Better than <b>{pct}%</b> of today's players
          </>
        )}
      </p>
    </div>
  );
}
