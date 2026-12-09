import { MAX_CONT, levelTorque, STALLS, issOf, levelNose, stallOf, stallSpeed, stepsOf, unusualAttitude, BASE_ALT, DRIFT, NO_DRIFT, PATTERNS, WORST, calm, driftOn, drifted, idealFlight, isSingle, missOf, nextLevel, offered, settingTimes, turnOn, NO_TURN, tuneFrom, stepFrom, takenByHand, takes, legsOf, marksOf, profileOf, setOf, settingsOf, startOf, step, turnRate } from './biModel';

// The patterns, not the free maneuvers.
const FLOWN = PATTERNS.filter((p) => !p.free).map((p) => p.id);

// Flown a minute at a setting from its own airspeed.
const hold = (set, single) => step({ ...startOf(single ? 'yankee' : 'oscar'), ...set, config: set.config ? 1 : 0 }, set, 60, single);

describe('a gouge setting does what it says', () => {
  test.each([
    ['level', 650, 0, 1.5, 0],
    ['level turn', 700, 25, 2, 0],
    ['climb', 900, 0, 3.5, 500],
    ['turning climb', 900, -25, 4, 500],
    ['667 fpm climb', 1000, -25, 4.5, 667],
    ['descent', 480, 25, 0, -500],
    ['800 fpm descent', 370, 25, -1, -800],
    ['30 degree turn', 750, 30, 2.5, 0],
    ['45 degree turn', 900, 45, 4, 0],
  ])('%s', (_, torque, bank, nose, vs) => {
    const s = hold({ torque, bank, nose, config: false }, false);
    expect(Math.abs(s.ias - 150)).toBeLessThan(3.01);
    expect(Math.abs(s.vs - vs)).toBeLessThan(75);
  });

  test.each([
    ['level', 900, 0, 5, 0, false],
    ['level turn', 1000, -21, 5.5, 0, false],
    ['descent', 500, 0, 3, -500, false],
    ['turning descent', 600, 21, 3, -500, false],
    ['dirty descent', 1000, 0, 0, -500, true],
  ])('Yankee %s', (_, torque, bank, nose, vs, config) => {
    const s = hold({ torque, bank, nose, config }, true);
    // The gouge's 600 ft-lbs turning settles about 124.
    expect(Math.abs(s.ias - 120)).toBeLessThan(5);
    expect(Math.abs(s.vs - vs)).toBeLessThan(75);
  });
});

test('25 degrees at 150 and 21 at 120 are about standard rate', () => {
  expect(turnRate({ ias: 150, bank: 25, alt: BASE_ALT })).toBeCloseTo(3, 1);
  expect(Math.abs(turnRate({ ias: 120, bank: 21, alt: BASE_ALT }) - 3)).toBeLessThan(0.15);
});

describe('flown right, a pattern comes out on heading, altitude and time', () => {
  const END = { turn: 268, oscar: 420, bravo: 750, charlie: 930, yankee: 485 };
  const ALT = { turn: 0, oscar: 0, bravo: 0, charlie: 0, yankee: null };
  test.each(FLOWN)('%s', (id) => {
    const { ends } = idealFlight(id);
    const e = ends[ends.length - 1];
    expect(Math.abs(Math.sin((e.hdg * Math.PI) / 360))).toBeLessThan(0.02);
    expect(Math.abs(e.t - END[id])).toBeLessThan(20);
    // The gouge's attitudes are to the half degree, so flown alone they drift a little.
    if (ALT[id] != null) expect(Math.abs(e.alt - BASE_ALT - ALT[id])).toBeLessThan(330);
    if (id === 'yankee') expect(Math.abs(ends[8].alt - BASE_ALT + 2000)).toBeLessThan(200);
  });
});

test('the settings are the changes in order', () => {
  expect(settingsOf('oscar')).toEqual({ torque: [650, 900, 650, 480, 650], bank: [0, -25, 0, 25, 0], nose: [1.5, 4, 1.5, 0, 1.5], hdg: [360], alt: [5000, 6000, 5000] });
  // The Charlie's 5,000 at e and 7,000 at h count.
  expect(settingsOf('charlie').alt).toEqual([5000, 6000, 5000, 6000, 7000, 5000]);
  expect(settingsOf('yankee').alt).toEqual([5000, 3500]);
  expect(settingsOf('bravo').alt).toEqual([5000]);
  expect(settingsOf('charlie').hdg).toEqual([360, 90, 180, 270, 360]);
  expect(settingsOf('yankee').hdg).toEqual([360, 180, 135, 315, 360]);
  expect(settingsOf('turn', 'right').bank).toEqual([0, 30, -30, 45, -45, 0]);
  expect(settingsOf('charlie').torque).toEqual([650, 1000, 1000, 480, 480, 900, 700, 900, 370, 650]);
});

