// The T-44C BI pattern simulator: how the aircraft answers torque, bank and nose, and the five
// patterns flown on it (Multi-Engine FTI, P-561, sections 111 and 203). Pure, so it is tested.
//
// Tuned to the sim instructors' numbers rather than worked from the aerodynamics: the nose sets
// the rate of climb, 250 fpm a degree from the level attitude (FTI p. 2-6: about 2 degrees for
// 500 fpm), and the torque left over or short sets what the airspeed does. x is east and y north,
// in nautical miles; headings are degrees; positive bank is right.

import { angleDiff, heading360, norm360 } from '../inav/inavModel';

const RAD = Math.PI / 180;
const FPM_PER_DEG = 250;
// Knots a second for each fpm of climb the torque could buy and the nose does not take. About
// 1.6 times the physics (g / V), so power takes effect halfway to what a sim printout of the
// Charlie suggests (the user, 2026-12-09): 1000 ft-lbs from 150 level makes 170 in 21 s.
const ACCEL = 0.00166;
// How fast the aircraft goes to what is set.
const ROLL = 10; // degrees a second
const PITCH = 2;
const SPOOL = 400; // ft-lbs a second
// The VSI's lag, a time constant: it settles in three of them, 7.5 seconds (PHAK ch. 8: 6 to 9).
const VSI_LAG = 2.5;
const CONFIG = 0.125; // of the flaps and gear a second
const FLAPS = 0.1; // of the flaps' travel, up to full, a second
const GEAR = 1 / 6; // NATOPS: 10 seconds at most

// Where every pattern starts (the user). TAS is set so that 25 degrees at 150 KIAS is a standard
// rate turn here, as the gouge has it.
export const BASE_ALT = 5000;
export const LIMITS = { torque: [0, 1520], bank: [-60, 60], nose: [-15, 20], alt: [0, 15000] };
export const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));

export const tasOf = (ias, alt) => ias * 1.128 * (1 + (alt - BASE_ALT) * 0.0000155);

// On two engines the flaps (0 up, 0.5 approach, 1 full) and gear (0 up, 1 down) are their own; the
// Yankee's one config button is approach flaps and the gear together. Their drag and the nose they
// take off are the site's estimates, flown for the stall entries (ME FTI §104.4).
const flapsOf = (s) => (s.flaps != null ? s.flaps : 0.5 * (s.config || 0));

// The nose attitude that holds altitude.
export function levelNose({ ias, bank, config = 0, flaps = 0 }, single) {
  const n = 1 / Math.cos(bank * RAD);
  if (single) return 5 + 4 * (n * (120 / ias) ** 2 - 1) - 3 * config;
  // The last term is the steep turn's: 4 degrees at 45 of bank.
  return 1.5 + 4.5 * (n * (150 / ias) ** 2 - 1) + 3.75 * (n - 1) ** 2 - 4 * flaps;
}

// The torque that holds airspeed in level flight: each engine's, or the one engine's.
export function levelTorque({ ias, bank, config = 0, flaps = 0, gear = 0 }, single) {
  const n2 = 1 / Math.cos(bank * RAD) ** 2;
  if (single) {
    const u = ias / 120;
    return 460 * u ** 3 + (440 * n2) / u + 500 * config;
  }
  const v = ias / 150;
  // Gear down with approach flaps holds 120 KIAS level on 650 ft-lbs (the user, 2026-12-09).
  return 420 * v ** 3 + (230 * n2) / v + (240 * flaps + 110 * gear) * v ** 2;
}

