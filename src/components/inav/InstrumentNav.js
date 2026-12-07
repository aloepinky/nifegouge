import React, { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import Hsi from './Hsi';
import NavMap from './NavMap';
import {
  KINDS, RATES, SRT, customTask, distance, extentOf, fmt3, groundTrack, heading360, hintArc, holdEntry, leadDme, leadRadial, nextTask, pencil, progress,
  scenario, step,
} from './inavModel';

// Instrument Navigation (/primary/inav): radial intercepts, point to point, arcing and holding
// round CRP. Above the clearance the kind of task: one (round keys) or a mix (checkboxes); the
// map is above the HSI between two control columns. The site sets the task and grades nothing. The aircraft can be slewed while paused, then flown at
// half or full standard rate.

// The old tab paths, read once as the kind to start on.
const TAB_KINDS = { intercepts: 'intercepts', 'point-to-point': 'point', arcing: 'arcing', holding: 'holding', mixed: 'mixed' };
const KIND_LABELS = { intercepts: 'Radial intercepts', point: 'Point to point', arcing: 'Arcing', holding: 'Holding' };

const SPEEDS = [1, 2, 5, 10, 20, 50];
const TAS = [120, 150, 180, 200, 230];
const MIN_D = [2, 5, 8, 10];
const MAX_D = [10, 15, 20, 25, 30];
const TRACK_MAX = 20000;

const DEFAULTS = {
  speed: 1, tas: 180, minD: 5, maxD: 20,
  wind: 'off', windFrom: 270, windKt: 15,
  chart: true, spider: false, showTrack: true, north: 'magnetic', showMap: true,
  mode: 'single', single: 'point',
  mix: { intercepts: true, point: true, arcing: true, holding: true },
};

// Every hint, always listed, grouped by the task it serves; each is greyed while the task in
// hand has no use for it, and all are off again with each new task.
const HINT_GROUPS = [
  { label: 'Point to point', hints: [['ruler', 'Ruler on needles'], ['pencil', 'Pencil to the fix'], ['arc', '20° arc holding the heading']] },
  { label: 'Radial intercepts', hints: [['leadRadial', 'Lead radial off arc']] },
  { label: 'Arcing', hints: [['leadDme', 'Lead DME off radial']] },
  { label: 'Holding', hints: [['pattern', 'Holding pattern'], ['entry', 'Entry']] },
];
// Whether a hint serves this task, and if not why.
function hintUse(k, task) {
  if (k === 'ruler' || k === 'pencil' || k === 'arc') return task.fix ? null : 'Only with a fix to fly to';
  if (k === 'leadRadial') return task.kind === 'intercepts' && task.arc ? null : 'Only intercepting a radial off an arc';
  if (k === 'leadDme') return task.kind === 'arcing' && !task.fix ? null : 'Only turning onto an arc off a radial';
  return task.hold ? null : 'Only holding';
}
const NO_HINTS = {};
const STORE = 'inavSettings';

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    // The first version stored wind as off/light/strong.
    if (!['off', 'set', 'random'].includes(saved.wind)) delete saved.wind;
    if (!SPEEDS.includes(saved.speed)) delete saved.speed;
    if (!saved.mix || !KINDS.some((k) => saved.mix[k])) delete saved.mix;
    if (!KINDS.includes(saved.single)) delete saved.single;
    if (!['single', 'mixed'].includes(saved.mode)) delete saved.mode;
    return { ...DEFAULTS, ...saved };
  } catch (e) {
    return { ...DEFAULTS };
  }
}

const TURNS = [
  { rate: -SRT, label: 'L SRT' },
  { rate: -SRT / 2, label: 'L ½' },
  { rate: 0, label: 'Level' },
  { rate: SRT / 2, label: 'R ½' },
  { rate: SRT, label: 'R SRT' },
];

const clock = (sec) => {
  const t = Math.max(0, Math.floor(sec));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

const isField = (el) => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName);

// The kinds of task a tab sets: its own, or on Mixed those ticked.
const kindsFor = (settings) => (settings.mode === 'mixed' ? KINDS.filter((k) => settings.mix[k]) : [settings.single]);

