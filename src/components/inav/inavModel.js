// The Instrument Navigation trainer's geometry: one VOR/DME at the origin, the aircraft flown
// at a set rate of turn. Pure: no React, no DOM, so inavModel.test.js can pin every answer.
//
// Units are nautical miles and seconds; x is east and y is north; headings, radials and
// bearings are degrees with magnetic taken as true. Sources are the Primary Instrument
// Navigation FTI (CNATRA P-765) and the T-6B NATOPS (HSI, pp. 1-116 to 1-118).

// A standard rate turn is 3° a second; half standard rate, 1.5 (FTI p. 5-1).
export const SRT = 3;
export const RATES = [-SRT, -SRT / 2, 0, SRT / 2, SRT];

// VOR deviation: two dots a side. The FTI gives the localizer as "4 times more sensitive than
// the VOR (1.25° per dot, 2.5° full scale)", so the VOR is 5° a dot, 10° full scale.
export const DEG_PER_DOT = 5;
export const DOTS = 2;

const RAD = Math.PI / 180;

// 0 ≤ d < 360.
export const norm360 = (d) => ((d % 360) + 360) % 360;

// A heading, course or radial as it is read and said: 001 to 360, never 000.
export const heading360 = (d) => Math.round(norm360(d)) % 360 || 360;
export const fmt3 = (d) => String(heading360(d)).padStart(3, '0');

// Signed difference a − b, in −180 ≤ x < 180.
export const angleDiff = (a, b) => norm360(a - b + 180) - 180;

export const bearing = (from, to) => norm360(Math.atan2(to.x - from.x, to.y - from.y) / RAD);
export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

// The station: Corpus Christi VORTAC. Its radials are set to the 9° E variation of 1965, which
// is how the sectional prints its compass rose.
export const VOR = { ident: 'CRP', name: 'Corpus Christi', freq: '115.5', lat: 27.903766, lon: -97.444881, declination: 9 };

const ORIGIN = { x: 0, y: 0 };
export const radialOf = (p) => bearing(ORIGIN, p);
export const dmeOf = (p) => distance(ORIGIN, p);

// The point on `radial` at `dme`.
export const pointOn = (radial, dme) => ({ x: dme * Math.sin(radial * RAD), y: dme * Math.cos(radial * RAD) });

// Velocity over the ground in knots (x east, y north). A wind is { from, kt }; it blows toward
// from + 180.
export function groundVelocity(hdg, tas, wind) {
  let vx = tas * Math.sin(hdg * RAD);
  let vy = tas * Math.cos(hdg * RAD);
  if (wind && wind.kt) {
    vx -= wind.kt * Math.sin(wind.from * RAD);
    vy -= wind.kt * Math.cos(wind.from * RAD);
  }
  return { vx, vy };
}

export function groundTrack(hdg, tas, wind) {
  const { vx, vy } = groundVelocity(hdg, tas, wind);
  return { track: norm360(Math.atan2(vx, vy) / RAD), gs: Math.hypot(vx, vy) };
}

// The aircraft dt seconds on. The turn is integrated exactly (a circular arc in still air),
// so a long step at high sim speed flies the same path as many short ones.
export function step(s, dt, wind) {
  const v = s.tas / 3600;
  let { x, y } = s;
  const h0 = s.hdg;
  const h1 = h0 + s.rate * dt;
  if (s.rate === 0) {
    x += v * dt * Math.sin(h0 * RAD);
    y += v * dt * Math.cos(h0 * RAD);
  } else {
    const w = s.rate * RAD; // rad/s
    x += (v / w) * (Math.cos(h0 * RAD) - Math.cos(h1 * RAD));
    y += (v / w) * (Math.sin(h1 * RAD) - Math.sin(h0 * RAD));
  }
  if (wind && wind.kt) {
    x -= (wind.kt / 3600) * dt * Math.sin(wind.from * RAD);
    y -= (wind.kt / 3600) * dt * Math.cos(wind.from * RAD);
  }
  return { ...s, x, y, hdg: norm360(h1), t: (s.t || 0) + dt };
}

// The CDI for a selected course and the radial the aircraft is on. `to` is the TO/FROM
// indication; `dots` is the deviation bar's offset across the course pointer, positive to the
// right as the pointer points up, so the bar sits on the side the course lies.
export function cdi(course, radial) {
  const fromErr = angleDiff(radial, course);
  const to = Math.abs(fromErr) > 90;
  const dev = to ? angleDiff(radial, course + 180) : -fromErr;
  const dots = Math.max(-DOTS, Math.min(DOTS, dev / DEG_PER_DOT));
  return { to, dots, dev };
}

// The pencil method (FTI p. 6-19): the compass card as a chart with the station at its centre,
// its edge the larger of the two DMEs. Points are fractions of the card's radius, north up,
// y north; `heading` is the no-wind heading from the aircraft to the fix.
export function pencil(ac, fix) {
  const scale = Math.max(dmeOf(ac), dmeOf(fix), 0.1);
  return {
    scale,
    a: { x: ac.x / scale, y: ac.y / scale },
    f: { x: fix.x / scale, y: fix.y / scale },
    heading: bearing(ac, fix),
  };
}

