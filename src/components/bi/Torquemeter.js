import React from 'react';

// A T-44C torquemeter, after the cockpit poster: 0 to 2000 ft-lbs, the green arc from 400 to
// 1315, the red mark at 1315 (2200 rpm) and the red dashes at 1520 (1900 rpm).
const RAD = Math.PI / 180;
// 0 sits at 8 o'clock and 2000 a little below 4 o'clock.
const angle = (t) => -115 + (Math.min(2000, Math.max(0, t)) / 2000) * 225;
const at = (t, r) => [100 + r * Math.sin(angle(t) * RAD), 92 - r * Math.cos(angle(t) * RAD)];
const tick = (t, r1, r2) => { const [a, b] = at(t, r1); const [c, d] = at(t, r2); return `M${a} ${b}L${c} ${d}`; };
const arc = (t1, t2, r) => { const [a, b] = at(t1, r); const [c, d] = at(t2, r); return `M${a} ${b}A${r} ${r} 0 ${angle(t2) - angle(t1) > 180 ? 1 : 0} 1 ${c} ${d}`; };

const FACE = (
  <>
    <circle cx={100} cy={100} r={98} fill="#17191b" />
    <circle cx={100} cy={100} r={92} fill="#3b3e42" />
    <path d={arc(400, 1315, 63)} fill="none" stroke="#4fd07a" strokeWidth={8} />
    <path d={Array.from({ length: 21 }, (_, i) => tick(i * 100, i % 2 ? 60 : 57, 68)).join('')} stroke="#fff" strokeWidth={2} />
    <path d={tick(1315, 56, 74)} stroke="#f01414" strokeWidth={6} />
    <path d={tick(1520, 56, 74)} stroke="#f01414" strokeWidth={5} strokeDasharray="4 3" />
    {Array.from({ length: 11 }, (_, i) => {
      const [x, y] = at(i * 200, 80);
      return <text key={i} x={x} y={y} className="bi-trq-n" textAnchor="middle" dominantBaseline="central">{i * 2}</text>;
    })}
    <text x={100} y={131} className="bi-trq-s" textAnchor="middle">LB-FT X 100</text>
    <rect x={62} y={137} width={76} height={25} rx={2} fill="#0d0f0f" />
    <text x={100} y={180} className="bi-trq-n" textAnchor="middle">TRQ</text>
  </>
);

export default function Torquemeter({ value, label }) {
  const v = Math.round(value / 10) * 10;
  return (
    <svg viewBox="0 0 200 200" className="bi-trq" role="img" aria-label={`${label} torque ${v} foot-pounds`}>
      {FACE}
      <text x={133} y={157} className="bi-trq-d" textAnchor="end">{v}</text>
      <path d="M-5 -14L0 -56L5 -14Z" fill="#fff" transform={`translate(100 92) rotate(${angle(value)})`} />
      <circle cx={100} cy={92} r={20} fill="#2c2f32" />
    </svg>
  );
}
