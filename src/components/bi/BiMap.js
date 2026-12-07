import React, { useEffect, useMemo, useRef, useState } from 'react';
import { T44C } from '../practice/t44c/pattern/PatternWork';

// The pattern from above, 360 up and to scale: the correct one a faint line, its letters (each
// jumps there), the track flown, the aircraft. Fitted to the pattern and, if it strays, the aircraft.
const PAD = 26;
const DOT = 10; // a letter's circle

const boundsOf = (pts) => pts.reduce((b, p) => ({
  x0: Math.min(b.x0, p.x), x1: Math.max(b.x1, p.x), y0: Math.min(b.y0, p.y), y1: Math.max(b.y1, p.y),
}), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });

// An svg drawn at its own size in pixels.
export function useSize(first) {
  const svg = useRef(null);
  const [size, setSize] = useState(first);
  useEffect(() => {
    const el = svg.current;
    const read = () => { if (el.clientWidth) setSize({ w: el.clientWidth, h: el.clientHeight }); };
    read();
    const seen = new ResizeObserver(read);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return [svg, size];
}

// The letters, each clear of the ones before it.
export function Marks({ at, up, onJump }) {
  const placed = [];
  at.forEach((m) => {
    const p = { ...m };
    while (placed.some((q) => Math.hypot(q.cx - p.cx, q.cy - p.cy) < 2 * DOT)) { if (up) p.cy -= DOT; else p.cx += 2 * DOT + 2; }
    placed.push(p);
  });
  return placed.map((m) => {
    const go = () => onJump(m.jump);
    return (
      <g
        key={m.letter}
        role="button"
        tabIndex={0}
        aria-label={`Jump to ${m.letter}`}
        className="bi-mark"
        transform={`translate(${m.cx} ${m.cy})`}
        onClick={go}
        onKeyDown={(e) => { if (e.key === 'Enter') go(); }}
      >
        <circle r={DOT} />
        <text textAnchor="middle" dominantBaseline="central">{m.letter}</text>
      </g>
    );
  });
}

export default function BiMap({ ideal, marks, track, s, onJump }) {
  const [svg, { w, h }] = useSize({ w: 560, h: 227 });

  const own = useMemo(() => boundsOf(ideal), [ideal]);
  const strayed = useMemo(() => boundsOf([...track, { x: own.x0, y: own.y0 }, { x: own.x1, y: own.y1 }]), [track, own]);
  const b = boundsOf([{ x: strayed.x0, y: strayed.y0 }, { x: strayed.x1, y: strayed.y1 }, s]);
  const k = Math.min((w - 2 * PAD) / Math.max(0.5, b.x1 - b.x0), (h - 2 * PAD) / Math.max(0.5, b.y1 - b.y0));
  const px = (p) => w / 2 + (p.x - (b.x0 + b.x1) / 2) * k;
  const py = (p) => h / 2 - (p.y - (b.y0 + b.y1) / 2) * k;
  const line = (pts) => pts.map((p) => `${px(p).toFixed(1)},${py(p).toFixed(1)}`).join(' ');

  return (
    <svg ref={svg} viewBox={`0 0 ${w} ${h}`} className="bi-map" aria-label="The pattern from above, heading 360 up">
      <polyline className="bi-map-ideal" points={line(ideal)} />
      <polyline className="bi-map-track" points={line([...track, s])} />
      <Marks at={marks.map((m) => ({ ...m, cx: px(m), cy: py(m) }))} onJump={onJump} />
      <g className="ptw-ac" transform={`translate(${px(s)} ${py(s)}) rotate(${s.hdg - 90}) scale(0.6)`}>
        <T44C aob={s.bank} />
      </g>
      <g className="bi-map-north" transform={`translate(${w - 28} 30)`}>
        <path d="M0 18V-14M-5 -7L0 -16L5 -7" />
        <text y={34} textAnchor="middle">360</text>
      </g>
    </svg>
  );
}
