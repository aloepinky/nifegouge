import React, { useMemo, useRef } from 'react';
import { dmeOf, holdPattern, pointOn } from './inavModel';

// The simplified map above the HSI: north up, NM units with y flipped, the station at the
// centre. Shows the station, the task (fix, radial, arc or hold), the aircraft and its track,
// and optionally the spiderweb of radials and DME rings.

const ASPECT = 1.6;

// A top-down aircraft one unit long, nose up.
const PLANE = 'M0-1L.1-.72V-.24L1 .02V.18L.1 .12L.07 .62L.38 .78V.9L0 .85L-.38 .9V.78L-.07 .62L-.1 .12L-1 .18V.02L-.1-.24V-.72Z';

const sv = (p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`;

function Spiderweb({ E }) {
  const reach = E * ASPECT * 1.5;
  const lines = [];
  for (let r = 10; r <= 360; r += 10) {
    const end = pointOn(r, reach);
    const major = r % 30 === 0;
    lines.push(<line key={`r${r}`} x1={0} y1={0} x2={end.x} y2={-end.y} className={major ? 'inav-web inav-web--major' : 'inav-web'} vectorEffect="non-scaling-stroke" />);
    if (major) {
      const lp = pointOn(r, E * 0.9);
      lines.push(<text key={`t${r}`} x={lp.x} y={-lp.y} className="inav-web-label" fontSize={E * 0.045} textAnchor="middle" dominantBaseline="central">{String(r).padStart(3, '0')}</text>);
    }
  }
  for (let d = 5; d <= reach; d += 5) {
    lines.push(<circle key={`d${d}`} r={d} className="inav-web" fill="none" vectorEffect="non-scaling-stroke" />);
    if (d < E) lines.push(<text key={`dt${d}`} x={0.25} y={-d - 0.25} className="inav-web-label" fontSize={E * 0.04}>{d}</text>);
  }
  return <g>{lines}</g>;
}

function Task({ task, tas, E }) {
  const far = E * ASPECT * 1.5;
  if (task.kind === 'intercepts') {
    const end = pointOn(task.radial, far);
    return <line x1={0} y1={0} x2={end.x} y2={-end.y} className="inav-map-task" vectorEffect="non-scaling-stroke" />;
  }
  if (task.kind === 'arcing') {
    const end = pointOn(task.radial, far);
    return (
      <g>
        <circle r={task.dme} fill="none" className="inav-map-task" vectorEffect="non-scaling-stroke" />
        <line x1={0} y1={0} x2={end.x} y2={-end.y} className="inav-map-task" vectorEffect="non-scaling-stroke" />
      </g>
    );
  }
  const s = E * 0.045;
  return (
    <g>
      {task.hold && <polyline points={holdPattern(task.hold, tas).map(sv).join(' ')} fill="none" className="inav-map-task" vectorEffect="non-scaling-stroke" />}
      {task.fixDme > 0 && <path d={`M${task.fix.x} ${-task.fix.y - s}l${s * 0.9} ${s * 1.55}h${-s * 1.8}Z`} className="inav-map-fix" />}
    </g>
  );
}

export default function NavMap({ task, s, track, tas, spider, showTrack, onMove }) {
  const svg = useRef(null);
  const dragging = useRef(false);
  const E = useMemo(() => {
    const base = task.extent;
    // Grow (in 5 NM steps) when the aircraft flies off the edge.
    const d = dmeOf(s) + 2;
    return d > base ? Math.ceil(d / 5) * 5 : base;
  }, [task, s]);
  const Wd = E * ASPECT;

  const toWorld = (e) => {
    const pt = svg.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.current.getScreenCTM().inverse());
    return { x: p.x, y: -p.y };
  };
  const down = (e) => {
    if (!onMove) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
  };
  const move = (e) => { if (dragging.current && onMove) onMove(toWorld(e)); };
  const up = () => { dragging.current = false; };

  const vs = E * 0.042; // the station symbol's half-width
  const ps = E * 0.075; // the aircraft's half-length

  return (
    <svg ref={svg} viewBox={`${-Wd} ${-E} ${2 * Wd} ${2 * E}`} className="inav-map" role="img" aria-label="Map: the VOR/DME, the task and the aircraft">
      <rect x={-Wd} y={-E} width={2 * Wd} height={2 * E} className="inav-map-bg" />
      {spider && <Spiderweb E={E} />}
      <Task task={task} tas={tas} E={E} />
      {showTrack && track.length > 1 && (
        <polyline points={track.map(sv).join(' ')} fill="none" className="inav-map-track" vectorEffect="non-scaling-stroke" />
      )}
      {/* VOR/DME: a hexagon in a box, a dot at the centre (chart symbol). */}
      <g className="inav-map-vor">
        <rect x={-vs * 1.15} y={-vs} width={vs * 2.3} height={vs * 2} fill="none" vectorEffect="non-scaling-stroke" />
        <path d={`M${-vs} 0L${-vs / 2} ${-vs * 0.87}H${vs / 2}L${vs} 0L${vs / 2} ${vs * 0.87}H${-vs / 2}Z`} fill="none" vectorEffect="non-scaling-stroke" />
        <circle r={vs * 0.15} />
      </g>
      <g
        transform={`translate(${s.x} ${-s.y}) rotate(${s.hdg}) scale(${ps})`}
        className={onMove ? 'inav-map-plane inav-map-plane--drag' : 'inav-map-plane'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <circle r={1.6} fill="transparent" />
        <path d={PLANE} />
      </g>
      <text x={Wd - E * 0.03} y={E * 0.95} textAnchor="end" className="inav-web-label" fontSize={E * 0.05}>{E * 2} NM top to bottom</text>
    </svg>
  );
}
