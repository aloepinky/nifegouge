import { FLAMEOUT, fmt, HOVER, lightsFor, PHASES, scenarioById, SYSTEM } from './t44cRecognition';

// EP recognition's gauges (t44cRecognition.js) for the poster, with the engine store's face
// (t44cEngineStore.js) so CockpitPoster draws them as it draws the engine model: `subscribe`,
// `getSnapshot` → { active, readouts, lights, drives }. The drill's other calls into an engine
// (open, gate, fire, skip...) are answered here, most of them by doing nothing: the picture is
// the failure, and nothing the student does moves it but the one check NATOPS describes (the
// boost pump's crossfeed, `inspect`).

const TICK_MS = 250;
const DECAY_TAU = 3; // seconds, a flamed-out engine's gauges falling to FLAMEOUT
const SIDES = ['L', 'R'];

export function createRecognitionStore(rand = Math.random) {
  let scn = null;
  let side = null;
  let t = 0;
  let timer = null;
  let shown = null; // { lights, drop, until }
  let snapshot = { active: false };
  const listeners = new Set();
  const failedSides = () => (side === 'B' ? SIDES : [side]);

  const gauges = () => {
    const base = PHASES[scn.phase].engine;
    const out = {};
    SIDES.forEach((k, i) => {
      const e = { ...base };
      // A small wander, each engine on its own phase.
      Object.entries(HOVER).forEach(([g, amp]) => { e[g] += amp * Math.sin(t * 0.7 + i * 2.1 + g.length); });
      if (failedSides().includes(k)) {
        Object.entries(scn.engine || {}).forEach(([g, v]) => {
          e[g] = scn.decay ? v + (base[g] - v) * Math.exp(-t / DECAY_TAU) : v;
        });
        if (scn.engine === FLAMEOUT) e.ff = 0;
        if (scn.fluctuate) {
          const { gauge, low, high } = scn.fluctuate;
          e[gauge] = low + (high - low) * (0.5 + 0.5 * Math.sin(t * 2.3) * Math.cos(t * 0.9));
        }
        if (scn.dropping) e[scn.dropping.gauge] -= scn.dropping.rate * t;
      }
      out[k] = Object.fromEntries(Object.entries(e).map(([g, v]) => [g, fmt(g, v)]));
    });
    Object.entries(SYSTEM).forEach(([k, gs]) => {
      out[k] = Object.fromEntries(Object.entries(gs).map(([g, v]) => [g, fmt(g, v)]));
    });
    return out;
  };

  const lit = () => {
    let out = lightsFor(scn.lights, side);
    if (shown && t < shown.until) {
      out = [...out.filter((w) => !shown.drop.includes(w)), ...shown.lights];
    }
    return [...new Set(out)];
  };

  const publish = () => {
    snapshot = scn
      ? { active: true, recognition: scn.id, side, readouts: gauges(), lights: lit(), blinking: [], drives: lit() }
      : { active: false };
    listeners.forEach((l) => l());
  };

  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => {
    stop();
    timer = setInterval(() => { t += TICK_MS / 1000; publish(); }, TICK_MS);
  };

  return {
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
    getSnapshot: () => snapshot,
    // The card opened: its scenario's picture, the failed side drawn afresh.
    open(id) {
      scn = id ? scenarioById(id) || null : null;
      side = scn ? (scn.side === 'random' ? (rand() < 0.5 ? 'L' : 'R') : scn.side) : null;
      t = 0;
      shown = null;
      if (scn) start(); else stop();
      publish();
    },
    // What the student should have named: the failed side.
    answer: () => (scn ? { side, failed: scn.failed } : null),
    // A poster click before the EP is named: the check NATOPS gives for telling the side.
    inspect(wordings) {
      if (!scn || !scn.inspect) return false;
      const key = Object.keys(scn.inspect).find((k) => wordings.some((w) => w.toLowerCase() === k.toLowerCase()));
      if (!key) return false;
      const what = scn.inspect[key];
      shown = { lights: lightsFor(what.lights, side), drop: lightsFor(what.drop, side), until: t + what.for };
      publish();
      return true;
    },
    gate: () => null,
    fire() {},
    skip() {},
    toggleClock() {},
    dispose() { stop(); listeners.clear(); },
  };
}
