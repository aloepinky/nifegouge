import React from 'react';
import { fmt3 } from '../inav/inavModel';
import { VMO, issOf } from './biModel';

// The T-44C PFD: the layout is NATOPS Figures 20.3-2 to 20.3-7, the colours the cockpit poster's,
// the HSI in its 360 degree format. Decluttered only as far as the aircraft's can be: no flight
// director, bearing pointers OFF, traffic, terrain and radar off, no V speeds or minimums. What
// cannot be turned off is drawn: the airspeed and altitude bugs, the heading bug, the drift angle
// pointer, the NAV source, the keys' legends and the bottom line. There is no NONE among the NAV
// sources, so no source is VOR1 with nothing received: boxed in red, without its deviation bar,
// scale or TO/FROM (NATOPS 20.3.1.1.2 f.1), and the course pointer still set by CRS. An instrument face, so it is dark in both themes. The pitch scale is drawn
// wider than the aircraft's, so that half a degree can be seen.

const SKY = '#0a5cff';
const EARTH = '#c17a41';
const NAVY = '#0b0f5c';
const CYAN = '#19a7f0';
const GREEN = '#4be04b';
const RED = '#ff2a2a';
const YELLOW = '#f3d51c';
const MAGENTA = '#ff2fa8';
const W = '#ffffff';

const RAD = Math.PI / 180;
const at = (deg, r) => [r * Math.sin(deg * RAD), -r * Math.cos(deg * RAD)];
const seg = (deg, r1, r2) => { const [a, b] = at(deg, r1); const [c, d] = at(deg, r2); return `M${a} ${b}L${c} ${d}`; };

// The ADI.
const CX = 300;
const CY = 205;
const PX = 10; // a degree of pitch
const LADDER = (() => {
  const out = [];
  for (let p = -300; p <= 300; p += 25) {
    const deg = p / 10;
    if (deg !== 0) {
      const w = p % 100 === 0 ? 30 : p % 50 === 0 ? 18 : 8;
      const y = -deg * PX;
      out.push(<path key={p} d={`M${-w} ${y}H${w}`} stroke={W} strokeWidth={2} />);
      if (p % 100 === 0) out.push(<text key={`n${p}`} x={w + 8} y={y} className="bi-pfd-m" dominantBaseline="central">{Math.abs(deg)}</text>);
    }
  }
  return out;
})();
const ROLL_R = 135;
const ROLL_SCALE = (
  <g>
    <path d={[10, 20, 30, 60].flatMap((d) => [d, -d]).map((d) => seg(d, ROLL_R, ROLL_R + (Math.abs(d) >= 30 ? 16 : 10))).join('')} stroke={W} strokeWidth={2.5} />
    {[45, -45].map((d) => <path key={d} d={`M0 ${-ROLL_R}l-6 -11h12Z`} transform={`rotate(${d})`} fill="none" stroke={W} strokeWidth={2} />)}
    <path d={`M0 ${-ROLL_R}l-7 -12h14Z`} fill="none" stroke={W} strokeWidth={2} />
  </g>
);

function Adi({ nose, bank }) {
  return (
    <g>
      <clipPath id="bi-adi"><rect x={150} y={40} width={300} height={330} /></clipPath>
      <clipPath id="bi-ladder"><rect x={CX - 75} y={CY - 112} width={150} height={240} /></clipPath>
      <g clipPath="url(#bi-adi)">
        <g transform={`translate(${CX} ${CY}) rotate(${-bank}) translate(0 ${nose * PX})`}>
          <rect x={-600} y={-900} width={1200} height={900} fill={SKY} />
          <rect x={-600} y={0} width={1200} height={900} fill={EARTH} />
          <path d="M-600 0H600" stroke={W} strokeWidth={2.5} />
        </g>
        <g clipPath="url(#bi-ladder)">
          <g transform={`translate(${CX} ${CY}) rotate(${-bank}) translate(0 ${nose * PX})`}>{LADDER}</g>
        </g>
        <g transform={`translate(${CX} ${CY})`}>
          {ROLL_SCALE}
          {/* The roll pointer, and the slip/skid trapezoid under it (always centred here). */}
          <g transform={`rotate(${-bank})`}>
            <path d={`M0 ${-ROLL_R + 1}l-9 16h18Z`} fill={W} />
            <path d={`M-9 ${-ROLL_R + 20}h18l2 5h-22Z`} fill={W} />
          </g>
          <path d="M0 0L-96 27H-50ZM0 0L96 27H50Z" fill="#111" stroke={W} strokeWidth={2} strokeLinejoin="round" />
          <path d="M-128 -3h26v6h-26ZM102 -3h26v6h-26Z" fill="#111" stroke="#f3d51c" strokeWidth={1.5} />
        </g>
      </g>
    </g>
  );
}

