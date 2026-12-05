import {
  SRT, angleDiff, bearing, cdi, distance, dmeOf, extentOf, fmt3, groundTrack, heading360, hintArc,
  customTask, holdEntry, holdPattern, leadDme, leadRadial, nextTask, norm360, progress, pencil, pointOn, radialOf, scenario, step, turnRadius, KINDS, cardinal,
} from './inavModel';

const close = (a, b, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps);

// A repeatable random sequence.
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

describe('angles', () => {
  test('heading360 reads 001 to 360', () => {
    expect(heading360(0)).toBe(360);
    expect(heading360(360)).toBe(360);
    expect(heading360(-10)).toBe(350);
    expect(heading360(0.4)).toBe(360);
    expect(fmt3(45)).toBe('045');
  });
  test('angleDiff is signed and wraps', () => {
    expect(angleDiff(10, 350)).toBe(20);
    expect(angleDiff(350, 10)).toBe(-20);
    expect(norm360(-90)).toBe(270);
  });
  test('radials and DME', () => {
    const p = pointOn(90, 10);
    close(p.x, 10);
    close(p.y, 0);
    close(radialOf(p), 90);
    close(dmeOf(p), 10);
    close(bearing(p, { x: 0, y: 0 }), 270);
  });
});

describe('flight', () => {
  test('a standard rate turn through 180° takes one minute', () => {
    let s = { x: 0, y: 0, hdg: 360, rate: SRT, tas: 180, t: 0 };
    for (let i = 0; i < 600; i += 1) s = step(s, 0.1);
    close(s.hdg, 180, 1e-6);
    close(s.t, 60, 1e-6);
    // Ends two turn radii to the right of where it began.
    close(s.x, 2 * turnRadius(180), 1e-6);
    close(s.y, 0, 1e-6);
  });
  test('one long step flies the same arc as many short ones', () => {
    const s0 = { x: 3, y: -2, hdg: 45, rate: -SRT / 2, tas: 200, t: 0 };
    let a = s0;
    for (let i = 0; i < 100; i += 1) a = step(a, 0.4);
    const b = step(s0, 40);
    close(a.x, b.x, 1e-9);
    close(a.y, b.y, 1e-9);
  });
  test('straight and level at 180 knots covers 3 NM a minute', () => {
    const s = step({ x: 0, y: 0, hdg: 90, rate: 0, tas: 180, t: 0 }, 60);
    close(s.x, 3);
    close(s.y, 0);
  });
  test('wind drifts the track', () => {
    const g = groundTrack(360, 180, { from: 270, kt: 20 });
    expect(g.track).toBeGreaterThan(0);
    expect(g.track).toBeLessThan(10);
    close(g.gs, Math.hypot(180, 20));
  });
  test('turn radius is about 0.5% of groundspeed', () => {
    close(turnRadius(180), 0.955, 0.001);
  });
});

describe('CDI', () => {
  test('5° off is one dot, pegged at two', () => {
    expect(cdi(360, 5).dots).toBeCloseTo(-1);
    expect(cdi(360, 30).dots).toBe(-2);
  });
  test('FROM, aircraft right of course: bar left', () => {
    // Course 360 outbound, on the 010 radial: east of the course line flying north.
    const c = cdi(360, 10);
    expect(c.to).toBe(false);
    expect(c.dots).toBeLessThan(0);
  });
  test('FROM, aircraft left of course: bar right', () => {
    const c = cdi(90, 80);
    expect(c.to).toBe(false);
    expect(c.dots).toBeGreaterThan(0);
  });
  test('TO, aircraft left of course: bar right', () => {
    // Course 360 inbound, on the 190 radial: south-west of the station, west of the line.
    const c = cdi(360, 190);
    expect(c.to).toBe(true);
    expect(c.dots).toBeGreaterThan(0);
  });
  test('TO, aircraft right of course: bar left', () => {
    const c = cdi(270, 80);
    expect(c.to).toBe(true);
    expect(c.dots).toBeLessThan(0);
  });
  test('on course is centred', () => {
    expect(cdi(45, 45).dots).toBeCloseTo(0);
    expect(cdi(45, 225).dots).toBeCloseTo(0);
    expect(cdi(45, 225).to).toBe(true);
  });
});

