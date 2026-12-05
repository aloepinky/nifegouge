import { controlOf } from '../epsLimits/controlMatch';
import {
  ALT_WARN_AT, cabinOf, effectsFor, fmt, GEAR_GREENS, GEAR_HANDLE, GEN_OFF_N1, GEN_SHARE, HOVER, RED_LIGHT, SECURED,
  lightsFor, ONSET, PHASES, PLAY, scenarioById, sidesFor, SYSTEM, T44C_RECOGNITION,
} from './t44cRecognition';

// EP recognition's gauges (t44cRecognition.js) for the poster, with the engine store's face
// (t44cEngineStore.js) so CockpitPoster draws them as it draws the engine model: `subscribe`,
// `getSnapshot` → { active, readouts, lights, drives, screens }.
//
// Opened or played, the gauges read normal for ONSET seconds and then ease into the failure (the
// user, 2026-12-04: a prop failure starts normal and moves to its odd settings). A card with a
// `lead` waits for its control instead: the failure starts when the student works it (`press`),
// or at ONSET on Play. Each step the drill fills (`skip`, `fire`, and Play's steps) moves the
// gauges as EFFECTS says. A click before the EP is named goes to `inspect`: the boost pump's
// crossfeed check (NATOPS §15.10.3).

const TICK_MS = 250;
const EASE_TAU = 3; // seconds, a failure's gauges easing from normal to the failure's
const SIDES = ['L', 'R'];
const SIDE = { L: 'LH', R: 'RH' };
const OTHER = { L: 'R', R: 'L' };
const TEXT = Object.fromEntries(T44C_RECOGNITION.flatMap((c) => c.rows.filter((r) => r.id).map((r) => [r.id, r.text])));