// The airspeed tape: 80 knots high, a line every 5, a number every 20.
// Within this much above the impending stall speed the readout is yellow; at or below it, red.
const NEAR_STALL = 5;

function Airspeed({ ias, accel, bug, iss }) {
  const PXK = 3.4;
  const y = (k) => CY - (k - ias) * PXK;
  const ks = [];
  for (let k = Math.ceil((ias - 42) / 5) * 5; k <= ias + 42; k += 5) ks.push(k);
  const trend = accel * 10;
  return (
    <g>
      <clipPath id="bi-ias"><rect x={40} y={CY - 136} width={105} height={272} /></clipPath>
      <rect x={40} y={CY - 136} width={62} height={272} fill={NAVY} />
      <g clipPath="url(#bi-ias)">
        {ks.map((k) => (
          <g key={k}>
            <path d={`M${k % 10 ? 94 : 88} ${y(k)}H102`} stroke={W} strokeWidth={2} />
            {k % 20 === 0 && <text x={84} y={y(k)} className="bi-pfd-m" textAnchor="end" dominantBaseline="central">{k}</text>}
          </g>
        ))}
        {/* The low speed cue: a red and black checkerboard column from the foot of the tape up to
            the impending stall speed. */}
        {y(iss) < CY + 136 && (
          <g>
            <rect x={94} y={y(iss)} width={8} height={CY + 136 - y(iss)} fill="#000" />
            {Array.from({ length: Math.ceil((CY + 136 - y(iss)) / 4) }, (_, i) => (
              <rect key={i} x={i % 2 ? 98 : 94} y={y(iss) + i * 4} width={4} height={4} fill={RED} />
            ))}
          </g>
        )}
        {/* The high speed cue: the same column from the maximum operating speed up. */}
        {y(VMO) > CY - 136 && (
          <g>
            <rect x={94} y={CY - 136} width={8} height={y(VMO) - CY + 136} fill="#000" />
            {Array.from({ length: Math.ceil((y(VMO) - CY + 136) / 4) }, (_, i) => (
              <rect key={i} x={i % 2 ? 98 : 94} y={y(VMO) - (i + 1) * 4} width={4} height={4} fill={RED} />
            ))}
          </g>
        )}
        <path d={`M102 ${CY - 136}V${CY + 136}`} stroke={W} strokeWidth={2} />
        {Math.abs(trend) >= 1 && <path d={`M108 ${CY}V${CY - trend * PXK}M102 ${CY - trend * PXK}h12`} stroke={MAGENTA} strokeWidth={3.5} fill="none" />}
      </g>
      <path d={`M104 ${Math.max(CY - 136, Math.min(CY + 136, y(bug)))}l13 -9h18v18h-18Z`} fill="none" stroke={CYAN} strokeWidth={2.5} />
      <path d={`M44 ${CY - 151}l12 -8h14v16h-14Z`} fill="none" stroke={CYAN} strokeWidth={2} />
      <text x={78} y={CY - 145} className="bi-pfd-m" fill={CYAN}>{bug}</text>
      <path d={`M34 ${CY - 18}H90V${CY - 8}L101 ${CY}L90 ${CY + 8}V${CY + 18}H34Z`} fill="#222" stroke={W} strokeWidth={2} />
      <text x={86} y={CY + 1} className="bi-pfd-l" textAnchor="end" dominantBaseline="central" fill={ias <= iss || ias > VMO ? RED : ias <= iss + NEAR_STALL ? YELLOW : W}>{Math.round(ias)}</text>
    </g>
  );
}

// An altitude as the aircraft writes it: the thousands large, the rest small.
const feet = (f) => (
  <>
    {f >= 1000 && <tspan className="bi-pfd-l">{Math.floor(f / 1000)}</tspan>}
    <tspan className="bi-pfd-m">{f >= 1000 ? String(f % 1000).padStart(3, '0') : f}</tspan>
  </>
);

