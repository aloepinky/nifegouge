import React from 'react';
import { VMO, issOf } from './biModel';

// The ESIS as the cockpit poster and the aircraft (IMG_9723) draw it (NATOPS §20.6.3, Fig. 20.6-6):
// a screen a little wider than tall, its bottom corners cut (the right one deeply, by the knob), black
// tapes, airspeed left and the wider altitude right, their readout boxes reaching into the attitude,
// the heading tape under it, the NAV source in green top left, the altimeter setting in cyan top
// right with the vertical speed in the box under it, read straight off the climb (the user). The
// pitch ladder marks every 2.5 degrees to 10, labelled at 10, and only every 5 past it, unlabelled
// (the user). The tape's red airspeed warning (§20.6.3.2) runs up to the PFD's impending stall speed and down to Vmo.
// In DG mode, as the BI flies it. An instrument face, so it is dark in both themes.

const SKY = '#4a7fc4';
const EARTH = '#8b6d4c';
const W = '#ffffff';
const GREEN = '#22c55e'; // the NAV source
const CYAN = '#2fc7d6';
const RED = '#ff2a2a';
const YELLOW = '#f3d51c';

// The screen, and its cut corners.
const X0 = 34;
const X1 = 446;
const Y0 = 34;
const Y1 = 400;
const CUT_L = 12;
const CUT_R = 56;
const SCREEN = `M${X0} ${Y0}H${X1}V${Y1 - CUT_R}L${X1 - CUT_R} ${Y1}H${X0 + CUT_L}L${X0} ${Y1 - CUT_L}Z`;
// The attitude window, between the tapes, over the heading tape.
const A0 = 100;
const A1 = 354; // the poster's: the altitude tape takes about a fifth of the screen
const HT = 352;
const AX = (A0 + A1) / 2;
const AY = 196;
const PX = 5.7; // a degree of pitch

const LADDER = (() => {
  const out = [];
  for (let q = -16; q <= 16; q += 1) {
    const d = q * 2.5;
    const far = Math.abs(d) > 10;
    if (d !== 0 && !(far && d % 5 !== 0)) {
      const w = far ? 18 : d % 10 === 0 ? 44 : d % 5 === 0 ? 20 : 10;
      out.push(<path key={q} d={`M${-w} ${-d * PX}H${w}`} stroke={W} strokeWidth={far || d % 10 === 0 ? 2.5 : 3.5} />);
      if (!far && d % 10 === 0) {
        [-1, 1].forEach((side) => out.push(
          <text key={`${q}${side}`} x={side * (w + 4)} y={-d * PX} className="bi-esis-s" textAnchor={side < 0 ? 'end' : 'start'} dominantBaseline="central">10</text>,
        ));
      }
    }
  }
  return out;
})();

const RAD = Math.PI / 180;
const at = (deg, r) => [r * Math.sin(deg * RAD), -r * Math.cos(deg * RAD)];
const ROLL_R = 106;
const ROLL = (
  <g>
    <path
      d={[10, 20, 30, 60].flatMap((d) => [d, -d]).map((d) => {
        const [a, b] = at(d, ROLL_R);
        const [c, e] = at(d, ROLL_R + (d === 30 ? 17 : 9));
        return `M${a} ${b}L${c} ${e}`;
      }).join('')}
      stroke={W}
      strokeWidth={3.5}
    />
    {[45, -45].map((d) => <path key={d} d={`M0 ${-ROLL_R}l-7 -13h14Z`} transform={`rotate(${d})`} fill={W} />)}
  </g>
);

function Attitude({ nose, bank }) {
  const pose = `translate(${AX} ${AY}) rotate(${-bank}) translate(0 ${nose * PX})`;
  return (
    <g>
      <clipPath id="bi-esis-adi"><rect x={A0} y={Y0} width={A1 - A0} height={HT - Y0} /></clipPath>
      <clipPath id="bi-esis-ladder"><rect x={A0} y={Y0 + 74} width={A1 - A0} height={HT - Y0 - 80} /></clipPath>
      <g clipPath="url(#bi-esis-adi)">
        <g transform={pose}>
          <rect x={-500} y={-700} width={1000} height={700} fill={SKY} />
          <rect x={-500} y={0} width={1000} height={700} fill={EARTH} />
        </g>
        <g clipPath="url(#bi-esis-ladder)"><g transform={pose}>{LADDER}</g></g>
        <g transform={`translate(${AX} ${AY})`}>
          {ROLL}
          {/* The roll pointer: an hourglass that turns with the bank. */}
          <path d={`M-8 ${-ROLL_R + 2}h16l-8 13ZM-8 ${-ROLL_R + 26}h16l-8 -13Z`} transform={`rotate(${-bank})`} fill={W} />
          {/* The aircraft: black L-shaped wings outlined in white, a yellow dot at each tip, the centre square. */}
          <path d="M-76 -6H-34V16H-42V2H-76ZM76 -6H34V16H42V2H76Z" fill="#000" stroke={W} strokeWidth={2} />
          <circle cx={-69} cy={-2} r={2.5} fill={YELLOW} />
          <circle cx={69} cy={-2} r={2.5} fill={YELLOW} />
          <rect x={-5} y={-5} width={10} height={10} fill="#000" stroke={W} strokeWidth={2} />
        </g>
      </g>
    </g>
  );
}

