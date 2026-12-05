// EP recognition, the T-44C (the user, 2026-12-04): the poster shows the gauges and lights of a
// failure, the student says what failed and which EP it is, then does the EP on the poster.
// Pure data, no JSX; the poster draws it through t44cRecognitionStore.js.
//
// Scope, the user's rulings: the memory EPs and the EPs on the back of the NATOPS Checklist
// (01-T44AAC-1C), plus the NATOPS Ch. 15 procedures the look-alikes need (Boost Pump Failure,
// Transfer Pump Failure, Prop Linkage Failure), the FAM21 EPs a student finds only after
// working a control or finishing another EP (the user, 2026-12-04: prop fails to feather,
// starter-assisted airstart, loadmeter over 1.0, landing gear, prop deice), and loss of
// pressurization. EPs not shown by gauges or annunciators (smoke, fumes, trim, terrain, spin,
// windshear, ditching) are left out.
//
// The words are NATOPS's: the failure names, the EP steps (verbatim, or as the -1C prints them),
// and `why`, the systems sentence shown once the student has answered.

import { controlOf, matches } from '../epsLimits/controlMatch';
import { T44C_EPS } from './t44cData';
import { T44C_ALIASES, T44C_POSTER } from './t44cPoster';

// Normal flight, the user's figures (2026-12-04) off the limits sheet: at or a little below
// maximum continuous at 1900 rpm (1520 ft-lbs), ITT and N1 near the top of maximum continuous
// (790 °C, 101.5 percent), fuel flow near the 400 pph of maximum continuous, oil temperature in
// the middle of 10 to 99 °C, oil pressure 99 psi, fuel 2000 lb (1000 a side). The electrics,
// bleed-air gauges and oxygen are the engine model's running figures (t44cEngine.js: 0.23 a
// generator with both on, 28.2 V and 0 A charged, 5.9 in. Hg and 18.0 psi, 1550 psi).
//
// The pressurization gauges (the user, 2026-12-04): aircraft altitude on the pilot's PFD, cabin
// altitude, differential and cabin rate of climb. The site's figures: cruise at 20,000 ft with
// 4.6 psi, under the 4.7 psid the outflow valve holds (NATOPS §2.18.11.3); cabin altitude is
// worked from those two by the standard atmosphere (`cabinOf`).
const ENGINE = { trq: 1500, np: 1900, itt: 780, n1: 100.8, ff: 390, oilT: 55, oilP: 99, gen: 0.23, qty: 1000 };
export const SYSTEM = {
  B: { volts: 28.2, amps: 0, prop: 0 },
  S: { suction: 5.9, pneumatic: 18.0, oxygen: 1550 },
  A: { alt: 20000 },
  C: { diff: 4.6 },
};
// Low and slow, 0 psid: the field, and the cabin descended with the aircraft below its setting.
const LOW = (alt) => ({ A: { alt }, C: { diff: 0 } });

// Max power on the takeoff roll and climb: props at 2200, 1315 ft-lbs (maximum continuous at
// 2200 on the limits sheet).
const TAKEOFF = { ...ENGINE, trq: 1315, np: 2200, ff: 400 };
// On deck, everything at idle (the user, 2026-12-04): the engine model's Engine Runup as it
// opens, settled at LOW IDLE (t44cEngine.js initial('runup')): oil temperature and pressure the
// middle of its two engines' 51 and 59 °C and 96 and 94 psi; suction and pneumatic pressure at
// that N1.
const DECK = { ...ENGINE, trq: 108, np: 973, itt: 640, n1: 52.0, ff: 106, oilT: 55, oilP: 95 };
const DECK_SYSTEM = { S: { suction: 4.3, pneumatic: 6.2 }, ...LOW(20) };
// The approach before the landing gear goes down, at 1,500 ft: 600 ft-lbs, the user's downwind
// torque (T-44C Pattern Work). ESTIMATE: ITT, N1 and fuel flow at that torque.
const APPROACH = { ...ENGINE, trq: 600, itt: 600, n1: 85, ff: 230 };

// Single-engine cruise (the user, 2026-12-04: a stage to test the current limiters from): one
// engine secured by the Emergency Shutdown Checklist, its GEN OUT lit, the other at the cruise
// figures carrying both generators' load (the store adds a generator's share to the other's while
// it is off line, `GEN_SHARE`). Which engine is secured is `secured` on the scenario. ESTIMATE:
// the secured engine's ITT and oil temperature cooled to 30 °C.
export const SECURED = { trq: 0, np: 0, itt: 30, n1: 0, ff: 0, oilT: 30, oilP: 4, gen: 0 };

// The painted landing gear lights (three green GEAR DOWN lights and the red light in the handle)
// are lit on the poster; a region's `screens` of these names put them out (CockpitPoster). The
// handle's light is out with the gear where the handle says (NATOPS §16.5.2 4b), the green ones
// with the gear up (`gearUp`).
export const GEAR_GREENS = ['GEAR NOSE', 'GEAR LEFT', 'GEAR RIGHT'];
export const GEAR_HANDLE = 'GEAR HANDLE';

