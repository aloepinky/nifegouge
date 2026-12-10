import React from 'react';
import { Marks, useSize } from './BiMap';

// The pattern from the side: altitude against time, the published profile a faint line, what has
// been flown over it. Fitted to both.
const LEFT = 64;
const RIGHT = 20;
const TOP = 24;
const BOTTOM = 26;

export default function BiProfile({ profile, marks, track, now, onJump }) {
  const [svg, { w, h }] = useSize({ w: 360, h: 227 });
  const flown = [...track, now];
  const alts = [...profile.line, ...flown].map((p) => p.alt);
  let lo = Math.floor((Math.min(...alts) - 200) / 500) * 500;
  let hi = Math.ceil((Math.max(...alts) + 200) / 500) * 500;
  // A level pattern still needs room to show an altitude error.
  if (hi - lo < 1500) { lo -= 500; hi = Math.max(hi, lo + 1500); }
  const end = Math.max(profile.line[profile.line.length - 1].t, now.t);
  const px = (p) => LEFT + (p.t / end) * (w - LEFT - RIGHT);
  const py = (p) => TOP + ((hi - p.alt) / (hi - lo)) * (h - TOP - BOTTOM);
  const line = (pts) => pts.map((p) => `${px(p).toFixed(1)},${py(p).toFixed(1)}`).join(' ');

  const feet = [];
  for (let f = Math.ceil(lo / 1000) * 1000; f <= hi; f += hi - lo > 2000 ? 1000 : 500) feet.push(f);
  const every = end > 600 ? 180 : 60;
  const mins = [];
  for (let t = 0; t <= end; t += every) mins.push(t);

  return (
    <svg ref={svg} viewBox={`0 0 ${w} ${h}`} className="bi-map" aria-label="The pattern from the side: altitude against time">
      {feet.map((f) => (
        <g key={f} className="bi-grid">
          <path d={`M${LEFT} ${py({ alt: f })}H${w - RIGHT}`} />
          <text x={LEFT - 16} y={py({ alt: f })} textAnchor="end" dominantBaseline="central">{f.toLocaleString('en-US')}</text>
        </g>
      ))}
      {mins.map((t) => <text key={t} className="bi-grid" x={px({ t })} y={h - 8} textAnchor="middle">{`${t / 60}:00`}</text>)}
      <polyline className="bi-map-ideal" points={line(profile.line)} />
      <polyline className="bi-map-track" points={line(flown)} />
      <Marks at={profile.marks.map((m, i) => ({ ...marks[i], cx: px(m), cy: py(m) }))} path={profile.line.map((p) => ({ x: px(p), y: py(p) }))} onJump={onJump} />
      <circle className="bi-now" cx={px(now)} cy={py(now)} r={5} />
    </svg>
  );
}
