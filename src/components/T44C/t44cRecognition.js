// EP recognition, the T-44C (the user, 2026-12-04): the poster shows the gauges and lights of a
// failure, the student says what failed and which EP it is, then does the EP on the poster.
// Pure data, no JSX; the poster draws it through t44cRecognitionStore.js.
//
// Scope, the user's rulings: the memory EPs and the EPs on the back of the NATOPS Checklist
// (01-T44AAC-1C), plus the NATOPS Ch. 15 procedures the look-alikes need (Boost Pump Failure,
// Transfer Pump Failure, Prop Linkage Failure). EPs not shown by gauges or annunciators (smoke,
// fumes, trim, terrain, pressurization, spin, windshear, ditching) are left out.
//
// The words are NATOPS's: the failure names, the EP steps (verbatim, or as the -1C prints them),
// and `why`, the systems sentence shown once the student has answered.

import { T44C_EPS } from './t44cData';

// Normal flight, the user's figures (2026-12-04) off the limits sheet: at or a little below
// maximum continuous at 1900 rpm (1520 ft-lbs), ITT and N1 near the top of maximum continuous
// (790 °C, 101.5 percent), fuel flow near the 400 pph of maximum continuous, oil temperature in
// the middle of 10 to 99 °C, oil pressure 99 psi, fuel 2000 lb (1000 a side). The electrics,
// bleed-air gauges and oxygen are the engine model's running figures (t44cEngine.js: 0.23 a
// generator with both on, 28.2 V and 0 A charged, 5.9 in. Hg and 18.0 psi, 1550 psi).
const ENGINE = { trq: 1500, np: 1900, itt: 780, n1: 100.8, ff: 390, oilT: 55, oilP: 99, gen: 0.23, qty: 1000 };
export const SYSTEM = { B: { volts: 28.2, amps: 0, prop: 0 }, S: { suction: 5.9, pneumatic: 18.0, oxygen: 1550 } };

// Max power on the takeoff roll and climb: props at 2200, 1315 ft-lbs (maximum continuous at
// 2200 on the limits sheet).
const TAKEOFF = { ...ENGINE, trq: 1315, np: 2200, ff: 400 };
// On deck, everything at idle (the user, 2026-12-04): the engine model's Engine Runup as it
// opens, settled at LOW IDLE (t44cEngine.js initial('runup')): oil temperature and pressure the
// middle of its two engines' 51 and 59 °C and 96 and 94 psi; suction and pneumatic pressure at
// that N1.
const DECK = { ...ENGINE, trq: 108, np: 973, itt: 640, n1: 52.0, ff: 106, oilT: 55, oilP: 95 };
const DECK_SYSTEM = { S: { suction: 4.3, pneumatic: 6.2 } };

// Single-engine cruise (the user, 2026-12-04: a stage to test the current limiters from): one
// engine secured by the Emergency Shutdown Checklist, its GEN OUT lit, the other at the cruise
// figures carrying both generators' load. Which engine is secured is `secured` on the scenario.
// ESTIMATE: the secured engine's ITT and oil temperature cooled to 30 °C, the lone generator's
// 0.46 (the two loads of 0.23 on one).
export const SECURED = { trq: 0, np: 0, itt: 30, n1: 0, ff: 0, oilT: 30, oilP: 4, gen: 0 };

export const PHASES = {
  cruise: { label: 'Cruise', engine: ENGINE },
  se: { label: 'Single-engine cruise', engine: { ...ENGINE, gen: 0.46 }, singleEngine: true },
  // `steady`: no wander on the gauges, as the runup reads at low idle.
  deck: { label: 'On deck', engine: DECK, system: DECK_SYSTEM, steady: true },
  roll: { label: 'Takeoff roll', engine: TAKEOFF },
  climb: { label: 'After takeoff, landing gear down', engine: TAKEOFF },
};