// The 20° hint arc: its low edge, kept while the heading stays at least 1° inside it, else
// drawn afresh with the heading at a random place in it.
export const ARC_SPAN = 20;
export function hintArc(lo, heading, random = Math.random) {
  if (lo != null) {
    const into = norm360(heading - lo);
    if (into >= 1 && into <= ARC_SPAN - 1) return lo;
  }
  return norm360(heading - (1 + random() * (ARC_SPAN - 2)));
}

// A standard rate turn's radius in NM: 0.5% of the groundspeed, near enough (FTI App. B).
export const turnRadius = (kt, rate = SRT) => kt / 3600 / (rate * RAD);

// The holding pattern, as points round it from the fix: inbound course `inbound`, right or
// left turns, legs of `legSec` at `tas`. A no-wind outline for the map only.
export function holdPattern({ fix, inbound, right }, tas, legSec = 60) {
  const r = turnRadius(tas);
  const L = (tas / 3600) * legSec;
  const u = { x: Math.sin(inbound * RAD), y: Math.cos(inbound * RAD) };
  const side = right ? 1 : -1;
  const n = { x: side * u.y, y: -side * u.x }; // toward the holding side
  const pts = [];
  const arc = (c, a0) => {
    for (let i = 0; i <= 18; i += 1) {
      const a = a0 + side * i * 10;
      pts.push({ x: c.x + r * Math.sin(a * RAD), y: c.y + r * Math.cos(a * RAD) });
    }
  };
  // The turn at the fix: centre one radius to the holding side, starting square to the course.
  const c1 = { x: fix.x + r * n.x, y: fix.y + r * n.y };
  arc(c1, bearing(c1, fix));
  const c2 = { x: c1.x - L * u.x, y: c1.y - L * u.y };
  arc(c2, bearing(c2, { x: c2.x + r * n.x, y: c2.y + r * n.y }));
  pts.push({ ...fix });
  return pts;
}

// The holding entry for an aircraft reaching the fix on `hdg` (AIM 5-3-8): direct, parallel or
// teardrop, and its no-wind path from the fix until it is inbound at the fix again. The 70° line
// runs through the fix on the non-holding side: arriving from the holding side beyond the fix
// (110°) is a parallel, from the 70° wedge on the non-holding side a teardrop, the other half a
// direct. For right turns inbound 360: teardrop arriving on 111 to 180, parallel 181 to 290.
export function holdEntry({ fix, inbound, right }, hdg, tas) {
  const side = right ? 1 : -1;
  let a = angleDiff(hdg, inbound) * side;
  if (a === -180) a = 180;
  const kind = a > 110 ? 'teardrop' : a <= -70 ? 'parallel' : 'direct';
  const u = { x: Math.sin(inbound * RAD), y: Math.cos(inbound * RAD) };
  let s = { x: fix.x, y: fix.y, hdg, rate: 0, tas, t: 0 };
  const pts = [{ x: s.x, y: s.y }];
  const push = () => pts.push({ x: s.x, y: s.y });
  const turn = (to, dir) => {
    let left = norm360(dir * (to - s.hdg));
    s = { ...s, rate: dir * SRT };
    while (left > 1e-6) {
      const d = Math.min(left, 10);
      s = step(s, d / SRT);
      left -= d;
      push();
    }
    s = { ...s, hdg: norm360(to), rate: 0 };
  };
  const shortest = (to) => (angleDiff(to, s.hdg) >= 0 ? 1 : -1);
  const straight = (sec) => { s = step({ ...s, rate: 0 }, sec); push(); };
  const toFix = () => {
    for (let i = 0; i < 400; i += 1) {
      const along = (fix.x - s.x) * u.x + (fix.y - s.y) * u.y;
      if (distance(s, fix) < 0.05 || along < 0) break;
      s = step({ ...s, hdg: bearing(s, fix), rate: 0 }, 2);
      push();
    }
    pts.push({ ...fix });
  };
  const out = inbound + 180;
  if (kind === 'direct') {
    turn(out, side);
    straight(60);
    turn(inbound, side);
  } else if (kind === 'teardrop') {
    const h = out - 30 * side;
    turn(h, shortest(h));
    straight(60);
    turn(inbound, side);
  } else {
    turn(out, shortest(out));
    straight(60);
    turn(inbound - 45 * side, -side);
    // On to the inbound course, then along it.
    const cross = () => (s.x - fix.x) * u.y - (s.y - fix.y) * u.x;
    const sign = Math.sign(cross());
    for (let i = 0; i < 300 && Math.sign(cross()) === sign; i += 1) straight(2);
    turn(inbound, side);
  }
  toFix();
  return { kind, points: pts };
}

const CARDINALS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const cardinal = (b) => CARDINALS[Math.round(norm360(b) / 45) % 8];

