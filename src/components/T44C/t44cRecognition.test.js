import {
  ALT_WARN_AT, cabinOf, CHOOSE, EFFECTS, EP_CHOICES, FAILURES, GEAR_GREENS, GEAR_HANDLE, lightsFor, ONSET, PHASES, SCENARIOS, T44C_RECOGNITION,
} from './t44cRecognition';
import { createRecognitionStore } from './t44cRecognitionStore';
import { T44C_LIMITS } from './t44cData';
import { T44C_POSTER } from './t44cPoster';

const spots = T44C_POSTER.regions.flatMap((r) => r.spots || []);
// The screens a failure puts out, leaving the gear lights every stage with the gear up puts out.
const GEAR = [GEAR_HANDLE, ...GEAR_GREENS];
const failScreens = (snap) => snap.screens.filter((x) => !GEAR.includes(x));
const hasSpot = (w) => spots.some((s) => s.box && (s.action === w || (s.actions || []).includes(w)));

describe('EP recognition data', () => {
  test('every scenario names a listed EP and listed failures', () => {
    const eps = new Set(EP_CHOICES.map((c) => c.id));
    SCENARIOS.forEach((s) => {
      expect(eps.has(s.ep)).toBe(true);
      s.failed.forEach((f) => expect(FAILURES[f]).toBeDefined());
      expect(PHASES[s.phase]).toBeDefined();
    });
  });

  test('every light a scenario lights has a poster spot, both sides', () => {
    SCENARIOS.forEach((s) => {
      const names = [...(s.lights || []), ...Object.values(s.inspect || {}).flatMap((i) => [...i.lights, ...i.drop])];
      ['L', 'R'].forEach((side) => lightsFor(names, side).forEach((w) => expect([s.id, w, hasSpot(w)]).toEqual([s.id, w, true])));
    });
  });

  test('normal cruise is within maximum continuous at 1900', () => {
    const e = PHASES.cruise.engine;
    expect(e.trq).toBeLessThanOrEqual(Number(T44C_LIMITS.maxContTq1900));
    expect(e.itt).toBeLessThanOrEqual(Number(T44C_LIMITS.maxContItt));
    expect(e.n1).toBeLessThanOrEqual(Number(T44C_LIMITS.maxContN1));
    expect(e.oilP).toBeGreaterThanOrEqual(85);
    expect(e.oilP).toBeLessThanOrEqual(100);
  });

  test('a card shows the whole EP and names the way its tree goes', () => {
    const card = (id) => T44C_RECOGNITION.find((c) => c.id === id);
    const texts = (id) => card(id).rows.filter((r) => r.id).map((r) => `${r.num} ${r.text}`);
    // Every branch is on the card; `fork` is this failure's.
    expect(texts('rec-chip-secondary-cruise')).toHaveLength(5);
    expect(card('rec-chip-secondary-cruise').fork).toBe('secondary');
    expect(card('rec-chip-cruise').fork).toBe('none');
    expect(card('rec-chip-cruise').rows.filter((r) => r.opt).map((r) => r.opt)).toEqual(['secondary', 'none']);
    // The Emergency Shutdown Checklist's six, and Alternate Prop Feathering's four under it.
    expect(texts('rec-flameout-cruise')).toHaveLength(10);
    expect(card('rec-no-feather-cruise').fork).toBe('nofeather');
    expect(card('rec-flameout-cruise').fork).toBe('nofire');
    expect(card('rec-fire-cruise').fork).toBe('fire');
    expect(card('rec-fire-cruise').rows.find((r) => r.decision).ask.map((o) => o.id)).toEqual(['fire', 'nofeather', 'nofire']);
    expect(card('rec-limiter-same-se').rows.filter((r) => r.opt).map((r) => r.opt)).toEqual(['same', 'opposite']);
    // A card with no tree has no fork.
    expect(card('rec-boost-cruise').fork).toBeUndefined();
    // Step ids are the card's own, so two cards on one EP keep their answers apart.
    expect(card('rec-gov-overspeed-cruise').rows[0].id).not.toEqual(card('rec-gov-feather-climb').rows[0].id);
  });
});