// The red annunciators (NATOPS Figure 12.2-1, the (R) lights). Any of them coming on starts
// FAULT WARNING flashing, and pressing its face resets it (NATOPS §2.2.1, §2.4.3, §2.5, §2.9.5, Figure
// 12.2-1: "Light must be reset (press face) to extinguish"); one coming on again flashes it again.
export const RED_LIGHT = /(WHEELS UP|GEN OUT|FUEL PRESSURE|NO FUEL TRANSFER|CABIN DOOR OPEN|BAGGAGE DOOR OPEN| FIRE$|CHIP DETECT|STALL WARNING)/;

// A generator drops off line, its GEN OUT lit and its load 0, once its engine's N1 is below
// this (the user, 2026-12-04; NATOPS §2.10.4 gives the reverse-current and undervoltage trips,
// no N1).
export const GEN_OFF_N1 = 40;

// A flamed-out engine's gauges fall to these (NATOPS §15.1: "a drop in ITT, torque, and turbine
// rpm"). No publication gives the windmilling figures; these are placeholders until the user's
// sim numbers: oil pressure is the engine model's at that N1 (t44cEngine.js OIL).
export const FLAMEOUT = { trq: 0, np: 1200, itt: 250, n1: 12, ff: 0, oilP: 13, gen: 0 };

// Play (the user, 2026-12-04: "press play on an EP and see what happens"): the gauges read
// normal for ONSET seconds, then the failure begins; the first step comes `lead` ms after Play,
// its control ringed for `ring` ms before it is filled, a step every `gap` ms.
export const ONSET = 3;
// Twice the first pace (the user, 2026-12-04); the lead keeps the ONSET's normal gauges and
// halves only the failure's time before the first step.
export const PLAY = { lead: 5500, ring: 600, gap: 1300 };

// What a step does to the gauges while Play runs, matched on the step's text. A step naming
// plural levers moves both engines, any other the failed one(s). `down` only ever lowers a
// gauge (power to idle does not raise a flamed-out engine); `up` only ever raises one. `tau` is
// how fast it eases there, in seconds. `after` sets more once an earlier effect has run on that
// engine; `requires` skips the effect unless one has. `lights` come on with it (`for` seconds
// if given); `dark` puts out every gauge and light. ESTIMATE marks a figure no publication or
// clip gives, for the user to correct.
export const EFFECTS = [
  {
    // N1 71.5 percent is the engine model's HIGH IDLE (t44cEngine.js IDLE). ESTIMATE: torque,
    // ITT and fuel flow at flight idle.
    id: 'idle', match: /^Power Levers?\b.* - IDLE$/i, down: true, tau: 1.5,
    set: { trq: 150, itt: 600, n1: 71.5, ff: 160 },
  },
  {
    // NATOPS §15.14.1 note: "A fully feathered prop will still be turning at approximately 200
    // rpm with the engine running."
    id: 'feather', match: /^Prop Levers?\b.* - FEATHER$/i, down: true, tau: 2.5,
    set: { np: 200, trq: 0 },
  },
  {
    // The engine model's stopped engine: no fuel flow, oil pressure 4 psi (t44cEngine.js OIL),
    // and a feathered prop stops. ESTIMATE: ITT cooling to 30 °C over about half a minute. GEN
    // OUT comes on with N1 below GEN_OFF_N1.
    id: 'cutoff', match: /^Condition Levers?\b.* - FUEL CUTOFF/i, down: true, tau: 3,
    set: { ff: 0, n1: 0, itt: 30, oilP: 4, gen: 0, trq: 0 },
    after: { feather: { np: 0 } },
  },
  // The memory items it opens with, in order.
  { id: 'esc', match: /^Emergency Shutdown Checklist - Execute$/i, then: ['idle', 'feather', 'cutoff'] },
  {
    // ESTIMATE: the AUTO IGNITION ARMED light, lit with the switch armed and torque low.
    id: 'autoign', match: /^Autoignition - ARMED$/i, lights: ['{side} AUTO IGNITION ARMED'],
  },
  {
    // ESTIMATE: a windmilling prop's rpm with its lever full forward.
    id: 'fullfwd', match: /^Prop Levers?\b.* - Full Forward$/i, up: true, tau: 2, set: { np: 1500 },
  },
  {
    // A relight to the engine model's LOW IDLE (t44cEngine.js RUN, 52.0 percent), the igniters'
    // IGN IND light on for the light-off.
    id: 'lowidle', match: /^Condition Levers?\b.* - LOW IDLE$/i, up: true, tau: 3,
    set: { n1: 52.0, itt: 630, ff: 104, oilP: 99, trq: 108 },
    lights: [{ w: '{side} IGN IND', for: 4 }],
  },
  {
    // After a relight, the engine back to the phase's figures (the user's baseline).
    id: 'power', match: /^Power - As Required$/i, requires: 'lowidle', tau: 3, set: 'baseline',
  },
  {
    // NATOPS §15.7: "With the gangbar off all engine gauges will not be available."
    id: 'gangbar', match: /^Gang Bar - OFF$/i, dark: true,
  },
];

