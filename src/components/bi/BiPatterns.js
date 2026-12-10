import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BiMap from './BiMap';
import BiProfile from './BiProfile';
import Esis from './Esis';
import Pfd from './Pfd';
import Torquemeter from './Torquemeter';
import TurnSlip from './TurnSlip';
import { fmt3, heading360 } from '../inav/inavModel';
import { BASE_ALT, ESIS_OK, LIMITS, MAX_CONT, STALLS, isFree, stallOf, stepsOf, unusualAttitude, vsOf, NO_DRIFT, NO_TURN, PATTERNS, TUNING, WORST, calm, clamp, driftOn, drifted, idealFlight, isSingle, legsOf, marksOf, missOf, nextLevel, offered, profileOf, settingTimes, settingsOf, startOf, step, stepFrom, takenByHand, takes, tuneFrom, turnOn } from './biModel';

// BI Patterns (/t44c/bi): the turn pattern, Oscar, Bravo, Charlie and Yankee flown on torque, AOB
// and nose buttons, and stalls, unusual attitudes and free flight; the ESIS may stand in for the
// PFD on those the I2103 CTS flies on it. The aircraft goes where it is flown; nothing is graded.

const SPEEDS = [1, 2, 5];
// No line to follow on a free maneuver's map.
const FREE_LINE = [{ x: 0, y: 0 }];
// The engine simulated feathered in the Yankee: NATOPS's zero thrust torque at 1900 rpm.
const ZERO_THRUST = 100;
const DEFAULT = { pattern: 'oscar', firstTurn: 'left', dead: 'left', speed: 1, drift: true, showMap: true, showFreeMap: false, showSet: false, showClock: true, tune: tuneFrom(null), esis: false, stall: 'clean' };
const STORE = 'biSettings';

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) || '{}');
    return {
      pattern: PATTERNS.some((p) => p.id === v.pattern) ? v.pattern : DEFAULT.pattern,
      firstTurn: v.firstTurn === 'right' ? 'right' : 'left',
      dead: v.dead === 'right' ? 'right' : 'left',
      speed: SPEEDS.includes(v.speed) ? v.speed : 1,
      drift: v.drift !== false,
      tune: tuneFrom(v.tune),
      showMap: v.showMap !== false,
      // The maneuvers have no pattern to show, so their map starts off.
      showFreeMap: v.showFreeMap === true,
      showSet: v.showSet === true,
      // Hidden, the PFD's ET is the only clock.
      showClock: v.showClock !== false,
      esis: v.esis === true,
      stall: STALLS.some((x) => x.id === v.stall) ? v.stall : 'clean',
    };
  } catch (e) {
    return DEFAULT;
  }
}

const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
// Not buttons: the space bar pauses even just after a button was clicked, rather than pressing it
// again. Enter still presses one.
const isField = (el) => /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== 'checkbox';

const CONTROLS = [
  { key: 'torque', label: 'Torque', down: '−50', up: '+50', keys: ['DOWN', 'UP'], show: (v) => (v === 0 ? 'Idle' : v >= MAX_CONT ? 'Max cont' : `${v}#`) },
  { key: 'bank', label: 'AOB', down: 'L 5°', up: 'R 5°', keys: ['A', 'D'], show: (v) => (v === 0 ? '0°' : `${v < 0 ? 'L' : 'R'} ${Math.abs(v)}°`) },
  { key: 'nose', label: 'Nose', down: '−½°', up: '+½°', keys: ['S', 'W'], show: (v) => (v === 0 ? '0°' : `${Math.abs(v)} ${v > 0 ? 'NH' : 'NL'}`) },
];
// The keyboard's presses of those buttons.
const KEYS = {
  w: ['nose', 1], s: ['nose', -1], a: ['bank', -1], d: ['bank', 1], arrowup: ['torque', 1], arrowdown: ['torque', -1],
};
// A key held down: after a tap's worth of time the setting runs on at these rates,
// and on release it goes on to the next increment.
const HOLD_AFTER = 250; // ms
const HOLD_RATE = { torque: 600, bank: 25, nose: 4 }; // a second (the user's)
const FIRST = { torque: 1, bank: 1, nose: 1, hdg: 1 };
// A free maneuver's steps have no starting setting before them.
const firstOf = (pattern) => (isFree(pattern) ? { torque: 0, bank: 0, nose: 0, hdg: 1 } : FIRST);
const FLAPS = [[0, 'Flaps up'], [0.5, 'Approach'], [1, 'Down']];
// The unusual attitude's eyes-closed time, then the handover's words.
const COVERED = 3000;
const HANDED = 1500;