test('every leg is one thing or the other', () => {
  FLOWN.forEach((id) => legsOf(id).forEach((l) => {
    expect(!!l.sec !== !!l.turn).toBe(true);
    expect(Math.sign(setOf(l).bank) !== 0).toBe(!!l.turn);
  }));
  expect(isSingle('yankee')).toBe(true);
});

describe('the letters', () => {
  test.each(FLOWN)('%s: a jump arrives as its leg is due, the Next settings that leg’s', (id) => {
    const legs = legsOf(id);
    const list = settingsOf(id);
    const flight = idealFlight(id);
    marksOf(id, 'left', flight).forEach((m) => {
      const { s, set, next } = m.jump;
      expect(Math.hypot(s.x - m.x, s.y - m.y)).toBeLessThan(0.4);
      ['torque', 'bank', 'nose'].forEach((k) => { if (!(id === 'charlie' && k === 'nose' && m.letter === 'd')) expect(set[k]).toBe(list[k][next[k] - 1]); });
      expect(set.torque).toBe(s.torque);
      // The legs agree: what each Next offers is the next change there is.
      ['torque', 'bank', 'nose'].forEach((k) => {
        if (next[k] < list[k].length) expect(legs.some((l) => l[k] === list[k][next[k]])).toBe(true);
      });
    });
  });

  test('Charlie d is level at 1000 ft-lbs, with the turn and 480 next', () => {
    const d = marksOf('charlie', 'left', idealFlight('charlie')).find((m) => m.letter === 'd').jump;
    const list = settingsOf('charlie');
    expect(d.s.alt).toBe(BASE_ALT + 1000);
    expect(d.clock).toBe(265);
    expect(d.set).toEqual({ torque: 1000, bank: 0, nose: 0, config: false, flaps: 0, gear: false });
    expect([list.torque[d.next.torque], list.bank[d.next.bank], list.nose[d.next.nose], list.hdg[d.next.hdg]]).toEqual([480, 25, 2, 180]);
  });

  test('Yankee h arrives with the flaps and gear down', () => {
    expect(marksOf('yankee', 'left', idealFlight('yankee')).find((m) => m.letter === 'h').jump.set.config).toBe(true);
  });
});

