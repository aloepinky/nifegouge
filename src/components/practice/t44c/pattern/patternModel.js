// The T-44C VFR landing pattern, flown by a model on a 5,000 ft runway (Cabaniss 13, left
// traffic, no wind), with the calls and the FTI's procedures at their places. Pure: no JSX.
//
// A racetrack (the user, 2026-11-19): two half circles a mile across (ME FTI §106 p. 1-31,
// "approximately one mile abeam"), joined by the downwind and the runway centerline. The
// crosswind turn begins about 1,000 ft past the departure end at exactly 500 ft, levelling
// there if the climb gets to 500 first (p. 1-36); it rolls out on downwind abeam the same
// point. The 180 is abeam the groove: the approach turn begins there and rolls out on
// centerline 1,200 ft from the threshold at 250 ft (p. 1-32). Bank is whatever that radius
// takes at the airspeed, about 23° at 120 KIAS.
//
// A pass is a chain of legs, each with its airspeed and altitude along it; time comes from
// flying each foot at its airspeed. Touchdown to rotate (about 6 s) and rotate to 300 ft
// (about 13 s) are the student's stopwatch times; 120 KIAS comes a few seconds after rotation.
//
// x runs down the runway in the landing direction from the threshold, y to the left of it
// (the pattern side), in feet. Altitudes are AGL.

const KT = 1.68781; // ft/s per knot
const G = 32.174;
const NM = 6076;

export const RUNWAY = { length: 5000, width: 150 };
// The fields, in the order the menu lists them: Navy Corpus and the seven fields of the TW-4 ME
// IFG's OLF list (pp. 19-30), then Cameron County (Port Isabel). `tower` is the station a
// towered field's calls go to; a field without one takes self-announced CTAF calls (AIM §4-1-9),
// `said` the name it goes by on the radio (McCampbell-Porter is Ingleside). `pa` and `ba` are the
// pattern and break altitudes, AGL: 800 and 1,000 ft (ME FTI p. 1-29 and App. E: uncontrolled
// fields entered at 1,000 ft, 800 after entering the downwind; McCampbell-Porter's 800/1,000 ft
// MSL at 18 ft elevation, IFG p. 23). Victoria flies its turboprop pattern of 1,100 ft AGL (IFG
// p. 26); there and at Corpus Christi Intl the break is at 1,500 ft AGL (the user), where the AIM
// enters turbine-powered aircraft into the pattern (§4-3-3: not less than 1,500 ft AGL).
export const FIELDS = [
  { id: 'kngw', name: 'Cabaniss', ident: 'KNGW', tower: 'Cabaniss Tower', pa: 800, ba: 1000 },
  { id: 'kngp', name: 'Navy Corpus', ident: 'KNGP', tower: 'Navy Corpus Tower', pa: 800, ba: 1000 },
  { id: 'ktfp', name: 'McCampbell-Porter', said: 'Ingleside', ident: 'KTFP', pa: 800, ba: 1000 },
  { id: 'kpkv', name: 'Calhoun County', ident: 'KPKV', pa: 800, ba: 1000 },
  { id: 'kvct', name: 'Victoria', ident: 'KVCT', tower: 'Victoria Tower', pa: 1100, ba: 1500 },
  { id: 'kpsx', name: 'Palacios', ident: 'KPSX', pa: 800, ba: 1000 },
  { id: 'kali', name: 'Alice', ident: 'KALI', pa: 800, ba: 1000 },
  { id: 'kcrp', name: 'Corpus Christi Intl', ident: 'KCRP', tower: 'Corpus Tower', pa: 800, ba: 1500 },
  { id: 'kpil', name: 'Cameron County', ident: 'KPIL', pa: 800, ba: 1000 },
];
const FIELD_BY_ID = Object.fromEntries(FIELDS.map((f) => [f.id, f]));
// Every runway, its traffic direction from the TW-4 course rules (Navy Corpus Ch. 1 §c(1),
// Cabaniss Ch. 3 §(b)), the IFG's airfield pages (Calhoun County 14 left, 32 right; Victoria
// 31 right; Palacios and Alice all left; McCampbell-Porter left) and, where those say nothing,
// the FAA's airport data (Corpus Christi 13 right, 31 left, 18 left, 36 right; Victoria 13 and
// 18/36 left; Cameron County all left). Ends from OpenStreetMap (Cabaniss 13/31, Navy Corpus
// 13L/31R) and OurAirports (the rest). Cabaniss and Navy Corpus runways are drawn 5,000 ft but
// 13R/31L at 8,000; the others at their published lengths. Closed runways are left out, and so
// is any runway short of the IFG's runway limits for a touch and go, 4,490 by 75 ft (p. 57; so
// not Calhoun County's turf 5/23 or Cameron County's 17/35); the same 4,490 by 75 ft serves a
// single-engine touch and go, so the Cases fly everywhere. The SSE full stop needs 4,900 by 100
// ft (`sseFullStop`). McCampbell-Porter's runway is the IFG's 13/31 (the FAA now
// numbers it 14/32).
const STRIPS = [
  // field, two runway numbers, their traffic, their ends, length and width
  ['kngw', ['13', '31'], ['left', 'right'], [[27.70632, -97.44268], [27.69676, -97.43199]], 5000, 150],
  ['kngw', ['18', '36'], ['left', 'right'], [[27.7106, -97.4403], [27.6972, -97.44]], 5000, 150],
  ['kngp', ['13L', '31R'], ['left', 'right'], [[27.695234, -97.2921179], [27.6856223, -97.2813226]], 5000, 220],
  ['kngp', ['13R', '31L'], ['right', 'left'], [[27.7007008, -97.3015976], [27.6851997, -97.2841034]], 8000, 200],
  ['kngp', ['18', '36'], ['right', 'left'], [[27.6992, -97.2885], [27.6855, -97.2885]], 5000, 200],
  ['kngp', ['4', '22'], ['left', 'right'], [[27.6900997, -97.2974014], [27.6998005, -97.286499]], 5000, 200],
  ['ktfp', ['13', '31'], ['left', 'left'], [[27.91830063, -97.21649933], [27.90780067, -97.20649719]], 5000, 75],
  ['kpkv', ['14', '32'], ['left', 'right'], [[28.6595993, -96.6858978], [28.6483994, -96.6768036]], 5000, 75],
  ['kvct', ['13', '31'], ['left', 'right'], [[28.8638, -96.934097], [28.846901, -96.913101]], 9110, 150],
  ['kvct', ['18', '36'], ['left', 'left'], [[28.8589, -96.909798], [28.845501, -96.909698]], 4910, 75],
  ['kpsx', ['8', '26'], ['left', 'left'], [[28.7304001, -96.2621002], [28.7303009, -96.2464981]], 5000, 150],
  ['kpsx', ['13', '31'], ['left', 'left'], [[28.7306995, -96.2573013], [28.7210007, -96.2463989]], 5000, 150],
  ['kpsx', ['18', '36'], ['left', 'left'], [[28.7332, -96.246696], [28.7194, -96.246803]], 5000, 75],
  ['kali', ['13', '31'], ['left', 'left'], [[27.7453003, -98.0338974], [27.7338009, -98.0206985]], 6000, 100],
  ['kali', ['17', '35'], ['left', 'left'], [[27.7451, -98.0268021], [27.7327995, -98.0267029]], 4490, 100],
  ['kcrp', ['13', '31'], ['right', 'left'], [[27.77700043, -97.51339722], [27.7621994, -97.49720001]], 7510, 150],
  ['kcrp', ['18', '36'], ['left', 'right'], [[27.7796001, -97.4962997], [27.7628994, -97.4960022]], 6080, 150],
  ['kpil', ['13', '31'], ['left', 'left'], [[26.17300034, -97.34989929], [26.15749931, -97.33260345]], 8000, 200],
  ['kpil', ['3', '21'], ['left', 'left'], [[26.16200066, -97.35500336], [26.17329979, -97.34629822]], 5000, 150],
  ['kpil', ['8', '26'], ['left', 'left'], [[26.16360092, -97.35410309], [26.16360092, -97.33789825]], 5320, 150],
  ['kpil', ['17', '35'], ['left', 'left'], [[26.17539978, -97.34899902], [26.16390038, -97.34889984]], 4200, 75],
];
// TW-4 ME IFG p. 57, Runway Length/Width Requirement, dry and day.
export const RUNWAY_LIMITS = { touchAndGo: { length: 4490, width: 75 }, sseFullStop: { length: 4900, width: 100 } };
const meets = (length, width, lim) => length >= lim.length && width >= lim.width;
export const RUNWAYS = STRIPS.filter((x) => meets(x[4], x[5], RUNWAY_LIMITS.touchAndGo)).flatMap(([fieldId, nums, sides, ends, length, width]) => [0, 1].map((i) => {
  const f = FIELD_BY_ID[fieldId];
  return {
    id: `${fieldId}-${nums[i]}`, field: fieldId, name: f.name, said: f.said || f.name, tower: f.tower || null, pa: f.pa, ba: f.ba,
    number: nums[i], reciprocal: nums[1 - i], side: sides[i],
    label: `${f.name} ${nums[i]}`, length, width, sseFullStop: meets(length, width, RUNWAY_LIMITS.sseFullStop), heading: parseInt(nums[i], 10) * 10,
    ends: i ? [ends[1], ends[0]] : ends,
  };
}));
// Feet as said: 1,100 ft.
export const feet = (n) => `${n.toLocaleString('en-US')} ft`;
const RUNWAY_BY_ID = Object.fromEntries(RUNWAYS.map((r) => [r.id, r]));
export const DEFAULT_RUNWAY = 'kngw-13';
export const CALL_SIGN = 'MNTNA 12';
export const ABEAM = NM;
const R = NM / 2; // both turns
// At 1000 ft-lbs, 120 KIAS, gear down, approach flaps: the BI pattern model's figure (bi/biModel.js:
// 650 holds it level, and each ft-lb a side over that climbs 1/0.457 ft/min), the user preferring it
// to the 1400 first used (2026-12-09).
const CLIMB_FPM = 770;
const TOUCHDOWN_X = 500;
const turnX = (length) => length + 1000; // the crosswind turn, 1,000 ft past the departure end
const TURN_X = turnX(RUNWAY.length);
const GROOVE_X = -1200; // the groove, and abeam it the 180
const WAVEOFF_OPEN = 375; // ft AGL on the approach, where the wave-off button comes on
const WAVEOFF_X = GROOVE_X + (50 / 250) * (TOUCHDOWN_X - GROOVE_X); // 200 ft on the SSE final

