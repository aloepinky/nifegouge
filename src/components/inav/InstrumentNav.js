import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Hsi from './Hsi';
import NavMap from './NavMap';
import {
  RATES, SRT, extentOf, fmt3, groundTrack, heading360, hintArc, pencil, scenario, step,
} from './inavModel';

// Instrument Navigation (/primary/inav/:tab): radial intercepts, point to point, arcing and
// holding round one VOR/DME. The map is above, the HSI below; the site sets the task and
// grades nothing. The aircraft can be slewed while paused, then flown at half or full standard
// rate.

const TABS = [
  { id: 'intercepts', kind: 'intercepts', label: 'Radial Intercepts' },
  { id: 'point-to-point', kind: 'point', label: 'Point-to-Point' },
  { id: 'arcing', kind: 'arcing', label: 'Arcing' },
  { id: 'holding', kind: 'holding', label: 'Holding' },
];

const SPEEDS = [1, 2, 4, 8, 16];
const TAS = [120, 150, 180, 200, 230];
const WINDS = { off: 0, light: 10, strong: 25 };
const MIN_D = [2, 5, 8, 10];
const MAX_D = [10, 15, 20, 25, 30];
const TRACK_MAX = 20000;

const DEFAULTS = {
  speed: 1, tas: 180, wind: 'off', minD: 5, maxD: 20,
  ruler: false, pencil: false, arc: false, spider: false, showTrack: true,
};
const STORE = 'inavSettings';

function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE) || '{}') };
  } catch (e) {
    return { ...DEFAULTS };
  }
}

const TURNS = [
  { rate: -SRT, label: 'Left SRT' },
  { rate: -SRT / 2, label: 'Left ½' },
  { rate: 0, label: 'Level' },
  { rate: SRT / 2, label: 'Right ½' },
  { rate: SRT, label: 'Right SRT' },
];

const clock = (sec) => {
  const t = Math.max(0, Math.floor(sec));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

const isField = (el) => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName);

function newTask(kind, settings) {
  const task = scenario(kind, settings);
  return { ...task, extent: Math.ceil(extentOf(task) / 5) * 5, windFrom: (Math.floor(Math.random() * 36) + 1) * 10 };
}

// A heading, course or bug: typed, or stepped by one or ten degrees.
function SetRow({ label, value, onSet, disabled, title }) {
  // The typed text while the box has focus; otherwise the value itself.
  const [text, setText] = useState(null);
  const commit = () => {
    const n = parseInt(text, 10);
    setText(null);
    if (n >= 0 && n <= 360) onSet(heading360(n));
  };
  const nudge = (d) => onSet(heading360(Math.round(value) + d));
  return (
    <div className="inav-set" title={title}>
      <label className="inav-set-label">
        <span>{label}</span>
        <input
          className="inav-set-input"
          inputMode="numeric"
          value={text == null ? fmt3(value) : text}
          disabled={disabled}
          onFocus={() => setText(fmt3(value))}
          onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 3))}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        />
      </label>
      <div className="inav-set-steps">
        {[-10, -1, 1, 10].map((d) => (
          <button key={d} type="button" className="inav-btn inav-btn--step" disabled={disabled} onClick={() => nudge(d)}>
            {d > 0 ? `+${d}` : `−${-d}`}
          </button>
        ))}
      </div>
    </div>
  );
}

