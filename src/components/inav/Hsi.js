import React, { useEffect, useRef } from 'react';
import { ARC_SPAN, DEG_PER_DOT, VOR, cdi, fmt3, heading360, norm360, radialOf, dmeOf, pencil } from './inavModel';

// The PFD's horizontal situation indicator, drawn from the T-6B NATOPS: Figure 1-59 (Dial)
// Sheet 2 and its text, pp. 1-116 to 1-118. VOR is the selected source; bearing pointer #1 is
// slaved to the VOR, #2 is OFF. An instrument face, so it is dark in both themes.

const W = 600;
const H = 430;
const CX = 300;
const CY = 245;
const R = 150;
const DOT = 0.23 * R; // deviation dot spacing

const WHITE = '#ffffff';
const GREEN = '#36e636';
const CYAN = '#22d6f2';
const MAGENTA = '#ff66ff';
const ORANGE = '#ff8a1f';
const HINT = '#ffd23f';

const RAD = Math.PI / 180;
const at = (deg, r) => [r * Math.sin(deg * RAD), -r * Math.cos(deg * RAD)];
const LABELS = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };

// The compass card's fixed parts: 5° ticks, longer at 10°, and the labels every 30° inside their
// long ticks (NATOPS p. 1-116). Built once; the card group rotates.
const CARD = (() => {
  const out = [];
  for (let d = 0; d < 360; d += 5) {
    const len = d % 10 === 0 ? 15 : 8;
    const [x1, y1] = at(d, R);
    const [x2, y2] = at(d, R - len);
    out.push(<line key={`t${d}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={WHITE} strokeWidth={2} />);
    if (d % 30 === 0) {
      const [x, y] = at(d, R - 32);
      out.push(
        <text key={`l${d}`} x={x} y={y} transform={`rotate(${d} ${x} ${y})`} className="inav-hsi-card-label" textAnchor="middle" dominantBaseline="central">
          {LABELS[d] || String(d / 10)}
        </text>,
      );
    }
  }
  return out;
})();

// The fixed ticks outside the scale every 45° (not at the top, where the heading readout sits).
const FIXED = [45, 90, 135, 180, 225, 270, 315].map((d) => {
  const [x1, y1] = at(d, R + 5);
  const [x2, y2] = at(d, R + 19);
  return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} stroke={WHITE} strokeWidth={2.5} />;
});

// A line select key's caret, pointing in toward the screen from the bezel.
const Caret = ({ x, y, left }) => (
  <path d={left ? `M${x} ${y - 11}l11 11-11 11` : `M${x} ${y - 11}l-11 11 11 11`} fill="none" stroke={GREEN} strokeWidth={2.5} />
);
// The lower keys' caret: a filled dot above a V.
const LowerKey = ({ x, y }) => (
  <g>
    <circle cx={x} cy={y - 9} r={6} fill={GREEN} />
    <path d={`M${x - 13} ${y - 10}l13 18 13-18`} fill="none" stroke={GREEN} strokeWidth={2.5} />
  </g>
);

// The heading bug: a notched block on the outside of the scale, its notch on the value.
const BUG = `M-11 ${-R + 1}V${-R - 9}H-4L0 ${-R - 4}L4 ${-R - 9}H11V${-R + 1}Z`;
const BUG_ICON = 'M-11 5V-5H-4L0 0L4-5H11V5Z';

// An eighths ruler from the centre to the scale, along a direction: ½ long, ¼ medium, the
// quarters labelled upright on the screen (`turn` is the ruler's angle on the screen).
const QUARTERS = { 2: '¼', 4: '½', 6: '¾' };
function Ruler({ angle, turn }) {
  const ticks = [];
  for (let k = 1; k <= 8; k += 1) {
    const len = k === 4 ? 9 : k % 2 === 0 ? 6 : 3.5;
    const y = (-k * R) / 8;
    ticks.push(<line key={k} x1={-len} y1={y} x2={len} y2={y} stroke={HINT} strokeWidth={1.6} />);
    if (QUARTERS[k]) {
      ticks.push(
        <text key={`q${k}`} x={len + 9} y={y} transform={`rotate(${-turn} ${len + 9} ${y})`} className="inav-hsi-q" fill={HINT} textAnchor="middle" dominantBaseline="central">
          {QUARTERS[k]}
        </text>,
      );
    }
  }
  return (
    <g transform={`rotate(${angle})`} className="inav-hsi-hint">
      <line x1={0} y1={0} x2={0} y2={-R} stroke={HINT} strokeWidth={1.2} />
      {ticks}
    </g>
  );
}

function Pencil({ ac, fix }) {
  const p = pencil(ac, fix);
  const ax = p.a.x * R;
  const ay = -p.a.y * R;
  const fx = p.f.x * R;
  const fy = -p.f.y * R;
  return (
    <g className="inav-hsi-hint">
      <line x1={ax} y1={ay} x2={fx} y2={fy} stroke={HINT} strokeWidth={2.5} />
      <circle cx={ax} cy={ay} r={4.5} fill={HINT} />
      <path d={`M${fx} ${fy - 7}l6 11h-12Z`} fill={HINT} />
    </g>
  );
}

function HeadingArc({ lo }) {
  const r = R + 11;
  const [x1, y1] = at(lo, r);
  const [x2, y2] = at(lo + ARC_SPAN, r);
  return <path d={`M${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}`} fill="none" stroke={HINT} strokeWidth={9} strokeOpacity={0.8} className="inav-hsi-hint" />;
}

// The CDI: head, tail, deviation bar and dots, and the TO/FROM arrow at the inner end of the
// head or the tail. White for a VOR source (NATOPS p. 1-118).
function Cdi({ angle, dots, to }) {
  const bx = dots * DOT;
  const tf = to
    ? <path d={`M14 ${-0.47 * R}l6 10h-12Z`} fill={WHITE} />
    : <path d={`M14 ${0.47 * R}l6 -10h-12Z`} fill={WHITE} />;
  return (
    <g transform={`rotate(${angle})`}>
      {[-2, -1, 1, 2].map((k) => <circle key={k} cx={k * DOT} cy={0} r={5.5} fill="none" stroke={WHITE} strokeWidth={2} />)}
      <path d={`M0 ${-0.95 * R}l11 ${0.15 * R}h-7V${-0.43 * R}h-8V${-0.8 * R}h-7Z`} fill={WHITE} />
      <rect x={-4} y={0.43 * R} width={8} height={0.5 * R} fill={WHITE} />
      <rect x={bx - 4} y={-0.37 * R} width={8} height={0.74 * R} fill={WHITE} />
      {tf}
    </g>
  );
}

// Bearing pointer #1: a single green line. The head, toward the station, carries the circle,
// the line stopping at its edge on either side (as #2's head carries its diamond); the tail, on
// the radial, is the plain line.
const P1_CIRCLE = 0.8 * R;
const P1_R = 7;
function Pointer1({ angle }) {
  return (
    <g transform={`rotate(${angle})`} stroke={GREEN} strokeWidth={3} fill="none">
      <line x1={0} y1={-0.42 * R} x2={0} y2={-P1_CIRCLE + P1_R} />
      <circle cx={0} cy={-P1_CIRCLE} r={P1_R} />
      <line x1={0} y1={-P1_CIRCLE - P1_R} x2={0} y2={-0.95 * R} />
      <line x1={0} y1={0.42 * R} x2={0} y2={0.95 * R} />
    </g>
  );
}

// A readout that opens its box in the controls when clicked, as its line select key would.
function Pick({ onPick, label, children }) {
  if (!onPick) return children;
  const key = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } };
  return (
    <g role="button" tabIndex={0} aria-label={label} className="inav-hsi-pick" onClick={onPick} onKeyDown={key}>
      {children}
    </g>
  );
}

export default function Hsi({ s, course, bug, gs, track, wind, hints, task, arcLo, onSlew, onPick = {} }) {
  const svg = useRef(null);
  const drag = useRef(null);
  const radial = radialOf(s);
  const dme = dmeOf(s);
  const { to, dots } = cdi(course, radial);
  const hdg = s.hdg;
  const shown = heading360(hdg);
  const hdgText = String(shown).padStart(3, '0');
  const windOn = wind && wind.kt >= 2;

  // Grab the compass card and turn it, as a knob: only when the aircraft may be slewed.
  const angleAt = (e) => {
    const pt = svg.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.current.getScreenCTM().inverse());
    return Math.atan2(p.x - CX, CY - p.y) / RAD;
  };
  const down = (e) => {
    if (!onSlew || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { a0: angleAt(e), h0: hdg };
  };
  const move = (e) => {
    if (!drag.current || !onSlew || !e.isPrimary) return;
    const d = angleAt(e) - drag.current.a0;
    onSlew(norm360(drag.current.h0 - d));
  };
  const up = (e) => { if (e.isPrimary) drag.current = null; };

  // A finger on the card turns it while it can be slewed; anywhere else on the HSI it scrolls the
  // page. React's touch listeners are passive, and Safari may not read touch-action inside an svg.
  const card = useRef(null);
  const canSlew = !!onSlew;
  useEffect(() => {
    const el = card.current;
    if (!el || !canSlew) return undefined;
    const hold = (e) => e.preventDefault();
    el.addEventListener('touchstart', hold, { passive: false });
    return () => el.removeEventListener('touchstart', hold);
  }, [canSlew]);

  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="inav-hsi" role="img" aria-label={`HSI: heading ${hdgText}, course ${fmt3(course)}, ${to ? 'TO' : 'FROM'}, DME ${dme.toFixed(1)}`}>
      <rect x={0} y={0} width={W} height={H} rx={14} fill="#000" />

      {onSlew && <text x={14} y={20} className="inav-hsi-tip">Rotate card to change heading</text>}

      {/* Top line: TAS, the heading readout with its caret, GS; the wind under TAS. */}
      <text x={232} y={44} textAnchor="end" className="inav-hsi-t">TAS: {Math.round(s.tas)}</text>
      <Pick onPick={onPick.heading} label="Set the heading">
        <rect x={260} y={14} width={80} height={44} fill="#000" stroke={WHITE} strokeWidth={2.5} />
        <text x={300} y={48} textAnchor="middle" className="inav-hsi-hdg">{hdgText}</text>
      </Pick>
      <text x={346} y={28} className="inav-hsi-t">°</text>
      <path d={`M${CX - 7} 60l7 9 7-9`} fill={WHITE} />
      <text x={368} y={44} className="inav-hsi-t">GS: {Math.round(gs)}</text>
      {windOn && (
        <g>
          <g transform={`translate(196 70) rotate(${norm360(wind.from + 180 - hdg)})`}>
            <path d="M0 11V-9M-5-3l5-7 5 7" fill="none" stroke={WHITE} strokeWidth={2.2} />
          </g>
          <text x={212} y={77} className="inav-hsi-t">{Math.round(wind.kt)}</text>
        </g>
      )}
      <path d={`M${CX - 6} ${CY - R - 15}h12l-6 9Z`} fill={WHITE} />

      {/* Left: navigation source (L4), its readout, bearing pointer #1's source (L6), course. */}
      <Caret x={16} y={112} left />
      <text x={38} y={106} className="inav-hsi-s">SOURCE:</text>
      <text x={38} y={127} className="inav-hsi-s">VOR</text>
      <text x={20} y={178} className="inav-hsi-s">{VOR.freq}</text>
      <text x={20} y={199} className="inav-hsi-s">{dme.toFixed(1)} nm</text>
      {/* The lead hints' figures, in the hint yellow under the DME they are read against: for a
          standard rate turn and for half standard rate. */}
      {hints.leadDme != null && (
        <>
          <text x={20} y={222} className="inav-hsi-s" fill={HINT}>{`SRT ${hints.leadDme.full.toFixed(1)} nm`}</text>
          <text x={20} y={243} className="inav-hsi-s" fill={HINT}>{`½ ${hints.leadDme.half.toFixed(1)} nm`}</text>
        </>
      )}
      {hints.leadRadial != null && (
        <>
          <text x={20} y={222} className="inav-hsi-s" fill={HINT}>{`SRT R-${fmt3(hints.leadRadial.full)} `}<tspan>▲</tspan></text>
          <text x={20} y={243} className="inav-hsi-s" fill={HINT}>{`½ R-${fmt3(hints.leadRadial.half)} `}<tspan>△</tspan></text>
        </>
      )}
      <Caret x={16} y={302} left />
      <g transform="translate(58 300) rotate(-45)" stroke={GREEN} strokeWidth={2.5} fill="none">
        <line x1={0} y1={-20} x2={0} y2={-10.5} /><circle cx={0} cy={-4} r={6.5} /><line x1={0} y1={2.5} x2={0} y2={18} />
      </g>
      <text x={84} y={308} className="inav-hsi-s" fill={GREEN}>VOR</text>
      <text x={20} y={336} className="inav-hsi-s" fill={GREEN}>{VOR.freq}</text>
      <text x={34} y={357} className="inav-hsi-s" fill={GREEN}>{dme.toFixed(1)} nm</text>
      <Pick onPick={onPick.course} label="Set the course">
        <rect x={30} y={378} width={100} height={48} fill="transparent" />
        <LowerKey x={52} y={412} />
        <text x={80} y={398} className="inav-hsi-s">CRS</text>
        <text x={80} y={418} className="inav-hsi-s">{fmt3(course)}</text>
      </Pick>

      {/* Right: bearing pointer #2 (R6), OFF; the heading bug's caption (lower right). */}
      <Caret x={584} y={302} />
      {/* Bearing pointer #2's symbol: a stem into a diamond, two lines out of it. */}
      <g transform="translate(548 302) rotate(-40)" stroke={CYAN} strokeWidth={2.5} fill="none" strokeLinejoin="miter">
        <line x1={0} y1={-21} x2={0} y2={-14} />
        <path d="M0-14L7-7L0 0L-7-7Z" />
        <line x1={-7} y1={-7} x2={-7} y2={17} />
        <line x1={7} y1={-7} x2={7} y2={11} />
      </g>
      <text x={508} y={308} textAnchor="end" className="inav-hsi-s" fill={CYAN}>OFF</text>
      <Pick onPick={onPick.bug} label="Set the heading bug">
        <rect x={480} y={378} width={90} height={48} fill="transparent" />
        <path d={BUG_ICON} transform="translate(504 393)" fill={MAGENTA} />
        <text x={504} y={418} textAnchor="middle" className="inav-hsi-s" fill={MAGENTA}>{fmt3(bug)}</text>
        <LowerKey x={548} y={412} />
      </Pick>

      <g transform={`translate(${CX} ${CY})`}>
        {FIXED}
        <g
          ref={card}
          transform={`rotate(${-hdg})`}
          className={onSlew ? 'inav-hsi-card inav-hsi-card--slew' : 'inav-hsi-card'}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <circle r={R} fill="#000" stroke={WHITE} strokeWidth={2} />
          {CARD}
          <path d={BUG} transform={`rotate(${bug})`} fill={MAGENTA} />
          {windOn && <path d={`M0 ${-R - 9}l5 8-5 8-5-8Z`} transform={`rotate(${track})`} fill={ORANGE} />}
          {hints.arc && arcLo != null && <HeadingArc lo={arcLo} />}
          {/* The lead radial on the card, where the tail of bearing pointer #1 will reach it. */}
          {/* Filled for a standard rate turn, hollow for half. */}
          {hints.leadRadial != null && (
            <>
              <path d={`M0 ${-R - 3}l-7 -14h14Z`} transform={`rotate(${hints.leadRadial.full})`} fill={HINT} />
              <path d={`M0 ${-R - 4}l-6 -12h12Z`} transform={`rotate(${hints.leadRadial.half})`} fill="none" stroke={HINT} strokeWidth={2} />
            </>
          )}
          <Pointer1 angle={radial + 180} />
          <Cdi angle={course} dots={dots} to={to} />
          {hints.ruler && <Ruler angle={course} turn={course - hdg} />}
          {hints.ruler && <Ruler angle={radial} turn={radial - hdg} />}
          {hints.pencil && task.fix && <Pencil ac={s} fix={task.fix} />}
        </g>
        {/* The aircraft symbol: fixed at the centre, always pointing up. */}
        <path d="M0-17V19M-19-2H19M-8 16H8" stroke={WHITE} strokeWidth={3.2} fill="none" pointerEvents="none" />
      </g>
      <title>{`Heading ${hdgText}, CRS ${fmt3(course)} ${to ? 'TO' : 'FROM'}, ${Math.abs(dots * DEG_PER_DOT).toFixed(0)}° off, DME ${dme.toFixed(1)}`}</title>
    </svg>
  );
}