export const SCENARIOS = [
  { id: 'break', label: 'Break' },
  { id: 'approach', label: 'Approach flap' },
  { id: 'noflap', label: 'No flap' },
  { id: 'full', label: 'Full flap' },
  { id: 'sse', label: 'Single engine (SSE)' },
  { id: 'ssefs', label: 'SSE full stop' },
  { id: 'case1', label: 'Case 1. Takeoff to crosswind' },
  { id: 'case2', label: 'Case 2. Crosswind turn' },
  { id: 'case3', label: 'Case 3. Downwind, before midfield' },
  { id: 'case3b', label: 'Case 3. Downwind, past midfield' },
  { id: 'case4', label: 'Case 4. Approach turn' },
  { id: 'case5', label: 'Case 5. After the 90' },
];

const FTI = (pages) => ({ work: 'ME FTI', loc: '§106 — Pattern Work', pages });
const APPB = (pages) => ({ work: 'ME FTI', loc: 'App. B — Typical Briefs and Voice Procedures', pages });
const APPF = (loc, pages) => ({ work: 'ME FTI', loc: `App. F — ${loc}`, pages });
const NATOPS_SEWO = { work: 'T-44C NATOPS', loc: 'Single-Engine Waveoff/Missed Approach' };
const NATOPS_WO = { work: 'T-44C NATOPS', loc: 'Ch. 7 — Waveoff/Missed Approach', pages: 'p. 7.18-1' };
const RIW = { work: 'R&I Whiskey', loc: 'Read and Initial Whiskey' };
// Gear and flaps are called before they move (NATOPS §22.4.5), "Landing gear up" by both pilots
// (ME FTI p. 1-11).
const NATOPS_ALT = { work: 'T-44C NATOPS', loc: 'Ch. 15 — Alternate Prop Feathering', pages: 'p. 15.14-2' };
const NATOPS_SHUTDOWN = { work: 'T-44C NATOPS', loc: 'Ch. 15 — Emergency Shutdown Checklist', pages: 'p. 15.2-1' };
const GEAR_UP = { work: 'ME FTI', loc: '§103 — Departure and Arrival Transitions', pages: 'p. 1-11' };
const CONFIG = { work: 'T-44C NATOPS', loc: 'Ch. 22 — Configuration Change', pages: 'p. 22.4-2' };
const CALLOUTS = { work: 'T-44C NATOPS', loc: 'Figure 22.4-4 — General Callouts', pages: 'p. 22.4-9' };
const SELF_ANNOUNCE = { work: 'AIM', loc: '§4-1-9 — Traffic Advisory Practices at Airports Without Operating Control Towers' };

// Piecewise-linear over a fraction: [[fraction, value], ...].
function lerp(points, u) {
  if (u <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    const [u1, v1] = points[i];
    const [u0, v0] = points[i - 1];
    if (u <= u1) return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0 || 1);
  }
  return points[points.length - 1][1];
}
const flat = (v) => [[0, v], [1, v]];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---- The legs of each pass.

const UP2_FROM = TOUCHDOWN_X + 870 + 2480; // where 300 ft comes
// Case 1's height at the crosswind turn: 420 ft at the usual place, climbing on as it is held.
const up2Top = (caseN, xwAt, opts) => Math.min(700, 300 + (120 * ((opts.upwindX || xwAt) - UP2_FROM)) / (xwAt - UP2_FROM));