describe('Next goes by the clock', () => {
  const flight = idealFlight('charlie');
  const list = settingsOf('charlie');
  const times = settingTimes('charlie', 'left', flight);
  const shows = (k, clock, taken = 1) => list[k][offered(times[k], taken, clock)];

  test('the Charlie\'s settings are due at its published times', () => {
    expect(times.bank.map(Math.round)).toEqual([0, 60, 150, 270, 300, 420, 540, 630, 750, 900]);
  });

  test('touching no Next at all, each still offers what is due', () => {
    expect([shows('torque', 50), shows('bank', 50), shows('nose', 50)]).toEqual([1000, -25, 4.5]);
    expect([shows('torque', 140), shows('bank', 140), shows('nose', 140)]).toEqual([1000, 0, 1.5]);
    expect([shows('torque', 262), shows('bank', 262), shows('nose', 262)]).toEqual([480, 25, 2]);
    expect([shows('torque', 295), shows('bank', 295), shows('nose', 295)]).toEqual([480, 25, 0]);
    expect([shows('torque', 415), shows('bank', 415), shows('nose', 415)]).toEqual([900, 0, 3.5]);
    expect([shows('torque', 535), shows('bank', 535), shows('nose', 535)]).toEqual([700, -25, 2]);
    expect([shows('torque', 745), shows('bank', 745), shows('nose', 745)]).toEqual([370, 25, -1]);
    expect([shows('torque', 895), shows('bank', 895), shows('nose', 895)]).toEqual([650, 0, 1.5]);
  });

  test('taken by a click near its time, and not by one long before', () => {
    expect(takes('bank', times.bank, 3, 200)).toBe(false);
    expect(takes('bank', times.bank, 3, 262)).toBe(true);
    expect(takes('hdg', times.hdg, 2, 200)).toBe(true);
  });

  test('a heading correction on leg c moves nothing', () => {
    expect(takenByHand('bank', 25, 15, times.bank, 3, 180)).toBe(false);
    expect(takenByHand('bank', 25, 25, times.bank, 3, 180)).toBe(false);
    expect(takenByHand('bank', 25, 25, times.bank, 3, 266)).toBe(true);
    expect(takenByHand('bank', 0, 5, times.bank, 2, 150)).toBe(false);
  });

  test('pressing all three at every letter flies the Charlie', () => {
    const taken = { torque: 1, bank: 1, nose: 1 };
    const got = [56, 147, 267, 299, 417, 537, 627, 747, 897].map((clock) => Object.keys(taken).map((k) => {
      const i = offered(times[k], taken[k], clock);
      if (takes(k, times[k], i, clock)) taken[k] = i + 1;
      return list[k][i];
    }));
    expect(got).toEqual([
      [1000, -25, 4.5], [1000, 0, 1.5], [480, 25, 2], [480, 25, 0], [900, 0, 3.5], [700, -25, 2], [900, 0, 3.5], [370, 25, -1], [650, 0, 1.5],
    ]);
  });

  test('a letter reached 40 seconds late still offers its settings', () => {
    expect([shows('torque', 190), shows('bank', 190), shows('nose', 190)]).toEqual([1000, 0, 1.5]);
    expect([shows('torque', 790), shows('bank', 790), shows('nose', 790)]).toEqual([370, 25, -1]);
  });

  test('the altitude is the next target on the chart', () => {
    const alts = (id, clocks) => {
      const { alt } = settingTimes(id, 'left', idealFlight(id));
      return clocks.map((t) => settingsOf(id).alt[nextLevel(alt, t)]);
    };
    // Level, climbing, level, descending, climbing, level, climbing, descending, finished.
    expect(alts('charlie', [30, 100, 200, 350, 450, 600, 700, 800, 910])).toEqual([6000, 6000, 5000, 5000, 6000, 7000, 7000, 5000, undefined]);
    expect(alts('oscar', [30, 100, 200, 300, 370])).toEqual([6000, 6000, 5000, 5000, undefined]);
    expect(alts('yankee', [30, 200, 310])).toEqual([3500, 3500, undefined]);
    expect(alts('bravo', [0, 100])).toEqual([undefined, undefined]);
  });

  test.each(FLOWN)('%s: flown on Next alone, every letter offers its own settings', (id) => {
    const f = idealFlight(id);
    const t = settingTimes(id, 'left', f);
    marksOf(id, 'left', f).forEach(({ jump }) => {
      ['torque', 'bank', 'nose', 'hdg'].forEach((k) => expect(offered(t[k], jump.next[k], jump.clock)).toBe(jump.next[k]));
    });
  });
});

test('a button goes to the next even step from what the aircraft has', () => {
  expect(stepFrom('torque', 870, 1)).toBe(900);
  expect(stepFrom('torque', 870, -1)).toBe(850);
  expect(stepFrom('torque', 892, 1)).toBe(950);
  expect(stepFrom('torque', 650, -1)).toBe(600);
  expect(stepFrom('bank', 1.9, -1)).toBe(0);
  expect(stepFrom('bank', -25, 1)).toBe(-20);
  expect(stepFrom('bank', -5, 1)).toBe(0);
  expect(stepFrom('nose', 1.5, 1)).toBe(2);
  expect(stepFrom('nose', 0, -1)).toBe(-0.5);
});

test('a press misses by little, and never by enough to lose its step', () => {
  Object.keys(DRIFT).forEach((k) => {
    const by = DRIFT[k].step;
    for (const r of [0, 0.999999]) {
      expect(stepFrom(k, by + missOf(k, by, () => r), 1)).toBeCloseTo(2 * by);
      expect(stepFrom(k, by + missOf(k, by, () => r), -1)).toBeCloseTo(0);
    }
  });
  expect(Math.abs(missOf('torque', 420, () => 0))).toBeLessThanOrEqual(40);
});

test('touching a control ends what disturbs it, and only that', () => {
  let d = { ...NO_DRIFT, gusts: { torque: { t: 3, last: 15, size: 40, a: 0, b: 0 }, bank: { t: 3, last: 15, size: 2, a: 0, b: 0 } } };
  d = driftOn(d, 0.1);
  expect(Math.abs(d.off.torque)).toBeGreaterThan(0);
  const after = driftOn(calm(d, 'torque'), 0.1);
  expect(after.off.torque).toBe(0);
  expect(Math.abs(after.off.bank)).toBeGreaterThan(0);
});