// Stalls (NATOPS Fig. 11.7-1, at 9,000 lb, idle: 82.9 knots flaps up, 78.5 approach, 76.3 full;
// the bank adds as the figure's columns do, and full power takes off 11 knots clean and 14 with
// flaps). The horn and the STALL light come on 7 knots above (4 to 10, §11.8.1), the buffet 4
// above clean (the user's; NATOPS says 5 to 10) and with the stall itself with full flaps (§10.9 check flight).
export const MAX_CONT = 1520; // ft-lbs at 1900 rpm
export function stallSpeed(s) {
  const f = flapsOf(s);
  const clean = f <= 0.5 ? 82.9 - 8.8 * f : 78.5 - 4.4 * (f - 0.5);
  const power = (11 + 6 * Math.min(1, 2 * f)) * clamp((s.torque || 0) / MAX_CONT, [0, 1]);
  return clean + 0.00668 * (s.bank || 0) ** 2 - power;
}
export const WARN = 7;
export function stallOf(s) {
  const vs = stallSpeed(s);
  return {
    speed: vs,
    warn: s.ias <= vs + WARN,
    buffet: s.ias <= vs + 4 * (1 - flapsOf(s)),
    stalled: s.ias < vs,
  };
}
// Stalled, the aircraft mushes: it sinks, so it keeps about its speed, and will not hold its wings.
const sinkOf = (s) => {
  const short = stallSpeed(s) - s.ias;
  return short > 0 ? Math.min(2500, 400 * short) : 0;
};

// The climb, in fpm, that this much torque over (or under) the level torque buys.
const climbFor = (extra, single) => {
  if (single) return extra / (extra > 0 ? 1.6 : 0.8);
  return extra / (extra > 0 ? 0.457 : 0.42);
};

// The impending stall speed the PFD's low speed cue runs up to (NATOPS §20.3, Fig. 20.3-4 item 8):
// the wings-level stall speed at idle plus 8 knots, the middle of the stall horn's 4 to 10, which
// puts it where the user's sim draws it, about 91 clean. It adjusts for weight, flaps and gear only
// (§4.2), so not for bank or power.
export const issOf = (s) => stallSpeed({ ...s, bank: 0, torque: 0 }) + 8;

export const vsOf = (s, single) => FPM_PER_DEG * (s.nose - levelNose(s, single));
export const turnRate = (s) => (1091 * Math.tan(s.bank * RAD)) / tasOf(s.ias, s.alt);

const toward = (v, target, by) => (Math.abs(target - v) <= by ? target : v + Math.sign(target - v) * by);

// The aircraft dt seconds on, going to what `set` ({ torque, bank, nose, config }) asks.
function tick(s, set, dt, single) {
  const a = {
    ...s,
    torque: toward(s.torque, set.torque, SPOOL * dt),
    // Stalled, the wings rock (ME FTI §104.4f: inability to maintain wings level).
    bank: toward(s.bank, set.bank + (sinkOf(s) > 0 ? 6 * Math.sin(s.t * 1.3) : 0), ROLL * dt),
    nose: toward(s.nose, set.nose, PITCH * dt),
    config: toward(s.config, set.config ? 1 : 0, CONFIG * dt),
    flaps: toward(s.flaps || 0, set.flaps || 0, FLAPS * dt),
    gear: toward(s.gear || 0, set.gear ? 1 : 0, GEAR * dt),
  };
  const vs = vsOf(a, single) - sinkOf(a);
  const accel = ACCEL * (climbFor(a.torque - levelTorque(a, single), single) - vs);
  const hdg = s.hdg + turnRate(a) * dt;
  const mid = (s.hdg + hdg) / 2;
  const v = tasOf(a.ias, a.alt) / 3600;
  return {
    ...a,
    vs,
    vsi: s.vsi + (vs - s.vsi) * (1 - Math.exp(-dt / VSI_LAG)),
    accel,
    ias: clamp(a.ias + accel * dt, [75, 230]),
    alt: a.alt + (vs / 60) * dt,
    hdg: norm360(hdg),
    x: s.x + v * dt * Math.sin(mid * RAD),
    y: s.y + v * dt * Math.cos(mid * RAD),
    t: s.t + dt,
  };
}

export function step(s, set, dt, single) {
  const n = Math.max(1, Math.ceil(dt / 0.1));
  let a = s;
  for (let i = 0; i < n; i += 1) a = tick(a, set, dt / n, single);
  return a;
}