// The single-engine patterns: the SSE pattern and the SSE full stop fly the whole pass on one
// engine, a Case from its failure on.
const SSE_IDS = ['sse', 'ssefs'];
export const singleEngine = (id) => SSE_IDS.includes(id) || /^case/.test(id);
// Where the SSE pattern and the SSE full stop begin when no wave-off of the student's leads into
// them: the practice SSE wave-off's lowest point, 200 ft on the last final (NATOPS §12.1.1).
const SSE_START = { x: WAVEOFF_X, alt: 200, kias: 110, flaps: 'Approach', single: true };
// How much of the approach turn is left at a heading `psi` (0 on final or off the runway).
const turnLeft = (psi = 0) => {
  const r = (((2 * Math.PI - (psi % (2 * Math.PI))) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return r > Math.PI ? 0 : r;
};

// `opts.upwindX`: Case 1 holds its crosswind turn there, the prop not yet feathered (ME FTI
// p. 1-38); `opts.dwExt`: the 180 delayed that many feet down the downwind, to finish the
// Landing Checklist (p. 1-36), the approach turn rolling out short of the groove; `opts.from`:
// the pass begins with a wave-off there (`{ x, alt, kias, single }`), not a touch and go.
function legs(id, length, opts = {}, pa = 800) {
  const xwAt = turnX(length);
  const ext = opts.dwExt || 0;
  const sse = SSE_IDS.includes(id);
  const caseN = id.startsWith('case') ? parseInt(id.slice(4), 10) : 0;
  const out = [];
  const L = (leg) => out.push(leg);
  const from = opts.from || (sse ? SSE_START : null);

  if (from) {
    // A wave-off: the descent stopped, then climbing over the runway to 500 ft and level there to
    // the crosswind turn at 120 KIAS. On one engine the climb is at 110 (the user: 102 and 110
    // are climb speeds; level is 120, power as required), on two at 120. Waved off in the
    // approach turn, it finishes the turn onto the runway heading as it climbs.
    const one = from.single;
    const phase = one ? 'SSE wave-off' : 'Wave-off';
    const climbK = one ? 110 : 120;
    const rate = one ? 150 / 2600 : 200 / 2000; // feet gained per foot flown
    const a = from.alt;
    const dip = Math.min(one ? 8 : 5, a * 0.3);
    const rem = turnLeft(from.psi);
    let alt = a;
    if (rem > 0.01) {
      const len = R * rem;
      const top = Math.min(500, a + len * rate);
      L({ id: 'waveoffTurn', phase, arc: R, angle: rem, kias: [[0, from.kias], [Math.min(0.5, 600 / len), climbK], [1, climbK]], alt: [[0, a], [Math.min(0.3, 300 / len), a - dip], [1, top]] });
      alt = top;
    }
    const line = one ? 2600 : 2000;
    const top = Math.min(500, alt + line * rate);
    L({
      id: 'waveoff', phase, line,
      kias: rem > 0.01 ? flat(climbK) : [[0, from.kias], [one ? 0.15 : 0.4, climbK], [1, climbK]],
      alt: rem > 0.01 ? [[0, alt], [1, top]] : [[0, a], [0.12, a - dip], [1, top]],
    });
    L({
      id: 'up2', phase: 'Upwind', toX: xwAt,
      kias: one ? [[0, 110], [0.55, 110], [0.85, 120], [1, 120]] : flat(120),
      alt: [[0, top], [one ? 0.55 : 0.4, 500], [1, 500]],
    });
  } else {
    L({ id: 'roll', phase: 'Touch-and-go', line: 870, kias: [[0, 90], [0.35, 82], [1, 91]], alt: flat(0) });
    // Rotate to 300 ft in 13 s, at 120 KIAS within a few seconds of rotating (the user: the
    // airplane gets there fast).
    L({ id: 'climb', phase: 'Upwind', line: 2480, kias: [[0, 91], [0.3, 120], [1, 120]], alt: [[0, 0], [0.08, 0], [1, 300]] });
    L({
      id: 'up2', phase: 'Upwind', toX: caseN === 1 && opts.upwindX ? opts.upwindX : xwAt,
      kias: caseN === 1 ? [[0, 120], [0.3, 104], [1, 110]] : flat(120),
      // 500 ft about 1,700 ft on, then level until the turn. On one engine a slow climb, the
      // same rate however long the upwind is held.
      alt: caseN === 1 ? [[0, 300], [1, up2Top(caseN, xwAt, opts)]] : [[0, 300], [0.8, 500], [1, 500]],
    });
  }
  // Climbing on one engine in the crosswind: 110 KIAS.
  const lost = sse || caseN === 1 || caseN === 2;
  const xwFrom = caseN === 1 ? up2Top(caseN, xwAt, opts) : 500;
  if (caseN === 2) {
    // Roll wings level to analyse, then continue the turn, a little tighter, to a mile abeam,
    // climbing at 110 to 800 ft, then level at 120.
    L({ id: 'xw1', phase: 'Crosswind', arc: R, angle: Math.PI / 4, kias: [[0, 120], [1, 116]], alt: [[0, 500], [1, 560]] });
    L({ id: 'xwLevel', phase: 'Crosswind', line: 1100, kias: [[0, 116], [1, 110]], alt: [[0, 560], [1, 590]] });
    L({ id: 'xw1b', phase: 'Crosswind', arcToY: ABEAM, kias: [[0, 110], [0.6, 110], [1, 120]], alt: [[0, 590], [0.6, pa], [1, pa]] });
  } else {
    // Two engines: 1000 ft-lbs climbs a steady 770 ft/min (CLIMB_FPM; NATOPS has no
    // gear-down, approach-flap climb chart), level at 800 ft well before the downwind. One
    // engine climbs slower.
    const level = Math.min(0.95, ((pa - xwFrom) / CLIMB_FPM) * 60 * 120 * KT / (R * Math.PI));
    // On one engine: 110 climbing, then level at 800 and back to 120.
    const xwKias = sse ? [[0, 120], [0.08, 110], [0.7, 110], [0.95, 120], [1, 120]] : lost ? [[0, 110], [0.7, 110], [0.95, 120], [1, 120]] : flat(120);
    L({ id: 'xw1', phase: 'Crosswind', arc: R, angle: Math.PI, kias: xwKias, alt: lost ? [[0, xwFrom], [0.7, pa], [1, pa]] : [[0, xwFrom], [level, pa], [1, pa]] });
  }
  L({ id: 'dw', phase: 'Downwind', toX: GROOVE_X - ext, kias: flat(120), alt: flat(pa) });
  // The approach turn: the 90 at 500 ft and 110 KIAS, the groove at 250 ft. On one engine 110
  // minimum to the threshold; without flaps, final at 110 and the threshold at 105.
  const single = sse || caseN >= 1;
  const finalK = single || id === 'noflap' ? 110 : 105;
  const crossK = single ? 110 : id === 'noflap' ? 105 : 95;
  // Rolled out short of the groove, it descends along the final at the final's slope.
  const rolled = ext ? Math.min(400, 250 + ext * (230 / 1200)) : 250;
  L({ id: 'app', phase: 'Approach turn', arc: R, angle: Math.PI, kias: [[0, 120], [0.5, 110], [1, finalK]], alt: [[0, pa], [0.5, 500], [1, rolled]] });
  if (ext) L({ id: 'final0', phase: 'Final', toX: GROOVE_X, kias: flat(finalK), alt: [[0, rolled], [1, 250]] });
  const toThreshold = (0 - GROOVE_X) / (TOUCHDOWN_X - GROOVE_X);
  // To the touchdown, a touch and go unless the student waves off; only the SSE full stop rolls
  // out (a Case's touch and go stands in for its full stop: the gouge's "simulated full stop").
  // From the groove straight at the intended point of landing, 500 ft past the threshold (the
  // user, 2026-11-24): about 8.4°, over the threshold at about 75 ft; the flare is in the pitch.
  L({ id: 'final', phase: 'Final', toX: TOUCHDOWN_X, kias: [[0, finalK], [toThreshold, crossK], [1, crossK - 5]], alt: [[0, 250], [1, 0]] });
  if (id === 'ssefs') L({ id: 'rollout', phase: 'SSE full stop', line: 2600, kias: [[0, 105], [1, 12]], alt: flat(0) });
  return out;
}

// Fly the legs: a sample every few feet with its time, place, track and figures.
function fly(spec, x0, y0 = 0, psi0 = 0) {
  const step = 6;
  const pts = [];
  let x = x0;
  let y = y0;
  let psi = psi0;
  let t = 0;
  const seg = {};
  for (const leg of spec) {
    let len;
    if (leg.spiral !== undefined) {
      // The break: a level left turn to the reciprocal at one bank angle while the speed bleeds
      // off, so the radius shrinks with the square of the speed; the bank is the one that rolls
      // out at the given y (the FTI: adjust AOB to roll out about a mile abeam). Its profiles run
      // over the heading turned.
      const n = 360;
      const dpsi = Math.PI / n;
      const v2 = (f) => (lerp(leg.kias, f) * KT) ** 2;
      let reach = 0;
      for (let i = 0; i < n; i += 1) reach += v2((i + 0.5) / n) * Math.sin(psi + (i + 0.5) * dpsi) * dpsi;
      const k = (leg.spiral - y) / reach;
      seg[leg.id] = { start: Math.max(0, pts.length - 1) };
      for (let i = 0; i <= n; i += 1) {
        const f = i / n;
        if (i > 0) {
          const ds = k * v2((i - 0.5) / n) * dpsi;
          t += ds / (((lerp(leg.kias, f) + lerp(leg.kias, (i - 1) / n)) / 2) * KT);
          const mid = psi + dpsi / 2;
          x += Math.cos(mid) * ds;
          y += Math.sin(mid) * ds;
          psi += dpsi;
        }
        if (i === 0 && pts.length) continue;
        pts.push({ t, x, y, psi, kias: lerp(leg.kias, f), alt: lerp(leg.alt, f), leg: leg.id, phase: leg.phase, f, r: k * v2(f) });
      }
      seg[leg.id].end = pts.length - 1;
      continue;
    }
    if (leg.arcToY !== undefined) {
      // A left turn on to the downwind heading, its radius set so it rolls out at that y.
      leg.angle = Math.PI - psi;
      leg.arc = (leg.arcToY - y) / (1 + Math.cos(psi));
    }
    if (leg.line) len = leg.line;
    else if (leg.arc) len = leg.arc * leg.angle;
    else if (leg.toX !== undefined) len = Math.abs(leg.toX - x);
    else len = Math.abs(leg.toY - y);
    const n = Math.max(1, Math.round(len / step));
    const ds = len / n;
    seg[leg.id] = { start: Math.max(0, pts.length - 1) };
    for (let i = 0; i <= n; i += 1) {
      const f = i / n;
      const kias = lerp(leg.kias, f);
      if (i > 0) {
        const vPrev = lerp(leg.kias, (i - 1) / n);
        t += ds / (((kias + vPrev) / 2) * KT);
        if (leg.arc) {
          const dpsi = ds / leg.arc;
          const mid = psi + dpsi / 2;
          x += Math.cos(mid) * ds;
          y += Math.sin(mid) * ds;
          psi += dpsi;
        } else {
          x += Math.cos(psi) * ds;
          y += Math.sin(psi) * ds;
        }
      }
      if (i === 0 && pts.length) continue; // the joint is the last leg's end
      pts.push({ t, x, y, psi, kias, alt: lerp(leg.alt, f), leg: leg.id, phase: leg.phase, f, r: leg.arc || 0 });
    }
    seg[leg.id].end = pts.length - 1;
  }
  // Bank for each turn's radius at its speed, eased in and out over two seconds.
  const raw = pts.map((p) => (p.r ? (Math.atan(((p.kias * KT) ** 2) / (G * p.r)) * 180) / Math.PI : 0));
  let lo = 0;
  let hi = 0;
  let sum = 0;
  pts.forEach((p) => {
    while (hi < pts.length && pts[hi].t <= p.t + 1) { sum += raw[hi]; hi += 1; }
    while (pts[lo].t < p.t - 1) { sum -= raw[lo]; lo += 1; }
    p.aob = sum / (hi - lo);
  });
  return { pts, seg, duration: t };
}

// Pitch: the flight path angle plus an angle of attack. The attack angle is 2° at 150 KIAS
// clean, from the user's BI pattern gouge (straight and level at 650 ft-lbs +2°, climbing 500
// ft/min +3°, descending 800 ft/min -1°: each about 2° above the flight path), growing as the
// square of the slowing and with bank. The flaps' share is an estimate (no source gives it):
// 1° less with approach flaps, 2° with full. It puts the takeoff-power climb's 1400 ft/min at
// about 9° nose up, inside the FTI's 7-10° (p. 1-35), and the crosswind's 770, in its 23° bank, at about 7°.
const FLARE_PITCH = 7;
const FLARE_FROM = 60;
function pitchOf({ leg, f, alt, kias, vsi, aob, flaps }) {
  // Touchdown in a takeoff attitude, 7° nose up (the user), then the nose lowered to the runway.
  if (leg === 'roll' || leg === 'rollout') return Math.max(0, 1 - f / 0.2) * FLARE_PITCH;
  if (leg === 'climb' && alt <= 0) return Math.min(1, f / 0.08) * 7; // rotating
  const v = kias * KT;
  const gamma = (Math.atan2(vsi / 60, v) * 180) / Math.PI;
  const flapsOff = flaps === 'Down' ? 2 : flaps === 'Approach' ? 1 : 0;
  const alpha = 2 * (150 / kias) ** 2 / Math.cos((aob * Math.PI) / 180) - flapsOff;
  const pitch = gamma + alpha;
  // The flare: from 60 ft the nose comes up to the takeoff attitude by touchdown.
  if (leg === 'final' && alt < FLARE_FROM) {
    const k = 1 - alt / FLARE_FROM;
    return pitch + (FLARE_PITCH - pitch) * k;
  }
  return pitch;
}

function find(pts, t) {
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].t <= t) lo = m; else hi = m; }
  const a = pts[lo];
  const b = pts[hi];
  return [a, b, b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0];
}

// Where the aircraft is and how it is set up at a time, from its flown samples and the events
// that change its configuration.
function stateFn(pts, duration, init, events, runway) {
  const turning = runway.side === 'left' ? -1 : 1;
  const changes = events.filter((x) => x.set);
  const configAt = (t) => {
    const c = { ...init };
    for (const x of changes) { if (x.t > t) break; Object.assign(c, x.set); }
    return c;
  };
  const altAt = (t) => { const [a, b, k] = find(pts, t); return a.alt + (b.alt - a.alt) * k; };
  return (time) => {
    const t = Math.max(0, Math.min(duration, time));
    const [a, b, k] = find(pts, t);
    const mix = (p) => a[p] + (b[p] - a[p]) * k;
    const psi = mix('psi');
    const t0 = Math.max(0, t - 0.3);
    const t1 = Math.min(duration, t + 0.3);
    const vsi = t1 > t0 ? ((altAt(t1) - altAt(t0)) / (t1 - t0)) * 60 : 0;
    const config = configAt(t);
    const kias = mix('kias');
    const aob = mix('aob');
    return {
      t, x: mix('x'), y: mix('y'), psi, alt: mix('alt'), kias, aob,
      hdg: ((runway.heading + (turning * psi * 180) / Math.PI) % 360 + 360) % 360,
      vsi,
      pitch: pitchOf({ leg: a.leg, f: a.f, alt: mix('alt'), kias, vsi, aob, flaps: config.flaps }),
      phase: a.phase,
      ...config,
    };
  };
}