describe('pencil', () => {
  test('the farther fix sits on the card edge, the nearer in proportion (FTI Figure 6-12)', () => {
    const p = pencil(pointOn(180, 20), pointOn(90, 10));
    close(p.scale, 20);
    close(Math.hypot(p.a.x, p.a.y), 1);
    close(Math.hypot(p.f.x, p.f.y), 0.5);
    // The FTI reads "approximately 030°".
    expect(p.heading).toBeGreaterThan(20);
    expect(p.heading).toBeLessThan(35);
  });
});

describe('hint arc', () => {
  test('always holds the heading, and stays put while it does', () => {
    const rnd = seeded(7);
    let lo = null;
    let moves = 0;
    for (let h = 0; h < 720; h += 0.5) {
      const next = hintArc(lo, h, rnd);
      if (next !== lo) moves += 1;
      lo = next;
      const into = norm360(h - lo);
      expect(into).toBeGreaterThanOrEqual(1 - 1e-9);
      expect(into).toBeLessThanOrEqual(19 + 1e-9);
    }
    expect(moves).toBeLessThan(200);
  });
});

describe('scenarios', () => {
  test.each(KINDS)('%s: a clearance, a start heading, and the map reaches the start', (kind) => {
    const rnd = seeded(42);
    for (let i = 0; i < 100; i += 1) {
      const t = scenario(kind, { minD: 5, maxD: 15 }, rnd);
      expect(typeof t.clearance).toBe('string');
      expect(t.start.hdg).toBeGreaterThanOrEqual(1);
      expect(t.start.hdg).toBeLessThanOrEqual(360);
      expect(extentOf(t)).toBeGreaterThan(dmeOf(t.start));
    }
  });
  test.each(['intercepts', 'point', 'holding'])('%s: the start falls within the distances asked', (kind) => {
    const rnd = seeded(9);
    const ds = Array.from({ length: 100 }, () => dmeOf(scenario(kind, { minD: 5, maxD: 15 }, rnd).start));
    expect(Math.min(...ds)).toBeGreaterThanOrEqual(5 - 1e-9);
    expect(Math.max(...ds)).toBeLessThanOrEqual(15 + 1e-9);
  });
  test.each(['point', 'holding'])('%s: the fix is at least 4 NM from the start', (kind) => {
    const rnd = seeded(5);
    const gaps = Array.from({ length: 100 }, () => {
      const t = scenario(kind, { minD: 5, maxD: 15 }, rnd);
      return distance(t.start, t.fix);
    });
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(4);
  });
  test.each(['point', 'holding'])('%s: the fix is 40° to 140° of radial from the start', (kind) => {
    const rnd = seeded(17);
    for (let i = 0; i < 200; i += 1) {
      const t = scenario(kind, { minD: 5, maxD: 15 }, rnd);
      const off = Math.abs(angleDiff(t.fixRadial, radialOf(t.start)));
      expect(off).toBeGreaterThanOrEqual(39.5);
      expect(off).toBeLessThanOrEqual(140.5);
    }
  });
  test('point to point: the fix within the distances, said as radial/DME', () => {
    const rnd = seeded(11);
    for (let i = 0; i < 100; i += 1) {
      const t = scenario('point', { minD: 5, maxD: 15 }, rnd);
      expect(t.fixDme).toBeGreaterThanOrEqual(5);
      expect(t.fixDme).toBeLessThanOrEqual(15);
      expect(t.clearance).toMatch(/^Proceed direct to the \d{3}\/\d+\.$/);
    }
  });
  test('a hold is named by the side it lies on', () => {
    expect(cardinal(225)).toBe('southwest');
    const t = scenario('holding', {}, seeded(3));
    expect(t.clearance).toMatch(/^Hold (north|northeast|east|southeast|south|southwest|west|northwest) of /);
  });
});