export const effectById = (id) => EFFECTS.find((e) => e.id === id);
// The effects a step's text sets off, a `then` list opened out.
export const effectsFor = (text) => {
  const e = EFFECTS.find((x) => x.match.test(text || ''));
  if (!e) return [];
  return e.then ? e.then.map(effectById) : [e];
};
// Which engines a step moves: both for plural levers, else the failed one(s).
export const sidesFor = (text, failed) => (/\bLevers\b/i.test(text || '') ? ['L', 'R'] : failed);

// The gauges that wander a little in normal flight ("hover", the user), and by how much.
export const HOVER = { trq: 8, itt: 3, n1: 0.2, ff: 3 };

// Gauge digits as the engine model writes them.
export const fmt = (gauge, v) => {
  if (gauge === 'n1' || gauge === 'volts' || gauge === 'suction' || gauge === 'pneumatic' || gauge === 'prop') {
    return Math.max(0, v).toFixed(1);
  }
  if (gauge === 'gen') return Math.max(0, v).toFixed(2);
  if (gauge === 'amps') return String(Math.round(v)); // a discharge reads below zero
  return String(Math.max(0, Math.round(v)));
};

const SIDE = { L: 'LH', R: 'RH' };

// What failed, as NATOPS names it. `why` is shown once answered.
export const FAILURES = {
  flameout: {
    label: 'Engine flameout',
    why: 'An indication of impending engine failure or flameout usually is preceded by unstable engine operation. A flameout condition is indicated by a drop in ITT, torque, and turbine rpm.',
    ref: 'NATOPS §15.1',
  },
  edfp: {
    label: 'Engine-driven fuel pump',
    why: 'The engine-driven fuel pump will sustain engine operation after failure of the electric boost pump; however, failure of the engine-driven fuel pump will result in flameout.',
    ref: 'NATOPS §15.10.1',
  },
  fire: {
    label: 'Engine compartment fire',
    why: 'Illumination of the FIRE warning light is usually the first indication of engine compartment fire. Confirm if possible that fire actually exists by checking engine instruments and nacelles. Sunlight can cause illumination of a warning light.',
    ref: 'NATOPS §15.6.1',
  },
  chip: {
    label: 'Metal particles in the prop reduction gearbox',
    why: 'Illumination (or flicker) of the CHIP DETECT light indicates that metal particles may be present in the prop reduction gearbox. Secondary indications include, but are not limited to, fluctuating or abnormal oil pressure or temperature.',
    ref: 'NATOPS §15.9.1',
  },
  govOverspeed: {
    label: 'Primary governor (overspeed)',
    why: 'An uncommanded and uncontrollable prop overspeed greater than 2,200 rpm indicates failure of the primary governor. If the primary governor fails in the overspeed condition, the overspeed governor will maintain a maximum prop speed of 2,288 ±40 rpm, but may not control minimum blade angle.',
    ref: 'NATOPS §15.14.1',
  },
  govFeather: {
    label: 'Primary governor (feather)',
    why: 'If the governor fails in the feather condition, thrust will be lost, torque will increase, prop rpm will decrease. With climb power applied when the uncommanded feather occurs, the torque may exceed 2200 lb.ft and the prop may still be turning as high as 1100 rpm until power is reduced.',
    ref: 'NATOPS §15.14.1',
  },
  linkage: {
    label: 'Prop governor control linkage',
    why: 'If the prop governor control linkage fails, the affected prop will go to 2,200 rpm or maintain the last rpm setting.',
    ref: 'NATOPS §15.14.2',
  },
  boost: {
    label: 'Boost pump',
    why: 'A boost pump failure with crossfeed in AUTO will be noted by illumination of the yellow FUEL CROSSFEED annunciator light. The failed boost pump is identified by momentarily placing the crossfeed switch in the CLOSED position. The red LH or RH FUEL PRESSURE light will illuminate indicating the failed boost pump.',
    ref: 'NATOPS §15.10.3',
  },
  transfer: {
    label: 'Transfer pump',
    why: 'Illumination of the LH or RH NO FUEL TRANSFER light indicates a possible failure of the corresponding transfer pump.',
    ref: 'NATOPS §15.10.2',
  },
  leak: {
    label: 'Fuel leak',
    why: 'A fuel leak may be evidenced by the smell of fuel in the cockpit, a rapid drop in fuel quantity, or sighted visually. The first concern of the crew must be to guard against the outbreak of an engine fire.',
    ref: 'NATOPS §15.11',
  },
};