// The Landing Checklist as the crew says it (ME FTI App. F), with the gear lowered first when
// it is still up. `called`: the PF has already called for it with the flaps (off a touch and go,
// "Speed checks, flaps approach, Landing Checklist"; the user, 2026-11-20).
function landingChecklist(flapsWord, gearDown, called = false) {
  return [
    ...(called ? [] : [['PF', gearDown ? 'Speed checks, landing gear down, Landing Checklist' : 'Landing Checklist']]),
    ...(gearDown ? [['PM', 'Speed checks, landing gear down', { gear: 'Down' }]] : []),
    ['PM', 'Flaps'], ['PF', flapsWord], ['PM', flapsWord],
    ['PM', 'Landing Gear'], ['PF', 'Down, locked'], ['PM', 'Down, locked'],
    ['PM', 'Lights'], ['PF', 'Set'],
    ['PM', 'Landing Checklist complete'],
  ];
}

// ---- A pass: where the aircraft is, and what is said and done, by time.

// What the Cases' checks turn out to be: the prop feathers or not, and the fire or fuel leak
// question; drawn by the page for each pass, this when none is given.
export const PLAIN = { feather: true, leak: 'none' };
export const drawCase = (rand = Math.random) => {
  const r = rand();
  return { feather: rand() >= 0.25, leak: r < 0.25 ? 'fire' : r < 0.5 ? 'fuel' : 'none' };
};

// A pass is flown, its calls laid on it, and flown again where they need more room: the
// crosswind turn held until the prop is feathered, the 180 delayed for the Landing Checklist.
// `from`: it begins with the student's wave-off there (`waveoffOf`), not a touch and go.
export function buildPass(id, engine = 'left', runwayId = DEFAULT_RUNWAY, draw = PLAIN, from = null) {
  const p = buildOne(id, engine, runwayId, draw, from);
  // A prop that will not feather is worked with the Alternate Prop Feathering Checklist, unless
  // that would hold the crosswind turn, delay the 180 or run the talk past the 90 (the user,
  // 2026-11-20): then the instructor says it feathered, and the pass is flown as if it had.
  if (draw.feather === false && /^case/.test(id) && !from) {
    const q = buildOne(id, engine, runwayId, { ...draw, feather: true }, from);
    const xw = (r) => r.marks.find((m) => m.key === 'crosswind').x;
    if (p.dwExt > q.dwExt || xw(p) > xw(q) + 300 || p.pastThe90 > q.pastThe90 + 0.5) return q;
  }
  return p;
}

function buildOne(id, engine, runwayId, draw, from) {
  let opts = from ? { from } : {};
  let p = passCore(id, engine, runwayId, draw, opts);
  for (let i = 0; i < 4 && p.needs; i += 1) {
    opts = p.needs;
    p = passCore(id, engine, runwayId, draw, opts);
  }
  // The 180 delayed only as far as it must be, a little at a time.
  for (let ext = 400; p.late && ext <= 12000; ext += 400) p = passCore(id, engine, runwayId, draw, { ...opts, dwExt: ext });
  return p;
}