describe('EP recognition store', () => {
  jest.useFakeTimers();
  const snap = (store) => store.getSnapshot();

  test('the failed side is drawn as the card opens and is the answer', () => {
    const store = createRecognitionStore(() => 0.9);
    store.open('rec-fire-cruise');
    expect(snap(store).lights).toEqual([]);
    jest.advanceTimersByTime(ONSET * 1000);
    expect(store.answer()).toEqual({ side: 'R', failed: ['fire'] });
    expect(snap(store).lights).toEqual(['RH FIRE', 'RH FIRE EXT', 'FAULT WARNING']);
    store.dispose();
  });

  test('a flamed-out engine falls; the other holds', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-flameout-cruise');
    jest.advanceTimersByTime(30000);
    const { L, R } = snap(store).readouts;
    expect(Number(L.trq)).toBeLessThan(50);
    expect(Number(L.ff)).toBe(0);
    expect(Number(R.trq)).toBeGreaterThan(1400);
    store.dispose();
  });

  test('the crossfeed check shows the failed boost pump for a moment', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-boost-cruise');
    jest.advanceTimersByTime(ONSET * 1000);
    jest.advanceTimersByTime(2000);
    expect(snap(store).lights).toEqual(['FUEL CROSSFEED', 'FAULT WARNING']);
    expect(store.press(['FAULT WARNING'])).toBe(true);
    expect(snap(store).lights).toEqual(['FUEL CROSSFEED']);
    expect(store.inspect(['Prop Lever'])).toBe(false);
    expect(store.inspect(['Crossfeed'])).toBe(true);
    // The red FUEL PRESSURE light coming on again flashes FAULT WARNING again.
    expect(snap(store).lights).toEqual(['L FUEL PRESSURE', 'FAULT WARNING']);
    expect(snap(store).blinking).toEqual(['FAULT WARNING']);
    jest.advanceTimersByTime(4000);
    expect(snap(store).lights).toEqual(['FUEL CROSSFEED', 'FAULT WARNING']);
    store.dispose();
  });

  test('a fuel leak takes its gauge down', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-leak-cruise');
    jest.advanceTimersByTime(15000);
    expect(Number(snap(store).readouts.L.qty)).toBeLessThan(960);
    expect(Number(snap(store).readouts.R.qty)).toBe(1000);
    store.dispose();
  });

  const ids = (scn) => T44C_RECOGNITION.find((c) => c.id === scn).rows.filter((r) => r.id).map((r) => r.id);

  test('play holds normal flight until the onset, then the failure', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-flameout-cruise');
    store.play();
    jest.advanceTimersByTime((ONSET - 1) * 1000);
    expect(Number(snap(store).readouts.L.trq)).toBeGreaterThan(1400);
    jest.advanceTimersByTime(15000);
    expect(Number(snap(store).readouts.L.trq)).toBeLessThan(50);
    store.dispose();
  });

  test('the shutdown steps move the failed engine: feather, then fuel cutoff', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-gov-overspeed-cruise');
    const [, idle, feather] = ids('rec-gov-overspeed-cruise');
    store.skip([idle]);
    store.skip([feather]);
    jest.advanceTimersByTime(20000);
    const { L, R } = snap(store).readouts;
    expect(Number(L.np)).toBeLessThan(220);
    expect(Number(L.np)).toBeGreaterThan(180);
    expect(Number(R.np)).toBe(1900);
    store.dispose();
  });

  test('fuel cutoff stops a feathered prop and lights GEN OUT; nothing rises', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-flameout-cruise');
    jest.advanceTimersByTime(20000);
    const [idle, feather, cutoff] = ids('rec-flameout-cruise');
    store.skip([idle]);
    jest.advanceTimersByTime(5000);
    // Power to idle does not raise a flamed-out engine.
    expect(Number(snap(store).readouts.L.n1)).toBeLessThan(15);
    store.skip([feather]);
    store.skip([cutoff]);
    jest.advanceTimersByTime(30000);
    expect(snap(store).readouts.L.ff).toBe('0');
    expect(Number(snap(store).readouts.L.np)).toBeLessThan(5);
    expect(snap(store).lights).toContain('LH GEN OUT');
    expect(snap(store).blinking).toEqual(['FAULT WARNING']);
    store.dispose();
  });

  test('a windmilling airstart relights both engines and Power brings them back', () => {
    const store = createRecognitionStore();
    store.open('rec-dual-flameout-cruise');
    jest.advanceTimersByTime(20000);
    const steps = ids('rec-dual-flameout-cruise');
    steps.slice(0, 6).forEach((id) => store.skip([id]));
    jest.advanceTimersByTime(20000);
    expect(Number(snap(store).readouts.R.n1)).toBeGreaterThan(50);
    store.skip([steps[6]]);
    jest.advanceTimersByTime(30000);
    expect(Number(snap(store).readouts.L.trq)).toBeGreaterThan(1400);
    store.dispose();
  });

  test('the gang bar puts out every engine gauge and light', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-fire-deck');
    jest.advanceTimersByTime(ONSET * 1000);
    expect(snap(store).lights.length).toBeGreaterThan(0);
    store.skip(ids('rec-fire-deck'));
    expect(snap(store).readouts.L).toEqual({});
    expect(snap(store).lights).toEqual([]);
    store.dispose();
  });

  test('a prop overspeed starts normal and then runs up to 2288', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-gov-overspeed-cruise');
    jest.advanceTimersByTime(1000);
    expect(snap(store).readouts.L.np).toBe('1900');
    jest.advanceTimersByTime(ONSET * 1000);
    const mid = Number(snap(store).readouts.L.np);
    expect(mid).toBeGreaterThan(1900);
    expect(mid).toBeLessThan(2288);
    jest.advanceTimersByTime(15000);
    expect(snap(store).readouts.L.np).toBe('2288');
    store.dispose();
  });

  test('a failure is offered at every stage it lists, one card each', () => {
    expect(T44C_RECOGNITION.map((c) => c.id)).toContain('rec-flameout-roll');
    expect(T44C_RECOGNITION.map((c) => c.id)).toContain('rec-flameout-climb');
    expect(new Set(T44C_RECOGNITION.map((c) => c.id)).size).toBe(T44C_RECOGNITION.length);
  });

  test('every effect matches a step on some card', () => {
    const texts = T44C_RECOGNITION.flatMap((c) => c.rows.filter((r) => r.id).map((r) => r.text));
    EFFECTS.forEach((e) => expect([e.id, texts.some((t) => e.match.test(t))]).toEqual([e.id, true]));
  });

  test('single-engine cruise: the secured engine is out, its GEN OUT lit, from the start', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-limiter-opposite-se');
    // L failed limiter, opposite side: the right engine is the secured one.
    expect(snap(store).readouts.R.trq).toBe('0');
    expect(snap(store).readouts.R.ff).toBe('0');
    // Lit as the stage opens, FAULT WARNING flashing until it is pressed.
    expect(snap(store).lights).toEqual(['RH GEN OUT', 'FAULT WARNING']);
    expect(store.press(['FAULT WARNING'])).toBe(true);
    expect(snap(store).lights).toEqual(['RH GEN OUT']);
    expect(Number(snap(store).readouts.B.amps)).toBe(0);
    jest.advanceTimersByTime((ONSET + 15) * 1000);
    expect(Number(snap(store).readouts.B.amps)).toBeLessThan(-20);
    expect(failScreens(snap(store))).toEqual([]);
    store.dispose();
  });

  test('a same-side current limiter puts out that PFD and fuel quantity', () => {
    const store = createRecognitionStore(() => 0.9);
    store.open('rec-limiter-same-se');
    expect(snap(store).readouts.R.qty).toBe('1000');
    jest.advanceTimersByTime((ONSET + 5) * 1000);
    expect(snap(store).readouts.R.qty).toBe('0');
    expect(failScreens(snap(store))).toEqual(['RH PFD']);
    expect(snap(store).lights).toEqual(['RH GEN OUT', 'FAULT WARNING']);
    expect(store.press(['FAULT WARNING'])).toBe(true);
    expect(store.press(['FAULT WARNING'])).toBe(false); // not flashing: an ordinary click
    expect(store.answer()).toEqual({ side: 'R', failed: ['limiterSame'] });
    store.dispose();
  });

  test('steps that are not memory items are shown; memory items are typed', () => {
    const rows = (id) => T44C_RECOGNITION.find((c) => c.id === id).rows.filter((r) => r.id);
    expect(rows('rec-boost-cruise').every((r) => r.shown)).toBe(true);
    expect(rows('rec-flameout-cruise').filter((r) => r.branch !== 'nofeather').every((r) => r.critical && !r.shown)).toBe(true);
    // A step nothing on the poster does is clicked on the card; one the poster does is not.
    expect(rows('rec-boost-cruise').find((r) => /^Land as soon/.test(r.text)).tap).toBe(true);
    expect(rows('rec-boost-cruise').find((r) => /^Crossfeed/.test(r.text)).tap).toBeUndefined();
  });

  test('a flamed-out engine drops its generator below 40 percent N1, and FAULT WARNING flashes', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-flameout-cruise');
    jest.advanceTimersByTime(ONSET * 1000);
    expect(snap(store).lights).toEqual([]);
    let seen = null;
    for (let i = 0; i < 80 && !seen; i += 1) {
      jest.advanceTimersByTime(250);
      if (snap(store).lights.includes('LH GEN OUT')) seen = Number(snap(store).readouts.L.n1);
    }
    expect(seen).toBeLessThan(40);
    expect(seen).toBeGreaterThan(30);
    expect(snap(store).readouts.L.gen).toBe('0.00');
    expect(snap(store).blinking).toEqual(['FAULT WARNING']);
    store.dispose();
  });

  test('on deck everything reads the runup low idle', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-fire-deck');
    const { L, S } = snap(store).readouts;
    expect(L).toMatchObject({ trq: '108', np: '973', n1: '52.0', gen: '0.23' });
    expect(S).toMatchObject({ suction: '4.3', pneumatic: '6.2' });
    store.dispose();
  });
});