function Check({ label, checked, onChange, disabled, title }) {
  return (
    <label className={disabled ? 'inav-check inav-check--off' : 'inav-check'} title={title}>
      <input type="checkbox" checked={checked && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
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

  const wind = useMemo(() => ({ from: task.windFrom, kt: WINDS[settings.wind] || 0 }), [task, settings.wind]);
  const live = useRef({});
  live.current.speed = settings.speed;
  live.current.wind = wind;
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
      v.s = step(v.s, dt, v.wind);
      if (v.s.t - (v.lastSample || 0) >= 1) {
        v.lastSample = v.s.t;
        const next = v.track.length >= TRACK_MAX ? v.track.slice(1) : v.track.slice();
        next.push({ x: v.s.x, y: v.s.y });
        v.track = next;
        setTrack(next);
      }
      setS(v.s);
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
  const noFix = 'Point-to-Point and Holding only';
  const hints = {
    ruler: settings.ruler,
    pencil: settings.pencil && hasFix,
    arc: settings.arc && hasFix,
  };
  const watchTime = watch.acc + (watch.running ? s.t - watch.base : 0);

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
            <span className="inav-clearance-label">Clearance</span>
            <p className="inav-clearance-text">{task.clearance}</p>
          </div>
          <button type="button" className="inav-btn" onClick={fresh}>New task</button>
        </div>
        <div className="inav-layout">
          <div className="inav-scope">
            <NavMap
              task={task}
              s={s}
              track={track}
              tas={s.tas}
              spider={settings.spider}
              showTrack={settings.showTrack}
              onMove={playing ? null : (p) => slew({ x: p.x, y: p.y })}
            />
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
            />
          </div>

          <aside className="inav-panel">
            <section className="inav-group">
              <div className="inav-row">
                <button type="button" className="inav-btn inav-btn--go" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
                <button type="button" className="inav-btn" onClick={() => begin(task, settings.tas)}>Restart</button>
                <label className="inav-field">
                  <span>Speed</span>
                  <select className="inav-select" value={settings.speed} onChange={(e) => set({ speed: Number(e.target.value) })}>
                    {SPEEDS.map((x) => <option key={x} value={x}>{x}×</option>)}
                  </select>
                </label>
              </div>
            </section>

            <section className="inav-group">
              <h3 className="inav-group-title">Turn</h3>
              <div className="inav-turns" role="group" aria-label="Rate of turn">
                {TURNS.map((x) => (
                  <button key={x.rate} type="button" className="inav-btn inav-btn--turn" aria-pressed={s.rate === x.rate} onClick={() => setRate(x.rate)}>
                    {x.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="inav-group">
              <h3 className="inav-group-title">Set</h3>
              <SetRow
                label="Heading"
                value={s.hdg}
                onSet={(h) => slew({ hdg: h })}
                disabled={playing}
                title={playing ? 'Pause to slew the heading' : 'Or turn the compass card, or drag the aircraft on the map'}
              />
              <SetRow label="Course" value={course} onSet={setCourse} />
              <SetRow label="Heading bug" value={bug} onSet={setBug} />
            </section>

            <section className="inav-group">
              <h3 className="inav-group-title">Hints</h3>
              <Check label="Eighths ruler on the needles" checked={settings.ruler} onChange={(v) => set({ ruler: v })} />
              <Check label="Pencil to the fix" checked={settings.pencil} onChange={(v) => set({ pencil: v })} disabled={!hasFix} title={hasFix ? undefined : noFix} />
              <Check label="20° arc holding the heading" checked={settings.arc} onChange={(v) => set({ arc: v })} disabled={!hasFix} title={hasFix ? undefined : noFix} />
              <Check label="Spiderweb on the map" checked={settings.spider} onChange={(v) => set({ spider: v })} />
              <div className="inav-row">
                <Check label="Track" checked={settings.showTrack} onChange={(v) => set({ showTrack: v })} />
                <button type="button" className="inav-btn inav-btn--small" onClick={clearTrack}>Clear track</button>
              </div>
            </section>

            <section className="inav-group">
              <h3 className="inav-group-title">Stopwatch</h3>
              <div className="inav-row">
                <span className="inav-watch">{clock(watchTime)}</span>
                <button
                  type="button"
                  className="inav-btn inav-btn--small"
                  onClick={() => setWatch(watch.running
                    ? { running: false, base: 0, acc: watchTime }
                    : { running: true, base: s.t, acc: watch.acc })}
                >
                  {watch.running ? 'Stop' : 'Start'}
                </button>
                <button type="button" className="inav-btn inav-btn--small" onClick={() => setWatch({ running: watch.running, base: s.t, acc: 0 })}>Reset</button>
              </div>
            </section>

            <section className="inav-group">
              <h3 className="inav-group-title">Aircraft and tasks</h3>
              <div className="inav-fields">
                <label className="inav-field">
                  <span>TAS</span>
                  <select className="inav-select" value={settings.tas} onChange={(e) => set({ tas: Number(e.target.value) })}>
                    {TAS.map((x) => <option key={x} value={x}>{x} knots</option>)}
                  </select>
                </label>
                <label className="inav-field">
                  <span>Wind</span>
                  <select className="inav-select" value={settings.wind} onChange={(e) => set({ wind: e.target.value })}>
                    <option value="off">None</option>
                    <option value="light">10 knots</option>
                    <option value="strong">25 knots</option>
                  </select>
                </label>
                <label className="inav-field">
                  <span>From</span>
                  <select className="inav-select" value={settings.minD} onChange={(e) => set({ minD: Number(e.target.value) })}>
                    {MIN_D.map((x) => <option key={x} value={x}>{x} NM</option>)}
                  </select>
                </label>
                <label className="inav-field">
                  <span>to</span>
                  <select className="inav-select" value={settings.maxD} onChange={(e) => set({ maxD: Number(e.target.value) })}>
                    {MAX_D.map((x) => <option key={x} value={x}>{x} NM</option>)}
                  </select>
                </label>
              </div>
            </section>
          </aside>
        </div>
        <p className="inav-foot">
          HSI from the T-6B NATOPS, Figure 1-59 and pp. 1-116 to 1-118: VOR source, bearing pointer #1 on the VOR, #2 off. VOR deviation 5° a dot. Procedures: Primary Instrument Navigation FTI, Chapters 6 and 7. Space plays and pauses; the arrow keys change the turn.
        </p>
      </div>
    </div>
  );
}