// The two current limiter cases are two failures to choose between (the user, 2026-12-04),
// named as NATOPS Figure 15.13-1 names them; the side is the failed limiter's.
FAILURES.limiterSame = {
  label: 'Current limiter (same side)',
  why: 'If a PFD has failed, the same-side current limiter has failed and the operating generator continues to power the battery bus. The battery should not discharge.',
  ref: 'NATOPS §15.13.1',
};
FAILURES.limiterOpposite = {
  label: 'Current limiter (opposite side)',
  why: 'If the battery ammeter shows a discharge, the opposite-side current limiter has failed. The battery is powering the buses and equipment on the inoperative generator’s side.',
  ref: 'NATOPS §15.13.1',
};

export const SIDES = [{ id: 'L', label: 'Left' }, { id: 'R', label: 'Right' }, { id: 'B', label: 'Both' }];

// The procedures not already on the EPs sheet (T44C_EPS), each as its publication prints it.
// Every step carries its printed number (`num`), so a scenario that keeps one branch keeps the
// numbering.
const s = (id, num, action, value = '', more = {}) => ({ id, num, text: value ? `${action} - ${value}` : action, ...more });

const FOLLOW_ON = [
  {
    // NATOPS §15.13.1, from step 4: with the engine secured there is no generator to reset.
    // Its three possibilities, b and c, are the two cases the single-engine cruise shows.
    id: 'generator-failure',
    title: 'Generator Failure',
    rows: [
      s('gf4', 4, 'Operating generator', 'Ensure load below 1.0'),
      s('gf5', 5, 'Current limiter (battery ammeter)', 'Check for indication of discharging battery'),
      { note: 'If a PFD has failed, the same-side current limiter has failed and the operating generator continues to power the battery bus. The battery should not discharge.', branch: 'same' },
      { note: 'If the battery ammeter shows a discharge, the opposite-side current limiter has failed. The battery is powering the buses and equipment on the inoperative generator’s side. This case requires prompt action to avoid draining the main battery.', branch: 'opposite' },
    ],
  },
  {
    // NATOPS Checklist 01-T44AAC-1C, p. 2; NATOPS §15.9.1.
    id: 'chip-detector',
    title: 'Chip Detector Light Illuminated',
    rows: [
      s('cd1', 1, 'Check for secondary indications.'),
      { decision: 'IF SECONDARY INDICATIONS EXIST:', branch: 'secondary' },
      s('cd2', 2, 'Emergency Shutdown Checklist', 'Execute', { branch: 'secondary' }),
      s('cd3', 3, 'Land as soon as possible.', '', { branch: 'secondary' }),
      { decision: 'IF SECONDARY INDICATIONS DO NOT EXIST:', branch: 'none' },
      s('cd4', 4, 'Engine may be used at the discretion of the aircraft commander for situations requiring power.', '', { branch: 'none' }),
      s('cd5', 5, 'Land as soon as possible.', '', { branch: 'none' }),
    ],
  },
  {
    // NATOPS §15.10.3.
    id: 'boost-pump-failure',
    title: 'Boost Pump Failure',
    rows: [
      s('bp1', 1, 'Failed boost pump', 'OFF'),
      s('bp2', 2, 'Crossfeed', 'OPEN'),
      s('bp3', 3, 'Crossfeed', 'As required'),
      s('bp4', 4, 'Land as soon as practicable.'),
    ],
  },
  {
    // NATOPS §15.10.2. The scenario shows fuel in the wing tanks (total above nacelle).
    id: 'transfer-pump-failure',
    title: 'Transfer Pump Failure',
    rows: [
      s('tp1', 1, 'Check total and nacelle fuel quantity.'),
      { decision: 'IF NO FUEL REMAINS IN THE WING TANKS:', branch: 'empty' },
      s('tp2', 2, 'Transfer pump', 'OFF', { branch: 'empty' }),
      { decision: 'IF FUEL REMAINS IN THE WING TANKS AND IT IS DEEMED NECESSARY TO UTILIZE THE 28 GALLONS OF FUEL THAT WOULD OTHERWISE REMAIN TRAPPED:', branch: 'wing' },
      s('tp3', 3, 'Transfer pump', 'OVERRIDE', { branch: 'wing' }),
      { decision: 'IF LIGHT REMAINS ON:', branch: 'wing' },
      s('tp4', 4, 'Transfer pump', 'OFF', { branch: 'wing' }),
      s('tp5', 5, 'Land as soon as practicable.'),
    ],
  },
  {
    // NATOPS §15.14.2.
    id: 'prop-linkage-failure',
    title: 'Prop Linkage Failure',
    rows: [
      s('pl1', 1, 'Manipulate the prop lever to positively determine if the cockpit-prop control is lost.'),
      s('pl2', 2, "If cockpit prop control is lost and rpm remains within safe limits, match the opposite prop's speed with the uncontrolled one and land as soon as practicable."),
    ],
  },
];