export const PHASES = {
  cruise: { label: 'Cruise', engine: ENGINE, gearUp: true },
  se: { label: 'Single-engine cruise', engine: ENGINE, singleEngine: true, gearUp: true },
  // `steady`: no wander on the gauges, as the runup reads at low idle.
  deck: { label: 'On deck', engine: DECK, system: DECK_SYSTEM, steady: true },
  roll: { label: 'Takeoff roll', engine: TAKEOFF, system: LOW(20) },
  climb: { label: 'After takeoff, landing gear down', engine: TAKEOFF, system: LOW(300) },
  approach: { label: 'Approach, landing gear up', engine: APPROACH, system: LOW(1500), gearUp: true },
};

// A generator's share of the load, added to the other's while it is off line: the generators
// share one load, split evenly between those on line (t44cEngine.js, 9716: 0.75 alone, then 0.38
// and 0.39).
export const GEN_SHARE = 0.23;

// The ALT WARN light: "Cabin altitude exceeds 9,500 to 10,000 feet" (NATOPS Figure 12.2-1).
export const ALT_WARN_AT = 9750;
// Cabin altitude from aircraft altitude and differential, by the standard atmosphere: the
// pressure outside, plus the differential, read back as an altitude.
const P0 = 14.696;
const pressureAt = (h) => P0 * (1 - 6.8756e-6 * h) ** 5.2559;
const altitudeAt = (p) => (1 - (p / P0) ** (1 / 5.2559)) / 6.8756e-6;
export const cabinOf = (alt, diff) => altitudeAt(pressureAt(alt) + Math.max(0, diff));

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
// engine; `requires` skips the effect unless one has. `lights` come on with it (`for` seconds,
// or `until` another effect has run, if given); `dark` puts out every gauge and light. `sys`
// moves the battery, bleed-air and pressurization gauges (at `rate` a second, else eased over
// `tau`); `screen` and `unscreen` put out and light the painted gear lights, `delay` seconds on.
// `when(scenario)` says whether it happens on that scenario at all, `variant(scenario)` what it
// does there (null: nothing). 'base' is the stage's own figure. ESTIMATE marks a figure no
// publication or clip gives, for the user to correct.
export const EFFECTS = [
  {
    // N1 71.5 percent is the engine model's HIGH IDLE (t44cEngine.js IDLE). ESTIMATE: torque,
    // ITT and fuel flow at flight idle.
    id: 'idle', match: /^Power Levers?\b.* - IDLE$/i, down: true, tau: 1.5,
    set: { trq: 150, itt: 600, n1: 71.5, ff: 160 },
  },
  {
    // NATOPS §15.14.1 note: "A fully feathered prop will still be turning at approximately 200
    // rpm with the engine running." Not on a prop that fails to feather.
    id: 'feather', match: /^Prop Levers?\b.* - FEATHER$/i, down: true, tau: 2.5,
    set: { np: 200, trq: 0 }, when: (scn) => !scn.noFeather,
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
    // Alternate Prop Feathering (NATOPS §15.14.3): the autofeather system feathers the prop, and
    // with the fuel cut off a feathered prop stops.
    id: 'autofeather', match: /^Autofeather switch - Hold in TEST/i, down: true, tau: 3, set: { np: 0, trq: 0 },
  },
  {
    // ESTIMATE: the AUTO IGNITION ARMED light, lit with the switch armed and torque low.
    id: 'autoign', match: /^Autoignition - ARMED$/i, lights: ['{side} AUTO IGNITION ARMED'],
  },
  {
    // ESTIMATE: a windmilling prop's rpm with its lever full forward.
    id: 'fullfwd', match: /^Prop Levers?\b.* - Full Forward$/i, up: true, tau: 2, set: { np: 1500 },
  },
  {
    // Starter-Assisted Airstart step 13 (NATOPS §15.4.1): the engine model's motoring, N1 to the
    // starter's 17.5 percent and the prop at 10 rpm (t44cEngine.js MOTOR), IGN IND lit until the
    // starter is off.
    id: 'starter', match: /^Starter \(failed engine\) - IGN & ENG START/i, up: true, tau: 2.7,
    set: { n1: 17.5, np: 10 }, lights: [{ w: '{side} IGN IND', until: 'starteroff' }],
  },
  { id: 'starteroff', match: /^Starter \(N1 above 50 percent\) - OFF$/i },
  {
    // A relight to the engine model's LOW IDLE (t44cEngine.js RUN, 52.0 percent), the igniters'
    // IGN IND light on for the light-off, and a feathered prop turning at about 200 rpm (NATOPS
    // §15.14.1).
    id: 'lowidle', match: /^Condition Levers?\b.* - LOW IDLE$/i, up: true, tau: 3,
    set: { n1: 52.0, itt: 630, ff: 104, oilP: 99, trq: 108, np: 200 },
    lights: [{ w: '{side} IGN IND', for: 4 }],
  },
  {
    // ESTIMATE: the prop unfeathered at low idle, windmilling up.
    id: 'unfeather', match: /^Prop - Unfeather$/i, up: true, tau: 3, set: { np: 1500, trq: 150 },
  },
  {
    // After a relight, the engine back to the phase's figures (the user's baseline).
    id: 'power', match: /^Power - As Required$/i, requires: 'lowidle', tau: 3, set: 'baseline',
  },
  // The generator switch off, and back on line: a generator that has dropped off line stays off
  // until reset (NATOPS §15.4.1 step 18).
  { id: 'genoff', match: /^Generator \(failed engine\) - OFF$/i },
  { id: 'genon', match: /^Generator\b.* - Reset\/ON$/i },
  {
    // Excessive Loadmeter Indications (NATOPS §15.13.3): the battery off. With its relay working
    // the ammeter reads nothing; an excessive charge rate was the whole excess, a ground fault
    // keeps it.
    id: 'battoff', match: /^Battery - OFF$/i, tau: 1.5,
    variant: (scn) => (scn.relayFailed ? null : { sys: { B: { amps: 0 } }, set: scn.groundFault ? undefined : { gen: 'base' } }),
  },
  {
    // Loss of Pressurization step 4 (NATOPS §15.18): where holding TEST closes the leak, the cabin
    // pressurizes again. ESTIMATE: back in about 20 seconds.
    id: 'presstest', match: /^Press dump test switch - TEST/i, when: (scn) => !!scn.restores,
    sys: { C: { diff: 'base' } }, tau: 6,
  },
  {
    // ESTIMATE: a descent at 4,000 ft/min to 10,000 ft.
    id: 'descend', match: /^Descend - As required$/i, sys: { A: { alt: 10000 } }, rate: 4000 / 60,
  },
  {
    // Prop deice reading more than 23 amps (NATOPS §15.16): the switch off.
    id: 'deiceoff', match: /^Do not operate the system\.$/i, sys: { B: { prop: 0 } }, tau: 0.5,
  },
  // Landing Gear Emergency Extension (NATOPS §16.5.3): the handle UP with the gear up puts its
  // light out, DN lights it again, and pumping lowers the gear: three green and the handle's
  // light out. ESTIMATE: the 50 strokes take 3 seconds here.
  { id: 'gearup', match: /^Landing Gear Handle - Ensure selected UP$/i, screen: [GEAR_HANDLE] },
  { id: 'geardn', match: /^Landing Gear handle - DN$/i, unscreen: [GEAR_HANDLE] },
  { id: 'pump', match: /^Manual extension handle - PUMP/i, unscreen: GEAR_GREENS, screen: [GEAR_HANDLE], delay: 3 },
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

// Gauge digits as the engine model writes them; altitudes to the nearest 10 ft and the cabin's
// rate of climb to the nearest 50 ft/min, as a needle reads.
export const fmt = (gauge, v) => {
  if (['n1', 'volts', 'suction', 'pneumatic', 'prop', 'diff'].includes(gauge)) return Math.max(0, v).toFixed(1);
  if (gauge === 'gen') return Math.max(0, v).toFixed(2);
  if (gauge === 'amps') return String(Math.round(v)); // a discharge reads below zero
  if (gauge === 'alt' || gauge === 'cabin') return String(Math.max(0, Math.round(v / 10) * 10));
  if (gauge === 'climb') return String(Math.round(v / 50) * 50 || 0); // a descent reads below zero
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
Object.assign(FAILURES, {
  loadmeter: {
    label: 'Excessive loadmeter indication',
    why: 'Excessive loadmeter indications are generally caused by an excessive battery charge rate or an electrical system ground fault.',
    ref: 'NATOPS §15.13.3',
  },
  pressurization: {
    label: 'Gradual pressurization loss',
    why: 'At a cabin altitude of 9,500 to 10,000 feet, a pressure switch mounted on the pressure bulkhead forward of the left subpanel completes a circuit to illuminate an annunciator light (ALTWARN).',
    ref: 'NATOPS §2.18.11.5',
  },
  gearElectrical: {
    label: 'Landing gear extension (electrical)',
    why: 'The landing gear may be extended manually if the electrical portion of the extension mechanism should fail; however, the landing gear cannot be retracted manually, and no provision is made for landing gear extension with mechanical linkage failure.',
    ref: 'NATOPS §16.5.3',
  },
  propDeice: {
    label: 'Prop deice (abnormal ammeter reading)',
    why: 'Abnormal readings on prop deice ammeter (normal: 14 to 18 amps).',
    ref: 'NATOPS §15.16',
  },
});

// `N`: a failure with no side (the landing gear, prop deice, pressurization).
export const SIDES = [{ id: 'L', label: 'Left' }, { id: 'R', label: 'Right' }, { id: 'B', label: 'Both' }, { id: 'N', label: 'None' }];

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
  {
    // NATOPS §15.14.3. Also printed under the Emergency Shutdown Checklist's decision line, which
    // sends the student here when the prop fails to feather.
    id: 'alternate-prop-feathering',
    title: 'Alternate Prop Feathering',
    rows: [
      s('apf1', 1, 'Condition lever (failed prop)', 'FUEL CUTOFF'),
      s('apf2', 2, 'Power lever (operating engine)', 'Ensure a minimum of 500 lb.ft.'),
      s('apf3', 3, 'Autofeather switch', 'Hold in TEST until the prop feathers'),
      s('apf4', 4, 'Emergency Shutdown Checklist', 'Execute'),
    ],
  },
  {
    // NATOPS §15.4.1.
    id: 'starter-assisted-airstart',
    title: 'Starter-Assisted Airstart',
    rows: [
      s('sa1', 1, 'Power lever (failed engine)', 'IDLE'),
      s('sa2', 2, 'Prop lever (failed engine)', 'FEATHER'),
      s('sa3', 3, 'Condition lever (failed engine)', 'FUEL CUTOFF'),
      s('sa4', 4, 'Cabin temperature mode', 'OFF'),
      s('sa5', 5, 'Vent blower', 'AUTO'),
      s('sa6', 6, 'Radar', 'STANDBY'),
      s('sa7', 7, 'Anti-ice/deice', 'As required'),
      s('sa8', 8, 'Firewall valve', 'OPEN'),
      s('sa9', 9, 'Transfer pump', 'AUTO'),
      s('sa10', 10, 'Boost pump', 'ON'),
      s('sa11', 11, 'Crossfeed', 'AUTO'),
      s('sa12', 12, 'Generator (failed engine)', 'OFF'),
      s('sa13', 13, 'Starter (failed engine)', 'IGN & ENG START (check ignition indicator light on)'),
      s('sa14', 14, 'Condition lever', 'LOW IDLE'),
      s('sa15', 15, 'Starter (N1 above 50 percent)', 'OFF'),
      s('sa16', 16, 'Prop', 'Unfeather'),
      s('sa17', 17, 'Power', 'As required'),
      s('sa18', 18, 'Generator', 'Reset/ON'),
      s('sa19', 19, 'Fuel control heat', 'ON'),
      s('sa20', 20, 'Bleed air valve', 'As required'),
      s('sa21', 21, 'Autoignition', 'ARMED'),
      s('sa22', 22, 'Condition lever', 'HIGH IDLE'),
      s('sa23', 23, 'Anti-ice/deice', 'As required'),
      s('sa24', 24, 'Autofeather', 'As required'),
      s('sa25', 25, 'Radar', 'As required'),
      s('sa26', 26, 'Prop sync', 'As required'),
      s('sa27', 27, 'Environmental controls', 'As required'),
      s('sa28', 28, 'Instruments/nacelles', 'Checked'),
    ],
  },
  {
    // NATOPS §15.13.3, its two tests as the tree: the charge rate with the battery off, then the
    // loadmeters.
    id: 'excessive-loadmeter',
    title: 'Excessive Loadmeter Indications (Over 1.0)',
    rows: [
      s('el1', 1, 'Battery/ammeter', 'Check'),
      { decision: 'IF A CHARGE RATE IN EXCESS OF 30 AMPS IS INDICATED:' },
      s('el2', 2, 'Battery', 'OFF'),
      s('el3', 3, 'Battery/ammeter', 'Check'),
      { note: 'If battery charge rate is still in excess of 30 amps the battery relay has failed, land as soon as possible.', branch: 'relay' },
      { note: 'If battery charge rate drops after securing the battery switch, proceed as follows:', branch: 'drops' },
      s('el4', 4, 'Recheck loadmeters.', '', { branch: 'drops' }),
      { note: 'If loadmeters are normal, the problem was excessive battery charge rate. Land as soon as practicable.', branch: 'drops/normal' },
      { note: 'If loadmeter indications are still excessive, an electrical ground fault exists. Be alert for electrical fire, secure malfunctioning electrical equipment and land as soon as possible.', branch: 'drops/fault' },
    ],
  },
  {
    // NATOPS §15.18, laid out as the NATOPS Checklist (01-T44AAC-1C) prints it.
    id: 'loss-of-pressurization',
    title: 'Loss of Pressurization',
    rows: [
      { decision: 'IF GRADUAL PRESSURIZATION LOSS IS EXPERIENCED:' },
      s('lp1', 1, 'Cabin altitude', 'Checked'),
      s('lp2', 2, 'Pressurization controller', 'Checked'),
      s('lp3', 3, 'Bleed air valves', 'Checked'),
      s('lp4', 4, 'Press dump test switch', 'TEST (hold 15 seconds)'),
      { decision: 'IF PRESSURIZATION IS RESTORED:', branch: 'restored' },
      s('lp5', 5, 'PRESS CONTROL circuit breaker', 'Pull', { branch: 'restored' }),
      { decision: 'IF UNABLE TO RESTORE PRESSURIZATION:', branch: 'lost' },
      s('lp6', 6, 'Oxygen masks/MIC switches (100 percent)', 'As required', { branch: 'lost' }),
      s('lp7', 7, 'Descend', 'As required', { branch: 'lost' }),
    ],
  },
  {
    // NATOPS §15.16, a way for each reading.
    id: 'prop-deice',
    title: 'Electrothermal Prop Deice',
    rows: [
      { note: 'Abnormal readings on prop deice ammeter (normal: 14 to 18 amps)' },
      { decision: '1. ZERO AMPS', branch: 'zero' },
      s('pd1a', 'a', 'Prop deice switch', 'Check Position', { branch: 'zero' }),
      s('pd1b', 'b', 'If OFF, reposition to ON.', '', { branch: 'zero' }),
      s('pd1c', 'c', 'If ON, system is inoperative. Switch', 'OFF', { branch: 'zero' }),
      { decision: '2. GREATER THAN ZERO, BUT LESS THAN 14 AMPS', branch: 'low' },
      s('pd2a', 'a', 'Continue operation.', '', { branch: 'low' }),
      s('pd2b', 'b', 'If prop imbalance occurs, increase rpm briefly to aid in ice removal.', '', { branch: 'low' }),
      { decision: '3. EIGHTEEN TO 23 AMPS', branch: 'high' },
      s('pd3a', 'a', 'Continue operation.', '', { branch: 'high' }),
      s('pd3b', 'b', 'If prop imbalance occurs, increase rpm briefly to aid in ice removal.', '', { branch: 'high' }),
      { decision: '4. MORE THAN 23 AMPS', branch: 'over' },
      s('pd4a', 'a', 'Do not operate the system.', '', { branch: 'over' }),
    ],
  },
  {
    // NATOPS §16.5.2, and under its electrical way §16.5.3, Landing Gear Emergency Extension.
    id: 'landing-gear-unsafe-down',
    title: 'Landing Gear Unsafe Down Indications',
    rows: [
      s('gu1', 1, 'Landing gear relay circuit breaker', 'Check'),
      s('gu2', 2, 'Landing gear indicator circuit breaker', 'Check'),
      s('gu3', 3, 'Landing gear motor circuit breaker', 'Check'),
      s('gu4', 4, 'Cockpit landing gear position indicators', 'Check'),
      s('gu4a', 'a', 'Conduct press-to-test checks for faulty bulbs in position light indicators.'),
      s('gu4b', 'b', 'If an unsafe green (for down) light is accompanied by a red light in the landing gear handle, momentarily retard both power levers well below the position corresponding to 79 ±2 percent N1 position. Check for presence or absence of flashing wheels up lights and landing gear up warning horn. If no wheels up lights or horn is detected, all three landing gear are most probably in a safe down position.'),
      s('gu4c', 'c', 'For a right main unsafe, activate propeller sync and check for an illuminated propeller sync light. If illuminated, the right main has dropped from its uplock.'),
      s('gu4d', 'd', 'For a nosegear unsafe, activate the landing/taxi lights and note presence or absence of generator load increase. If a load increase is noted, the nosegear is not in its uplock.'),
      s('gu4e', 'e', 'For a left main unsafe, select manual heat and position the electric heat switch to NORMAL. Note generator load. Then hold the electric heat switch in the GRD MAX position and look for a significant generator load increase. If a significant load increase is noted, the left main is not in its uplock.'),
      s('gu5', 5, 'Landing gear position (visual)', 'Check'),
      s('gu6', 6, 'Determine if the malfunction is electrical or mechanical by comparing visual indications with cockpit landing gear indications and landing gear circuit breaker positions.'),
      { decision: 'IF THE PROBLEM APPEARS TO BE ELECTRICAL, RAISE THE LANDING GEAR HANDLE, ATTEMPT A MANUAL LANDING GEAR EXTENSION, AND OBTAIN A VISUAL CHECK PRIOR TO LANDING.', branch: 'electrical' },
      { note: 'LANDING GEAR EMERGENCY EXTENSION', branch: 'electrical' },
      s('ge1', 1, 'Airspeed', '120 KIAS Recommended (155 KIAS maximum)', { branch: 'electrical' }),
      s('ge2', 2, 'Autopilot', 'As required', { branch: 'electrical' }),
      s('ge3', 3, 'Landing Gear Handle', 'Ensure selected UP', { branch: 'electrical' }),
      s('ge4', 4, 'Landing gear relay circuit breaker (LDG GR)', 'Pull', { branch: 'electrical' }),
      s('ge5', 5, 'Landing Gear handle', 'DN', { branch: 'electrical' }),
      s('ge6', 6, 'Clutch disengage lever', 'Lift and Turn Clockwise', { branch: 'electrical' }),
      s('ge7', 7, 'Manual extension handle', 'PUMP until three green indicator lights illuminate. Approximately 50 strokes are required to fully extend the landing gear.', { branch: 'electrical' }),
      s('ge8', 8, 'Landing Gear position (visual)', 'Check (for Emergency Manual Extension)', { branch: 'electrical' }),
      { decision: 'IF THE PROBLEM APPEARS TO BE MECHANICAL, PROCEED AS FOLLOWS:', branch: 'mechanical' },
      s('gm7', 7, 'Landing gear handle', 'Select UP', { branch: 'mechanical' }),
      s('gm8', 8, 'Landing gear position (visual)', 'Check', { branch: 'mechanical' }),
      s('gm9', 9, 'If the visual check confirms the landing gear are retracted, a landing gear up landing is preferred to decrease the risk of cartwheeling in the event of a landing gear collapse upon touchdown.', '', { branch: 'mechanical' }),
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
// fire or fuel leak (NATOPS §15.2, §13.2), and in flight the Alternate Prop Feathering
// Checklist if the prop fails to feather, printed under it (`more`). Its ways are asked as
// buttons on the line; the labels are the line's own words.
const FIRE_FORKS = {
  'emer-shutdown-checklist': {
    steps: new Set(['esc4', 'esc5', 'esc6']),
    ask: [{ id: 'fire', label: 'Continue checklist' }, { id: 'nofeather', label: 'Alternate feathering checklist' }, { id: 'nofire', label: 'Stop' }],
    more: 'alternate-prop-feathering',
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
// boost pump's crossfeed check). `failed` is what failed (any of the list is right). `label`
// names it in Choose EP. `lead` is a control the student works first, the failure starting as
// they do (the landing gear handle, the prop deice switch); `says` is what a step finds that the
// panel does not draw (a visual check), shown over the card once the step is in; `screens` put
// out displays once it fails, `unscreen` lights painted lights; `system` eases the battery,
// bleed-air and pressurization gauges, `systemDrop` lowers one this much a second to a floor;
// `isolated` keeps the operating generator from taking the other's share.
// Torque at the same power: torque × rpm held, as the prop speeds up.
const samePower = (base, np) => ({ np, trq: Math.round((base.trq * base.np) / np) });
const FLAMED_OUT = () => FLAMEOUT;

export const FAILURE_SCENARIOS = [
  {
    label: 'Engine flameout', id: 'flameout', side: 'random', engine: FLAMED_OUT, failed: ['flameout', 'edfp'],
    stages: {
      cruise: { ep: 'emer-shutdown-checklist', branch: 'nofire' },
      roll: { ep: 'aborting-takeoff' },
      climb: { ep: 'eng-fail-after-takeoff' },
    },
  },
  {
    label: 'Dual-engine flameout', id: 'dual-flameout', side: 'B', engine: FLAMED_OUT, failed: ['flameout', 'edfp'],
    stages: { cruise: { ep: 'windmilling-airstart' } },
  },
  {
    label: 'Engine fire', id: 'fire', side: 'random', lights: ['{side} FIRE', '{side} FIRE EXT'], failed: ['fire'],
    stages: { cruise: { ep: 'emer-shutdown-checklist' }, deck: { ep: 'emer-shutdown-deck' } },
  },
  {
    // Secondary indications: oil pressure fluctuating below the 85 psi floor (NATOPS §15.9).
    label: 'Chip detect, secondary indications', id: 'chip-secondary', side: 'random', lights: ['{s} CHIP DETECT'],
    fluctuate: { gauge: 'oilP', low: 62, high: 90 }, failed: ['chip'],
    stages: { cruise: { ep: 'chip-detector', branch: 'secondary' }, climb: { ep: 'chip-detector', branch: 'secondary' } },
  },
  {
    label: 'Chip detect, no secondary indications', id: 'chip', side: 'random', lights: ['{s} CHIP DETECT'], failed: ['chip'],
    stages: { cruise: { ep: 'chip-detector', branch: 'none' }, climb: { ep: 'chip-detector', branch: 'none' } },
  },
  {
    // The overspeed governor's 2,288 rpm (NATOPS §15.14.1).
    label: 'Primary governor failure (overspeed)', id: 'gov-overspeed', side: 'random', engine: (b) => samePower(b, 2288), tau: 1.5, failed: ['govOverspeed'],
    stages: { cruise: { ep: 'primary-governor-failure' }, climb: { ep: 'primary-governor-failure' } },
  },
  {
    // Climb power when it feathered: torque over 2200, the prop at 1100 (NATOPS §15.14.1).
    label: 'Primary governor failure (feather)', id: 'gov-feather', side: 'random', engine: () => ({ np: 1100, trq: 2250 }), tau: 2, failed: ['govFeather'],
    stages: { climb: { ep: 'primary-governor-failure' } },
  },
  {
    // To 2,200 rpm (NATOPS §15.14.2); at 2200 already in the climb, so cruise only.
    label: 'Prop linkage failure', id: 'linkage', side: 'random', engine: (b) => samePower(b, 2200), tau: 2, failed: ['linkage'],
    stages: { cruise: { ep: 'prop-linkage-failure' } },
  },
  {
    // "A momentary illumination of the LH or RH FUEL PRESSURE light, a flashing FAULT WARNING
    // light, and steady illumination of the FUEL CROSSFEED light" (NATOPS §2.9.5). ESTIMATE: the
    // moment is 1.5 s.
    label: 'Boost pump failure', id: 'boost', side: 'random', lights: ['FUEL CROSSFEED'], brief: { lights: ['{s} FUEL PRESSURE'], for: 1.5 },
    inspect: { Crossfeed: { lights: ['{s} FUEL PRESSURE'], drop: ['FUEL CROSSFEED'], for: 3 } }, failed: ['boost'],
    stages: { cruise: { ep: 'boost-pump-failure' }, climb: { ep: 'boost-pump-failure' } },
  },
  {
    label: 'Transfer pump failure', id: 'transfer', side: 'random', lights: ['{side} NO FUEL TRANSFER'], failed: ['transfer'],
    stages: { cruise: { ep: 'transfer-pump-failure', branch: 'wing' } },
  },
  {
    // Single-engine cruise, the current limiter on the secured engine's side failed (NATOPS
    // §15.13.1 b and Figure 15.13-1): that side's PFD and fuel quantity indicator are lost
    // ("LH fuel will indicate 0 lbs"); the battery does not discharge.
    label: 'Current limiter (same side)', id: 'limiter-same', side: 'random', secured: 'same', failed: ['limiterSame'], tau: 0.3,
    engine: () => ({ qty: 0 }), screens: ['{side} PFD'],
    stages: { se: { ep: 'generator-failure', branch: 'same' } },
  },
  {
    // The current limiter on the operating engine's side failed (NATOPS §15.13.1 c): the battery
    // ammeter shows a discharge: the engine model's battery carrying the buses (t44cEngine.js
    // ELEC.battery, 23.7 V and 22 A out). ESTIMATE: the operating generator's load falling to its
    // own side's 0.25.
    label: 'Current limiter (opposite side)', id: 'limiter-opposite', side: 'random', secured: 'opposite', failed: ['limiterOpposite'],
    engine: () => ({ gen: 0.25 }), system: { B: { amps: -22, volts: 23.7 } }, isolated: true,
    stages: { se: { ep: 'generator-failure', branch: 'opposite' } },
  },
  {
    // A flameout whose prop does not feather on the Emergency Shutdown Checklist: NATOPS §15.2
    // sends it to Alternate Prop Feathering (§15.14.3).
    label: 'Prop fails to feather', id: 'no-feather', side: 'random', engine: FLAMED_OUT, failed: ['flameout', 'edfp'], noFeather: true,
    stages: { cruise: { ep: 'emer-shutdown-checklist', branch: 'nofeather' } },
  },
  {
    // The engine secured after a flameout, relit (NATOPS §15.4).
    label: 'Starter-assisted airstart', id: 'se-airstart', side: 'random', secured: 'same', failed: ['flameout', 'edfp'],
    stages: { se: { ep: 'starter-assisted-airstart' } },
  },
  // The lone generator over 1.0 (NATOPS §15.13.3), the battery charging at more than 30 amps:
  // its relay failed, an excessive charge rate, or a ground fault. ESTIMATE: 1.08 (0.85 and the
  // secured side's share) and 45 amps.
  ...[
    { label: 'Loadmeter over 1.0, battery relay failed', id: 'loadmeter-relay', relayFailed: true, branch: 'relay' },
    { label: 'Loadmeter over 1.0, battery charge rate', id: 'loadmeter-charge', branch: 'drops/normal' },
    { label: 'Loadmeter over 1.0, ground fault', id: 'loadmeter-ground', groundFault: true, branch: 'drops/fault' },
  ].map(({ branch, ...f }) => ({
    ...f,
    side: 'random',
    secured: 'opposite',
    failed: ['loadmeter'],
    tau: 1,
    engine: () => ({ gen: 0.85 }),
    system: { B: { amps: 45 } },
    stages: { se: { ep: 'excessive-loadmeter', branch } },
  })),
  {
    // The landing gear handle DN and nothing moves: the motor's breaker out, no green lights, the
    // handle's red light on, an electrical failure (NATOPS §16.5.2, §16.5.3). `says` is the
    // site's: what each check finds with all three landing gear still up.
    label: 'Landing gear fails to extend', id: 'gear', side: 'N', lead: 'Landing Gear - DOWN', failed: ['gearElectrical'],
    unscreen: [GEAR_HANDLE],
    says: {
      gu3: 'The LDG GEAR MOTOR circuit breaker is out.',
      gu4a: 'All three green lights come on in the press-to-test.',
      gu4b: 'Power levers retarded: the WHEELS UP lights flash and the landing gear warning horn sounds.',
      gu4c: 'The PROP SYNC ON light stays out.',
      gu4d: 'No generator load increase with the landing and taxi lights on.',
      gu4e: 'No generator load increase with the electric heat in GRD MAX.',
      gu5: 'Visual check: all three landing gear are up.',
      ge8: 'Visual check: all three landing gear are down.',
    },
    stages: { approach: { ep: 'landing-gear-unsafe-down', branch: 'electrical' } },
  },
  // The prop deice switched on, its ammeter reading zero or more than 23 amps (NATOPS §15.16).
  // ESTIMATE: 26 amps.
  {
    label: 'Prop deice reads zero', id: 'deice-zero', side: 'N', lead: 'Propeller deicer - ON', failed: ['propDeice'],
    stages: { cruise: { ep: 'prop-deice', branch: 'zero' } },
  },
  {
    label: 'Prop deice reads over 23 amps', id: 'deice-over', side: 'N', lead: 'Propeller deicer - ON', failed: ['propDeice'],
    tau: 0.5, system: { B: { prop: 26 } },
    stages: { cruise: { ep: 'prop-deice', branch: 'over' } },
  },
  // A gradual pressurization loss (NATOPS §15.18): the differential falling, the cabin climbing,
  // ALT WARN at ALT_WARN_AT. Holding the press dump test switch in TEST restores it or does not.
  // ESTIMATE: the differential falls 0.025 psi a second, the cabin climbing about 4,000 ft/min.
  ...[
    { label: 'Pressurization loss, restored', id: 'press-restored', restores: true, branch: 'restored' },
    { label: 'Pressurization loss, not restored', id: 'press-lost', branch: 'lost' },
  ].map(({ branch, ...f }) => ({
    ...f,
    side: 'N',
    failed: ['pressurization'],
    systemDrop: { C: { diff: { rate: 0.025, to: 0 } } },
    stages: { cruise: { ep: 'loss-of-pressurization', branch } },
  })),
  {
    // "A rapid drop in fuel quantity" (NATOPS §15.11): 5 lb a second, the site's figure.
    label: 'Fuel leak', id: 'leak', side: 'random', dropping: { gauge: 'qty', rate: 5 }, failed: ['leak'],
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
// id across cards). `lead` is the control the card opens on.
export const cardOf = (scn) => {
  const ep = PROCEDURES[scn.ep];
  const fire = FIRE_FORKS[scn.ep];
  const more = fire && fire.more ? [
    { decision: `${PROCEDURES[fire.more].title.toUpperCase()} CHECKLIST`, branch: 'nofeather' },
    ...PROCEDURES[fire.more].rows.map((r) => ({ ...r, branch: 'nofeather' })),
  ] : [];
  const seen = new Set();
  const rows = [...ep.rows, ...more].map((r) => {
    let row = { ...r };
    if (fire && r.id && fire.steps.has(r.id)) row.branch = 'fire';
    if (fire && r.decision && !r.branch) row.ask = fire.ask;
    if (!fire && row.branch && !row.id && !seen.has(row.branch)) {
      seen.add(row.branch);
      row.opt = row.branch;
    }
    // A step that is not a memory item is shown, not typed (the user, 2026-12-04).
    if (row.id) {
      const shown = !row.critical;
      row = {
        ...row,
        id: `${scn.id}-${row.id}`,
        ...(shown ? { shown: true } : {}),
        ...(shown && !claimed(row.text) ? { tap: true } : {}),
      };
    }
    return row;
  });
  const forked = rows.some((r) => r.branch);
  return {
    id: scn.id,
    title: ep.title,
    list: PHASES[scn.phase].label,
    ...(forked ? { fork: scn.branch || 'fire' } : {}),
    ...(scn.lead ? { lead: scn.lead } : {}),
    rows,
  };
};

// A printed step no target or button on the poster claims is clicked on the card itself (`tap`;
// the user, 2026-12-04: make the step clickable rather than add a button for every step). A
// claimed control missing the step's setting is left for tools/check-posters.js to report.
const RECORDS = [...T44C_POSTER.regions.flatMap((r) => r.spots || []), ...T44C_POSTER.actions];
function claimed(text) {
  return RECORDS.some((r) => matches(r, controlOf(text), T44C_ALIASES));
}

export const T44C_RECOGNITION = SCENARIOS.map(cardOf);
export const scenarioById = (id) => SCENARIOS.find((x) => x.id === id);

// The lights a scenario lights, for one failed side.
export const lightsFor = (names, side) => (names || []).flatMap((w) => (side === 'B' ? ['L', 'R'] : [side])
  .map((k) => w.replace('{side}', SIDE[k]).replace('{s}', k)));

// The failures for Choose EP, by name.
export const CHOOSE = FAILURE_SCENARIOS.map((f) => ({ id: f.id, label: f.label }))
  .sort((a, b) => a.label.localeCompare(b.label));