// ---- Random drift, two kinds. A press misses what it aimed for by a little, each time afresh, more
// for a bigger change. And between presses a control is disturbed now and then, as by rough air or
// an engine: the error wavers and dies away, and touching that control ends it.
export const DRIFT = {
  // miss + per x the change, up to most: how far a press misses. on: how near a step counts as on it,
  // which is more than one press misses by. max, wait and last: the disturbances, the bank's and
  // nose's twice as often as the torque's, half as long and (the user) half as big as they were.
  torque: { step: 50, miss: 8, per: 0.07, most: 40, on: 0.25, max: 50, wait: 10, last: 12 },
  bank: { step: 5, miss: 0.25, per: 0.11, most: 3, on: 0.17, max: 1.25, wait: 5, last: 6 },
  nose: { step: 0.5, miss: 0.04, per: 0.2, most: 0.7, on: 0.3, max: 0.4, wait: 5, last: 6 },
};
const NO_ERROR = { torque: 0, bank: 0, nose: 0 };
export const NO_DRIFT = { off: NO_ERROR, gusts: {}, wait: { torque: 10, bank: 5, nose: 8 }, creep: {} };

// What the student may change of it: the most a press misses by, the most a disturbance is, the
// least time between two, and the creep, units in ten seconds: the control wandering off what was
// set and staying off until it is touched. Each is [least, most, step, default].
export const TUNING = {
  torque: { most: [0, 120, 10, 40], max: [0, 200, 10, 50], wait: [1, 20, 1, 10], creep: [0, 100, 5, 0] },
  bank: { most: [0, 9, 0.5, 3], max: [0, 5, 0.25, 1.25], wait: [1, 20, 1, 5], creep: [0, 10, 0.5, 0] },
  nose: { most: [0, 2.1, 0.1, 0.7], max: [0, 2, 0.1, 0.4], wait: [1, 20, 1, 5], creep: [0, 2, 0.1, 0] },
};
const CREPT = { torque: 200, bank: 15, nose: 3 }; // and no farther
// Anything missing or out of range takes the default.
export const tuneFrom = (saved) => Object.fromEntries(Object.entries(TUNING).map(([k, all]) => [
  k,
  Object.fromEntries(Object.entries(all).map(([name, [lo, hi, , usual]]) => {
    const v = saved && saved[k] && saved[k][name];
    return [name, typeof v === 'number' && v >= lo && v <= hi ? v : usual];
  })),
]));
const USUAL = tuneFrom(null);
// Everything at its worst: all at the most, the wait at the least.
export const WORST = Object.fromEntries(Object.entries(TUNING).map(([k, all]) => [
  k,
  Object.fromEntries(Object.entries(all).map(([name, [lo, hi]]) => [name, name === 'wait' ? lo : hi])),
]));

// What a press of a plus or minus button aims for: the next even step from what the aircraft
// really has, so 870 goes up to 900. One it is already all but on is passed over.
export function stepFrom(k, value, way) {
  const { step: by, on } = DRIFT[k];
  const n = (way * value) / by;
  return way * Math.ceil(n + on) * by || 0;
}

// How far a change misses.
export function missOf(k, change, random = Math.random, tune = USUAL) {
  const { miss, per, most } = DRIFT[k];
  return (tune[k].most / most) * (random() * 2 - 1) * Math.min(most, miss + per * Math.abs(change));
}

// A control touched: whatever was disturbing it is over.
export const calm = (d, k, tune = USUAL) => {
  const gusts = { ...d.gusts };
  delete gusts[k];
  const wait = d.gusts[k] ? { ...d.wait, [k]: tune[k].wait * (1 + Math.random()) } : d.wait;
  const creep = { ...d.creep };
  delete creep[k];
  return { gusts, wait, creep, off: { ...d.off, [k]: 0 } };
};

const TURN = 2 * Math.PI;
const waver = ({ t, last, size, a, b }) => {
  const build = Math.min(1, (4 * t) / last, (4 * (last - t)) / last);
  return size * Math.max(0, build) * (0.55 + 0.25 * Math.sin(TURN * (t / 5.3 + a)) + 0.2 * Math.sin(TURN * (t / 2.9 + b)));
};

