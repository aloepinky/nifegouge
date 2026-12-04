import { EP_CHOICES, FAILURES, lightsFor, PHASES, SCENARIOS, T44C_RECOGNITION } from './t44cRecognition';
import { createRecognitionStore } from './t44cRecognitionStore';
import { T44C_LIMITS } from './t44cData';
import { T44C_POSTER } from './t44cPoster';

const spots = T44C_POSTER.regions.flatMap((r) => r.spots || []);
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

  test('a card keeps only its own branch, numbered as printed', () => {
    const card = (id) => T44C_RECOGNITION.find((c) => c.id === id);
    const texts = (id) => card(id).rows.filter((r) => r.id).map((r) => `${r.num} ${r.text}`);
    expect(texts('rec-chip-secondary')).toEqual(['1 Check for secondary indications.',
      '2 Emergency Shutdown Checklist - Execute', '3 Land as soon as possible.']);
    expect(texts('rec-chip')[1]).toMatch(/^4 Engine may be used/);
    expect(texts('rec-flameout')).toHaveLength(3);
    expect(texts('rec-fire')).toHaveLength(6);
    // Step ids are the card's own, so two cards on one EP keep their answers apart.
    expect(card('rec-gov-overspeed').rows[0].id).not.toEqual(card('rec-gov-feather').rows[0].id);
  });
});

describe('EP recognition store', () => {
  jest.useFakeTimers();
  const snap = (store) => store.getSnapshot();

  test('the failed side is drawn as the card opens and is the answer', () => {
    const store = createRecognitionStore(() => 0.9);
    store.open('rec-fire');
    expect(store.answer()).toEqual({ side: 'R', failed: ['fire'] });
    expect(snap(store).lights).toEqual(['RH FIRE', 'RH FIRE EXT']);
    store.dispose();
  });

  test('a flamed-out engine falls; the other holds', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-flameout');
    jest.advanceTimersByTime(20000);
    const { L, R } = snap(store).readouts;
    expect(Number(L.trq)).toBeLessThan(50);
    expect(Number(L.ff)).toBe(0);
    expect(Number(R.trq)).toBeGreaterThan(1400);
    store.dispose();
  });

  test('the crossfeed check shows the failed boost pump for a moment', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-boost');
    expect(snap(store).lights).toEqual(['FUEL CROSSFEED']);
    expect(store.inspect(['Prop Lever'])).toBe(false);
    expect(store.inspect(['Crossfeed'])).toBe(true);
    expect(snap(store).lights).toEqual(['L FUEL PRESSURE']);
    jest.advanceTimersByTime(4000);
    expect(snap(store).lights).toEqual(['FUEL CROSSFEED']);
    store.dispose();
  });

  test('a fuel leak takes its gauge down', () => {
    const store = createRecognitionStore(() => 0.1);
    store.open('rec-leak');
    jest.advanceTimersByTime(10000);
    expect(Number(snap(store).readouts.L.qty)).toBeLessThan(960);
    expect(Number(snap(store).readouts.R.qty)).toBe(1000);
    store.dispose();
  });
});