// The memory EPs keep their asterisks; the sheet's own steps are numbered in order.
const numbered = (ep) => {
  let n = 0;
  return { ...ep, rows: ep.rows.map((r) => (r.id ? { ...r, num: (n += 1) } : r)) };
};
const PROCEDURES = Object.fromEntries([
  ...T44C_EPS.map(numbered),
  ...FOLLOW_ON,
].map((p) => [p.id, p]));

// The decision line of the two shutdown checklists splits them: the steps after it only with a
// fire or fuel leak (NATOPS §15.2, §13.2). Its two ways are asked as buttons on the line; the
// labels are the line's own words.
const FIRE_FORKS = {
  'emer-shutdown-checklist': {
    steps: new Set(['esc4', 'esc5', 'esc6']),
    ask: [{ id: 'fire', label: 'Continue checklist' }, { id: 'nofire', label: 'Alternate feathering checklist / stop' }],
  },
  'emer-shutdown-deck': {
    steps: new Set(['esod3', 'esod4', 'esod5', 'esod6', 'esod7', 'esod8']),
    ask: [{ id: 'fire', label: 'Continue checklist' }, { id: 'nofire', label: 'Secure checklist' }],
  },
};

// Every EP the student may name: the EPs sheet's titles, then the added procedures.
export const EP_CHOICES = [...T44C_EPS, ...FOLLOW_ON].map((p) => ({ id: p.id, label: p.title }));

