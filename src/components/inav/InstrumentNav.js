import React, { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Hsi from './Hsi';
import NavMap from './NavMap';
import {
  KINDS, RATES, SRT, distance, extentOf, fmt3, groundTrack, heading360, hintArc, holdEntry, nextTask, pencil, progress,
  scenario, step,
} from './inavModel';

// Instrument Navigation (/primary/inav/:tab): radial intercepts, point to point, arcing and
// holding round CRP. The controls run across the top, the map is above, the HSI below; the
// site sets the task and grades nothing. The aircraft can be slewed while paused, then flown at
// half or full standard rate.

const TABS = [
  { id: 'intercepts', kind: 'intercepts', label: 'Radial Intercepts' },
  { id: 'point-to-point', kind: 'point', label: 'Point-to-Point' },
  { id: 'arcing', kind: 'arcing', label: 'Arcing' },
  { id: 'holding', kind: 'holding', label: 'Holding' },
  { id: 'mixed', kind: 'mixed', label: 'Mixed' },
];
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
  mix: { intercepts: true, point: true, arcing: true, holding: true },
};

// The hints there are on each tab; all start off with each new task.
const HINTS = {
  intercepts: [],
  point: ['ruler', 'pencil', 'arc'],
  arcing: ['ruler', 'pencil', 'arc'],
  holding: ['ruler', 'pencil', 'arc', 'pattern', 'entry'],
};
const HINT_LABELS = {
  ruler: 'Ruler on needles',
  pencil: 'Pencil to the fix',
  arc: '20° arc holding the heading',
  pattern: 'Holding pattern',
  entry: 'Entry',
};
const NO_HINTS = {};
const STORE = 'inavSettings';

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    // The first version stored wind as off/light/strong.
    if (!['off', 'set', 'random'].includes(saved.wind)) delete saved.wind;
    if (!SPEEDS.includes(saved.speed)) delete saved.speed;
    if (!saved.mix || !KINDS.some((k) => saved.mix[k])) delete saved.mix;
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
const kindsFor = (kind, settings) => (kind === 'mixed' ? KINDS.filter((k) => settings.mix[k]) : [kind]);

let taskSerial = 0;
const dressed = (task, wind) => ({
  ...task,
  id: (taskSerial += 1),
  extent: Math.ceil(extentOf(task) / 5) * 5,
  randomWind: wind || { from: (Math.floor(Math.random() * 36) + 1) * 10, kt: 5 + Math.floor(Math.random() * 26) },
});

// A task from a fresh start.
function newTask(kind, settings) {
  const kinds = kindsFor(kind, settings);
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

// The hints, folded under their heading in the right column. Those that need a fix are greyed
// on a task without one (arcing off a radial).
function Hints({ kinds, hints, setHints, hasFix }) {
  const [open, setOpen] = useState(false);
  const needsFix = (k) => k === 'pencil' || k === 'arc';
  const on = kinds.filter((k) => hints[k] && (hasFix || !needsFix(k))).length;
  return (
    <section className="inav-side-group">
      <button type="button" className="inav-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>Hints{on ? ` (${on} on)` : ''}</span>
        <span className="inav-caret" aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="inav-side-list">
          {kinds.map((k) => (
            <Check
              key={k}
              label={HINT_LABELS[k]}
              checked={!!hints[k]}
              onChange={(v) => setHints({ ...hints, [k]: v })}
              disabled={needsFix(k) && !hasFix}
              title={needsFix(k) && !hasFix ? 'Only with a fix to fly to' : undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}

// Each tab is its own trainer (keyed), so a new tab starts a new task from scratch.
export default function InstrumentNav() {
  const { tab } = useParams();
  const active = TABS.find((t) => t.id === tab) || TABS[0];
  return <Trainer key={active.id} active={active} />;
}

function Trainer({ active }) {
  const [settings, setSettings] = useState(loadSettings);
  const set = (patch) => setSettings((old) => ({ ...old, ...patch }));
  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }, [settings]);

  const [task, setTask] = useState(() => newTask(active.kind, settings));
  const [course, setCourse] = useState(360);
  const [bug, setBug] = useState(() => task.start.hdg);
  const [playing, setPlaying] = useState(false);
  const [s, setS] = useState(() => ({ ...task.start, rate: 0, tas: settings.tas, t: 0 }));
  const [track, setTrack] = useState(() => [{ x: task.start.x, y: task.start.y }]);
  const [watch, setWatch] = useState({ running: false, base: 0, acc: 0 });
  const [hintOn, setHintOn] = useState(NO_HINTS);
  const [doneCount, setDoneCount] = useState(0);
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
  live.current.kinds = kindsFor(active.kind, settings);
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
    const t = newTask(active.kind, settings);
    setTask(t);
    setHintOn(NO_HINTS);
    setDoneCount(0);
    begin(t, settings.tas);
  }, [active.kind, settings, begin]);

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

  const hasFix = !!task.fix;
  const kinds = HINTS[task.kind];
  const hinted = (k) => kinds.includes(k) && !!hintOn[k];
  const hints = {
    ruler: hinted('ruler'),
    pencil: hinted('pencil') && hasFix,
    arc: hinted('arc') && hasFix,
    pattern: hinted('pattern'),
    entry: hinted('entry'),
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
      <div className="sub-navbar sub-navbar--wrappable inav-subnav">
        <div className="sub-navbar-tabs">
          {TABS.map((t) => (
            <Link key={t.id} to={`/primary/inav/${t.id}`} className={`sub-navbar-link${t.id === active.id ? ' active' : ''}`}>
              {t.label}
            </Link>
          ))}
        </div>
      </div>
      <div className="inav-page">
        <div className="inav-clearance">
          <div>
            <span className="inav-clearance-label">
              Clearance
              {doneCount > 0 && <span className="inav-done">{`✓ ${doneCount} done`}</span>}
            </span>
            <p key={task.id} className={doneCount > 0 ? 'inav-clearance-text inav-clearance-text--new' : 'inav-clearance-text'}>{task.clearance}</p>
          </div>
          <button type="button" className="inav-btn" onClick={fresh}>New task</button>
        </div>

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
                    <button key={x.rate} type="button" className="inav-btn inav-btn--turn" aria-pressed={s.rate === x.rate} onClick={() => setRate(x.rate)}>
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

          {/* Right: (on Mixed, the kinds of task), speed, wind, map options, hints. */}
          <aside className="inav-side inav-side--right">
            {active.kind === 'mixed' && (
              <section className="inav-side-group">
                <h3 className="inav-side-title">Tasks</h3>
                {KINDS.map((k) => {
                  const last = settings.mix[k] && KINDS.filter((x) => settings.mix[x]).length === 1;
                  return (
                    <Check
                      key={k}
                      label={KIND_LABELS[k]}
                      checked={!!settings.mix[k]}
                      onChange={(v) => set({ mix: { ...settings.mix, [k]: v } })}
                      locked={last}
                      title={last ? 'At least one kind of task' : undefined}
                    />
                  );
                })}
              </section>
            )}
            <section className="inav-side-group">
              <div className="inav-side-row">
                <button type="button" className="inav-btn inav-btn--go" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
                <button type="button" className="inav-btn" onClick={() => begin(task, settings.tas)}>Restart</button>
              </div>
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
                <span className="inav-unit">NM</span>
              </div>
            </section>
            {kinds.length > 0 && <Hints kinds={kinds} hints={hintOn} setHints={setHintOn} hasFix={hasFix} />}
          </aside>
        </div>
      </div>
    </div>
  );
}