function passCore(id, engine, runwayId, draw, opts) {
  const field = RUNWAY_BY_ID[runwayId];
  const side = field.side;
  const other = side === 'left' ? 'right' : 'left';
  const sse = SSE_IDS.includes(id);
  const fullStop = id === 'ssefs';
  const from = opts.from || (sse ? SSE_START : null);
  const { pts, seg, duration } = fly(legs(id, field.length, opts, field.pa), from ? from.x : TOUCHDOWN_X, from ? from.y || 0 : 0, from ? -turnLeft(from.psi) : 0);
  const caseN = id.startsWith('case') ? parseInt(id.slice(4), 10) : 0;
  const past = id === 'case3b'; // Case 3 past midfield: no clean-up
  const single = sse || caseN > 0;
  const e = engine;
  const E = cap(e);
  const good = e === 'left' ? 'right' : 'left';

  // A leg's own samples (its first point is the last leg's end).
  const leg = (legId) => pts.slice(seg[legId].start, seg[legId].end + 1).filter((p, i) => i > 0 || p.leg === legId);
  const start = (legId) => pts[seg[legId].start].t;
  const atF = (legId, f) => (leg(legId).find((p) => p.f >= f) || pts[seg[legId].end]).t;
  const atAlt = (legId, a) => {
    const ps = leg(legId);
    const up = ps[ps.length - 1].alt >= ps[0].alt;
    return (ps.find((p) => (up ? p.alt >= a : p.alt <= a)) || ps[ps.length - 1]).t;
  };
  const atX = (legId, x) => {
    const ps = leg(legId);
    const dir = Math.sign(ps[ps.length - 1].x - ps[0].x);
    return (ps.find((p) => (p.x - x) * dir >= 0) || ps[ps.length - 1]).t;
  };

  // The user's torques are for the approach-flap pattern; with no flaps or full flaps the
  // power is different, so those patterns show none (the user, 2026-11-19).
  const torques = !(id === 'noflap' || id === 'full');
  const tq = (v) => (torques ? v : 'As required');
  const back = torques ? 'power back to 600 ft-lbs for 120 KIAS' : 'power back for 120 KIAS';
  const events = [];
  const add = (t, who, kind, text, extra = {}) => events.push({ t, who, kind, text, ...extra });
  const marks = [];
  const mark = (t, label, key) => marks.push({ t, label, key });

  const init = {
    flaps: from ? from.flaps : id === 'noflap' ? 'Up' : id === 'full' ? 'Down' : 'Approach',
    gear: 'Down',
    props: 'Full forward',
    power: from ? 'As required' : 'Idle',
    engines: from && from.single ? from.engines || `${E}: zero thrust (simulated feather)` : 'Both',
  };

  // The 180 call and Tower's answer, kept clear of any checklist running past it.
  let quiet = null;
  // The Landing Checklist is never interrupted (ME FTI p. 1-40, Case 3 note 2: an interrupted
  // one is started again from the beginning; the user, 2026-11-20): it runs whole before the 180
  // call, or whole after Tower's answer, and if that leaves it short of done by the 90 the 180 is
  // delayed (`late`).
  const checklist = (t0, flapsWord, gearDown, called) => {
    const lines = landingChecklist(flapsWord, gearDown, called);
    let t = t0;
    if (quiet && t < quiet[1] && t + (lines.length - 1) * 1.7 > quiet[0] - 1) t = quiet[1];
    lines.forEach(([who, text, set]) => {
      add(t, who, 'say', text, { ref: APPF('Landing Checklist', 'p. F-24'), ...(set ? { set } : {}) });
      t += 1.7;
    });
    return t;
  };
  // After the first three items: `check`, the FTI's hold, the props to 1900 and the two
  // questions (ME FTI pp. 1-26 and 1-38; the questions as crews ask them), then on; `hold`, the
  // rest left for later (Cases 4 and 5: on deck or after a wave-off).
  let featherT = 0; // when the prop is known feathered
  // The crew is quiet while the 180 call and Tower's answer are on the radio.
  const hush = (t) => (quiet && t > quiet[0] - 1.2 && t < quiet[1] ? quiet[1] : t);
  const shutdown = (t0, { after } = {}) => {
    let t = t0;
    const say = (dt, who, text, set) => {
      t = hush(t + dt);
      add(t, who, 'say', text, { ref: APPF('Emergency Engine Shutdown Checklist', 'p. F-29'), ...(set ? { set } : {}) });
    };
    say(0, 'PF', `This will be an emergency shutdown of the ${e} engine.`);
    say(2.6, 'PF', `${E} Power lever – Idle, concur?`);
    say(1.6, 'PM', 'Concur');
    say(1.1, 'PF', `${E} Propeller – Feather, concur?`);
    say(1.8, 'PM', 'Simulate', { engines: after && !draw.feather ? `${E}: failed, prop windmilling (simulated)` : `${E}: zero thrust (simulated feather)` });
    say(1.1, 'PF', `${E} Condition lever – Fuel Cutoff concur?`);
    say(1.8, 'PM', 'Simulate');
    if (after === 'rest') t = remainder(t);
    if (after === 'check') {
      add(t + 0.4, 'PF', 'do', 'Hold the checklist momentarily: props 1900 RPM, reset maximum power, check to see if the prop feathered', { ref: FTI('p. 1-38'), set: { props: '1900 RPM' } });
      t = remainder(t);
    }
    return t;
  };
  // The checklist past its first three items: the PF's questions and calls in the on-wing
  // gouge's words (no tag: the user, 2026-11-19); the PM's answers, which no publication prints,
  // are generated. What is done, from the FTI and NATOPS. After "Declare an emergency" the PF
  // continues the checklist and the PM reads steps 7 to 18 (NATOPS §15.2; Figure F-1: "Continue
  // the checklist", PM continues as directed), held for the Landing Checklist when it needs the
  // time (ME FTI p. 1-37: "hold the checklist" or "continue the checklist" as time permits).
  function remainder(t0) {
    let t = t0;
    {
      const tq2 = (dt, who, text, extra = {}) => { t = hush(t + dt); add(t, who, 'say', text, { ...(who === 'PM' ? { generated: true } : {}), ...extra }); };
      tq2(1.2, 'PF', 'Did the prop feather?');
      if (draw.feather) tq2(1.2, 'PM', 'Yes.');
      else {
        tq2(1.2, 'PM', 'No.', { set: { engines: `${E}: failed, prop windmilling (simulated)` } });
        tq2(1.2, 'PF', 'Alternate prop feathering checklist.');
        // NATOPS §15.14.3, read by the PM, the PF answering with what is set.
        const alt = (dt, who, text, extra = {}) => tq2(dt, who, text, { ref: NATOPS_ALT, generated: true, ...extra });
        alt(1.3, 'PM', `${E} condition lever.`);
        alt(1.2, 'PF', 'Fuel cutoff.');
        alt(1.2, 'PM', `${cap(good)} power lever.`);
        alt(1.2, 'PF', '500 ft-lbs minimum.');
        alt(1.2, 'PM', 'Autofeather switch.');
        alt(1.2, 'PF', 'Holding in test.');
        add(t + 0.2, 'PF', 'do', 'Autofeather switch held in TEST until the prop feathers (LS)', { ref: NATOPS_ALT });
        alt(4, 'PM', 'Prop feathered.', { set: { engines: `${E}: zero thrust (simulated feather)` } });
        alt(1.2, 'PF', 'Released.');
        alt(1.2, 'PM', 'Emergency Shutdown Checklist.');
        alt(1.2, 'PF', 'Continue.');
      }
      featherT = t;
      tq2(1.2, 'PF', 'Is it a fire or fuel leak?');
      if (draw.leak === 'none') {
        tq2(1.2, 'PM', 'No.');
        add(t + 0.2, 'PF', 'do', 'No fire or fuel leak: declare an emergency and continue the Emergency Shutdown Checklist as time permits', { ref: FTI('p. 1-26') });
      } else {
        tq2(1.2, 'PM', draw.leak === 'fire' ? 'Yes, fire.' : 'Yes, fuel leak.');
        add(t + 0.2, 'PF', 'do', 'Fire or fuel leak: continue the Emergency Shutdown Checklist with steps 4-6', { ref: FTI('p. 1-26') });
        const f1 = (dt, who, text) => { t = hush(t + dt); add(t, who, 'say', text, { ref: APPF('Emergency Engine Shutdown Checklist', 'p. F-29') }); };
        f1(1.2, 'PF', `${E} firewall valve closed, concur?`);
        f1(1.8, 'PM', 'Simulate');
        // The PF in the left seat runs the left extinguisher; the right one is the PM's.
        const fire = draw.leak === 'fire';
        if (e === 'left') {
          f1(1.2, 'PF', fire ? 'Left fire extinguisher discharge, concur?' : 'Left fire extinguisher not required, concur?');
          f1(1.8, 'PM', fire ? 'Simulate' : 'Concur');
        } else if (fire) {
          f1(1.2, 'PF', 'Discharge right fire extinguisher.');
          f1(1.4, 'PM', 'Right fire extinguisher discharge, concur?');
          f1(1.6, 'PF', 'Simulate');
        } else {
          f1(1.2, 'PF', 'Right fire extinguisher not required, concur?');
          f1(1.8, 'PM', 'Concur');
        }
        f1(1.2, 'PF', `Close ${e} bleed air valve`);
        f1(1.4, 'PM', `${E} bleed air valve closed, concur?`);
        f1(1.6, 'PF', 'Simulate');
      }
      tq2(1.2, 'PF', 'Declare an emergency.');
      // Steps 7 to 18 (NATOPS §15.2), the PM reading, the left seat (the PF) answering its own
      // items; the failed engine's switches simulated, as the memory items were. None of these
      // words is printed anywhere, so all are generated.
      const STEPS = [
        ['Cabin temperature mode, off.'],
        ['Vent blower, auto.'],
        ['Crossfeed.', 'Closed.'],
        [`${E} boost pump.`, 'Simulate.'],
        [`${E} transfer pump.`, 'Simulate.'],
        [`${E} fuel control heat.`, 'Simulate.'],
        ['Autofeather.', 'Off.'],
        ['Prop sync, off.'],
        [`${E} autoignition, simulate.`],
        [`${E} generator, simulate.`],
        ['Electrical load.', 'Monitored.'],
        ['Current limiters.', 'Checked.'],
      ];
      const ref = NATOPS_SHUTDOWN;
      if (t + 1.2 + 4 <= holdAt) {
        tq2(1.2, 'PF', 'Continue the checklist.', { ref: APPF('Emergency Engine Shutdown Checklist', 'p. F-30') });
        let i = 0;
        for (; i < STEPS.length; i += 1) {
          const [ask, answer] = STEPS[i];
          if (t + (answer ? 2.6 : 1.4) + 1.2 > holdAt) break;
          tq2(i ? 1.2 : 1.2, 'PM', ask, { ref, generated: true });
          if (answer) tq2(1.2, 'PF', answer, { ref, generated: true });
        }
        if (i < STEPS.length) tq2(1.2, 'PF', 'Hold the checklist.', { ref: FTI('p. 1-37') });
        else tq2(1.2, 'PM', 'Emergency Shutdown Checklist complete.', { ref, generated: true });
      }
    }
    return t;
  }
  let busyUntil = 0;
  // When the rest of the shutdown checklist must stop for the Landing Checklist: a little before
  // the call for the flaps at the 180, or, past midfield in Case 3 (checklist already done),
  // short of the 90.
  const holdAt = past ? atF('app', 0.5) - 2 : start('app') - 23;
  const needs = { ...opts };
  let late = false; // the Landing Checklist not done by the 90
  const failure = (t0) => {
    mark(t0, 'Engine failure', 'fail');
    add(t0, 'PM', 'do', `Simulates a ${e} engine failure`, { set: { engines: `${E}: failed (simulated)` } });
  };

  // ---- Off the runway, or off the last final: the wave-off's memory items (NATOPS §16.2 on
  // one engine, §7.18 on two), each said aloud as it is done (the user, 2026-11-20): the power as
  // set, never "as required" ("Power set" on two engines, R&I Whiskey), "Flaps are approach"
  // when they already are (R&I Whiskey: so the PM does not move the lever), the PM answering
  // the gear and the flaps, "Landing gear up" before the props come back (ME FTI p. 1-42). A
  // Case 4 or 5 waved off on one engine then calls for the rest of the Emergency Shutdown
  // Checklist (p. 1-40, Case 4 note 2; the on-wing packet: "If you waveoff, do not forget the
  // shutdown after the waveoff").
  if (from) {
    const ref = from.single ? NATOPS_SEWO : NATOPS_WO;
    const ft = Math.round(from.alt / 10) * 10;
    mark(0, from.single ? `SSE wave-off (${ft} ft AGL)` : `Wave-off (${ft} ft AGL)`, 'waveoff');
    add(0, 'PF', 'do', from.single ? 'Positive rate of climb, VXSE minimum' : 'Positive rate of climb, VX minimum', { ref });
    add(0, 'PF', 'say', from.single ? 'Power max continuous' : 'Power set', { ref: from.single ? ref : RIW, set: { power: from.single ? 'Max continuous' : 'Set' } });
    let t = 1.6;
    if (from.flaps === 'Down') {
      add(t, 'PF', 'say', 'Flaps approach', { ref });
      add(t + 1.3, 'PM', 'say', 'Approach', { set: { flaps: 'Approach' } });
      t += 2.8;
    } else {
      add(t, 'PF', 'say', from.flaps === 'Up' ? 'Flaps are up' : 'Flaps are approach', { ref: RIW });
      t += 1.6;
    }
    add(t, 'PF', 'say', 'Landing gear up', { ref });
    add(t + 1.3, 'PM', 'say', 'Landing gear selected up', { set: { gear: 'In transit' } });
    add(t + 4.3, 'PM', 'say', 'Landing gear up', { ref: FTI('p. 1-42'), set: { gear: 'Up' } });
    t += 5.6;
    if (from.flaps !== 'Up') {
      add(t, 'PF', 'say', 'Flaps up', { ref });
      add(t + 1.3, 'PM', 'say', 'Up', { set: { flaps: 'Up' } });
      t += 1.4;
    }
    add(t, 'PF', 'say', 'Props 1900', { ref, set: { props: '1900 RPM' } });
    t += 1.2;
    if (from.single) add(t, 'PF', 'do', 'Offset slightly to the pattern side, 102-110 KIAS', { ref: FTI('p. 1-42') });
    else add(t, 'PF', 'do', 'Offset slightly to the pattern side to see traffic over the runway', { ref: FTI('p. 1-36') });
    t += 1.2;
    // Waved off before its first three items were done, the whole checklist.
    if (from.rest === 'all') {
      add(t, 'PF', 'do', 'Call for the Emergency Shutdown Checklist', { ref: FTI('p. 1-40') });
      busyUntil = shutdown(t + 0.6, { after: 'rest' }) + 1.4;
    } else if (from.rest) {
      add(t, 'PF', 'do', 'Call for the remainder of the Emergency Shutdown Checklist', { ref: FTI('p. 1-40') });
      busyUntil = remainder(t) + 1.4;
    }
    if (!from.single) add(Math.max(atAlt('up2', 500), t), 'PF', 'do', `Level at 500 ft until the crosswind turn: ${back}`, { ref: FTI('p. 1-36'), set: { power: tq('600 ft-lbs') } });
  } else {
    mark(0, 'Touchdown', 'touchdown');
    add(0, 'PF', 'do', 'Touchdown, main mounts first, power levers at idle', { ref: FTI('p. 1-34') });
    add(0.7, 'PF', 'say', 'Reset Flaps and Trim', { ref: FTI('p. 1-35') });
    add(1.0, 'PF', 'do', "Power levers to 12 o'clock", { ref: FTI('p. 1-35'), set: { power: "12 o'clock" } });
    add(1.6, 'PM', 'say', 'Flaps', { ref: FTI('p. 1-35'), set: { flaps: 'Up' } });
    add(2.7, 'PM', 'say', 'Trim', { ref: FTI('p. 1-35') });
    add(3.9, 'PM', 'say', 'Go', { ref: FTI('p. 1-35') });
    add(4.2, 'PF', 'do', 'Takeoff power, 1000 ft-lbs minimum', { ref: FTI('p. 1-35'), set: { power: 'Takeoff' } });
    mark(start('climb'), 'Rotate', 'rotate');
    add(start('climb'), 'PM', 'say', 'Rotate', { ref: FTI('p. 1-35') });
    const t300 = start('up2');
    mark(t300, 'Props 1900 (300 ft AGL)', 'p300');
    if (caseN === 1) {
      failure(t300);
      add(t300 + 0.8, 'PF', 'do', 'Power up, rudder up, clean up', { ref: APPF('Emergency Procedures', 'p. F-28'), set: { power: 'Max' } });
      // The memory items of Engine Failure After Takeoff (NATOPS §14.3), said as what is set, in
      // the on-wing gouge's words (the user, 2026-11-19: NATOPS says what to do, not what to say).
      add(t300 + 1.0, 'PF', 'say', 'Power max allowable, landing gear up, airspeed 102.', {});
      add(t300 + 4.2, 'PM', 'say', 'Landing gear up', { ref: GEAR_UP, set: { gear: 'Up' } });
      add(t300 + 4.4, 'PF', 'do', 'At 102 KIAS raise the nose, accelerate to 110, 5° bank into the good engine', { ref: FTI('p. 1-38') });
      busyUntil = shutdown(t300 + 5.2, { after: 'check' }) + 1.4;
    } else {
      add(t300, 'PF', 'do', 'Takeoff power still set, props 1900 RPM', { ref: FTI('p. 1-35'), set: { props: '1900 RPM' } });
      const t400 = atAlt('up2', 400);
      add(t400, 'PF', 'say', `Clear ${side}, going ${side}`);
      add(t400 + 1.4, 'PM', 'say', `Clear ${other}`, { ref: FTI('p. 1-31') });
      add(atAlt('up2', 500), 'PF', 'do', `Level at 500 ft until the crosswind turn: ${back}`, { ref: FTI('p. 1-36'), set: { power: tq('600 ft-lbs') } });
    }
  }
  const txw = start('xw1');
  // Off a wave-off on two engines, "Clear left, going left" just before the turn it announces.
  if (from && !from.single) {
    add(txw - 3, 'PF', 'say', `Clear ${side}, going ${side}`);
    add(txw - 1.6, 'PM', 'say', `Clear ${other}`, { ref: FTI('p. 1-31') });
  }
  // Case 1 turns once the prop is feathered: the upwind held until then.
  if (caseN === 1 && featherT > txw - 0.5) {
    const at = pts[seg.xw1.start];
    needs.upwindX = at.x + (featherT - txw + 1) * at.kias * KT;
  }
  mark(txw, 'Crosswind', 'crosswind');
  if (!single || caseN >= 2) add(txw, 'PF', 'do', 'Crosswind turn at 500 ft, 1,000 ft past the departure end, 120 KIAS', { ref: FTI('p. 1-31'), set: { power: tq('1000 ft-lbs') } });
  else add(txw, 'PF', 'do', 'Once the prop has feathered, with proper downwind interval, crosswind turn at 300 ft AGL or above, climbing at 110 KIAS', { ref: FTI('p. 1-38'), set: { power: 'Max continuous' } });
  // On one engine: climb to pattern altitude, then accelerate to 120 KIAS and reduce power.
  if (sse || caseN === 1 || caseN === 2) {
    const climbLeg = caseN === 2 ? 'xw1b' : 'xw1';
    add(atAlt(climbLeg, field.pa), 'PF', 'do', 'Pattern altitude, then accelerate to 120 KIAS, power as required', { ref: FTI('p. 1-38'), set: { power: 'As required' } });
  }
  if (sse) add(atAlt('up2', 500), 'PF', 'do', 'Level at 500 ft until the crosswind turn: 120 KIAS, power as required', { ref: FTI('p. 1-36'), set: { power: 'As required' } });

  // Level at pattern altitude in the crosswind turn, power back for 120 KIAS.
  if (!(sse || caseN === 1 || caseN === 2)) {
    add(atAlt('xw1', field.pa), 'PF', 'do', `Level at ${feet(field.pa)}: ${back}`, { ref: FTI('p. 1-31'), set: { power: tq('600 ft-lbs') } });
  }

  // ---- Passing 600 ft: flaps approach and the Landing Checklist (gear already down).
  // At a field without a tower the crosswind call goes out as the turn starts, and the crew's
  // calls passing 600 ft wait for it to end.
  let xwCallEnd = 0;
  if (!field.tower && !sse && caseN !== 1 && caseN !== 2) {
    const text = `${field.said} traffic, ${CALL_SIGN}, ${side} crosswind runway ${field.number}, ${field.said}.`;
    add(txw, 'PM', 'say', text, { radio: true, ref: SELF_ANNOUNCE });
    xwCallEnd = txw + text.length * 0.06 + 0.6;
  }
  if (!sse && caseN !== 1 && caseN !== 2) {
    const t600 = Math.max(atAlt('xw1', 600), xwCallEnd);
    if (id === 'noflap') {
      add(t600, 'PF', 'do', 'Passing 600 ft: flaps stay up', { ref: FTI('p. 1-31') });
      checklist(t600 + 1, 'Up', !!from);
    } else if (from) {
      // Off a wave-off the gear is up too: the flaps called, then the gear with the checklist.
      add(t600, 'PF', 'say', 'Speed checks, flaps approach', { ref: APPF('Landing Checklist', 'p. F-24') });
      add(t600 + 1.4, 'PM', 'say', 'Speed checks, flaps approach', { ref: CONFIG, set: { flaps: 'Approach' } });
      checklist(t600 + 2.8, 'Approach', true);
    } else {
      add(t600, 'PF', 'say', 'Speed checks, flaps approach, Landing Checklist', { ref: APPF('Landing Checklist', 'p. F-24') });
      add(t600 + 2, 'PM', 'say', 'Speed checks, flaps approach', { ref: CONFIG, set: { flaps: 'Approach' } });
      checklist(t600 + 3.4, 'Approach', false, true);
    }
  }
  if (caseN === 2) {
    const t0 = start('xwLevel');
    failure(t0 - 0.6);
    add(t0, 'PF', 'do', 'Roll wings level to analyse', { ref: FTI('p. 1-39') });
    add(t0 + 1.2, 'PF', 'do', 'Power up, rudder up, clean up', { ref: APPF('Emergency Procedures', 'p. F-28'), set: { power: 'Max' } });
    add(t0 + 1.6, 'PF', 'say', 'Landing gear up, flaps up.', {});
    add(t0 + 2.8, 'PM', 'say', 'Landing gear up', { ref: GEAR_UP, set: { gear: 'Up' } });
    add(t0 + 3, 'PF', 'do', 'Nearly center the ball (¼ to ½ out toward the good engine), 102 KIAS minimum, 110 VYSE. Continue the turn', { ref: FTI('p. 1-39') });
    busyUntil = shutdown(start('xw1b') + 1, { after: 'check' }) + 1.4;
    add(busyUntil - 0.4, 'PF', 'do', 'Climb to pattern altitude, then 120 KIAS', { ref: FTI('p. 1-39') });
  }

  // ---- Downwind.
  const tdw = start('dw');
  mark(tdw, 'Downwind', 'downwind');
  if (sse || caseN === 1 || caseN === 2) add(tdw, 'PF', 'do', `Downwind: ${feet(field.pa)}, 120 KIAS, about a mile abeam`, { ref: FTI('p. 1-31') });
  else {
    add(tdw, 'PF', 'do', `Downwind: ${feet(field.pa)}, 120 KIAS, trimmed, about a mile abeam`, { ref: FTI('p. 1-31') });
    add(tdw + 7, 'PF', 'do', 'Rudder trim centered by the 180', { ref: FTI('p. 1-30') });
  }
  const t180 = start('app'); // abeam the groove
  const ctaf = !field.tower;
  quiet = [t180 - 0.4, t180 + (ctaf ? 6 : 12.6)];
  if (caseN === 3 && past) {
    // Past midfield (FTI p. 1-39 note: "Midfield and beyond is a good rule of thumb"): no
    // clean-up; gear down and approach flaps stay, the Landing Checklist already done.
    const t0 = atX('dw', field.length / 2 - 500);
    failure(t0);
    add(t0 + 0.8, 'PF', 'do', 'Power on the good engine, nearly center the ball, 120 KIAS and pattern altitude', { ref: FTI('p. 1-39'), set: { power: 'As required' } });
    add(t0 + 2.4, 'PF', 'do', 'Past midfield: no clean-up, gear stays down, flaps approach', { ref: FTI('p. 1-39') });
    busyUntil = shutdown(t0 + 3, { after: 'check' }) + 1.4;
  } else if (caseN === 3) {
    const t0 = tdw + 0.5;
    failure(t0);
    add(t0 + 0.8, 'PF', 'do', 'Power on the good engine, nearly center the ball, 120 KIAS and pattern altitude', { ref: FTI('p. 1-39'), set: { power: 'As required' } });
    add(t0 + 2.4, 'PF', 'do', 'Short of midfield: clean up, gear and flaps up', { ref: FTI('p. 1-39') });
    add(t0 + 2.6, 'PF', 'say', 'Landing gear up, flaps up', { ref: CONFIG });
    add(t0 + 3.8, 'PM', 'say', 'Landing gear up, flaps up', { ref: CONFIG, set: { gear: 'Up', flaps: 'Up' } });
    busyUntil = shutdown(t0 + 4, { after: 'check' }) + 1.4;
    add(busyUntil - 0.8, 'PF', 'do', 'Landing Checklist complete no later than the 90, 110 KIAS minimum to the 90', { ref: FTI('p. 1-40') });
  }
  // On one engine, approaching the 180: flaps approach, gear down, Landing Checklist; and
  // before it, on the SSE full stop only, its brief (ME FTI p. 1-42: no SSE full stop without
  // it). Every other single-engine pass ends in a touch and go.
  if (sse || caseN === 1 || caseN === 2 || (caseN === 3 && !past)) {
    let briefEnd = 0;
    if (fullStop) {
      // Gone from the screen at the next call (the user: the boxes have no room for both).
      const tb = Math.max(t180 - 38, busyUntil);
      add(tb, 'PF', 'say', `Once safely on the deck, I will bring both power levers over the detent, reversing with the ${good} engine, maintaining centerline with opposite rudder and aileron and forward yoke pressure. If rudder effectiveness is lost, I will bring both power levers toward flight idle.`, { ref: APPB('p. B-10'), hold: 13, yields: true });
      briefEnd = tb + 13;
    }
    const tc = Math.max(t180 - 22, busyUntil, briefEnd);
    add(tc, 'PF', 'say', 'Speed checks, flaps approach', { ref: FTI('p. 1-41') });
    add(tc + 1.4, 'PM', 'say', 'Speed checks, flaps approach', { ref: CONFIG, set: { flaps: 'Approach' } });
    // The Landing Checklist may run into the approach turn but is done by the 90 (ME FTI
    // p. 1-40); only when it cannot be is the 180 delayed (p. 1-36), the exception, since the
    // pattern is shared with other traffic (the user, 2026-11-19).
    const done = checklist(tc + 3, 'Approach', true) - 1.7;
    if (done > atF('app', 0.5) - 2) late = true;
  }

  // ---- The 180 and the approach turn.
  const intent = fullStop ? 'full-stop' : 'touch-and-go';
  const cleared = fullStop ? 'full-stop' : 'option';
  const tower = fullStop ? 'cleared to land' : 'cleared for the option';
  mark(t180, 'The 180', 'the180');
  add(t180 - 0.4, 'PF', 'do', 'Three green lights', { ref: FTI('p. 1-31') });
  // Without a tower: self-announced on the CTAF at the two turns, as civilian traffic hears it
  // (the user, 2026-11-20): crosswind as the crosswind turn starts (below) and base at the 180,
  // where the approach turn starts; nothing on downwind, at the 90 or on final.
  const announce = (leg) => `${field.said} traffic, ${CALL_SIGN}, ${leg} runway ${field.number}, ${field.said}.`;
  if (ctaf) add(t180, 'PM', 'say', announce(`${side} base`), { radio: true, ref: SELF_ANNOUNCE });
  else {
    add(t180, 'PM', 'say', `${field.tower}, ${CALL_SIGN}, ${side} 180, three down and locked, ${intent}.`, { radio: true, ref: APPB('p. B-4') });
    add(t180 + 4.8, 'Tower', 'say', `${CALL_SIGN}, runway ${field.number}, ${tower}.`, { radio: true, generated: true });
    // Every clearance is read back by the PM and confirmed by the PF (NATOPS: ATC clearance).
    const readback = fullStop ? 'Cleared to land' : 'Cleared for the option';
    add(t180 + 8.4, 'PM', 'say', `${readback}, runway ${field.number}, ${CALL_SIGN}.`, { radio: true, generated: true, ref: CALLOUTS });
    add(t180 + 11.4, 'PF', 'say', `${readback}.`, { generated: true, ref: CALLOUTS });
  }
  const tTurn = t180 + 0.3;
  const oneEngineTurn = sse || (caseN >= 1 && caseN <= 3);
  if (oneEngineTurn) add(tTurn, 'PF', 'do', 'Approach turn: 110 KIAS minimum to the 90', { ref: FTI('p. 1-40'), set: { power: 'As required' } });
  else {
    add(tTurn, 'PF', 'do', 'Approach turn: reduce power, continuous descending, decelerating turn to the groove', { ref: FTI('p. 1-32'), set: { power: tq('~250 ft-lbs') } });
  }
  let case4End = 0;
  if (caseN === 4) {
    const t0 = Math.max(atF('app', 0.12), t180 + 12.6); // after the clearance is read back
    failure(t0);
    add(t0 + 0.8, 'PF', 'do', 'Power on the good engine, 110 KIAS minimum, nearly center the ball, continue the turn. Gear stays down', { ref: FTI('p. 1-40'), set: { power: 'As required' } });
    case4End = shutdown(t0 + 3);
  }

  const t90 = atF('app', 0.5);
  mark(t90, 'The 90', 'the90');
  // The 500 ft aural tone (radar altimeter minimums set to 500 ft for pattern work).
  // Answered once the shutdown items in progress are said (Case 4).
  const tDL = Math.max(t90, case4End, past ? busyUntil - 1.4 + 1.2 : 0);
  add(tDL, 'PF', 'say', 'Down and locked', { ref: CALLOUTS, note: '500 ft tone' });
  add(tDL + 1.4, 'PM', 'say', 'Down and locked', { ref: CALLOUTS });
  if (id === 'full') add(t90 + 1.6, 'PF', 'do', 'Select flaps down after the 90, but before rolling onto final', { ref: FTI('p. 1-34'), set: { flaps: 'Down' } });
  if (caseN === 5) {
    const t0 = t90 + 2;
    failure(t0);
    add(t0 + 0.8, 'PF', 'do', 'Slight power on the good engine, 110 KIAS to the threshold, aircraft control first', { ref: FTI('p. 1-40'), set: { power: 'As required' } });
    busyUntil = shutdown(t0 + 2.6) + 1.4;
  }
  const tReview = Math.max(seg.final0 ? atAlt('final0', 300) : atAlt('app', 300), busyUntil);
  add(tReview, 'PF', 'say', 'Props full forward, down and locked, review me complete.', { ref: FTI('p. 1-32'), set: { props: 'Full forward' } });
  add(tReview + 3.4, 'PM', 'say', `Reviewed complete, cleared ${cleared}.`, { ref: FTI('p. 1-32') });

  // ---- Final.
  const tFinal = start('final');
  mark(tFinal, 'The groove', 'groove');
  const finalK = single || id === 'noflap' ? 110 : 105;
  const crossK = single ? 110 : id === 'noflap' ? 105 : 95;
  add(tFinal, 'PF', 'do', `The groove: 250 ft, ${finalK} KIAS, 1,200 ft from the threshold, aim at the numbers`, { ref: FTI(single ? 'p. 1-41' : id === 'noflap' ? 'p. 1-33' : 'p. 1-32'), set: { power: 'As required' } });
  mark(atX('final', 0), 'Threshold', 'threshold');
  // The CTAF's crosswind call, in the first gap in the crew's talk long enough for it from the
  // start of the crosswind turn.
  if (ctaf && !events.some((x) => x.radio && x.t === txw)) {
    const says = events.filter((x) => x.kind === 'say').map((x) => [x.t, x.t + Math.max(1.6, x.text.length * 0.06)]);
    const gap = (from, to, len) => {
      for (let t = from; t + len <= to; t += 0.2) {
        if (!says.some(([a, b]) => a < t + len + 0.3 && b > t - 0.3)) return t;
      }
      return null;
    };
    const text = announce(`${side} crosswind`);
    const len = text.length * 0.06;
    const t = gap(txw - 0.5, tdw, len);
    add(t === null ? txw : t, 'PM', 'say', text, { radio: true, ref: SELF_ANNOUNCE });
  }
  add(atX('final', 0), 'PF', 'do', `Cross the threshold at ${crossK} KIAS, slowly close the power levers, flare`, { ref: FTI(single ? 'p. 1-41' : 'p. 1-33'), set: { power: 'Closing to idle' } });
  const tTouch = atX('final', TOUCHDOWN_X);
  // The wave-off opens at 375 ft in the approach turn (the user, 2026-11-20).
  const tOpen = seg.final0 && pts[seg.app.end].alt > WAVEOFF_OPEN ? atAlt('final0', WAVEOFF_OPEN) : atAlt('app', WAVEOFF_OPEN);
  if (fullStop) {
    const tr = start('rollout');
    mark(duration, 'SSE full stop', 'fullstop');
    add(tr, 'PF', 'do', 'Power levers idle, both over the detent', { ref: FTI('p. 1-41'), set: { power: 'Idle' } });
    add(tr + 1.5, 'PF', 'do', `Slowly ease the ${good} engine into reverse. Rudder for yaw, brakes and power for centerline`, { ref: FTI('p. 1-41'), set: { power: 'Reverse' } });
    add(tr + 4.5, 'PF', 'do', `Yoke full forward, aileron into the ${e} engine, to a slow taxi`, { ref: FTI('p. 1-41') });
  }

  events.sort((a, b) => a.t - b.t);
  const stateAt = stateFn(pts, duration, init, events, field);

  const placed = marks.map((m) => { const s = stateAt(m.t); return { ...m, x: s.x, y: s.y }; });
  const track = pts.filter((_, i) => i % 6 === 0 || i === pts.length - 1).map((p) => [p.x, p.y]);
  // The speeds to remember at each mark, and which differ from the approach-flap pattern's.
  const speeds = {
    rotate: { kias: 91 },
    crosswind: { kias: single ? 110 : 120, differs: single },
    downwind: { kias: 120 },
    the90: { kias: 110, note: id === 'full' ? 'Flaps - Down' : null, differs: id === 'full' },
    groove: { kias: finalK, differs: finalK !== 105 },
    threshold: { kias: crossK, differs: crossK !== 95 },
  };
  return {
    id, engine, field, duration, events, marks: placed, track, stateAt, speeds, torques,
    // When the pass is at an x on its downwind.
    downwindAt: (x) => atX('dw', x),
    finalAt: (x) => atX('final', x),
    // How far it reaches past the departure end, for the drawing.
    reach: Math.max(...pts.map((p) => p.x)),
    reachBack: Math.min(...pts.map((p) => p.x)),
    dwExt: opts.dwExt || 0,
    // More room its calls need, if any.
    needs: needs.upwindX !== opts.upwindX ? needs : null,
    late,
    draw,
    pastThe90: tDL - t90, // how long the talk held "Down and locked" past the 90
    // The wave-off button is live from 375 ft on the approach to the touchdown.
    waveoffWindow: [tOpen, tTouch],
  };
}