// The failures, each at the flight stages where its EP is the one NATOPS gives (`stages`: stage
// → { ep, branch }). `side`: 'random' draws L or R as the card opens, 'B' is both engines.
// `engine(base)` gives the failed side's gauges from the stage's normal ones, eased into over
// `tau` seconds once the failure begins; `lights` are lit on the failed side (`{side}` becomes LH
// or RH, `{s}` L or R); `fluctuate` swings a gauge between two figures; `dropping` takes a gauge
// down this much a second; `inspect` is what a poster click shows before the EP is named (the
// boost pump's crossfeed check). `failed` is what failed (any of the list is right).
// Torque at the same power: torque × rpm held, as the prop speeds up.
const samePower = (base, np) => ({ np, trq: Math.round((base.trq * base.np) / np) });
const FLAMED_OUT = () => FLAMEOUT;

export const FAILURE_SCENARIOS = [
  {
    id: 'flameout', side: 'random', engine: FLAMED_OUT, failed: ['flameout', 'edfp'],
    stages: {
      cruise: { ep: 'emer-shutdown-checklist', branch: 'nofire' },
      roll: { ep: 'aborting-takeoff' },
      climb: { ep: 'eng-fail-after-takeoff' },
    },
  },
  {
    id: 'dual-flameout', side: 'B', engine: FLAMED_OUT, failed: ['flameout', 'edfp'],
    stages: { cruise: { ep: 'windmilling-airstart' } },
  },
  {
    id: 'fire', side: 'random', lights: ['{side} FIRE', '{side} FIRE EXT'], failed: ['fire'],
    stages: { cruise: { ep: 'emer-shutdown-checklist' }, deck: { ep: 'emer-shutdown-deck' } },
  },
  {
    // Secondary indications: oil pressure fluctuating below the 85 psi floor (NATOPS §15.9).
    id: 'chip-secondary', side: 'random', lights: ['{s} CHIP DETECT'],
    fluctuate: { gauge: 'oilP', low: 62, high: 90 }, failed: ['chip'],
    stages: { cruise: { ep: 'chip-detector', branch: 'secondary' }, climb: { ep: 'chip-detector', branch: 'secondary' } },
  },
  {
    id: 'chip', side: 'random', lights: ['{s} CHIP DETECT'], failed: ['chip'],
    stages: { cruise: { ep: 'chip-detector', branch: 'none' }, climb: { ep: 'chip-detector', branch: 'none' } },
  },
  {
    // The overspeed governor's 2,288 rpm (NATOPS §15.14.1).
    id: 'gov-overspeed', side: 'random', engine: (b) => samePower(b, 2288), tau: 1.5, failed: ['govOverspeed'],
    stages: { cruise: { ep: 'primary-governor-failure' }, climb: { ep: 'primary-governor-failure' } },
  },
  {
    // Climb power when it feathered: torque over 2200, the prop at 1100 (NATOPS §15.14.1).
    id: 'gov-feather', side: 'random', engine: () => ({ np: 1100, trq: 2250 }), tau: 2, failed: ['govFeather'],
    stages: { climb: { ep: 'primary-governor-failure' } },
  },
  {
    // To 2,200 rpm (NATOPS §15.14.2); at 2200 already in the climb, so cruise only.
    id: 'linkage', side: 'random', engine: (b) => samePower(b, 2200), tau: 2, failed: ['linkage'],
    stages: { cruise: { ep: 'prop-linkage-failure' } },
  },
  {
    // "A momentary illumination of the LH or RH FUEL PRESSURE light, a flashing FAULT WARNING
    // light, and steady illumination of the FUEL CROSSFEED light" (NATOPS §2.9.5). ESTIMATE: the
    // moment is 1.5 s.
    id: 'boost', side: 'random', lights: ['FUEL CROSSFEED'], brief: { lights: ['{s} FUEL PRESSURE'], for: 1.5 },
    inspect: { Crossfeed: { lights: ['{s} FUEL PRESSURE'], drop: ['FUEL CROSSFEED'], for: 3 } }, failed: ['boost'],
    stages: { cruise: { ep: 'boost-pump-failure' }, climb: { ep: 'boost-pump-failure' } },
  },
  {
    id: 'transfer', side: 'random', lights: ['{side} NO FUEL TRANSFER'], failed: ['transfer'],
    stages: { cruise: { ep: 'transfer-pump-failure', branch: 'wing' } },
  },
  {
    // Single-engine cruise, the current limiter on the secured engine's side failed (NATOPS
    // §15.13.1 b and Figure 15.13-1): that side's PFD and fuel quantity indicator are lost
    // ("LH fuel will indicate 0 lbs"); the battery does not discharge.
    id: 'limiter-same', side: 'random', secured: 'same', failed: ['limiterSame'], tau: 0.3,
    engine: () => ({ qty: 0 }), screens: ['{side} PFD'],
    stages: { se: { ep: 'generator-failure', branch: 'same' } },
  },
  {
    // The current limiter on the operating engine's side failed (NATOPS §15.13.1 c): the battery
    // ammeter shows a discharge: the engine model's battery carrying the buses (t44cEngine.js
    // ELEC.battery, 23.7 V and 22 A out). ESTIMATE: the operating generator's load falling to its
    // own side's 0.25.
    id: 'limiter-opposite', side: 'random', secured: 'opposite', failed: ['limiterOpposite'],
    engine: () => ({ gen: 0.25 }), system: { B: { amps: -22, volts: 23.7 } },
    stages: { se: { ep: 'generator-failure', branch: 'opposite' } },
  },
  {
    // "A rapid drop in fuel quantity" (NATOPS §15.11): 5 lb a second, the site's figure.
    id: 'leak', side: 'random', dropping: { gauge: 'qty', rate: 5 }, failed: ['leak'],
    stages: { cruise: { ep: 'fuel-leaks' }, climb: { ep: 'fuel-leaks' } },
  },
];