// Each control waits its time, is disturbed, and waits again.
export function driftOn(d, dt, random = Math.random, tune = USUAL) {
  const gusts = {};
  const creep = {};
  const wait = { ...d.wait };
  const off = { ...NO_ERROR };
  Object.keys(DRIFT).forEach((k) => {
    const { last } = DRIFT[k];
    const { max, wait: w, creep: rate } = tune[k];
    if (d.gusts[k]) {
      const g = { ...d.gusts[k], t: d.gusts[k].t + dt };
      if (g.t < g.last) gusts[k] = g;
      else wait[k] = w * (1 + random());
    } else {
      wait[k] = Math.min(wait[k], 2 * w) - dt;
      if (wait[k] <= 0) {
        const size = max * (0.5 + random() / 2) * (random() < 0.5 ? -1 : 1);
        gusts[k] = { t: 0, last: last * (1 + random()), size, a: random(), b: random() };
        wait[k] = 0;
      }
    }
    if (gusts[k]) off[k] = waver(gusts[k]);
    if (rate > 0) {
      // Off one way at its own pace for a while, then perhaps the other.
      let c = d.creep[k] || { at: 0, left: 0 };
      if (c.left <= 0) c = { at: c.at, left: 6 + 10 * random(), pace: (0.5 + random() / 2) * (random() < 0.5 ? -1 : 1) };
      creep[k] = { ...c, left: c.left - dt, at: clamp(c.at + (c.pace * rate * dt) / 10, [-CREPT[k], CREPT[k]]) };
      off[k] += creep[k].at;
    }
  });
  return { off, gusts, wait, creep };
}

export const drifted = (set, { off }) => ({
  ...set,
  torque: Math.max(0, set.torque + off.torque),
  bank: set.bank + off.bank,
  nose: set.nose + off.nose,
});

// ---- The patterns. A leg: torque, bank (signed), nose, and `sec` for a straight one or `turn`
// in degrees for a turning one. The settings are the BI gouge's.
const st = (sec, torque, nose, more) => ({ sec, torque, nose, bank: 0, ...more });
const tn = (turn, bank, torque, nose, more) => ({ turn, bank, torque, nose, ...more });
const L = -25;
const R = 25;

const FIXED = {
  oscar: [st(60, 650, 1.5), tn(360, L, 900, 4), st(60, 650, 1.5), tn(360, R, 480, 0), st(60, 650, 1.5)],
  bravo: [
    st(60, 650, 1.5), tn(270, L, 700, 2), st(60, 650, 1.5), tn(450, R, 700, 2), st(60, 650, 1.5),
    tn(270, L, 700, 2), st(60, 650, 1.5), tn(450, R, 700, 2), st(30, 650, 1.5),
  ],
  charlie: [
    st(60, 650, 1.5), tn(270, L, 1000, 4.5),
    // Level at 1000 ft-lbs: the nose comes down as the airspeed builds.
    st(20, 1000, 1.5), st(20, 1000, 1), st(20, 1000, 0.5), st(60, 1000, 0),
    tn(90, R, 480, 2), tn(360, R, 480, 0), st(120, 900, 3.5), tn(270, L, 700, 2), st(120, 900, 3.5),
    tn(450, R, 370, -1), st(30, 650, 1.5),
  ],
  yankee: [
    st(60, 900, 5), tn(180, -21, 1000, 5.5), st(60, 500, 3), tn(45, -21, 600, 3), st(45, 500, 3),
    tn(180, 21, 600, 3), st(50, 900, 5),
    // Ten seconds prior: flaps approach and gear down, the nose lowered against the balloon.
    st(10, 900, 2, { config: true }), st(60, 1000, 0, { config: true }),
    // The wave-off: straight ahead, then right to base heading.
    st(20, 1500, 7), tn(45, 21, 1500, 7), st(30, 1500, 7),
  ],
};