// The altitude tape (NATOPS Figure 20.3-5): a mark and a number every 100 feet and nothing between,
// the readout's last two digits on a drum, the preselect bug right of the numbers.
function Altitude({ alt, bug }) {
  const PXF = 0.58;
  const DRUM = 18 / 20; // px a foot
  const y = (f) => CY - (f - alt) * PXF;
  const fs = [];
  for (let f = Math.max(0, Math.ceil((alt - 260) / 100) * 100); f <= alt + 260; f += 100) fs.push(f);
  const near = Math.max(0, Math.round(alt / 20) * 20);
  const by = Math.max(CY - 136, Math.min(CY + 136, y(bug)));
  return (
    <g>
      <clipPath id="bi-alt"><rect x={452} y={CY - 136} width={84} height={272} /></clipPath>
      <clipPath id="bi-drum"><rect x={453} y={CY - 25} width={64} height={50} /></clipPath>
      <rect x={452} y={CY - 136} width={84} height={272} fill={NAVY} />
      <g clipPath="url(#bi-alt)">
        {fs.map((f) => (
          <g key={f}>
            <path d={`M515 ${y(f)}H530`} stroke={W} strokeWidth={2} />
            <text x={512} y={y(f) + 6} textAnchor="end">{feet(f % 1000 || f)}</text>
          </g>
        ))}
      </g>
      <path d={`M452 ${CY - 26}H517V${CY - 8}L527 ${CY}L517 ${CY + 8}V${CY + 26}H452Z`} fill="#222" stroke={W} strokeWidth={2} />
      <g clipPath="url(#bi-drum)">
        {[-40, -20, 0, 20, 40].filter((d) => near + d >= 0).map((d) => (
          <text key={near + d} x={513} y={CY - (near + d - alt) * DRUM + 6} className="bi-pfd-m" textAnchor="end">{String((near + d) % 100).padStart(2, '0')}</text>
        ))}
      </g>
      <text x={493} y={CY + 6} textAnchor="end">
        {near >= 1000 && <tspan className="bi-pfd-l">{Math.floor(near / 1000)}</tspan>}
        <tspan className="bi-pfd-m">{Math.floor((near % 1000) / 100)}</tspan>
      </text>
      {near < 10000 && <path d={`M455 ${CY + 7}l5 -14M459 ${CY + 7}l5 -14M463 ${CY + 7}l5 -14`} stroke={GREEN} strokeWidth={2} />}
      <g clipPath="url(#bi-alt)">
        <path d={`M516 ${by - 24}H533V${by - 13}L524 ${by}L533 ${by + 13}V${by + 24}H516`} fill="none" stroke={CYAN} strokeWidth={2.5} />
      </g>
      <text x={522} y={CY - 145} textAnchor="end" fill={CYAN}>{feet(bug)}</text>
      <text x={533} y={366} className="bi-pfd-m" textAnchor="end" fill={CYAN}>29.92IN</text>
    </g>
  );
}

// The VSI: its needle turns about a point off the screen to the right, and every mark is drawn
// toward that point, so the needle lies along them. Angles measured off the poster's.
const VS_PIVOT = 680;
const VS_AT = [[0, 0], [500, 13.2], [1000, 26.8], [2000, 38.4], [4000, 46.3]];
const vsAngle = (v) => {
  const a = Math.min(4000, Math.abs(v));
  const i = Math.max(1, VS_AT.findIndex(([f]) => a <= f));
  const [f0, d0] = VS_AT[i - 1];
  const [f1, d1] = VS_AT[i];
  return Math.sign(v) * (d0 + ((a - f0) / (f1 - f0)) * (d1 - d0));
};
// The stretch of the line through the pivot between two x's.
const vsLine = (v, x0, x1) => {
  const m = Math.tan(vsAngle(v) * RAD);
  return `M${x0} ${CY - (VS_PIVOT - x0) * m}L${x1} ${CY - (VS_PIVOT - x1) * m}`;
};
const vsY = (v, x) => CY - (VS_PIVOT - x) * Math.tan(vsAngle(v) * RAD);
const VS_SCALE = [1, -1].flatMap((k) => [[500, 556, 568], [1000, 558, 576], [2000, 560, 577], [4000, 561, 578]].map(([f, x0, x1]) => (
  <g key={f * k}>
    <path d={vsLine(f * k, x0, x1)} stroke={W} strokeWidth={2} />
    {f !== 500 && <text x={546} y={vsY(f * k, x0)} className="bi-pfd-s" dominantBaseline="central">{f / 1000}</text>}
  </g>
)));
function Vsi({ vs }) {
  const shown = Math.round(Math.abs(vs) / 100) * 100;
  return (
    <g>
      <clipPath id="bi-vsi"><rect x={543} y={CY - 150} width={46} height={300} /></clipPath>
      <rect x={543} y={CY - 150} width={46} height={300} fill={NAVY} />
      {VS_SCALE}
      <path d={`M545 ${CY}H576`} stroke={W} strokeWidth={4} />
      <path d={vsLine(vs, 556, 600)} clipPath="url(#bi-vsi)" stroke={GREEN} strokeWidth={4} />
      {shown > 0 && <text x={589} y={372} className="bi-pfd-m" textAnchor="end" fill={GREEN}>{shown}</text>}
    </g>
  );
}