// One card per failure and stage, `rec-<failure>-<stage>`, grouped by stage.
export const SCENARIOS = Object.keys(PHASES).flatMap((phase) => FAILURE_SCENARIOS
  .filter((f) => f.stages[phase])
  .map(({ stages, ...f }) => ({ ...f, failure: f.id, id: `rec-${f.id}-${phase}`, phase, ...stages[phase] })));

// A scenario's card: the whole EP, every branch (the user, 2026-12-04: show the whole EP, then
// ask which way the tree goes). `fork` is the branch this failure takes; a branch's steps keep
// `branch`, and the first decision or note of each branch is that way's answer (`opt`), or the
// shutdown checklists' decision line carries both (`ask`). EPDrill asks once the steps before
// the tree are in. The steps' ids are made the scenario's own (the drill keeps typed answers by
// id across cards).
export const cardOf = (scn) => {
  const ep = PROCEDURES[scn.ep];
  const fire = FIRE_FORKS[scn.ep];
  const seen = new Set();
  const rows = ep.rows.map((r) => {
    let row = { ...r };
    if (fire && r.id && fire.steps.has(r.id)) row.branch = 'fire';
    if (fire && r.decision) row.ask = fire.ask;
    if (row.branch && !row.id && !seen.has(row.branch)) {
      seen.add(row.branch);
      row.opt = row.branch;
    }
    // A step that is not a memory item is shown, not typed (the user, 2026-12-04).
    if (row.id) row = { ...row, id: `${scn.id}-${row.id}`, ...(row.critical ? {} : { shown: true }) };
    return row;
  });
  const forked = rows.some((r) => r.branch);
  return {
    id: scn.id,
    title: ep.title,
    list: PHASES[scn.phase].label,
    ...(forked ? { fork: scn.branch || 'fire' } : {}),
    rows,
  };
};

export const T44C_RECOGNITION = SCENARIOS.map(cardOf);
export const scenarioById = (id) => SCENARIOS.find((x) => x.id === id);

// The lights a scenario lights, for one failed side.
export const lightsFor = (names, side) => (names || []).flatMap((w) => (side === 'B' ? ['L', 'R'] : [side])
  .map((k) => w.replace('{side}', SIDE[k]).replace('{s}', k)));