test('random drift: every control is disturbed, never past its most, and it dies away', () => {
  let seed = 1;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let d = NO_DRIFT;
  const seen = { torque: 0, bank: 0, nose: 0 };
  for (let t = 0; t < 600; t += 0.1) {
    d = driftOn(d, 0.1, random);
    Object.keys(seen).forEach((k) => { seen[k] = Math.max(seen[k], Math.abs(d.off[k])); });
  }
  Object.keys(seen).forEach((k) => {
    expect(seen[k]).toBeGreaterThan(DRIFT[k].max / 2);
    expect(seen[k]).toBeLessThanOrEqual(DRIFT[k].max);
  });
  for (let t = 0; t < 30; t += 0.1) d = { ...driftOn(d, 0.1, random), wait: { torque: 99, bank: 99, nose: 99 } };
  expect(d.off).toEqual({ torque: 0, bank: 0, nose: 0 });
  const set = { torque: 650, bank: 0, nose: 1.5, config: false };
  expect(drifted(set, NO_DRIFT)).toEqual(set);
});

test.each(FLOWN)('%s: the side view runs forward in time from base altitude', (id) => {
  const { line, marks } = profileOf(id, idealFlight(id));
  expect(line[0]).toEqual({ t: 0, alt: BASE_ALT });
  line.slice(1).forEach((p, i) => expect(p.t).toBeGreaterThanOrEqual(line[i].t));
  expect(marks.length).toBeGreaterThan(0);
});

test('the VSI lags, settling in 6 to 9 seconds', () => {
  let s = { ...startOf('oscar'), nose: 3.5 };
  const after = (sec) => { s = step(s, { torque: 900, bank: 0, nose: 3.5 }, sec); return s.vsi / s.vs; };
  expect(after(2.5)).toBeLessThan(0.7);
  expect(after(5)).toBeGreaterThan(0.9);
});

describe('the turn pattern goes by the turning', () => {
  const run = (banks) => {
    let s = startOf('turn');
    let tp = NO_TURN;
    let firstTurn = 'left';
    return banks.map(([bank, sec]) => {
      for (let i = 0; i < sec * 10; i += 1) {
        const from = s;
        s = step(s, { torque: 750, bank, nose: 2.5 }, 0.1);
        tp = turnOn(tp, from, s, legsOf('turn', firstTurn));
        if (tp.first) firstTurn = tp.first;
      }
      return `${tp.leg} ${firstTurn}`;
    });
  };
  test('either way, however long the straight, to the rollout', () => {
    expect(run([[0, 100], [-30, 52], [30, 52], [-45, 62], [45, 66], [0, 10]]))
      .toEqual(['0 left', '1 left', '2 left', '3 left', '4 left', '5 left']);
    expect(run([[0, 5], [30, 52], [-30, 52]])).toEqual(['0 left', '1 right', '2 right']);
  });
  test('a correction is neither the first turn nor a reversal', () => {
    expect(run([[10, 5], [-10, 5], [-30, 20], [0, 6], [15, 2], [-30, 5]]).map((x) => x[0])).toEqual(['0', '0', '1', '1', '1', '1']);
  });
  test('begun the wrong way, turned back', () => {
    expect(run([[-30, 4], [30, 20]])).toEqual(['1 left', '1 right']);
  });
});

describe('the drift settings', () => {
  const after = (tune, sec) => {
    let d = NO_DRIFT;
    for (let i = 0; i < sec * 10; i += 1) d = driftOn(d, 0.1, () => 0.9, tune);
    return d;
  };
  const only = (nose) => tuneFrom({ nose, torque: { most: 0, max: 0 }, bank: { most: 0, max: 0 } });
  test('creep leaves the nose off what was set until it is touched', () => {
    const d = after(only({ max: 0, creep: 1 }), 10);
    expect(Math.abs(d.off.nose)).toBeGreaterThan(0.5);
    expect(Math.abs(d.off.nose)).toBeLessThanOrEqual(1.01);
    expect(d.off.bank).toBeCloseTo(0);
    expect(calm(d, 'nose').off.nose).toBe(0);
    expect(Math.abs(driftOn(calm(d, 'nose'), 0.1, () => 0.9, only({ max: 0, creep: 1 })).off.nose)).toBeLessThan(0.02);
    expect(Math.abs(after(only({ max: 0, creep: 2 }), 300).off.nose)).toBeLessThanOrEqual(3);
  });
  test('each at nothing is nothing, and a bad saved one is the default', () => {
    expect(missOf('nose', 3, () => 1, only({ most: 0 }))).toBe(0);
    expect(after(only({ max: 0 }), 60).off.nose).toBeCloseTo(0);
    expect(tuneFrom({ nose: { max: 99, wait: 'x' } })).toEqual(tuneFrom(null));
    expect(tuneFrom(WORST)).toEqual(WORST);
    expect(WORST.nose).toEqual({ most: 2.1, max: 2, wait: 1, creep: 2 });
    expect(missOf('nose', 9, () => 1)).toBeCloseTo(DRIFT.nose.most);
  });
});