// The student's wave-off at time `t` of a pass (or a break): the pass it begins, `{ id, from }`.
// On one engine it is an SSE wave-off, the next pass the SSE pattern (the SSE full stop again,
// if that was the pass); below 200 ft a practice SSE wave-off is flown on both engines (NATOPS
// §12.1.1), and so is every wave-off on two, into the same two-engine pattern (the approach-flap
// one off a single-engine pass). A Case 4 or 5 owes the rest of its shutdown checklist (`rest`).
// Whether the first three items of the shutdown were done by `t` (the condition lever's
// "Simulate" said).
function threeDone(pass, t) {
  const lever = pass.events.find((e) => /Condition lever – Fuel Cutoff/.test(e.text));
  const said = lever && pass.events.find((e) => e.who === 'PM' && e.text === 'Simulate' && e.t > lever.t);
  return !!said && said.t <= t;
}
export function waveoffOf(pass, t) {
  const s = pass.stateAt(t);
  const id = pass.id === 'break' ? pass.base : pass.id;
  const dead = /zero thrust|failed/.test(s.engines);
  const single = dead && s.alt >= 200;
  const next = single ? (id === 'ssefs' ? 'ssefs' : 'sse') : ['noflap', 'full'].includes(id) ? id : 'approach';
  const from = {
    x: Math.round(s.x), y: Math.round(s.y), psi: Number(s.psi.toFixed(4)), alt: Math.round(s.alt), kias: Math.round(s.kias), flaps: s.flaps, single,
    ...(single ? { engines: s.engines } : {}),
    ...(single && (id === 'case4' || id === 'case5') ? { rest: threeDone(pass, t) ? true : 'all' } : {}),
  };
  return { id: next, from };
}