export const PATTERNS = [
  { id: 'turn', label: 'Turn pattern' },
  { id: 'oscar', label: 'Oscar' },
  { id: 'bravo', label: 'Bravo' },
  { id: 'charlie', label: 'Charlie' },
  { id: 'yankee', label: 'Yankee' },
  // Not patterns: flown with no line to follow, and Next goes through the FTI's steps in order.
  { id: 'stalls', label: 'Stalls', free: true },
  { id: 'ua', label: 'Unusual attitudes', free: true },
  { id: 'free', label: 'Free flight', free: true },
];
export const isFree = (id) => PATTERNS.some((p) => p.id === id && p.free);
// What the ESIS may be flown on: the I2103 CTS's ESIS maneuvers (the Oscar, approach to stalls,
// unusual attitudes, turns, climbs and descents).
export const ESIS_OK = ['oscar', 'stalls', 'ua', 'free'];

// The FTI's stall entries (§104.4 b to e), each from 150 KIAS level: torque and bank in the order
// the procedure sets them, the recovery's max continuous and wings level last. The flaps and gear
// are the student's buttons. No approach turn stall on the ESIS (§204.2).
export const STALLS = [
  { id: 'clean', label: 'Clean, power off', torque: [400, 0, MAX_CONT], bank: [-30, 0] },
  { id: 'dirtyOff', label: 'Dirty, power off', torque: [400, 0, MAX_CONT], bank: [-30, 0] },
  { id: 'dirtyOn', label: 'Dirty, power on', torque: [400, MAX_CONT], bank: [-30, 0] },
  { id: 'turn', label: 'Approach turn', torque: [400, 300, MAX_CONT], bank: [-30, 0], noEsis: true },
];
// The steps a free maneuver's Nexts go through: the stall entry's, or the unusual attitude
// recovery's (§202.1: wings level, level flight attitude, cruise power 600 to 700).
export function stepsOf(id, stall) {
  if (id === 'stalls') {
    const e = STALLS.find((x) => x.id === stall) || STALLS[0];
    return { torque: e.torque, bank: e.bank, nose: [] };
  }
  if (id === 'ua') return { torque: [650], bank: [0], nose: [1.5] };
  return { torque: [], bank: [], nose: [] };
}

// An unusual attitude to hand over (§202.1): nose high, slowing, or nose low and steeply banked,
// gathering speed. Drawn afresh each time.
// The maximum operating speed, KIAS (NATOPS Ch. 4; t44cData.js's limits sheet).
export const VMO = 227;

export function unusualAttitude(random = Math.random) {
  const way = random() < 0.5 ? -1 : 1;
  const between = (a, b) => a + (b - a) * random();
  if (random() < 0.5) {
    return { kind: 'high', nose: Math.round(between(24, 36)) / 2, bank: way * Math.round(between(3, 8)) * 5, torque: Math.round(between(6, 14)) * 50, ias: between(120, 135) };
  }
  return { kind: 'low', nose: -Math.round(between(16, 28)) / 2, bank: way * Math.round(between(7, 12)) * 5, torque: Math.round(between(18, 26)) * 50, ias: between(170, 185) };
}

export const isSingle = (id) => id === 'yankee';

const FREE_LEG = [st(60, 650, 1.5)];
export function legsOf(id, firstTurn = 'left') {
  if (isFree(id)) return FREE_LEG;
  if (id !== 'turn') return FIXED[id];
  const k = firstTurn === 'left' ? -1 : 1;
  return [
    st(30, 650, 1.5), tn(180, 30 * k, 750, 2.5), tn(180, -30 * k, 750, 2.5),
    tn(360, 45 * k, 900, 4), tn(360, -45 * k, 900, 4), st(30, 650, 1.5),
  ];
}

const changes = (all) => all.filter((v, i) => i === 0 || v !== all[i - 1]);

// The heading each leg ends on.
const headingsOf = (legs) => {
  let h = 0;
  return legs.map((l) => {
    if (l.turn) h = norm360(h + l.turn * Math.sign(l.bank));
    return heading360(h);
  });
};

// The altitudes to bug, in order: where the next climb or descent ends, the Charlie's
// 5,000 at e and 7,000 at h, touched and left again, among them. Each is the leg that starts
// toward it, the time it is due there, and how far from base.
const LEVEL_OFFS = {
  oscar: [[1, 180, 1000], [3, 360, 0]],
  charlie: [[1, 150, 1000], [7, 420, 0], [8, 540, 1000], [10, 750, 2000], [11, 900, 0]],
  yankee: [[2, 300, -1500]],
};
const levelOffs = (id) => [[0, 0, 0], ...(LEVEL_OFFS[id] || [])];