const between = (lo, hi, random) => lo + random() * (hi - lo);
const intBetween = (lo, hi, random) => Math.floor(between(lo, hi + 1, random));

export const KINDS = ['intercepts', 'point', 'arcing', 'holding'];

// A task: where the aircraft starts, what is drawn on the map, and the clearance. Distances
// fall between minD and maxD.
export function scenario(kind, { minD = 5, maxD = 20 } = {}, random = Math.random) {
  const lo = Math.min(minD, maxD);
  const hi = Math.max(minD, maxD);
  const startRadial = intBetween(1, 360, random);
  const startDme = between(lo, hi, random);
  const start = { ...pointOn(startRadial, startDme), hdg: intBetween(1, 360, random) };

  if (kind === 'intercepts') {
    const inbound = random() < 0.5;
    const off = intBetween(20, 120, random) * (random() < 0.5 ? -1 : 1);
    const radial = heading360(startRadial + off);
    return {
      kind, start, radial, inbound,
      clearance: `Intercept the ${fmt3(radial)} radial ${inbound ? 'inbound' : 'outbound'}.`,
    };
  }

  if (kind === 'arcing') {
    const dme = Math.max(Math.round(between(Math.max(lo, 6), Math.max(hi, 7), random)), 4);
    const clockwise = random() < 0.5;
    const turn = clockwise ? 1 : -1;
    const arcText = (r) => `Arc ${clockwise ? 'clockwise' : 'counterclockwise'} at ${dme} DME to the ${fmt3(r)} radial.`;
    if (random() < 0.5) {
      // Off a radial: tracking it, in or out, to the arc.
      const outbound = random() < 0.6;
      const r0 = intBetween(1, 360, random);
      const d0 = outbound ? Math.max(1.5, dme - between(3, 6, random)) : dme + between(3, 6, random);
      const radial = heading360(r0 + turn * intBetween(5, 12, random) * 10);
      return {
        kind,
        start: { ...pointOn(r0, d0), hdg: heading360(outbound ? r0 : r0 + 180) },
        startRadial: heading360(r0), dme, clockwise, radial,
        clearance: `Track ${outbound ? 'outbound' : 'inbound'} on the ${fmt3(r0)} radial. ${arcText(radial)}`,
      };
    }
    // Off a fix: point to point to a fix on the arc, then the arc from it.
    let entry;
    let fix;
    for (let i = 0; i < 200; i += 1) {
      entry = heading360(startRadial + intBetween(40, 140, random) * (random() < 0.5 ? -1 : 1));
      fix = pointOn(entry, dme);
      if (distance(start, fix) >= 4) break;
    }
    const radial = heading360(entry + turn * intBetween(5, 12, random) * 10);
    return {
      kind, start, fix, fixRadial: entry, fixDme: dme, startRadial: entry, dme, clockwise, radial,
      clearance: `Proceed direct to the ${fmt3(entry)}/${dme}. ${arcText(radial)}`,
    };
  }

  // A fix to fly to, at least 4 NM from the start and 40° to 140° of radial away, so the head of
  // the bearing pointer and the head of the course pointer are well apart: never a fix along the
  // radial the aircraft is on, nor across the station on its reciprocal.
  let fixRadial;
  let fixDme;
  let fix;
  const atStation = kind === 'holding' && random() < 0.25;
  for (let i = 0; i < 200; i += 1) {
    fixRadial = heading360(startRadial + intBetween(40, 140, random) * (random() < 0.5 ? -1 : 1));
    fixDme = atStation ? 0 : Math.round(between(lo, hi, random));
    fix = pointOn(fixRadial, fixDme);
    if (distance(start, fix) >= 4) break;
  }

  if (kind === 'holding') {
    // Holding on the fix's radial: inbound toward the station (the hold beyond the fix) or away
    // from it (the hold between the fix and the station). At the station, inbound toward it.
    const toward = atStation || random() < 0.6;
    const inbound = heading360(toward ? fixRadial + 180 : fixRadial);
    const right = random() < 0.5;
    const where = atStation ? 'the VOR' : `the ${fmt3(fixRadial)}/${fixDme} fix`;
    return {
      kind, start, fix, fixRadial: heading360(fixRadial), fixDme,
      hold: { fix, inbound, right },
      clearance: `Hold ${cardinal(inbound + 180)} of ${where} on the ${fmt3(fixRadial)} radial, ${right ? 'right' : 'left'} turns, 1-minute legs.`,
    };
  }

  return {
    kind, start, fix, fixRadial: heading360(fixRadial), fixDme,
    clearance: `Proceed direct to the ${fmt3(fixRadial)}/${fixDme}.`,
  };
}

// How far out the map must reach to show the task.
export function extentOf(task) {
  const ds = [dmeOf(task.start)];
  if (task.fix) ds.push(dmeOf(task.fix));
  if (task.dme) ds.push(task.dme);
  if (task.hold) ds.push(dmeOf(task.fix) + 3);
  return Math.max(...ds, 5) + 3;
}