// ---- The break, into a chosen pattern (ME FTI §106 p. 1-29): wings level at 200 KIAS over
// the runway at 1,000 ft (the course rules' overhead, slightly offset to the pattern side), the
// numbers call, then, when cleared, a level turn at idle to the downwind about a mile abeam,
// approach flaps below 174 KIAS and the gear below 155 on the way round. On the downwind it
// slows to 120 KIAS, descends to 800 ft and from there flies that pattern's downwind, approach
// and landing; the patterns that start with an engine out come in as the approach-flap pattern
// does. Cleared for the break at the numbers, it waits and breaks at the departure end (the
// user), left or right with the runway's traffic.
const BREAK_FROM = -4500; // where the drawing picks it up, inbound
const OVERHEAD_Y = 150; // the offset to the pattern side (Cabaniss course rules: 100-200 ft)
const BREAK_LEGS = (length, ba = 1000, pa = 800) => [
  { id: 'overhead', phase: 'Break entry', toX: length, kias: flat(200), alt: flat(ba) },
  { id: 'break', phase: 'The break', spiral: ABEAM, kias: [[0, 200], [1, 140]], alt: flat(ba) },
  { id: 'bdw', phase: 'Downwind', line: 5000, kias: [[0, 140], [0.3, 120], [1, 120]], alt: [[0, ba], [0.3, ba], [1, pa]] },
];