// The changes a pattern is made of, by leg: every letter and the few between them. The Charlie's
// legs 3 to 5 are the nose trimmed down as c speeds up, which is the student's to do.
const TRIMMED = { charlie: [3, 4, 5] };
const changeLegs = (id, legs) => legs.map((_, i) => i).filter((i) => !(TRIMMED[id] || []).includes(i));

// What each Next offers, in order, the first being how the pattern begins. Torque, bank and nose
// are listed at every change, whether or not that one changes, so that all three always offer the
// same letter's: pressing all three at a letter sets that letter up.
export function settingsOf(id, firstTurn) {
  const legs = legsOf(id, firstTurn);
  const list = (k) => changeLegs(id, legs).map((i) => legs[i][k]);
  return { torque: list('torque'), bank: list('bank'), nose: list('nose'), hdg: changes(headingsOf(legs)), alt: levelOffs(id).map(([, , up]) => BASE_ALT + up) };
}

export function startOf(id) {
  const leg = legsOf(id)[0];
  return {
    x: 0, y: 0, hdg: 0, alt: BASE_ALT, t: 0, vs: 0, vsi: 0, accel: 0, config: 0, flaps: 0, gear: 0,
    ias: isSingle(id) ? 120 : 150, torque: leg.torque, bank: 0, nose: leg.nose,
  };
}

export const setOf = (leg) => ({ torque: leg.torque, bank: leg.bank, nose: leg.nose, config: !!leg.config, flaps: 0, gear: false });

// The degrees turned while rolling out to level: the turn rate summed over the rollout.
const rolloutTurn = (s) => ((1091 / tasOf(s.ias, s.alt)) * -Math.log(Math.cos(s.bank * RAD))) / (ROLL * RAD);

// The pattern flown right: the points of its line, and the aircraft as each leg ends. A turn ends
// on its heading; the rollout is begun early enough to stop there.
export function idealFlight(id, firstTurn) {
  const single = isSingle(id);
  const legs = legsOf(id, firstTurn);
  let s = startOf(id);
  const points = [s];
  const ends = [];
  let due = 0;
  const dt = 0.1;
  const fly = (set) => {
    s = step(s, set, dt, single);
    if (Math.round(s.t * 10) % 10 === 0) points.push(s);
  };
  legs.forEach((leg, i) => {
    const set = setOf(leg);
    if (leg.sec) {
      const end = s.t + leg.sec;
      // The heading asked for, not the fraction of a degree the rollout left.
      const trim = () => ({ ...set, bank: Math.abs(s.bank) > 8.1 ? 0 : clamp(angleDiff(due, s.hdg) * 2, [-8, 8]) });
      while (s.t < end - 0.001) fly(trim());
    } else {
      const next = legs[i + 1];
      const way = Math.sign(leg.bank);
      const same = next && Math.sign(next.bank) === way;
      let turned = 0;
      let h = s.hdg;
      for (let guard = 0; guard < 4000; guard += 1) {
        // What the rollout to level will still turn.
        const lead = same ? 0 : rolloutTurn(s);
        if (turned + lead >= leg.turn) break;
        fly(set);
        turned += angleDiff(s.hdg, h) * way;
        h = s.hdg;
      }
      due = norm360(due + leg.turn * way);
    }
    ends.push({ ...s, due });
  });
  return { points, ends };
}