describe('stalls', () => {
  const at = (flaps, gear, torque, bank = 0) => ({ ...startOf('stalls'), flaps, gear, torque, bank });

  test('the stall speeds are NATOPS Fig. 11.7-1 at 9,000 lb', () => {
    expect(stallSpeed(at(0, 0, 0))).toBeCloseTo(82.9, 1);
    expect(stallSpeed(at(0.5, 1, 0))).toBeCloseTo(78.5, 1);
    expect(stallSpeed(at(1, 1, 0))).toBeCloseTo(76.3, 1);
    // 30 degrees of bank adds about 6 knots; full power takes off 11 clean.
    expect(stallSpeed(at(0, 0, 0, 30)) - stallSpeed(at(0, 0, 0))).toBeCloseTo(6, 0);
    expect(stallSpeed(at(0, 0, 0)) - stallSpeed(at(0, 0, MAX_CONT))).toBeCloseTo(11, 1);
  });

  test('gear down, approach flaps: 650 ft-lbs holds 120 KIAS level', () => {
    expect(Math.abs(levelTorque({ ias: 120, bank: 0, flaps: 0.5, gear: 1 }) - 650)).toBeLessThan(5);
  });

  test('the horn and light come first, the buffet with the stall when the flaps are full', () => {
    const clean = { ...at(0, 0, 0), ias: 86 };
    expect(stallOf(clean)).toMatchObject({ warn: true, buffet: true, stalled: false });
    const dirty = { ...at(1, 1, 0), ias: 80 };
    expect(stallOf(dirty)).toMatchObject({ warn: true, buffet: false, stalled: false });
    expect(stallOf({ ...at(0, 0, 0), ias: 120 }).warn).toBe(false);
  });

  test('held at idle and level it stalls, mushes without breaking, and climbs out at max continuous', () => {
    let s = at(0, 0, 0);
    for (let t = 0; t < 60; t += 0.5) s = step(s, { torque: 0, bank: 0, nose: Math.min(15, levelNose(s, false)), flaps: 0, gear: false }, 0.5, false);
    expect(stallOf(s).stalled || stallOf(s).warn).toBe(true);
    expect(s.ias).toBeGreaterThan(70);
    for (let t = 0; t < 30; t += 0.5) s = step(s, { torque: MAX_CONT, bank: 0, nose: s.nose, flaps: 0, gear: false }, 0.5, false);
    expect(s.vs).toBeGreaterThan(500);
    expect(stallOf(s).warn).toBe(false);
  });

  test('the low speed cue starts 8 knots above the stall, about 91 clean', () => {
    expect(issOf(at(0, 0, 1000, 45))).toBeCloseTo(90.9, 1);
  });

  test('each entry\'s Nexts are its FTI steps, ending in the recovery', () => {
    STALLS.forEach((e) => expect(stepsOf('stalls', e.id).torque.slice(-1)[0]).toBe(MAX_CONT));
    expect(stepsOf('stalls', 'turn').torque).toEqual([400, 300, MAX_CONT]);
    expect(stepsOf('ua')).toEqual({ torque: [650], bank: [0], nose: [1.5] });
  });

  test('an unusual attitude is nose high and slow or nose low, steep and fast', () => {
    let n = 0;
    const random = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; };
    for (let i = 0; i < 50; i += 1) {
      const u = unusualAttitude(random);
      if (u.kind === 'high') expect(u.nose > 10 && u.ias < 140).toBe(true);
      else expect(u.nose < -7 && Math.abs(u.bank) >= 35 && u.ias > 165).toBe(true);
    }
  });
});