describe('holding pattern', () => {
  test('a closed racetrack on the holding side', () => {
    const fix = { x: 0, y: 0 };
    const pts = holdPattern({ fix, inbound: 360, right: true }, 180);
    // Right turns inbound north: the pattern lies east of the inbound course.
    expect(Math.max(...pts.map((p) => p.x))).toBeCloseTo(2 * turnRadius(180), 6);
    expect(Math.min(...pts.map((p) => p.x))).toBeGreaterThan(-1e-9);
    // The outbound leg is a minute long, 3 NM at 180 knots, below the fix.
    expect(Math.min(...pts.map((p) => p.y))).toBeCloseTo(-3 - turnRadius(180), 6);
    const last = pts[pts.length - 1];
    close(last.x, 0);
    close(last.y, 0);
  });
});

describe('holding entries', () => {
  const hold = { fix: { x: 0, y: 0 }, inbound: 360, right: true };
  test.each([
    [360, 'direct'], [109, 'direct'], [291, 'direct'], [111, 'teardrop'], [140, 'teardrop'], [180, 'teardrop'], [181, 'parallel'], [220, 'parallel'], [289, 'parallel'],
  ])('right turns, inbound 360, arriving on %i: %s', (hdg, kind) => {
    expect(holdEntry(hold, hdg, 180).kind).toBe(kind);
  });
  test('left turns mirror right', () => {
    expect(holdEntry({ ...hold, right: false }, 140, 180).kind).toBe('parallel');
    expect(holdEntry({ ...hold, right: false }, 220, 180).kind).toBe('teardrop');
    expect(holdEntry({ ...hold, right: false }, 251, 180).kind).toBe('direct');
  });
  test.each([0, 90, 150, 200, 300])('arriving on %i, the path ends at the fix', (hdg) => {
    const { points } = holdEntry(hold, hdg, 180);
    close(points[points.length - 1].x, 0);
    close(points[points.length - 1].y, 0);
    expect(points.length).toBeGreaterThan(10);
  });
  test('a parallel entry goes out along the course and turns back through the holding side', () => {
    const { points } = holdEntry(hold, 220, 180);
    expect(Math.min(...points.map((p) => p.y))).toBeLessThan(-2.5);
    expect(Math.max(...points.map((p) => p.x))).toBeGreaterThan(1.5);
  });
  test('a teardrop goes out on the holding side', () => {
    const { points } = holdEntry(hold, 140, 180);
    expect(Math.max(...points.map((p) => p.x))).toBeGreaterThan(0.5);
  });
});

test('arcing: half off a fix on the arc, half off a radial', () => {
  const rnd = seeded(23);
  const tasks = Array.from({ length: 100 }, () => scenario('arcing', { minD: 5, maxD: 15 }, rnd));
  const offFix = tasks.filter((t) => t.fix);
  const offRadial = tasks.filter((t) => !t.fix);
  expect(offFix.length).toBeGreaterThan(20);
  expect(offRadial.length).toBeGreaterThan(20);
  offFix.forEach((t) => {
    close(dmeOf(t.fix), t.dme);
    expect(t.clearance).toMatch(/^Proceed direct to the \d{3}\/\d+\. Arc (counter)?clockwise at \d+ DME\.$/);
  });
  offRadial.forEach((t) => expect(t.clearance).toMatch(/^Track (in|out)bound on the \d{3} radial\. Arc (counter)?clockwise at \d+ DME\.$/));
});