// ---- The FTI's letters (Figures 2-3 to 2-5; the turn pattern's four turns, p. 1-16). Each is
// the leg it begins, its time on the clock, and the altitude above base it is flown from.
const mk = (letter, leg, sec, up = 0) => ({ letter, leg, sec, up });
const LETTERS = {
  turn: [mk('a', 1), mk('b', 2), mk('c', 3), mk('d', 4)],
  oscar: [mk('a', 0, 0), mk('b', 1, 60), mk('c', 2, 180, 1000), mk('d', 3, 240, 1000), mk('e', 4, 360)],
  bravo: [0, 60, 150, 210, 360, 420, 510, 570, 720].map((sec, i) => mk('abcdefghi'[i], i, sec)),
  charlie: [
    mk('a', 0, 0), mk('b', 1, 60), mk('c', 2, 150, 1000), mk('d', 6, 270, 1000), mk('e', 8, 420),
    mk('f', 9, 540, 1000), mk('g', 10, 630, 1000), mk('h', 11, 750, 2000), mk('i', 12, 900),
  ],
  stalls: [],
  ua: [],
  free: [],
  yankee: [
    mk('a', 0, 0), mk('b', 1, 60), mk('c', 2, 120), mk('d', 3, 180, -500), mk('e', 4, 195, -625),
    mk('f', 5, 240, -1000), mk('g', 6, 300, -1500), mk('h', 8, 360, -1500), mk('i', 9, 420, -2000),
  ],
};

// When each of a control's settings is due on the pattern's clock, beside settingsOf's list of
// them: the published time of the leg it begins, or for one between letters (the Charlie's start
// down) that long after the letter before it.
const BETWEEN = { charlie: { 7: 300 }, yankee: { 7: 350 } };
export function settingTimes(id, firstTurn, flight) {
  const legs = legsOf(id, firstTurn);
  const begun = (leg) => (leg === 0 ? 0 : flight.ends[leg - 1].t);
  let from = { leg: 0, sec: 0 };
  const time = legs.map((_, leg) => {
    const mark = LETTERS[id].find((m) => m.leg === leg);
    const sec = (BETWEEN[id] || {})[leg];
    if (sec) from = { leg, sec };
    if (mark && mark.sec != null) from = { leg, sec: mark.sec };
    return from.sec + begun(leg) - begun(from.leg);
  });
  const heads = headingsOf(legs);
  const at = changeLegs(id, legs).map((leg) => time[leg]);
  return {
    torque: at,
    bank: at,
    nose: at,
    // A heading is due at the rollout onto it, so it is on offer through the turn.
    hdg: heads.map((h, i) => [h, i]).filter(([h, i]) => i === 0 || h !== heads[i - 1])
      .map(([, i]) => (i === 0 ? 0 : time[legs.findIndex((l, j) => j > i && l.bank !== legs[i].bank)])),
    alt: levelOffs(id).map(([, sec]) => sec),
  };
}

// Next goes by the clock alone, never by what the aircraft is doing, so no correction, however
// large, moves it. A setting is offered until it is taken, or until it is this long overdue.
const gap = (times, i) => (i > 0 && i < times.length ? times[i] - times[i - 1] : Infinity);
// A click sooner than this before it is due sets it but leaves it on offer.
const early = (times, i) => Math.min(30, gap(times, i) / 2);
const NEAR = 15; // reached by hand this soon before, it counts as taken
const lateBy = (times, i) => Math.min(45, gap(times, i + 1) * 0.7);

// The setting on offer: the one after the last taken, or the first not overdue if that is later.
export function offered(times, taken, clock) {
  let i = taken;
  while (i < times.length && clock > times[i] + lateBy(times, i)) i += 1;
  return i;
}
// Whether clicking Next takes the one on offer. The heading bug is set as
// early as you like.
export const takes = (k, times, i, clock) => k === 'hdg' || clock >= times[i] - early(times, i);
// Whether setting a control by hand takes it. Bank buttons go by fives, so 20 will do for 21.
export function takenByHand(k, want, value, times, i, clock) {
  if (clock < times[i] - Math.min(NEAR, early(times, i))) return false;
  return k === 'bank' && want !== 0 ? Math.sign(value) === Math.sign(want) && Math.abs(value) >= 20 : value === want;
}
// The altitude on offer: the next target on the chart, by the clock and nothing else. Once one is
// due to be reached, it is the one after.
export function nextLevel(times, clock) {
  const i = times.findIndex((t) => t > clock);
  return i < 0 ? times.length : i;
}