export function buildBreak(id = 'approach', engine = 'left', runwayId = DEFAULT_RUNWAY) {
  const field = RUNWAY_BY_ID[runwayId];
  const side = field.side;
  const baseId = ['approach', 'noflap', 'full'].includes(id) ? id : 'approach';
  const base = buildPass(baseId, engine, runwayId);
  const noflap = baseId === 'noflap';
  const { pts, seg, duration } = fly(BREAK_LEGS(field.length, field.ba, field.pa), BREAK_FROM, OVERHEAD_Y);
  const inLeg = (legId) => pts.slice(seg[legId].start, seg[legId].end + 1);
  const when = (legId, test) => (inLeg(legId).find(test) || pts[seg[legId].end]).t;

  const events = [];
  const add = (t, who, kind, text, extra = {}) => events.push({ t, who, kind, text, ...extra });
  const tn = when('overhead', (p) => p.x >= 0);
  const tb = pts[seg.break.start].t;
  const tr = pts[seg.bdw.start].t;
  add(0, 'PF', 'do', 'Enter the break following course rules, wings level at 200 KIAS', { ref: FTI('p. 1-29') });
  if (field.tower) {
    add(tn, 'PM', 'say', `${field.tower}, ${CALL_SIGN}, numbers for the break.`, { radio: true, ref: APPB('p. B-4') });
    add(tn + 3.6, 'Tower', 'say', `${CALL_SIGN}, cleared for the ${side} break.`, { radio: true, generated: true });
    add(tn + 6.6, 'PM', 'say', `Cleared for the ${side} break, ${CALL_SIGN}.`, { radio: true, generated: true, ref: CALLOUTS });
    add(tn + 9.4, 'PF', 'say', `Cleared for the ${side} break.`, { generated: true, ref: CALLOUTS });
  } else {
    // No one to clear it: "numbers" at the approach end, then the break announced as it is
    // flown, in civilian words, "overhead" ("break" is military; the user, 2026-11-20).
    add(tn, 'PM', 'say', `${field.said} traffic, ${CALL_SIGN}, numbers runway ${field.number}.`, { radio: true, ref: SELF_ANNOUNCE });
    add(tb, 'PM', 'say', `${field.said} traffic, ${CALL_SIGN}, ${side} overhead runway ${field.number}.`, { radio: true, ref: SELF_ANNOUNCE });
  }
  add(tb, 'PF', 'do', `At the departure end, smoothly roll into a level ${side} bank, not to exceed 45°, power to idle`, { ref: FTI('p. 1-29'), set: { power: 'Idle' } });
  if (!noflap) {
    const t174 = when('break', (p) => p.kias <= 174);
    add(t174, 'PF', 'do', 'Select approach flaps (174 KIAS maximum) and anticipate ballooning', { ref: FTI('p. 1-29') });
    add(t174, 'PF', 'say', 'Speed checks, flaps approach', { ref: APPF('Landing Checklist', 'p. F-24') });
    add(t174 + 1.4, 'PM', 'say', 'Speed checks, flaps approach', { ref: CONFIG, set: { flaps: 'Approach' } });
  }
  const t155 = when('break', (p) => p.kias <= 155);
  add(t155, 'PF', 'do', 'Select landing gear down (155 KIAS maximum) and complete the Landing Checklist', { ref: FTI('p. 1-29') });
  let t = t155;
  landingChecklist(noflap ? 'Up' : 'Approach', true).forEach(([who, text, set]) => {
    add(t, who, 'say', text, { ref: APPF('Landing Checklist', 'p. F-24'), ...(set ? { set } : {}) });
    t += 1.7;
  });
  add(tr, 'PF', 'do', 'Roll out on downwind with the runway on the lift detector, about 1 mile abeam', { ref: FTI('p. 1-29') });
  add(when('bdw', (p) => p.kias <= 120), 'PF', 'do', 'Slow to 120 KIAS on downwind, then descend to pattern altitude', { ref: FTI('p. 1-29'), set: { power: 'As required' } });
  add(duration, 'PF', 'do', `Downwind: ${feet(field.pa)}, 120 KIAS, trimmed, about a mile abeam`, { ref: FTI('p. 1-31'), set: { power: base.torques ? '600 ft-lbs' : 'As required' } });
  events.sort((a, b) => a.t - b.t);

  const init = { flaps: 'Up', gear: 'Up', props: '1900 RPM', power: 'As required', engines: 'Both' };
  const own = stateFn(pts, duration, init, events, field);

  // From here that pass, on its downwind at the same place, to the touchdown.
  const tj = base.downwindAt(pts[pts.length - 1].x);
  const end = base.duration;
  const shift = duration - tj;
  const later = base.events.filter((e) => e.t >= tj && e.t < end).map((e) => ({ ...e, t: e.t + shift }));
  const stateAt = (time) => (time <= duration ? own(time) : { ...base.stateAt(time - shift), t: time });
  // The one circle of its own is at the break entry, off the pattern's line.
  const marks = [
    { t: 0, label: 'Break entry', key: 'entry', x: BREAK_FROM, y: OVERHEAD_Y },
    ...base.marks.filter((m) => m.t >= tj && m.t < end).map((m) => ({ ...m, t: m.t + shift })),
  ];
  // The break's own line: from the drawing's edge to the rollout on downwind.
  const total = duration + (end - tj);
  const track = pts.filter((p, i) => p.t <= tr && (i % 6 === 0 || p.t === tr)).map((p) => [p.x, p.y]);
  return {
    id: 'break', engine, field, duration: total, events: [...events, ...later], marks, track, stateAt,
    speeds: { ...base.speeds, entry: { kias: 200 } }, torques: base.torques, rolloutT: tr,
    base: baseId, waveoffWindow: base.waveoffWindow.map((x) => x + shift),
  };
}

// ---- On the ground: a runway's ends, for the satellite view. x runs down the runway on its
// true bearing from the approach end, y to the pattern side.
const FT_PER_DEG = 111320 * 3.28084;
export function siteOf(runwayId) {
  const rw = RUNWAY_BY_ID[runwayId];
  const [a, b] = rw.ends;
  const k = rw.side === 'left' ? 1 : -1;
  const cosLat = Math.cos((a[0] * Math.PI) / 180);
  const bearing = Math.atan2((b[1] - a[1]) * cosLat, b[0] - a[0]); // radians, true
  // A point of the drawing, in feet, as [lat, lon].
  const toLatLng = (x, y) => {
    const left = bearing - Math.PI / 2;
    const north = x * Math.cos(bearing) + k * y * Math.cos(left);
    const east = x * Math.sin(bearing) + k * y * Math.sin(left);
    return [a[0] + north / FT_PER_DEG, a[1] + east / (FT_PER_DEG * cosLat)];
  };
  return { bearingDeg: (bearing * 180) / Math.PI, lat: a[0], toLatLng };
}

export const GEOMETRY = { TOUCHDOWN_X, TURN_X, GROOVE_X, R, WAVEOFF_X };
export const geometryOf = (length) => ({ ...GEOMETRY, TURN_X: turnX(length) });