const NAMES = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
function Heading({ hdg }) {
  const PXD = 3.6;
  const out = [];
  for (let d = Math.ceil((hdg - 45) / 5) * 5; d <= hdg + 45; d += 5) {
    const x = AX + (d - hdg) * PXD;
    const h = ((d % 360) + 360) % 360;
    out.push(<path key={d} d={`M${x} ${HT}v${h % 10 ? 8 : 14}`} stroke={W} strokeWidth={2} />);
    if (h % 30 === 0) out.push(<text key={`n${d}`} x={x} y={Y1 - 12} className="bi-esis-m" textAnchor="middle">{NAMES[h] || h / 10}</text>);
  }
  return (
    <g>
      <clipPath id="bi-esis-hdg"><rect x={A0 - 6} y={HT} width={A1 - A0 + 12} height={Y1 - HT} /></clipPath>
      <g clipPath="url(#bi-esis-hdg)">{out}</g>
      <path d={`M${AX} ${HT - 4}v${Y1 - HT - 6}`} stroke={W} strokeWidth={2.5} />
    </g>
  );
}

// A rolling drum: the last digit (or two) turning past its neighbours.
function Drum({ x, y, value, step, digits, size, fill }) {
  const v = value / step;
  const base = Math.floor(v);
  const frac = v - base;
  const mod = 10 ** digits;
  const fmt = (n) => String((((n * step) % mod) + mod) % mod).padStart(digits, '0');
  return [-1, 0, 1, 2].map((k) => (
    <text key={k} x={x} y={y + (frac - k) * size} className="bi-esis-l" textAnchor="end" dominantBaseline="central" fill={fill}>{fmt(base + k)}</text>
  ));
}

function Airspeed({ ias, iss }) {
  const PXK = 3.4;
  const y = (k) => AY - (k - ias) * PXK;
  const marks = [];
  for (let k = Math.max(0, Math.ceil((ias - 60) / 10) * 10); k <= ias + 60; k += 10) {
    marks.push(<path key={k} d={`M${A0 - 12} ${y(k)}H${A0}`} stroke={W} strokeWidth={2} />);
    if (k % 20 === 0) marks.push(<text key={`n${k}`} x={A0 - 16} y={y(k)} className="bi-esis-m" textAnchor="end" dominantBaseline="central">{k}</text>);
  }
  const top = Math.max(Y0, y(iss));
  const ink = ias <= iss || ias > VMO ? RED : W;
  const R = A0 + 8; // the box's right side, inside the attitude
  return (
    <g>
      <clipPath id="bi-esis-ias"><rect x={X0} y={Y0} width={A0 - X0} height={Y1 - Y0} /></clipPath>
      <g clipPath="url(#bi-esis-ias)">
        {marks}
        {top < Y1 && <rect x={A0 - 4} y={top} width={4} height={Y1 - top} fill={RED} />}
        {y(VMO) > Y0 && <rect x={A0 - 4} y={Y0} width={4} height={y(VMO) - Y0} fill={RED} />}
      </g>
      {/* The readout: the tens fixed, the units on a drum in a taller window. */}
      <path d={`M${X0 + 2} ${AY - 15}H${R - 22}V${AY - 27}H${R}V${AY + 27}H${R - 22}V${AY + 15}H${X0 + 2}Z`} fill="#000" stroke={W} strokeWidth={2} />
      <text x={R - 24} y={AY + 1} className="bi-esis-l" textAnchor="end" dominantBaseline="central" fill={ink}>{Math.floor(ias / 10)}</text>
      <clipPath id="bi-esis-iasdrum"><rect x={R - 21} y={AY - 26} width={20} height={52} /></clipPath>
      <g clipPath="url(#bi-esis-iasdrum)">
        <Drum x={R - 3} y={AY + 1} value={ias} step={1} digits={1} size={22} fill={ink} />
      </g>
    </g>
  );
}