// ---- The turn pattern is not timed: what is next goes by the turning. `leg` is the one being flown
// and `turned` how far it has come round. The first turn is begun by banking either way, and a
// later one by banking its way once the one before is nearly done, so a correction is not one.
const BANKED = 15;
const NEARLY = 45;
export const NO_TURN = { leg: 0, turned: 0 };
export function turnOn(tp, from, s, legs) {
  const first = { leg: 1, turned: 0, first: s.bank < 0 ? 'left' : 'right' };
  if (tp.leg === 0) return Math.abs(s.bank) >= BANKED ? first : tp;
  if (tp.leg >= legs.length - 1) return tp;
  const way = Math.sign(legs[tp.leg].bank);
  const turned = tp.turned + angleDiff(s.hdg, from.hdg) * way;
  // Only just begun and gone back through where it started: the first turn is the other way.
  if (tp.leg === 1 && turned < -20 && s.bank * way <= -BANKED) return first;
  const to = Math.sign(legs[tp.leg + 1].bank);
  const begun = to ? s.bank * to >= BANKED : Math.abs(s.bank) <= 5;
  return begun && turned >= legs[tp.leg].turn - NEARLY ? { leg: tp.leg + 1, turned: 0 } : { leg: tp.leg, turned };
}

// A jump to a letter begins this long before it, so its changes are the student's to make.
export const LEAD = 5;

// The letters: where each is on the line, and what a jump to it puts in place: the aircraft, the
// settings it arrives with, each control's place in its list, and the clock.
export function marksOf(id, firstTurn, flight) {
  const legs = legsOf(id, firstTurn);
  const heads = headingsOf(legs);
  const offs = levelOffs(id);
  const single = isSingle(id);
  return LETTERS[id].map(({ letter, leg, sec, up }) => {
    if (leg === 0) {
      const s = startOf(id);
      return { letter, x: 0, y: 0, jump: { s, set: setOf(legs[0]), next: { torque: 1, bank: 1, nose: 1, hdg: 1 }, hdgBug: 360, altBug: BASE_ALT, clock: 0 } };
    }
    const at = flight.ends[leg - 1];
    const before = legs[leg - 1];
    const set = setOf(before);
    let p = flight.points[0];
    flight.points.forEach((q) => { if (q.t <= at.t - LEAD + 0.05) p = q; });
    // Climbing or descending into the letter, there is still that much to go.
    const vs = vsOf({ ...p, nose: set.nose, bank: set.bank }, single);
    const toGo = Math.abs(vs) > 250 ? (vs / 60) * (at.t - p.t) : 0;
    const s = {
      ...p,
      torque: set.torque,
      bank: set.bank,
      nose: set.nose,
      alt: BASE_ALT + up - toGo,
      vs,
      vsi: vs,
      hdg: before.sec ? at.due : p.hdg,
    };
    const place = (all) => changes(all.slice(0, leg)).length;
    const change = changeLegs(id, legs).filter((l) => l < leg).length;
    return {
      letter,
      x: at.x,
      y: at.y,
      jump: {
        s,
        set,
        next: {
          torque: change, bank: change, nose: change, hdg: place(heads),
        },
        hdgBug: heads[leg - 1],
        altBug: BASE_ALT + offs.filter(([l]) => l < leg).pop()[2],
        clock: (sec == null ? at.t : sec) - LEAD,
      },
    };
  });
}

// The pattern from the side: its altitude against its clock, as published.
const MORE = { charlie: [[300, 1000]] }; // start down, half a minute into d
const END = { oscar: [420, 0], bravo: [750, 0], charlie: [930, 0], yankee: [480, -1500] };
export function profileOf(id, flight) {
  const marks = LETTERS[id].map(({ letter, leg, sec, up }) => ({
    letter,
    t: sec == null ? flight.ends[leg - 1].t : sec,
    alt: BASE_ALT + up,
  }));
  const [t, up] = END[id] || [flight.points[flight.points.length - 1].t, 0];
  const line = [
    { t: 0, alt: BASE_ALT },
    ...marks,
    ...(MORE[id] || []).map(([sec, u]) => ({ t: sec, alt: BASE_ALT + u })),
    { t, alt: BASE_ALT + up },
  ].map((p) => ({ t: p.t, alt: p.alt })).sort((a, b) => a.t - b.t);
  return { line, marks };
}