// The HSI.
const HY = 552;
const R = 148;
const ROSE = (() => {
  const out = [];
  const NAMES = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  for (let d = 0; d < 360; d += 5) out.push(<path key={d} d={seg(d, R, R - (d % 10 ? 9 : 16))} stroke={W} strokeWidth={2} />);
  for (let d = 0; d < 360; d += 30) {
    out.push(<text key={`n${d}`} y={-R + 30} transform={`rotate(${d})`} className="bi-pfd-l" textAnchor="middle" dominantBaseline="central">{NAMES[d] || d / 10}</text>);
  }
  return out;
})();
const FIXED = (
  <g fill="none" stroke={W} strokeWidth={2}>
    {[45, 135, 225, 315].map((d) => <path key={d} d={`M0 ${-R - 4}l-7 -12h14Z`} transform={`rotate(${d})`} />)}
    <path d={[90, 180, 270].map((d) => seg(d, R + 3, R + 16)).join('')} />
  </g>
);

const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

// The course pointer with no valid source: its head and its tail.
const COURSE = `M0 ${-R + 4}l10 26h-20ZM0 ${-R + 30}V-76M0 76V${R - 4}`;

export default function Pfd({ s, et, hdgBug, course, iasBug, altBug }) {
  const hdg = fmt3(s.hdg);
  return (
    <svg viewBox="0 0 600 750" className="bi-pfd" role="img" aria-label={`PFD: ${Math.round(s.ias)} knots, ${Math.round(s.alt / 10) * 10} feet, heading ${hdg}`}>
      <rect width={600} height={750} rx={14} fill="#000" />
      <rect x={150} y={12} width={300} height={30} fill={NAVY} />
      <Adi nose={s.nose} bank={s.bank} />
      <Airspeed ias={s.ias} accel={s.accel} bug={iasBug} iss={issOf(s)} />
      <Altitude alt={s.alt} bug={altBug} />
      <Vsi vs={s.vsi} />
      <g transform={`translate(300 ${HY})`}>
        {FIXED}
        <g transform={`rotate(${-s.hdg})`}>
          {ROSE}
          <path d={COURSE} transform={`rotate(${course})`} fill="none" stroke={GREEN} strokeWidth={3} />
          <path d={`M-12 ${-R - 1}v-11h6l6 7l6 -7h6v11Z`} transform={`rotate(${hdgBug})`} fill={CYAN} />
        </g>
        {/* The drift angle pointer: no wind, so always under the lubber line. */}
        <circle cy={-R + 8} r={6} fill="none" stroke={GREEN} strokeWidth={2} />
        <path d="M0 -22V20M-22 4L0 -6L22 4M-9 18L0 13L9 18" stroke={W} strokeWidth={3} fill="none" />
      </g>
      <path d={`M268 371H332V396H310L300 ${HY - R - 1}L290 396H268Z`} fill="#000" stroke={W} strokeWidth={2} />
      <text x={300} y={384} className="bi-pfd-l" textAnchor="middle" dominantBaseline="central">{hdg}</text>
      {/* The keys' legends and the bottom line, laid out as on the poster. */}
      <text x={586} y={516} className="bi-pfd-m" textAnchor="end" fill={CYAN}>FORMAT &gt;</text>
      <text x={572} y={590} className="bi-pfd-m" textAnchor="end">RDR</text>
      <text x={586} y={656} className="bi-pfd-m" textAnchor="end">TFC &gt;</text>
      <text x={456} y={695} className="bi-pfd-m">SAT</text>
      <text x={556} y={695} className="bi-pfd-m" textAnchor="end">9°C</text>
      <text x={456} y={714} className="bi-pfd-m">ISA +</text>
      <text x={556} y={714} className="bi-pfd-m" textAnchor="end">10°C</text>
      <rect x={14} y={424} width={64} height={26} fill="none" stroke={RED} strokeWidth={2} />
      <text x={46} y={438} className="bi-pfd-m" textAnchor="middle" dominantBaseline="central" fill={RED}>VOR1</text>
      <text x={14} y={470} className="bi-pfd-s" fill={GREEN}>{`CRS ${fmt3(course)}`}</text>
      <text x={8} y={586} className="bi-pfd-m"><tspan fill={CYAN}>&lt; </tspan>PRESET</text>
      <rect x={20} y={593} width={56} height={22} fill="none" stroke={CYAN} strokeWidth={1.5} />
      <text x={48} y={610} className="bi-pfd-m" textAnchor="middle" fill={CYAN}>FMS</text>
      <text x={8} y={719} className="bi-pfd-m" fill={CYAN}>&lt; ET</text>
      {et != null && <text x={70} y={719} className="bi-pfd-m">{clock(et)}</text>}
      <text x={12} y={740} className="bi-pfd-m">COM1 <tspan fill={GREEN}>140.32</tspan></text>
      <text x={150} y={740} className="bi-pfd-m">ATC 1 1200</text>
      <text x={270} y={740} className="bi-pfd-m">{`UTC ${new Date().toISOString().slice(11, 16)}`}</text>
      <text x={386} y={740} className="bi-pfd-m">RAT</text>
      <text x={488} y={740} className="bi-pfd-m" textAnchor="end">12°C</text>
    </svg>
  );
}