export function createRecognitionStore(rand = Math.random) {
  let scn = null;
  let side = null;
  let t = 0;
  let onset = 0;
  let timer = null;
  let shown = null; // { lights, drop, until }
  let done = []; // { at, effect, sides } in order
  let said = ''; // what the last step found that the panel does not draw (`says`)
  let tripAt = {}; // when each generator dropped off line, by side
  let snapshot = { active: false };
  // FAULT WARNING: flashing from a red light coming on until its face is pressed (`press`).
  let faultWarn = false;
  let redBefore = new Set();
  const listeners = new Set();
  const failedSides = () => (side === 'B' ? SIDES : side === 'N' ? [] : [side]);
  // Single-engine cruise: the secured engine, the failed side's or the other one.
  const securedSide = () => {
    if (!scn || !PHASES[scn.phase].singleEngine) return null;
    return scn.secured === 'opposite' ? OTHER[side] : side;
  };
  const baseOf = (k) => {
    const base = PHASES[scn.phase].engine;
    return k === securedSide() ? { ...base, ...SECURED } : base;
  };
  const failing = () => t >= onset;
  const ease = (from, to, tf) => to + (from - to) * Math.exp(-tf / (scn.tau || EASE_TAU));

  // The failure on its own, before any step.
  const failure = (k, i, g, at) => {
    const base = baseOf(k);
    let v = base[g];
    if (g in HOVER && k !== securedSide() && !PHASES[scn.phase].steady) v += HOVER[g] * Math.sin(at * 0.7 + i * 2.1 + g.length);
    const tf = at - onset;
    if (tf < 0 || !failedSides().includes(k)) return v;
    const to = scn.engine ? scn.engine(base) : {};
    if (g in to) v = ease(v, to[g], tf);
    if (scn.fluctuate && scn.fluctuate.gauge === g) {
      const { low, high } = scn.fluctuate;
      v = low + (high - low) * (0.5 + 0.5 * Math.sin(tf * 2.3) * Math.cos(tf * 0.9));
    }
    if (scn.dropping && scn.dropping.gauge === g) v -= scn.dropping.rate * tf;
    return v;
  };

  // A step's figure for one gauge, or undefined where it sets none. 'baseline' is the stage's
  // running figure (a relit engine back to cruise), 'base' this engine's own.
  const targetOf = (d, k, g) => {
    const e = d.effect;
    if (e.set === 'baseline') return PHASES[scn.phase].engine[g];
    let v = e.set && e.set[g];
    const before = done.slice(0, done.indexOf(d)).filter((x) => x.sides.includes(k)).map((x) => x.effect.id);
    Object.entries(e.after || {}).forEach(([id, more]) => { if (before.includes(id) && g in more) v = more[g]; });
    return v === 'base' ? baseOf(k)[g] : v;
  };

  // The gauge after the first `n` steps: each eases from the value it found to its figure.
  const valueAt = (k, i, g, at, n) => {
    if (n === 0) return failure(k, i, g, at);
    const d = done[n - 1];
    const target = d.sides.includes(k) ? targetOf(d, k, g) : undefined;
    if (target === undefined || d.at > at) return valueAt(k, i, g, at, n - 1);
    const from = valueAt(k, i, g, d.at, n - 1);
    let to = target;
    if (d.effect.down) to = Math.min(from, target);
    if (d.effect.up) to = Math.max(from, target);
    return to + (from - to) * Math.exp(-(at - d.at) / (d.effect.tau || 2));
  };

  // The battery, bleed-air and pressurization gauges: the stage's own figures, eased to a
  // scenario's `system` or lowered by its `systemDrop` once it fails, then moved by the steps'
  // `sys`, at their `rate` or over their `tau`.
  const sysBase = (k, g) => ({ ...SYSTEM[k], ...((PHASES[scn.phase].system || {})[k] || {}) })[g];
  const sysFailure = (k, g, at) => {
    let v = sysBase(k, g);
    const tf = at - onset;
    if (tf < 0) return v;
    const to = (scn.system || {})[k];
    if (to && g in to) v = ease(v, to[g], tf);
    const drop = ((scn.systemDrop || {})[k] || {})[g];
    if (drop) v = Math.max(drop.to, v - drop.rate * tf);
    return v;
  };
  const sysAt = (k, g, at, n = done.length) => {
    if (n === 0) return sysFailure(k, g, at);
    const d = done[n - 1];
    const raw = ((d.effect.sys || {})[k] || {})[g];
    if (raw === undefined || d.at > at) return sysAt(k, g, at, n - 1);
    const from = sysAt(k, g, d.at, n - 1);
    const to = raw === 'base' ? sysBase(k, g) : raw;
    const dt = at - d.at;
    if (d.effect.rate) return from + Math.sign(to - from) * Math.min(Math.abs(to - from), d.effect.rate * dt);
    return to + (from - to) * Math.exp(-dt / (d.effect.tau || 2));
  };
  const cabinAt = (at) => cabinOf(sysAt('A', 'alt', at), sysAt('C', 'diff', at));

  const dark = () => done.some((d) => d.effect.dark);
  // A generator off line: its engine's N1 below GEN_OFF_N1, or dropped off line since and not yet
  // reset, or switched off.
  const lastOf = (id, k) => Math.max(-1, ...done.filter((d) => d.effect.id === id && d.sides.includes(k)).map((d) => d.at));
  const genOff = (k) => {
    const low = valueAt(k, SIDES.indexOf(k), 'n1', t, done.length) < GEN_OFF_N1;
    if (low && tripAt[k] === undefined) tripAt[k] = t;
    const reset = lastOf('genon', k);
    return low || (tripAt[k] !== undefined && reset < tripAt[k]) || lastOf('genoff', k) > reset;
  };

  const gauges = () => {
    if (dark()) return { L: {}, R: {}, B: {}, S: { oxygen: fmt('oxygen', SYSTEM.S.oxygen) } };
    const out = {};
    const off = Object.fromEntries(SIDES.map((k) => [k, genOff(k)]));
    SIDES.forEach((k, i) => {
      const gs = Object.keys(PHASES[scn.phase].engine);
      out[k] = Object.fromEntries(gs.map((g) => [g, fmt(g, valueAt(k, i, g, t, done.length))]));
      // The generators share one load: with one off line, the other carries its share too.
      const share = off[OTHER[k]] && !scn.isolated ? GEN_SHARE : 0;
      out[k].gen = fmt('gen', off[k] ? 0 : valueAt(k, i, 'gen', t, done.length) + share);
    });
    Object.entries(SYSTEM).forEach(([k, gs]) => {
      out[k] = Object.fromEntries(Object.keys(gs).map((g) => [g, fmt(g, sysAt(k, g, t))]));
    });
    // Cabin altitude, and its rate of climb over the last second.
    out.C.cabin = fmt('cabin', cabinAt(t));
    out.C.climb = fmt('climb', (cabinAt(t) - cabinAt(t - 1)) * 60);
    return out;
  };

  const lit = () => {
    if (dark()) return [];
    let out = failing() ? lightsFor(scn.lights, side) : [];
    if (scn.brief && failing() && t < onset + scn.brief.for) out.push(...lightsFor(scn.brief.lights, side));
    SIDES.forEach((k) => { if (genOff(k)) out.push(`${SIDE[k]} GEN OUT`); });
    if (cabinAt(t) >= ALT_WARN_AT) out.push('ALT WARN');
    if (shown && t < shown.until) out = [...out.filter((w) => !shown.drop.includes(w)), ...shown.lights];
    done.forEach((d) => (d.effect.lights || []).forEach((l) => {
      const { w, for: lasts, until } = typeof l === 'string' ? { w: l } : l;
      if (lasts && t > d.at + lasts) return;
      d.sides.forEach((k) => {
        if (until && done.some((x) => x.effect.id === until && x.sides.includes(k) && x.at >= d.at)) return;
        out.push(w.replace('{side}', SIDE[k]).replace('{s}', k));
      });
    }));
    return [...new Set(out)];
  };

  // The displays and painted lights put out (CockpitPoster draws them dark): the landing gear
  // handle's light with the gear where the handle says, the green ones with the gear up, a
  // failure's own (`screens`, `unscreen`), then the steps' `screen` and `unscreen`.
  const screens = () => {
    if (dark()) return [];
    let out = [GEAR_HANDLE, ...(PHASES[scn.phase].gearUp ? GEAR_GREENS : [])];
    if (failing()) {
      out.push(...lightsFor(scn.screens, side));
      out = out.filter((x) => !(scn.unscreen || []).includes(x));
    }
    done.forEach((d) => {
      if (t < d.at + (d.effect.delay || 0)) return;
      out = out.filter((x) => !(d.effect.unscreen || []).includes(x));
      out.push(...(d.effect.screen || []));
    });
    return [...new Set(out)];
  };

  // A red light that was not lit a moment ago starts FAULT WARNING flashing.
  const faultCheck = (lights) => {
    const red = lights.filter((w) => RED_LIGHT.test(w));
    if (red.some((w) => !redBefore.has(w))) faultWarn = true;
    redBefore = new Set(red);
    if (dark()) faultWarn = false;
  };

  const publish = () => {
    let lights = scn ? lit() : [];
    if (scn) faultCheck(lights);
    if (faultWarn) lights = [...lights, 'FAULT WARNING'];
    snapshot = scn
      ? {
        active: true, recognition: scn.id, side, readouts: gauges(), lights,
        blinking: faultWarn ? ['FAULT WARNING'] : [], drives: lights, screens: screens(), said,
      }
      : { active: false };
    listeners.forEach((l) => l());
  };

  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => {
    stop();
    timer = setInterval(() => { t += TICK_MS / 1000; publish(); }, TICK_MS);
  };

  // The steps filled, by id: each moves the gauges its text says, on this scenario
  // (`when`, `variant`), and says what it finds that the panel does not draw.
  const stepped = (ids) => {
    if (!scn) return;
    ids.forEach((id) => {
      const text = TEXT[id];
      const sides = sidesFor(text, failedSides());
      effectsFor(text).forEach((base) => {
        if (base.when && !base.when(scn)) return;
        const v = base.variant ? base.variant(scn) : {};
        if (v === null) return;
        const effect = { ...base, ...v };
        if (effect.requires && !done.some((d) => d.effect.id === effect.requires)) return;
        done.push({ at: t, effect, sides });
      });
      const own = id.startsWith(`${scn.id}-`) ? id.slice(scn.id.length + 1) : id;
      if (scn.says && scn.says[own]) said = scn.says[own];
    });
    publish();
  };

  // `waits`: a card with a lead waits for its control before it fails.
  const begin = (id, at, waits = true) => {
    scn = id ? scenarioById(id) || null : null;
    side = scn ? (scn.side === 'random' ? (rand() < 0.5 ? 'L' : 'R') : scn.side) : null;
    t = 0;
    onset = scn && scn.lead && waits ? Infinity : at;
    shown = null;
    done = [];
    said = '';
    tripAt = {};
    // A red light lit as the card opens (a secured engine's GEN OUT) flashes FAULT WARNING too
    // (the user, 2026-12-04).
    faultWarn = false;
    redBefore = new Set();
    if (scn) start(); else stop();
    publish();
  };

  return {
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
    getSnapshot: () => snapshot,
    // The card opened: its scenario's picture, the failed side drawn afresh.
    open(id) { begin(id, ONSET); },
    // Play: the same card again from normal flight, the failure at ONSET (its lead taken as
    // worked then), on the same side.
    timing: PLAY,
    play() {
      if (!scn) return;
      const keep = side;
      begin(scn.id, ONSET, false);
      side = keep;
      publish();
    },
    pause: stop,
    resume() { if (scn && !timer) start(); },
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
    // A poster click the store takes for itself: the card's lead control, worked before the
    // failure has begun, starts it; FAULT WARNING pressed while it flashes resets it.
    press(wordings) {
      if (scn && scn.lead && onset === Infinity) {
        const lead = controlOf(scn.lead).toLowerCase();
        if (wordings.some((w) => w.toLowerCase() === lead)) {
          onset = t;
          publish();
          return true;
        }
      }
      if (!faultWarn || !wordings.includes('FAULT WARNING')) return false;
      faultWarn = false;
      publish();
      return true;
    },
    gate: () => null,
    fire(key) { stepped([key.split(/[:#]/)[0]]); },
    skip(keys) { stepped([...new Set(keys.map((k) => k.split(/[:#]/)[0]))]); },
    toggleClock() {},
    dispose() { stop(); listeners.clear(); },
  };
}