let taskSerial = 0;
const dressed = (task, wind) => ({
  ...task,
  id: (taskSerial += 1),
  extent: Math.ceil(extentOf(task) / 5) * 5,
  randomWind: wind || { from: (Math.floor(Math.random() * 36) + 1) * 10, kt: 5 + Math.floor(Math.random() * 26) },
});

// A task from a fresh start.
function newTask(settings) {
  const kinds = kindsFor(settings);
  return dressed(scenario(kinds[Math.floor(Math.random() * kinds.length)], settings));
}

// A typed number: what is typed while the box has focus, otherwise the value. `read` turns the
// text into a value or null (refused).
const NumBox = forwardRef(function NumBox({ label, value, show, read, onSet, disabled, title, width = 3, big = false }, ref) {
  const [text, setText] = useState(null);
  const commit = () => {
    const v = read(text);
    setText(null);
    if (v != null) onSet(v);
  };
  return (
    <label className={big ? 'inav-num inav-num--big' : 'inav-num'} title={title}>
      <span>{label}</span>
      <input
        ref={ref}
        className={`inav-num-input inav-num-input--${width}`}
        inputMode="numeric"
        value={text == null ? show(value) : text}
        disabled={disabled}
        onFocus={(e) => { setText(show(value)); e.target.select(); }}
        onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, width))}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
    </label>
  );
});

const readHeading = (t) => {
  const n = parseInt(t, 10);
  return n >= 0 && n <= 360 ? heading360(n) : null;
};
const readKnots = (t) => {
  const n = parseInt(t, 10);
  return n >= 0 && n <= 99 ? n : null;
};