function Altitude({ alt }) {
  const PXF = 0.27;
  const y = (f) => AY - (f - alt) * PXF;
  const marks = [];
  for (let f = Math.max(0, Math.ceil((alt - 700) / 100) * 100); f <= alt + 700; f += 100) {
    marks.push(<path key={f} d={`M${A1} ${y(f)}h${f % 500 ? 9 : 15}`} stroke={W} strokeWidth={2} />);
    if (f % 500 === 0) {
      marks.push(
        <text key={`n${f}`} x={X1 - 8} y={y(f)} textAnchor="end" dominantBaseline="central">
          <tspan className="bi-esis-m">{Math.floor(f / 1000)}</tspan>
          <tspan className="bi-esis-s">{String(f % 1000).padStart(3, '0')}</tspan>
        </text>,
      );
    }
  }
  const thousands = Math.floor(alt / 1000);
  const hundreds = Math.floor((alt % 1000) / 100);
  const L = A1 - 24; // the box's left end, inside the attitude
  return (
    <g>
      <clipPath id="bi-esis-alt"><rect x={A1} y={Y0 + 66} width={X1 - A1} height={Y1 - Y0 - 66} /></clipPath>
      <g clipPath="url(#bi-esis-alt)">{marks}</g>
      <text x={X1 - 6} y={Y0 + 16} className="bi-esis-m" textAnchor="end" dominantBaseline="central" fill={CYAN}>29.92 in</text>
      {/* The readout: thousands and hundreds fixed, the last two on a drum by twenties. */}
      <path d={`M${L} ${AY - 15}H${X1 - 46}V${AY - 30}H${X1 - 4}V${AY + 30}H${X1 - 46}V${AY + 15}H${L}Z`} fill="#000" stroke={W} strokeWidth={2} />
      <path d={`M${L + 14} ${AY - 9}l-8 18M${L + 22} ${AY - 9}l-8 18M${L + 30} ${AY - 9}l-8 18`} stroke="#888" strokeWidth={2} />
      <text x={X1 - 64} y={AY + 1} className="bi-esis-l" textAnchor="end" dominantBaseline="central">{thousands || ''}</text>
      <text x={X1 - 48} y={AY + 1} className="bi-esis-l" textAnchor="end" dominantBaseline="central">{hundreds}</text>
      <clipPath id="bi-esis-altdrum"><rect x={X1 - 45} y={AY - 29} width={40} height={58} /></clipPath>
      <g clipPath="url(#bi-esis-altdrum)">
        <Drum x={X1 - 7} y={AY + 1} value={alt % 100} step={20} digits={2} size={22} fill={W} />
      </g>
    </g>
  );
}

// The vertical speed: the black box under the altimeter setting, in feet a minute.
function VerticalSpeed({ vs }) {
  const v = Math.round(vs / 10) * 10;
  return (
    <g>
      <rect x={A1 - 18} y={Y0 + 34} width={X1 - A1 + 12} height={26} fill="#000" stroke={W} strokeWidth={1.5} />
      <text x={X1 - 10} y={Y0 + 48} className="bi-esis-m" textAnchor="end" dominantBaseline="central">{v < 0 ? '−' : ''}{String(Math.abs(v)).padStart(2, '0')}</text>
    </g>
  );
}

export default function Esis({ s, course }) {
  const iss = issOf(s);
  return (
    <svg viewBox="0 0 480 500" className="bi-esis" role="img" aria-label={`ESIS: ${Math.round(s.ias)} knots, ${Math.round(s.alt / 10) * 10} feet, heading ${Math.round(s.hdg) % 360}`}>
      {/* The bezel, its lower corners cut as the screen's are. */}
      <path d="M24 0H456Q480 0 480 24V420L440 500H24Q0 500 0 476V24Q0 0 24 0Z" fill="#2a2c2f" />
      <path d={`M${X0 - 12} ${Y0 - 12}H${X1 + 12}V${Y1 - CUT_R + 4}L${X1 - CUT_R + 4} ${Y1 + 12}H${X0 + CUT_L - 4}L${X0 - 12} ${Y1 - CUT_L + 4}Z`} fill="#161718" />
      <path d={SCREEN} fill="#000" />
      <clipPath id="bi-esis-screen"><path d={SCREEN} /></clipPath>
      <g clipPath="url(#bi-esis-screen)">
        <Attitude nose={s.nose} bank={s.bank} />
        <Heading hdg={s.hdg} />
        <Airspeed ias={s.ias} iss={iss} />
        <Altitude alt={s.alt} />
        <VerticalSpeed vs={s.vs} />
        <text x={A0 + 4} y={Y0 + 16} className="bi-esis-m" fill={GREEN}>VOR1</text>
        <text x={A0 + 4} y={Y0 + 36} className="bi-esis-m" fill={GREEN}>{String(Math.round(course) % 360 || 360).padStart(3, '0')} <tspan className="bi-esis-s">CRS</tspan></text>
      </g>
      {/* The light sensor, the menu button and the adjustment knob. */}
      <circle cx={70} cy={452} r={8} fill="#1d63c8" />
      <rect x={210} y={432} width={60} height={36} rx={5} fill="#1b1c1e" stroke="#4a4a4a" />
      <text x={240} y={451} className="bi-esis-m" textAnchor="middle" dominantBaseline="central">M</text>
      <circle cx={404} cy={446} r={32} fill="#1b1c1e" stroke="#3a3a3a" strokeWidth={2} />
    </svg>
  );
}