describe('EP recognition: the secondaries and pressurization', () => {
  jest.useFakeTimers();
  const snap = (store) => store.getSnapshot();
  const card = (id) => T44C_RECOGNITION.find((c) => c.id === id);
  const stepId = (id, text) => card(id).rows.find((r) => r.id && r.text.startsWith(text)).id;

  test('Choose EP lists every failure once, by name', () => {
    const ids = CHOOSE.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(CHOOSE.every((c) => c.label)).toBe(true);
    expect(SCENARIOS.every((s) => ids.includes(s.failure))).toBe(true);
  });

  test('cabin altitude follows the standard atmosphere', () => {
    expect(cabinOf(20000, 4.6)).toBeGreaterThan(6000);
    expect(cabinOf(20000, 4.6)).toBeLessThan(ALT_WARN_AT);
    expect(Math.abs(cabinOf(20000, 0) - 20000)).toBeLessThan(1);
  });

  test('a pressurization loss climbs the cabin to ALT WARN, and descending brings it down', () => {
    const store = createRecognitionStore();
    store.open('rec-press-lost-cruise');
    expect(Number(snap(store).readouts.C.diff)).toBeCloseTo(4.6, 1);
    expect(snap(store).lights).not.toContain('ALT WARN');
    jest.advanceTimersByTime((ONSET + 60) * 1000);
    expect(Number(snap(store).readouts.C.cabin)).toBeGreaterThan(ALT_WARN_AT);
    expect(Number(snap(store).readouts.C.climb)).toBeGreaterThan(0);
    expect(snap(store).lights).toContain('ALT WARN');
    store.skip([stepId('rec-press-lost-cruise', 'Descend')]);
    jest.advanceTimersByTime(200 * 1000);
    // Down to 10,000 ft, the cabin with it: ALT WARN (9,500 to 10,000 ft) may stay lit there.
    expect(Number(snap(store).readouts.A.alt)).toBe(10000);
    expect(Number(snap(store).readouts.C.cabin)).toBeLessThanOrEqual(10000);
    store.dispose();
  });

  test('holding TEST restores pressurization only where it is restored', () => {
    ['rec-press-restored-cruise', 'rec-press-lost-cruise'].forEach((id, i) => {
      const store = createRecognitionStore();
      store.open(id);
      jest.advanceTimersByTime((ONSET + 40) * 1000);
      store.skip([stepId(id, 'Press dump test switch')]);
      jest.advanceTimersByTime(60 * 1000);
      const diff = Number(snap(store).readouts.C.diff);
      if (i === 0) expect(diff).toBeCloseTo(4.6, 1); else expect(diff).toBeLessThan(3);
      store.dispose();
    });
  });

  test('a card with a lead fails only once its control is worked', () => {
    const store = createRecognitionStore();
    store.open('rec-deice-over-cruise');
    jest.advanceTimersByTime((ONSET + 10) * 1000);
    expect(Number(snap(store).readouts.B.prop)).toBeLessThan(23);
    expect(store.press(['Propeller deicer'])).toBe(true);
    jest.advanceTimersByTime(5 * 1000);
    expect(Number(snap(store).readouts.B.prop)).toBeGreaterThan(23);
    store.dispose();
  });

  test('the landing gear: handle light lit, greens out, until the gear is pumped down', () => {
    const id = 'rec-gear-approach';
    const store = createRecognitionStore();
    store.open(id);
    expect(snap(store).screens).toEqual(expect.arrayContaining(GEAR));
    store.press(['Landing Gear']);
    jest.advanceTimersByTime(1000);
    expect(snap(store).screens).not.toContain(GEAR_HANDLE);
    store.skip([stepId(id, 'Landing Gear Handle - Ensure selected UP')]);
    expect(snap(store).screens).toContain(GEAR_HANDLE);
    store.skip([stepId(id, 'Landing Gear handle - DN'), stepId(id, 'Manual extension handle')]);
    jest.advanceTimersByTime(4000);
    expect(snap(store).screens).toEqual([GEAR_HANDLE]);
    store.skip([stepId(id, 'Landing Gear position (visual)')]);
    expect(snap(store).said).toMatch(/down/);
    store.dispose();
  });

  test('the loadmeter: the battery off clears the charge, and the excess only where it was the charge', () => {
    const cases = { 'rec-loadmeter-relay-se': [true, true], 'rec-loadmeter-charge-se': [false, false], 'rec-loadmeter-ground-se': [false, true] };
    Object.entries(cases).forEach(([id, [charging, over]]) => {
      const store = createRecognitionStore(() => 0.9);
      store.open(id);
      jest.advanceTimersByTime((ONSET + 10) * 1000);
      const on = snap(store).readouts.L.gen === '0.00' ? 'R' : 'L';
      expect(Number(snap(store).readouts[on].gen)).toBeGreaterThan(1);
      expect(Number(snap(store).readouts.B.amps)).toBeGreaterThan(30);
      store.skip([stepId(id, 'Battery - OFF')]);
      jest.advanceTimersByTime(10 * 1000);
      expect(Number(snap(store).readouts.B.amps) > 30).toBe(charging);
      expect(Number(snap(store).readouts[on].gen) > 1).toBe(over);
      store.dispose();
    });
  });

  test('a prop that fails to feather keeps turning until the autofeather test', () => {
    const id = 'rec-no-feather-cruise';
    const store = createRecognitionStore(() => 0.1);
    store.open(id);
    jest.advanceTimersByTime((ONSET + 20) * 1000);
    store.skip([stepId(id, 'Prop Lever - FEATHER')]);
    jest.advanceTimersByTime(10 * 1000);
    expect(Number(snap(store).readouts.L.np)).toBeGreaterThan(400);
    store.skip([stepId(id, 'Autofeather switch')]);
    jest.advanceTimersByTime(40 * 1000);
    expect(Number(snap(store).readouts.L.np)).toBe(0);
    store.dispose();
  });
});