// `locked`: kept as it is (the last kind of task left ticked), unlike `disabled`, which reads off.
function Check({ label, checked, onChange, disabled, locked, title }) {
  return (
    <label className={disabled ? 'inav-check inav-check--off' : 'inav-check'} title={title}>
      <input type="checkbox" checked={checked && !disabled} disabled={disabled || locked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

// The hints, all of them, under the task each serves.
function Hints({ task, hints, setHints }) {
  return (
    <section className="inav-side-group">
      <h3 className="inav-side-title">Hints</h3>
      {HINT_GROUPS.map((g) => (
        <div key={g.label} className="inav-hint-group">
          <span className="inav-hint-group-label">{g.label}</span>
          {g.hints.map(([k, label]) => {
            const why = hintUse(k, task);
            return (
              <Check key={k} label={label} checked={!!hints[k]} onChange={(v) => setHints({ ...hints, [k]: v })} disabled={!!why} title={why || undefined} />
            );
          })}
        </div>
      ))}
    </section>
  );
}

// The kind of task, above the clearance: one at a time on round keys, or a mix on checkboxes.
function TaskPicker({ settings, set }) {
  const mixed = settings.mode === 'mixed';
  const ticked = KINDS.filter((k) => settings.mix[k]);
  return (
    <div className="inav-tasks" role="group" aria-label="Tasks">
      <div className="inav-mode" role="radiogroup" aria-label="One kind of task or a mix">
        {[['single', 'Single'], ['mixed', 'Mixed']].map(([m, label]) => (
          <button key={m} type="button" role="radio" aria-checked={settings.mode === m} className="inav-mode-btn" onClick={() => set({ mode: m })}>
            {label}
          </button>
        ))}
      </div>
      {KINDS.map((k) => (mixed ? (
        <Check
          key={k}
          label={KIND_LABELS[k]}
          checked={!!settings.mix[k]}
          onChange={(v) => set({ mix: { ...settings.mix, [k]: v } })}
          locked={settings.mix[k] && ticked.length === 1}
          title={settings.mix[k] && ticked.length === 1 ? 'At least one kind of task' : undefined}
        />
      ) : (
        <label key={k} className="inav-check">
          <input type="radio" name="inav-single" checked={settings.single === k} onChange={() => set({ single: k })} />
          <span>{KIND_LABELS[k]}</span>
        </label>
      )))}
    </div>
  );
}

// Custom task: the start and the task's own figures, typed, then flown. Figures are whole
// degrees and miles; a blank or a bad one is named rather than guessed.
const CUSTOM_DEFAULTS = {
  kind: 'point', startRadial: '270', startDme: '12', hdg: '090',
  radial: '045', inbound: 'in', fixRadial: '180', fixDme: '10', dme: '10', clockwise: 'cw', arcStart: 'radial',
  toward: 'toward', right: 'right',
};

function Field({ label, value, onChange, width = 3 }) {
  return (
    <label className="inav-num">
      <span>{label}</span>
      <input className={`inav-num-input inav-num-input--${width}`} inputMode="numeric" size={width} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Pick2({ label, value, onChange, options }) {
  return (
    <label className="inav-field">
      {label && <span>{label}</span>}
      <select className="inav-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
}

function CustomTask({ onStart, onClose }) {
  const [f, setF] = useState(CUSTOM_DEFAULTS);
  const [error, setError] = useState(null);
  const put = (k) => (v) => setF((old) => ({ ...old, [k]: v }));
  const go = (e) => {
    e.preventDefault();
    const num = (k, lo, hi, name) => {
      const n = Number(f[k]);
      if (f[k] === '' || !Number.isFinite(n) || n < lo || n > hi) throw new Error(`${name}: ${lo} to ${hi}.`);
      return n;
    };
    try {
      const spec = {
        kind: f.kind,
        startRadial: num('startRadial', 0, 360, 'Start radial'),
        startDme: num('startDme', 1, 60, 'Start DME'),
        hdg: num('hdg', 0, 360, 'Heading'),
      };
      if (f.kind === 'intercepts') Object.assign(spec, { radial: num('radial', 0, 360, 'Radial'), inbound: f.inbound === 'in' });
      if (f.kind === 'point') Object.assign(spec, { fixRadial: num('fixRadial', 0, 360, 'Fix radial'), fixDme: num('fixDme', 1, 60, 'Fix DME') });
      if (f.kind === 'arcing') {
        Object.assign(spec, { dme: num('dme', 2, 60, 'Arc DME'), clockwise: f.clockwise === 'cw' });
        if (f.arcStart === 'fix') spec.fixRadial = num('fixRadial', 0, 360, 'Fix radial');
      }
      if (f.kind === 'holding') {
        Object.assign(spec, {
          fixRadial: num('fixRadial', 0, 360, 'Fix radial'), fixDme: num('fixDme', 0, 60, 'Fix DME'),
          toward: f.toward === 'toward', right: f.right === 'right',
        });
      }
      const t = customTask(spec);
      if (t.error) throw new Error(t.error);
      onStart(t);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form className="inav-custom" onSubmit={go}>
      <div className="inav-custom-row">
        <Pick2 label="Task" value={f.kind} onChange={put('kind')} options={KINDS.map((k) => [k, KIND_LABELS[k]])} />
        <span className="inav-custom-sep">Start</span>
        <Field label="Radial" value={f.startRadial} onChange={put('startRadial')} />
        <Field label="DME" value={f.startDme} onChange={put('startDme')} width={2} />
        <Field label="Heading" value={f.hdg} onChange={put('hdg')} />
      </div>
      <div className="inav-custom-row">
        {f.kind === 'intercepts' && (
          <>
            <Field label="Intercept the" value={f.radial} onChange={put('radial')} />
            <Pick2 label="radial" value={f.inbound} onChange={put('inbound')} options={[['in', 'inbound'], ['out', 'outbound']]} />
          </>
        )}
        {f.kind === 'point' && (
          <>
            <span className="inav-unit">Proceed direct to the</span>
            <Field label="" value={f.fixRadial} onChange={put('fixRadial')} />
            <span className="inav-unit">/</span>
            <Field label="" value={f.fixDme} onChange={put('fixDme')} width={2} />
          </>
        )}
        {f.kind === 'arcing' && (
          <>
            <Pick2 label="Arc" value={f.clockwise} onChange={put('clockwise')} options={[['cw', 'clockwise'], ['ccw', 'counterclockwise']]} />
            <Field label="at" value={f.dme} onChange={put('dme')} width={2} />
            <span className="inav-unit">DME, from</span>
            <Pick2 label="" value={f.arcStart} onChange={put('arcStart')} options={[['radial', 'the start radial'], ['fix', 'a fix on the arc']]} />
            {f.arcStart === 'fix' && <Field label="on the" value={f.fixRadial} onChange={put('fixRadial')} />}
            {f.arcStart === 'fix' && <span className="inav-unit">radial</span>}
          </>
        )}
        {f.kind === 'holding' && (
          <>
            <span className="inav-unit">Hold at the</span>
            <Field label="" value={f.fixRadial} onChange={put('fixRadial')} />
            <span className="inav-unit">/</span>
            <Field label="" value={f.fixDme} onChange={put('fixDme')} width={2} />
            <span className="inav-unit">(DME 0 is the VOR), inbound</span>
            <Pick2 label="" value={f.toward} onChange={put('toward')} options={[['toward', 'toward the VOR'], ['away', 'away from it']]} />
            <Pick2 label="" value={f.right} onChange={put('right')} options={[['right', 'right turns'], ['left', 'left turns']]} />
          </>
        )}
        <span className="inav-custom-go">
          <button type="submit" className="inav-btn inav-btn--go">Fly</button>
          <button type="button" className="inav-btn" onClick={onClose}>Cancel</button>
        </span>
      </div>
      {error && <p className="inav-custom-error" role="alert">{error}</p>}
    </form>
  );
}

export default function InstrumentNav() {
  const { tab } = useParams();
  const [settings, setSettings] = useState(() => {
    const saved = loadSettings();
    const k = TAB_KINDS[tab];
    if (k === 'mixed') return { ...saved, mode: 'mixed' };
    return k ? { ...saved, mode: 'single', single: k } : saved;
  });
  const set = (patch) => setSettings((old) => ({ ...old, ...patch }));
  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }, [settings]);

  const [task, setTask] = useState(() => newTask(settings));
  const [course, setCourse] = useState(360);
  const [bug, setBug] = useState(() => task.start.hdg);
  const [playing, setPlaying] = useState(false);
  const [s, setS] = useState(() => ({ ...task.start, rate: 0, tas: settings.tas, t: 0 }));
  const [track, setTrack] = useState(() => [{ x: task.start.x, y: task.start.y }]);
  const [watch, setWatch] = useState({ running: false, base: 0, acc: 0 });
  const [hintOn, setHintOn] = useState(NO_HINTS);
  const [doneCount, setDoneCount] = useState(0);
  const [custom, setCustom] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const headingBox = useRef(null);
  const courseBox = useRef(null);
  const bugBox = useRef(null);

  const wind = useMemo(() => {
    if (settings.wind === 'set') return { from: settings.windFrom, kt: settings.windKt };
    if (settings.wind === 'random') return task.randomWind;
    return { from: 360, kt: 0 };
  }, [task, settings.wind, settings.windFrom, settings.windKt]);

  const live = useRef({});
  live.current.speed = settings.speed;
  live.current.wind = wind;
  live.current.kinds = kindsFor(settings);
  live.current.opts = settings;
  if (live.current.task !== task) {
    live.current.task = task;
    live.current.prog = null;
  }
  if (!live.current.s) live.current.s = s;
  if (!live.current.track) live.current.track = track;

  // Put the aircraft at a task's start, its track cleared, paused.
  const begin = useCallback((t, tas) => {
    const s0 = { ...t.start, rate: 0, tas, t: 0 };
    live.current.s = s0;
    live.current.track = [{ x: s0.x, y: s0.y }];
    live.current.lastSample = 0;
    setS(s0);
    setTrack(live.current.track);
    setPlaying(false);
    setWatch({ running: false, base: 0, acc: 0 });
  }, []);

  const fresh = useCallback(() => {
    const t = newTask(settings);
    setTask(t);
    setHintOn(NO_HINTS);
    setDoneCount(0);
    begin(t, settings.tas);
  }, [settings, begin]);

  const startCustom = (t) => {
    // Flown whatever kinds are ticked; the task after it follows the ticks again.
    const task1 = { ...dressed(t), custom: true };
    setTask(task1);
    setHintOn(NO_HINTS);
    setDoneCount(0);
    setCustom(false);
    begin(task1, settings.tas);
  };

  // A new task when the kind changes: Single to Mixed and back, another round key, or the task
  // in hand no longer among those ticked.
  const kindKey = settings.mode === 'mixed' ? 'mixed' : settings.single;
  const firstKind = useRef(kindKey);
  useEffect(() => {
    if (firstKind.current === kindKey) return;
    firstKind.current = kindKey;
    fresh();
  }, [kindKey, fresh]);
  useEffect(() => {
    if (settings.mode === 'mixed' && !settings.mix[task.kind] && !task.custom) fresh();
  }, [settings.mode, settings.mix, task.kind, task.custom, fresh]);

  // TAS applies at once, flying or not.
  useEffect(() => {
    live.current.s = { ...live.current.s, tas: settings.tas };
    setS(live.current.s);
  }, [settings.tas]);

  useEffect(() => {
    if (!playing) return undefined;
    let raf;
    let last = performance.now();
    const tick = (now) => {
      const v = live.current;
      const dt = (Math.min(250, now - last) / 1000) * v.speed;
      last = now;
      // In steps of a second at most, so the track keeps its curve at high speed.
      const n = Math.max(1, Math.ceil(dt));
      let grew = false;
      let done = false;
      for (let i = 0; i < n && !done; i += 1) {
        v.s = step(v.s, dt / n, v.wind);
        v.prog = progress(v.task, v.prog, v.s, groundTrack(v.s.hdg, v.s.tas, v.wind).track);
        done = v.prog.done;
        if (v.s.t - (v.lastSample || 0) >= 1) {
          v.lastSample = v.s.t;
          if (!grew) {
            v.track = v.track.length >= TRACK_MAX ? v.track.slice(1) : v.track.slice();
            grew = true;
          }
          v.track.push({ x: v.s.x, y: v.s.y });
        }
      }
      if (grew) setTrack(v.track);
      setS(v.s);
      if (done) {
        // Done: the next task, flown on from here.
        const next = dressed(nextTask(v.task, v.s, v.kinds, v.opts), v.task.randomWind);
        v.task = next;
        v.prog = null;
        setTask(next);
        setHintOn(NO_HINTS);
        setDoneCount((c) => c + 1);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const setRate = useCallback((rate) => {
    live.current.s = { ...live.current.s, rate };
    setS(live.current.s);
  }, []);

  // Slewing: heading and position, only while paused. The track starts again from there.
  const slew = (patch) => {
    const s1 = { ...live.current.s, ...patch };
    live.current.s = s1;
    if (patch.x != null) {
      live.current.track = [{ x: s1.x, y: s1.y }];
      setTrack(live.current.track);
    }
    setS(s1);
  };

  const clearTrack = () => {
    const { x, y } = live.current.s;
    live.current.track = [{ x, y }];
    setTrack(live.current.track);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isField(e.target)) return;
      if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const i = RATES.indexOf(live.current.s.rate);
        const j = Math.max(0, Math.min(RATES.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1)));
        setRate(RATES[j]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setRate]);

  const { track: gTrack, gs } = groundTrack(s.hdg, s.tas, wind);

  // The 20° heading arc holds the no-wind heading to the fix; it moves only when that heading
  // nears its edge.
  const arcLo = useRef({ task: null, lo: null });
  if (arcLo.current.task !== task) arcLo.current = { task, lo: null };
  if (task.fix) arcLo.current.lo = hintArc(arcLo.current.lo, pencil(s, task.fix).heading);

  const hinted = (k) => !!hintOn[k] && !hintUse(k, task);
  const hints = {
    ruler: hinted('ruler'),
    pencil: hinted('pencil'),
    arc: hinted('arc'),
    pattern: hinted('pattern'),
    entry: hinted('entry'),
    leadRadial: hinted('leadRadial') ? { full: leadRadial(task, gs), half: leadRadial(task, gs, true) } : null,
    leadDme: hinted('leadDme') ? { full: leadDme(task, gs), half: leadDme(task, gs, true) } : null,
  };

  // The holding entry for the heading the aircraft would reach the fix on, kept once it is
  // within 2 NM of the fix so it does not swing about overhead.
  const entryRef = useRef({ task: null, hdg: null });
  if (entryRef.current.task !== task) entryRef.current = { task, hdg: null };
  if (task.hold && (entryRef.current.hdg == null || distance(s, task.fix) > 2)) {
    entryRef.current.hdg = pencil(s, task.fix).heading;
  }
  const entry = useMemo(
    () => (hints.entry && task.hold ? holdEntry(task.hold, entryRef.current.hdg, s.tas) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hints.entry, task, Math.round(entryRef.current.hdg || 0), s.tas],
  );
  const watchTime = watch.acc + (watch.running ? s.t - watch.base : 0);
  const focus = (box) => () => { if (box.current) box.current.focus(); };

  return (
    <div>
      <div className="inav-page">
        <TaskPicker settings={settings} set={set} />
        <div className="inav-clearance">
          <div>
            <span className="inav-clearance-label">
              Clearance
              {doneCount > 0 && <span className="inav-done">{`✓ ${doneCount} done`}</span>}
            </span>
            <p key={task.id} className={doneCount > 0 ? 'inav-clearance-text inav-clearance-text--new' : 'inav-clearance-text'}>{task.clearance}</p>
          </div>
          <span className="inav-clearance-buttons">
            <button type="button" className="inav-btn" onClick={fresh}>New task</button>
            <button type="button" className="inav-btn" aria-expanded={custom} onClick={() => setCustom(!custom)}>Custom task</button>
          </span>
        </div>
        {custom && <CustomTask onStart={startCustom} onClose={() => setCustom(false)} />}

        <div className="inav-main">
          {/* Left: the clock, the three headings, the turn. */}
          <aside className="inav-side inav-side--left">
            <section className="inav-clock">
              <span className="inav-clock-time" aria-label="Stopwatch">{clock(watchTime)}</span>
              <div className="inav-clock-buttons">
                <button
                  type="button"
                  className="inav-btn"
                  onClick={() => setWatch(watch.running
                    ? { running: false, base: 0, acc: watchTime }
                    : { running: true, base: s.t, acc: watch.acc })}
                >
                  {watch.running ? 'Stop' : 'Start'}
                </button>
                <button type="button" className="inav-btn" onClick={() => setWatch({ running: watch.running, base: s.t, acc: 0 })}>Reset</button>
              </div>
            </section>
            <section className="inav-headings">
              <NumBox
                ref={headingBox}
                label="Heading"
                value={s.hdg}
                show={fmt3}
                read={readHeading}
                onSet={(h) => slew({ hdg: h })}
                disabled={playing}
                big
                title={playing ? 'Pause to slew the heading' : 'Or turn the compass card, or drag the aircraft on the map'}
              />
              <NumBox ref={bugBox} label="Heading bug" value={bug} show={fmt3} read={readHeading} onSet={setBug} big />
              <NumBox ref={courseBox} label="Course" value={course} show={fmt3} read={readHeading} onSet={setCourse} big />
            </section>
            <section className="inav-turn" role="group" aria-label="Rate of turn">
              {[[TURNS[1], TURNS[0]], [TURNS[2]], [TURNS[3], TURNS[4]]].map((row) => (
                <div key={row[0].rate} className="inav-turn-row">
                  {row.map((x) => (
                    <button key={x.rate} type="button" className="inav-btn inav-btn--turn" aria-pressed={s.rate === x.rate} onClick={() => setRate(s.rate === x.rate ? 0 : x.rate)}>
                      {x.label}
                    </button>
                  ))}
                </div>
              ))}
            </section>
          </aside>

          <div className="inav-stage">
            <div className="inav-scope">
              <div className={settings.showMap ? 'inav-map-wrap' : 'inav-map-wrap inav-map-wrap--hidden'}>
                {settings.showMap && (
                  <NavMap
                    task={task}
                    s={s}
                    track={track}
                    tas={s.tas}
                    chart={settings.chart}
                    spider={settings.spider}
                    showTrack={settings.showTrack}
                    trueNorth={settings.north === 'true'}
                    hints={hints}
                    entry={entry}
                    onMove={playing ? null : (p) => slew({ x: p.x, y: p.y })}
                  />
                )}
                {settings.showMap && !playing && <span className="inav-map-tip">Drag T-6 to reposition</span>}
                <button type="button" className="inav-btn inav-btn--small inav-map-toggle" onClick={() => set({ showMap: !settings.showMap })}>
                  {settings.showMap ? 'Hide map' : 'Show map'}
                </button>
              </div>
              <Hsi
                s={s}
                course={course}
                bug={bug}
                gs={gs}
                track={gTrack}
                wind={wind}
                hints={hints}
                task={task}
                arcLo={arcLo.current.lo}
                onSlew={playing ? null : (h) => slew({ hdg: h })}
                onPick={{ heading: playing ? undefined : focus(headingBox), course: focus(courseBox), bug: focus(bugBox) }}
              />
            </div>
          </div>

          {/* Right: play, then the options (speed, wind, map, hints), folded on a phone. */}
          <aside className="inav-side inav-side--right">
            <section className="inav-side-group inav-transport">
              <div className="inav-side-row">
                <button type="button" className="inav-btn inav-btn--go" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
                <button type="button" className="inav-btn" onClick={() => begin(task, settings.tas)}>Restart</button>
              </div>
            </section>
            <div className={optionsOpen ? 'inav-options inav-options--open' : 'inav-options'}>
            <button type="button" className="inav-btn inav-options-toggle" aria-expanded={optionsOpen} onClick={() => setOptionsOpen(!optionsOpen)}>
              {optionsOpen ? 'Hide options' : 'Wind, map and hints'}
            </button>
            <section className="inav-side-group inav-speed">
              <label className="inav-field">
                <span>Speed</span>
                <select className="inav-select" value={settings.speed} onChange={(e) => set({ speed: Number(e.target.value) })}>
                  {SPEEDS.map((x) => <option key={x} value={x}>{x}×</option>)}
                </select>
              </label>
              <label className="inav-field">
                <span>TAS</span>
                <select className="inav-select" value={settings.tas} onChange={(e) => set({ tas: Number(e.target.value) })}>
                  {TAS.map((x) => <option key={x} value={x}>{x} knots</option>)}
                </select>
              </label>
            </section>
            <section className="inav-side-group">
              <label className="inav-field">
                <span>Wind</span>
                <select className="inav-select" value={settings.wind} onChange={(e) => set({ wind: e.target.value })}>
                  <option value="off">None</option>
                  <option value="set">Set</option>
                  <option value="random">Random</option>
                </select>
              </label>
              {settings.wind === 'set' && (
                <div className="inav-side-row">
                  <NumBox label="From" value={settings.windFrom} show={fmt3} read={readHeading} onSet={(v) => set({ windFrom: v })} />
                  <NumBox label="at" value={settings.windKt} show={String} read={readKnots} onSet={(v) => set({ windKt: v })} width={2} />
                  <span className="inav-unit">kt</span>
                </div>
              )}
            </section>
            <section className="inav-side-group">
              <h3 className="inav-side-title">Map</h3>
              <div className="inav-side-row">
                <span className="inav-unit">Up</span>
                <select className="inav-select" value={settings.north} onChange={(e) => set({ north: e.target.value })} aria-label="Map orientation">
                  <option value="magnetic">Magnetic north</option>
                  <option value="true">True north</option>
                </select>
              </div>
              <Check label="Sectional" checked={settings.chart} onChange={(v) => set({ chart: v })} />
              <Check label="Spiderweb" checked={settings.spider} onChange={(v) => set({ spider: v })} />
              <div className="inav-side-row">
                <Check label="Track" checked={settings.showTrack} onChange={(v) => set({ showTrack: v })} />
                <button type="button" className="inav-btn inav-btn--small" onClick={clearTrack}>Clear</button>
              </div>
              <div className="inav-side-row">
                <span className="inav-unit">Start DME</span>
                <select className="inav-select" value={settings.minD} onChange={(e) => set({ minD: Number(e.target.value) })} aria-label="Nearest start, NM from the VOR">
                  {MIN_D.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
                <span className="inav-unit">to</span>
                <select className="inav-select" value={settings.maxD} onChange={(e) => set({ maxD: Number(e.target.value) })} aria-label="Farthest start, NM from the VOR">
                  {MAX_D.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>
            </section>
            <Hints task={task} hints={hintOn} setHints={setHintOn} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