describe('done', () => {
  const at = (radial, dme, hdg = 0, t = 0) => ({ ...pointOn(radial, dme), hdg, t });
  test('an intercept: within 2 radials and tracking the right way', () => {
    const task = { kind: 'intercepts', radial: 90, inbound: true };
    expect(progress(task, null, at(91.5, 10), 270).done).toBe(true);
    expect(progress(task, null, at(93, 10), 270).done).toBe(false);
    expect(progress(task, null, at(90, 10), 90).done).toBe(false); // outbound, wrong way
    expect(progress({ ...task, inbound: false }, null, at(90, 10), 100).done).toBe(true);
  });
  test('a point to point: within half a mile of the fix', () => {
    const task = { kind: 'point', fix: pointOn(45, 10) };
    expect(progress(task, null, at(45, 10.4), 0).done).toBe(true);
    expect(progress(task, null, at(45, 10.6), 0).done).toBe(false);
  });
  test('an arc: 10 radials on it, the way cleared, starting again if it is left', () => {
    const task = { kind: 'arcing', dme: 10, clockwise: true };
    let p = null;
    for (let r = 100; r <= 109; r += 1) {
      p = progress(task, p, at(r, 10.3), 0);
    }
    expect(p.done).toBe(false);
    p = progress(task, p, at(110.5, 9.7), 0);
    expect(p.done).toBe(true);
    // Counterclockwise sweeps nothing on a clockwise arc.
    p = null;
    for (let r = 120; r >= 100; r -= 1) p = progress(task, p, at(r, 10), 0);
    expect(p.done).toBe(false);
    // Off the arc in the middle: begins again.
    p = null;
    for (let r = 100; r <= 106; r += 1) p = progress(task, p, at(r, 10), 0);
    p = progress(task, p, at(107, 11), 0);
    for (let r = 108; r <= 115; r += 1) p = progress(task, p, at(r, 10), 0);
    expect(p.done).toBe(false);
  });
  test('a hold: back over the fix inbound after the entry', () => {
    const fix = pointOn(0, 10);
    const task = { kind: 'holding', fix, hold: { fix, inbound: 180, right: true } };
    let p = progress(task, null, { ...fix, t: 100 }, 180);
    expect(p.done).toBe(false);
    p = progress(task, p, { ...fix, t: 200 }, 180);
    expect(p.done).toBe(false);
    p = progress(task, p, { ...fix, t: 260 }, 90);
    expect(p.done).toBe(false);
    p = progress(task, p, { ...fix, t: 260 }, 185);
    expect(p.done).toBe(true);
  });
});

describe('the next task', () => {
  const rnd = seeded(31);
  const ac = { ...pointOn(90, 12), hdg: 270, t: 0 };
  test('flown on from where the aircraft is, only of the kinds asked', () => {
    for (let i = 0; i < 50; i += 1) {
      const t = nextTask({ kind: 'point' }, ac, ['point', 'holding'], { minD: 5, maxD: 15 }, rnd);
      expect(['point', 'holding']).toContain(t.kind);
      close(t.start.x, ac.x);
      close(t.start.y, ac.y);
    }
  });
  test('arc to radial: carry on round the arc to a radial ahead', () => {
    const prev = { kind: 'arcing', dme: 12, clockwise: true };
    for (let i = 0; i < 30; i += 1) {
      const t = nextTask(prev, ac, ['intercepts'], {}, rnd);
      expect(t.clearance).toMatch(/^Continue the arc clockwise and intercept the \d{3} radial (in|out)bound\.$/);
      const ahead = norm360(t.radial - 90);
      expect(ahead).toBeGreaterThanOrEqual(30);
      expect(ahead).toBeLessThanOrEqual(90);
    }
  });
  test('radial to arc: carry on along the radial to an arc ahead', () => {
    const out = { kind: 'intercepts', radial: 90, inbound: false };
    const inb = { kind: 'intercepts', radial: 90, inbound: true };
    for (let i = 0; i < 30; i += 1) {
      const a = nextTask(out, ac, ['arcing'], {}, rnd);
      expect(a.dme).toBeGreaterThan(12);
      expect(a.clearance).toMatch(/^Continue outbound on the 090 radial\. Arc /);
      const b = nextTask(inb, ac, ['arcing'], {}, rnd);
      expect(b.dme).toBeLessThan(12);
      expect(b.dme).toBeGreaterThanOrEqual(4);
    }
  });
  test('radial to hold: on the radial, ahead or at the VOR', () => {
    const inb = { kind: 'intercepts', radial: 90, inbound: true };
    for (let i = 0; i < 30; i += 1) {
      const t = nextTask(inb, ac, ['holding'], {}, rnd);
      expect(t.fixRadial).toBe(90);
      expect(t.fixDme).toBeLessThan(12);
    }
  });
  test('arc to hold: a point to point to the fix', () => {
    const prev = { kind: 'arcing', dme: 12, clockwise: false };
    for (let i = 0; i < 30; i += 1) {
      const t = nextTask(prev, ac, ['holding'], { minD: 5, maxD: 15 }, rnd);
      expect(t.clearance).toMatch(t.fixDme === 0 ? /^Hold .* of the VOR/ : /^Proceed direct to the \d{3}\/\d+ fix\. Hold /);
    }
  });
});