function Choice({ label, value, options, onChange }) {
  return (
    <div className="inav-mode" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className="inav-mode-btn" onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

// The course: typed, no buttons (the user).
function CourseBox({ value, onSet }) {
  const [text, setText] = useState(null);
  const commit = () => {
    const n = parseInt(text, 10);
    setText(null);
    if (n >= 0 && n <= 360) onSet(heading360(n));
  };
  return (
    <input
      className="inav-num-input bi-course"
      aria-label="Course"
      inputMode="numeric"
      value={text == null ? fmt3(value) : text}
      onFocus={(e) => { setText(fmt3(value)); e.target.select(); }}
      onChange={(e) => setText(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    />
  );
}

// How much random drift, folded away at the foot of the page.
const DRIFTS = [
  ['most', 'Max button error'],
  ['max', 'Max bump'],
  ['wait', 'Time between bumps'],
  ['creep', 'Creep per 10 seconds'],
];
const amount = (key, name, v) => {
  if (name === 'wait') return `${v}–${2 * v} sec`;
  return key === 'torque' ? `${v}#` : `${v}°`;
};
function DriftMenu({ tune, on, onChange }) {
  return (
    <details className="bi-drift">
      <summary>Random drift settings</summary>
      <fieldset className="bi-drift-body" disabled={!on}>
        <div className="bi-drift-row bi-drift-head" aria-hidden="true">
          <span />
          {DRIFTS.map(([name, label]) => <span key={name}>{label}</span>)}
        </div>
        {CONTROLS.map((c) => (
          <div key={c.key} className="bi-drift-row">
            <span className="bi-drift-name">{c.label}</span>
            {DRIFTS.map(([name, label]) => {
              const [lo, hi, by] = TUNING[c.key][name];
              const v = tune[c.key][name];
              return (
                <label key={name} className="bi-drift-one">
                  <input
                    type="range"
                    aria-label={`${c.label}: ${label}`}
                    min={lo}
                    max={hi}
                    step={by}
                    value={v}
                    onChange={(e) => onChange({ ...tune, [c.key]: { ...tune[c.key], [name]: Number(e.target.value) } })}
                    onPointerUp={(e) => e.target.blur()}
                  />
                  <span>{amount(c.key, name, v)}</span>
                </label>
              );
            })}
          </div>
        ))}
        <div className="bi-drift-btns">
          <button type="button" className="inav-btn inav-btn--small" onClick={() => onChange(tuneFrom(null))}>Default</button>
          <button type="button" className="inav-btn inav-btn--small" onClick={() => onChange(WORST)}>Max</button>
        </div>
      </fieldset>
    </details>
  );
}

// What the buttons are set to at a pattern's start.
const startSet = (s) => ({ torque: s.torque, bank: s.bank, nose: s.nose, config: false, flaps: 0, gear: false });

export default function BiPatterns() {
  const [opt, setOpt] = useState(load);
  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify(opt)); } catch (e) { /* private mode */ }
  }, [opt]);
  const single = isSingle(opt.pattern);
  const free = isFree(opt.pattern);
  const esis = opt.esis && ESIS_OK.includes(opt.pattern);
  const stallId = esis && opt.stall === 'turn' ? 'clean' : opt.stall;

  const [s, setS] = useState(() => startOf(opt.pattern));
  const [set, setSet] = useState(() => startSet(s));
  // What was aimed for, which is what the panel reads. `set` is what the press came to.
  const [aim, setAim] = useState(set);
  const [next, setNext] = useState(() => firstOf(opt.pattern));
  const [track, setTrack] = useState(() => [{ x: 0, y: 0, t: 0, alt: BASE_ALT }]);
  const [hdgBug, setHdgBug] = useState(360);
  const [altBug, setAltBug] = useState(BASE_ALT);
  const [course, setCourse] = useState(315);
  const [playing, setPlaying] = useState(false);
  // An unusual attitude being set up ('covered') or just handed over ('yours').
  const [cover, setCover] = useState(null);

  const flight = useMemo(() => idealFlight(opt.pattern, opt.firstTurn), [opt.pattern, opt.firstTurn]);
  const marks = useMemo(() => marksOf(opt.pattern, opt.firstTurn, flight), [opt.pattern, opt.firstTurn, flight]);
  const profile = useMemo(() => profileOf(opt.pattern, flight), [opt.pattern, flight]);
  const list = useMemo(
    () => ({ ...settingsOf(opt.pattern, opt.firstTurn), ...(free ? stepsOf(opt.pattern, stallId) : {}) }),
    [opt.pattern, opt.firstTurn, free, stallId],
  );

  // Sim time to the pattern's clock, which a jump to a letter sets to the published time.
  const [shift, setShift] = useState(0);
  const live = useRef({ s, track, drift: NO_DRIFT, shift: 0, tp: NO_TURN });
  // The turn pattern's leg being flown. Its Nexts go by that, not the clock.
  const untimed = opt.pattern === 'turn';
  const [leg, setLeg] = useState(0);

  // `next` is the place after the last setting taken; `due` what Next offers.
  const times = useMemo(() => settingTimes(opt.pattern, opt.firstTurn, flight), [opt.pattern, opt.firstTurn, flight]);
  const now = s.t + shift;
  const dueOf = (k) => {
    if (free) return next[k];
    if (!untimed) return offered(times[k], next[k], now);
    if (k === 'hdg') return Math.max(next.hdg, leg < 2 ? 1 : 2);
    const last = list[k].length - 1;
    return leg === last && aim[k] === list[k][last] ? last + 1 : Math.min(leg + 1, last);
  };
  const due = Object.fromEntries(Object.keys(next).map((k) => [k, dueOf(k)]));
  const take = (key) => setNext((old) => ({ ...old, [key]: due[key] + 1 }));
  const byHand = (key, value) => {
    const i = due[key];
    if (untimed || free) return;
    if (i < list[key].length && takenByHand(key, list[key][i], value, times[key], i, now)) take(key);
  };
  const click = (key) => { if (free || (untimed ? key === 'hdg' : takes(key, times[key], due[key], now))) take(key); };

  live.current.set = set;
  live.current.speed = opt.speed;
  live.current.single = single;
  live.current.drifting = opt.drift;
  live.current.tune = opt.tune;
  live.current.turn = untimed ? { legs: legsOf('turn', opt.firstTurn), a: marks[0] } : null;

  // The turn pattern taken up with this leg all but done.
  const startTurns = useCallback((at) => {
    live.current.tp = at > 0 ? { leg: at, turned: 360 } : NO_TURN;
    live.current.entry = null;
    setLeg(at);
  }, []);

  // To a letter of the pattern, flying on if it was flying.
  const jumpTo = (to) => {
    live.current.s = to.s;
    startTurns(to.next.bank - 1);
    live.current.drift = NO_DRIFT;
    live.current.shift = to.clock - to.s.t;
    setShift(live.current.shift);
    live.current.track = [{ x: to.s.x, y: to.s.y, t: to.clock, alt: to.s.alt }];
    live.current.sampled = to.s.t;
    setS(to.s);
    setSet(to.set);
    setAim(to.set);
    setNext(to.next);
    setHdgBug(to.hdgBug);
    setAltBug(to.altBug);
    setTrack(live.current.track);
  };

  const restart = useCallback((pattern) => {
    const s0 = startOf(pattern);
    live.current.s = s0;
    startTurns(0);
    live.current.drift = NO_DRIFT;
    live.current.shift = 0;
    setShift(0);
    live.current.track = [{ x: 0, y: 0, t: 0, alt: s0.alt }];
    live.current.sampled = 0;
    setS(s0);
    setSet(startSet(s0));
    setAim(startSet(s0));
    setNext(firstOf(pattern));
    clearTimeout(live.current.coverTimer);
    setCover(null);
    setHdgBug(360);
    setAltBug(BASE_ALT);
    setTrack(live.current.track);
    setPlaying(false);
  }, [startTurns]);

  const choose = (patch) => {
    const o = { ...opt, ...patch };
    setOpt(o);
    restart(o.pattern);
  };

  useEffect(() => {
    if (!playing) return undefined;
    let raf;
    let last = performance.now();
    const tick = (now) => {
      const v = live.current;
      const dt = (Math.min(250, now - last) / 1000) * v.speed;
      v.drift = v.drifting ? driftOn(v.drift, dt, Math.random, v.tune) : NO_DRIFT;
      const from = v.s;
      v.s = step(v.s, drifted(v.set, v.drift), dt, v.single);
      if (v.turn) {
        if (Math.abs(v.s.bank) < 8) v.entry = v.s;
        const tp = turnOn(v.tp, from, v.s, v.turn.legs);
        if (tp.first) {
          // The first turn begun, wherever and whichever way: the map has it at a.
          const { a } = v.turn;
          const at = v.entry || v.s;
          v.s = { ...v.s, x: v.s.x - at.x + a.x, y: v.s.y - at.y + a.y };
          v.entry = null;
          v.track = [{ x: a.x, y: a.y, t: v.s.t + v.shift, alt: v.s.alt }];
          setTrack(v.track);
          v.turn = { ...v.turn, legs: legsOf('turn', tp.first) };
          setOpt((o) => (o.firstTurn === tp.first ? o : { ...o, firstTurn: tp.first }));
        }
        if (tp.leg !== v.tp.leg) setLeg(tp.leg);
        v.tp = { leg: tp.leg, turned: tp.turned };
      }
      last = now;
      if (v.s.t - (v.sampled || 0) >= 1) {
        v.sampled = v.s.t;
        v.track = [...v.track, { x: v.s.x, y: v.s.y, t: v.s.t + v.shift, alt: v.s.alt }];
        setTrack(v.track);
      }
      setS(v.s);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => {
    const held = {};
    const run = (name) => {
      const h = held[name];
      if (!h) return;
      const t = performance.now();
      if (t - h.start > HOLD_AFTER) {
        h.moved = true;
        live.current.slide(h.key, h.way, (HOLD_RATE[h.key] * (t - h.last)) / 1000);
      }
      h.last = Math.max(t, h.start + HOLD_AFTER);
      h.raf = requestAnimationFrame(() => run(name));
    };
    const release = (name) => {
      const h = held[name];
      if (!h) return;
      cancelAnimationFrame(h.raf);
      delete held[name];
      if (h.moved) live.current.nudge(h.key, h.way);
    };
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isField(e.target)) return;
      const name = e.key.toLowerCase();
      const key = KEYS[name];
      if (e.key !== ' ' && !key) return;
      e.preventDefault();
      if (e.repeat || held[name]) return;
      if (!key) { setPlaying((p) => !p); return; }
      live.current.nudge(...key);
      const t = performance.now();
      held[name] = { key: key[0], way: key[1], start: t, last: t, moved: false };
      run(name);
    };
    const onUp = (e) => release(e.key.toLowerCase());
    const all = () => Object.keys(held).forEach(release);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', all);
    return () => {
      all();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', all);
    };
  }, []);

  const has = (key) => live.current.set[key] + live.current.drift.off[key];
  const press = (key, want) => {
    const v = live.current;
    const to = clamp(want, LIMITS[key]);
    const got = opt.drift ? clamp(to + missOf(key, to - has(key), Math.random, opt.tune), LIMITS[key]) : to;
    v.drift = calm(v.drift, key, opt.tune);
    v.set = { ...v.set, [key]: got };
    setSet(v.set);
    setAim((old) => ({ ...old, [key]: to }));
    return to;
  };
  const nudge = (key, way) => byHand(key, press(key, stepFrom(key, has(key), way)));
  live.current.nudge = nudge;
  // A held key runs the setting on smoothly, with no miss; the panel shows where letting go now leaves it.
  live.current.slide = (key, way, by) => {
    const v = live.current;
    const to = clamp(v.set[key] + way * by, LIMITS[key]);
    v.set = { ...v.set, [key]: to };
    setSet(v.set);
    // The aircraft keeps pace with the held key (it is faster than the aircraft's own response), so
    // what it shows on release is no more than one increment short of where it goes.
    const goal = to + v.drift.off[key];
    const now = v.s[key];
    const moved = way * (goal - now) > 0 ? now + way * Math.min(by, way * (goal - now)) : now;
    v.s = { ...v.s, [key]: moved };
    setS(v.s);
    setAim((old) => ({ ...old, [key]: clamp(stepFrom(key, to + v.drift.off[key], way), LIMITS[key]) }));
  };
  const jump = (key) => {
    press(key, list[key][due[key]]);
    click(key);
  };
  const drift = (on) => {
    setOpt({ ...opt, drift: on });
    if (!on) setSet((old) => ({ ...old, torque: aim.torque, bank: aim.bank, nose: aim.nose }));
  };

  const nextHdg = free ? null : list.hdg[due.hdg];
  const nextAlt = free ? null : list.alt[nextLevel(times.alt, now)];
  const none = free ? '—' : 'Done';
  const mapKey = free ? 'showFreeMap' : 'showMap';
  const mapOn = opt[mapKey];

  // A configuration change: the flaps, or the gear (true down).
  const configure = (patch) => {
    live.current.set = { ...live.current.set, ...patch };
    setSet(live.current.set);
  };

  // An unusual attitude: the instruments covered while the aircraft is put into it, then handed over.
  const newUa = () => {
    const u = unusualAttitude();
    const into = { torque: u.torque, bank: u.bank, nose: u.nose, config: false, flaps: 0, gear: false };
    const s1 = { ...live.current.s, ...into, gear: 0, ias: u.ias };
    const vs = vsOf(s1, false);
    live.current.s = { ...s1, vs, vsi: vs };
    live.current.set = into;
    live.current.drift = NO_DRIFT;
    setS(live.current.s);
    setSet(into);
    setAim(into);
    setNext(firstOf('ua'));
    setCover('covered');
    setPlaying(true);
    clearTimeout(live.current.coverTimer);
    live.current.coverTimer = setTimeout(() => {
      setCover('yours');
      live.current.coverTimer = setTimeout(() => setCover(null), HANDED);
    }, COVERED);
  };
  useEffect(() => () => clearTimeout(live.current.coverTimer), []);
  const warning = stallOf(s);
  const setAlt = (by) => setAltBug(clamp(altBug + by, LIMITS.alt));

  const torqueOf = (side) => (single && opt.dead === side ? ZERO_THRUST : s.torque);

  return (
    <div className="bi-page">
      <div className="bi-bar">
        <select className="inav-select bi-maneuver" aria-label="Maneuver" value={opt.pattern} onChange={(e) => { choose({ pattern: e.target.value }); e.target.blur(); }}>
          <optgroup label="Patterns">
            {PATTERNS.filter((p) => !p.free).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </optgroup>
          <optgroup label="Maneuvers">
            {PATTERNS.filter((p) => p.free).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </optgroup>
        </select>
        {untimed && <Choice label="First turn" value={opt.firstTurn} options={[['left', 'Left first'], ['right', 'Right first']]} onChange={(v) => choose({ firstTurn: v })} />}
        {single && <Choice label="Engine out" value={opt.dead} options={[['left', 'Left engine out'], ['right', 'Right engine out']]} onChange={(v) => choose({ dead: v })} />}
        {opt.pattern === 'stalls' && (
          <Choice label="Stall" value={stallId} options={STALLS.filter((x) => !(esis && x.noEsis)).map((x) => [x.id, x.label])} onChange={(v) => choose({ stall: v })} />
        )}
        {opt.pattern === 'ua' && <button type="button" className="inav-btn inav-btn--go" onClick={newUa}>New unusual attitude</button>}
        {ESIS_OK.includes(opt.pattern) && (
          <label className="inav-check">
            <input type="checkbox" checked={opt.esis} onChange={(e) => setOpt({ ...opt, esis: e.target.checked })} />
            ESIS (partial panel)
          </label>
        )}
        <span className="bi-bar-run">
          <label className="inav-check">
            <input type="checkbox" checked={opt.drift} onChange={(e) => drift(e.target.checked)} />
            Random drift
          </label>
          <button type="button" className="inav-btn inav-btn--go" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
          <button type="button" className="inav-btn" onClick={() => restart(opt.pattern)}>Restart</button>
          <select className="inav-select" aria-label="Speed" value={opt.speed} onChange={(e) => { setOpt({ ...opt, speed: Number(e.target.value) }); e.target.blur(); }}>
            {SPEEDS.map((x) => <option key={x} value={x}>{x}×</option>)}
          </select>
        </span>
      </div>

      <div className="bi-map-box">
        {mapOn && (
          <div className="bi-views">
            <BiMap ideal={free ? FREE_LINE : flight.points} marks={marks} track={track} s={s} onJump={jumpTo} />
            {/* Not for the level patterns, the turn pattern and the Bravo. */}
            {profile.line.some((p) => p.alt !== BASE_ALT) && <BiProfile profile={profile} marks={marks} track={track} now={{ t: s.t + shift, alt: s.alt }} onJump={jumpTo} />}
          </div>
        )}
        <button type="button" className="inav-btn inav-btn--small bi-map-toggle" onClick={() => setOpt({ ...opt, [mapKey]: !mapOn })}>
          {mapOn ? 'Hide map' : 'Show map'}
        </button>
      </div>

      <div className="bi-cockpit">
        <div className={`bi-instr${warning.buffet && playing ? ' bi-instr--buffet' : ''}`}>
          {esis ? (
            <div className="bi-standby">
              <Esis s={s} course={course} />
              <TurnSlip s={s} />
            </div>
          ) : (
            <Pfd s={s} et={untimed || free ? null : now} hdgBug={hdgBug} course={course} iasBug={single ? 120 : 150} altBug={altBug} />
          )}
          {cover && <div className={`bi-cover bi-cover--${cover}`} role="status">{cover === 'covered' ? 'Eyes closed' : 'Your controls'}</div>}
        </div>
        <div className="bi-side">
          <div className="bi-lamps">
            <span className={`bi-lamp${warning.warn ? ' bi-lamp--on' : ''}`} role="status" aria-label={warning.warn ? 'Stall warning on' : 'Stall warning off'}>STALL<br />WARNING</span>
          </div>
          <div className="bi-trqs">
            <Torquemeter value={torqueOf('left')} label="Left" />
            <Torquemeter value={torqueOf('right')} label="Right" />
          </div>
          <section className="bi-panel">
            {CONTROLS.map((c) => {
              const to = list[c.key][due[c.key]];
              return (
                <div key={c.key} className="bi-control" role="group" aria-label={c.label}>
                  <span className="bi-control-name">{c.label}</span>
                  <button type="button" className="inav-btn bi-btn" onClick={() => nudge(c.key, -1)}>{c.down}<span className="bi-key" aria-hidden="true">{c.keys[0]}</span></button>
                  <span className="bi-control-value">{opt.showSet ? c.show(aim[c.key]) : '–'}</span>
                  <button type="button" className="inav-btn bi-btn" onClick={() => nudge(c.key, 1)}>{c.up}<span className="bi-key" aria-hidden="true">{c.keys[1]}</span></button>
                  <button type="button" className="inav-btn inav-btn--go bi-btn bi-btn--next" disabled={to == null} onClick={() => jump(c.key)}>
                    {to == null ? none : `${to === list[c.key][due[c.key] - 1] ? 'Hold' : 'Next'}: ${c.show(to)}`}
                  </button>
                </div>
              );
            })}
            <div className="bi-control">
              <button type="button" className="inav-btn bi-set-toggle" aria-label={opt.showSet ? 'Hide the settings' : 'Show the settings'} onClick={() => setOpt({ ...opt, showSet: !opt.showSet })}>
                {opt.showSet ? 'Hide' : 'Show'}
              </button>
            </div>
            {(opt.pattern === 'stalls' || opt.pattern === 'free') && (
              <div className="bi-config" role="group" aria-label="Flaps and gear">
                <Choice label="Flaps" value={set.flaps} options={FLAPS} onChange={(v) => configure({ flaps: v })} />
                <button type="button" className="inav-btn bi-btn" aria-pressed={set.gear} onClick={() => configure({ gear: !set.gear })}>
                  {set.gear ? 'Gear up' : 'Gear down'}
                </button>
              </div>
            )}
            {single && (
              <button type="button" className="inav-btn bi-btn" aria-pressed={set.config} onClick={() => setSet((old) => ({ ...old, config: !old.config }))}>
                {set.config ? 'Gear up, flaps up' : 'Flaps approach, gear down'}
              </button>
            )}
          </section>
          {!untimed && !free && (
            <section className="bi-panel bi-clock">
              {opt.showClock && <span className="inav-clock-time" aria-label="Stopwatch">{clock(now)}</span>}
              <button type="button" className="inav-btn inav-btn--small" onClick={() => setOpt({ ...opt, showClock: !opt.showClock })}>
                {opt.showClock ? 'Hide' : 'Show stopwatch'}
              </button>
            </section>
          )}
          <section className="bi-panel">
            <div className="bi-control" role="group" aria-label="Altitude bug">
              <span className="bi-control-name">ALT</span>
              <button type="button" className="inav-btn bi-btn" onClick={() => setAlt(-500)}>−500</button>
              <span className="bi-control-value">{altBug}</span>
              <button type="button" className="inav-btn bi-btn" onClick={() => setAlt(500)}>+500</button>
              <button type="button" className="inav-btn inav-btn--go bi-btn bi-btn--next" disabled={nextAlt == null || nextAlt === altBug} onClick={() => setAltBug(nextAlt)}>
                {nextAlt == null ? none : `Next: ${nextAlt}`}
              </button>
            </div>
            <div className="bi-control" role="group" aria-label="Heading bug">
              <span className="bi-control-name">HDG</span>
              <span className="bi-control-value bi-hdg-value">{fmt3(hdgBug)}</span>
              <button type="button" className="inav-btn bi-btn" onClick={() => setHdgBug(heading360(s.hdg))}>Sync</button>
              <button type="button" className="inav-btn inav-btn--go bi-btn bi-btn--next" disabled={nextHdg == null || nextHdg === hdgBug} onClick={() => { setHdgBug(nextHdg); click('hdg'); }}>
                {nextHdg == null ? none : `Next: ${fmt3(nextHdg)}`}
              </button>
            </div>
            <label className="bi-control">
              <span className="bi-control-name">CRS</span>
              <CourseBox value={course} onSet={setCourse} />
            </label>
          </section>
        </div>
      </div>
      <DriftMenu tune={opt.tune} on={opt.drift} onChange={(tune) => setOpt({ ...opt, tune })} />
    </div>
  );
}