describe('leads (FTI §605 and §607)', () => {
  test('lead point DME: 0.9 NM short of the arc at 180 knots', () => {
    close(leadDme({ dme: 12, outbound: true }, 180), 11.1);
    close(leadDme({ dme: 12, outbound: false }, 180), 12.9);
    close(leadDme({ dme: 12, outbound: true }, 180, true), 10.2);
  });
  test('lead radial: 4.5 radials short on the 12 DME arc at 180 knots', () => {
    close(leadRadial({ radial: 180, arc: { dme: 12, clockwise: true } }, 180), 175.5);
    close(leadRadial({ radial: 180, arc: { dme: 12, clockwise: false } }, 180), 184.5);
    close(leadRadial({ radial: 180, arc: { dme: 12, clockwise: true } }, 180, true), 171);
  });
  test('the chained tasks carry what the leads need', () => {
    const rnd = seeded(41);
    const ac = { ...pointOn(90, 12), hdg: 270, t: 0 };
    const i = nextTask({ kind: 'arcing', dme: 12, clockwise: true }, ac, ['intercepts'], {}, rnd);
    expect(i.arc).toEqual({ dme: 12, clockwise: true });
    const a = nextTask({ kind: 'intercepts', radial: 90, inbound: false }, ac, ['arcing'], {}, rnd);
    expect(a.outbound).toBe(true);
  });
});

describe('custom tasks', () => {
  const base = { startRadial: 270, startDme: 10, hdg: 90 };
  test('each kind says its clearance and starts where asked', () => {
    const i = customTask({ ...base, kind: 'intercepts', radial: 45, inbound: true });
    expect(i.clearance).toBe('Intercept the 045 radial inbound.');
    close(dmeOf(i.start), 10);
    close(radialOf(i.start), 270);
    expect(i.start.hdg).toBe(90);
    expect(customTask({ ...base, kind: 'point', fixRadial: 180, fixDme: 12 }).clearance).toBe('Proceed direct to the 180/12.');
    const a = customTask({ ...base, kind: 'arcing', dme: 15, clockwise: true });
    expect(a.clearance).toBe('Track outbound on the 270 radial. Arc clockwise at 15 DME.');
    expect(a.outbound).toBe(true);
    expect(customTask({ ...base, kind: 'arcing', dme: 15, clockwise: false, fixRadial: 200 }).clearance)
      .toBe('Proceed direct to the 200/15. Arc counterclockwise at 15 DME.');
    expect(customTask({ ...base, kind: 'holding', fixRadial: 90, fixDme: 8, toward: true, right: false }).clearance)
      .toBe('Proceed direct to the 090/8 fix. Hold east of the 090/8 fix on the 090 radial, left turns, 1-minute legs.');
    expect(customTask({ ...base, kind: 'holding', fixRadial: 90, fixDme: 0, right: true }).clearance)
      .toBe('Hold east of the VOR on the 090 radial, right turns, 1-minute legs.');
  });
  test('what cannot be flown says why', () => {
    expect(customTask({ ...base, kind: 'point', fixRadial: 270, fixDme: 10 }).error).toBeTruthy();
    expect(customTask({ ...base, kind: 'arcing', dme: 10, clockwise: true }).error).toBeTruthy();
  });
});
