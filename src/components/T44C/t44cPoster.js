import { aliasesFrom } from '../epsLimits/controlMatch';

// The T-44C cockpit poster and its click targets. See epsLimits/CockpitPoster.js for how a
// record is drawn and epsLimits/SpotEditor.js (?spots, development builds) for how the boxes are
// measured — every `box` is [left, top, width, height] as FRACTIONS of its own region image.
//
// Four regions, and every one of them is a WHOLE sub-panel off the sheet. The publication draws
// six; tools/crop-posters.py cuts the four the EPs touch and cuts nothing in half. An earlier
// version took the gear handle and the environmental group out of the middle of the main
// instrument panel because they were easier to hit that way, and what it taught was a panel that
// does not exist. Recognising the panel by its whole shape, and knowing where a switch sits among
// its neighbours, is the thing this page is for.
//
// The two the EPs do not touch are the overhead (lights, wiper, free-air temp and the operating
// limitations placard) and the engine gauge / oxygen panel (supply pressure, gyro suction,
// pneumatic pressure, the emergency static source). Neither carries a control any step names.
//
// T44CEPsLimits.js lays them out: `main` is a band across the full width of the page, and the
// other three stack in a column beside the EP card — the power quadrant, then the fuel control
// panel, then the start, electrical and radio stack, which is the order they run down the centre
// console in the aeroplane.
//
// `values` is NOT a list a click steps through. Clicking the control a step names hands over that
// step's whole answer, setting and all (epsLimits/stepFlow.js). It is the record of every setting
// the EPs put this control to, and tools/check-posters.js fails on a step whose setting no record
// lists — which is how a hotspot authored against the wrong control gets caught.
//
// A note on the levers, because the figure does not label them: the pedestal runs POWER, PROP,
// CONDITION left to right, and the sheet captions only the last two (FEATHER on the props, FUEL
// CUT OFF on the condition levers). The power levers are the un-captioned pair carrying the
// REVERSE gate.

// A readout's box from its centre and size, all in the region's fractions.
const around = (key, cx, cy, w, h) => ({ key, box: [cx - w / 2, cy - h / 2, w, h] });

export const T44C_POSTER = {
  regions: [
    {
      id: 'main',
      label: 'Main Instrument Panel',
      src: '/images/t44c-main.webp',
      alt: 'T-44C main instrument panel: the annunciator row and both fire extinguisher push '
        + 'buttons on the glareshield, pilot and copilot PFDs either side of the engine gauges '
        + 'and navigation displays, and the lower sub-panel with the lights, anti-ice and heat '
        + 'switch rows, the landing gear handle, the environmental group and the breaker stacks',
      // Where the start procedures' engine model (t44cEngine.js) writes its readings. Each
      // engine gauge's digital window is centred where the image's dark window rectangle is,
      // and drawn twice the window's size or more, so it can be read at the page's width. The
      // oil, battery and generator gauges are needles only; their readouts sit on the dial, as
      // the instructor station's repeater draws them. `around` is the centre and the size.
      // The two PFDs' screens, put out by a failed current limiter in EP recognition (NATOPS
      // Figure 15.13-1: PILOT PFD on the left, COPILOT PFD on the right).
      // The three green GEAR DOWN lights and the red light in the landing gear handle are painted
      // lit; EP recognition puts them out (`lamp`, drawn round) with the gear up or where the
      // handle says (t44cRecognition.js GEAR_GREENS, GEAR_HANDLE).
      screens: [
        { id: 'LH PFD', box: [0.132, 0.258, 0.124, 0.342] },
        { id: 'RH PFD', box: [0.746, 0.258, 0.124, 0.342] },
        { id: 'GEAR NOSE', box: [0.5391, 0.7774, 0.0098, 0.0209], lamp: true },
        { id: 'GEAR LEFT', box: [0.5325, 0.8023, 0.0098, 0.0209], lamp: true },
        { id: 'GEAR RIGHT', box: [0.5457, 0.8023, 0.0098, 0.0209], lamp: true },
        { id: 'GEAR HANDLE', box: [0.5955, 0.7800, 0.0116, 0.0160], lamp: true },
      ],
      readouts: [
        ...[['itt', 0.3021], ['trq', 0.3990], ['np', 0.4965], ['n1', 0.5940]].flatMap(([gauge, cy]) => [
          around(`L.${gauge}`, 0.3393, cy, 0.036, 0.032),
          around(`R.${gauge}`, 0.3827, cy, 0.036, 0.032),
        ]),
        around('L.ff', 0.4260, 0.6915, 0.036, 0.032),
        around('R.ff', 0.4695, 0.6915, 0.036, 0.032),
        // Oil: temperature left, pressure right, below the dial's hub.
        around('L.oilT', 0.3303, 0.6800, 0.019, 0.030), around('L.oilP', 0.3503, 0.6800, 0.019, 0.030),
        around('R.oilT', 0.3739, 0.6800, 0.019, 0.030), around('R.oilP', 0.3939, 0.6800, 0.019, 0.030),
        // The battery: volts left, amps right.
        around('B.volts', 0.0654, 0.7560, 0.021, 0.030), around('B.amps', 0.0864, 0.7560, 0.021, 0.030),
        around('L.gen', 0.1204, 0.7130, 0.030, 0.030),
        around('R.gen', 0.1667, 0.7130, 0.030, 0.030),
        // The prop deice ammeter, on the dial's face.
        around('B.prop', 0.0760, 0.8500, 0.026, 0.030),
        // EP recognition's pressurization: altitude over the pilot's PFD altitude window, cabin
        // altitude over the cabin dial's hub with the differential under it, and the cabin rate
        // of climb under its dial's hub.
        around('A.alt', 0.2344, 0.3613, 0.030, 0.026),
        around('C.cabin', 0.5317, 0.8870, 0.026, 0.022),
        around('C.diff', 0.5317, 0.9200, 0.018, 0.022),
        around('C.climb', 0.4790, 0.9220, 0.026, 0.022),
      ],
      // The stopwatch: an iPad on a stand left of the pilot's PFD, over the bare panel and the
      // headset jack, which carry no target. It answers for the elapsed time clock itself.
      stopwatch: [0.010, 0.290, 0.100, 0.355],
      // Every cell of the annunciator panel, 15 columns by 2 rows, left to right and top row
      // first, as t44cFaults.js LAMP_CELLS names them: the lamp test (Before Start 9) lights them
      // all, the blank ones included. Measured off the panel image; the columns fall on the light
      // boxes below (FUEL CROSSFEED the ninth, RH GEN OUT the last).
      lampTest: [[0.038, 0.024], [0.062, 0.025]].flatMap(([top, h]) => Array.from({ length: 15 },
        (_, i) => [0.2647 + i * 0.03074, top, 0.029, h])),
      spots: [
        // The pilot's PFD. Airspeed is the tape and pitch and bank are the attitude sphere beside
        // it, so the two targets abut exactly as the two readouts do. Only the left seat's is a
        // target: the student flies from it, and ringing both would say the copilot's display is
        // an alternative rather than a duplicate.
        { box: [0.139, 0.289, 0.022, 0.138], label: 'Airspeed indicator',
          action: 'Airspeed',
          // The Vx climb takes BOTH this tape and the terrain warning lights below, because the
          // step is "climb at Vx UNTIL the warnings cease" and you are working both. Each supplies
          // its own half of the step's text and the box stays yellow until the other arrives.
          actions: ['Airspeed', 'Continue Climb at Vx Until All Visual And Voice Warnings Cease', 'Flight Instruments', 'PFDs/FGP/ESIS', 'Instruments/Nacelles', 'PFD'],
          values: { Airspeed: ['As Required (VXSE Or VYSE)', 'As Required', '120 KIAS Recommended (155 KIAS maximum)'] },
          fills: { 'Continue Climb at Vx Until All Visual And Voice Warnings Cease': 'Continue Climb at Vx' } },
        // One target, two controls, and a settings list for each — see `valuesFor` in
        // controlMatch.js. Pitch and bank are read off one sphere, so splitting it into two boxes
        // would invent a division the instrument does not have.
        { box: [0.161, 0.288, 0.066, 0.139], label: 'Attitude indicator',
          action: 'Pitch',
          // Pitch and bank, and nothing else. The Control Wheel steps were tried here and taken
          // back out: you do not fly off the attitude indicator outside real IMC, so standing it
          // in for the yoke is an abstraction too far. The yoke is not drawn, so those steps are
          // buttons.
          actions: ['Pitch', 'Wings', 'Flight Instruments', 'PFDs/FGP/ESIS', 'Instruments/Nacelles', 'PFD'],
          values: {
            Pitch: ['As Required to set and maintain VX', 'Set and Hold Approximately 15° Noseup'],
            Wings: ['Level'],
          } },

        // One step, one control, drawn at each end of the glareshield. Same `action`, different
        // `id` — the same arrangement as the firewall valves on the fuel panel.
        { id: 'fire-ext-left', box: [0.244, 0.167, 0.027, 0.045], label: 'LH fire extinguisher',
          action: 'Fire Extinguisher', actions: ['Fire Extinguisher', 'LH FIRE EXT'], also: ['Fire Extinguisher(s)'], values: ['As Required'] },
        { id: 'fire-ext-right', box: [0.73, 0.168, 0.026, 0.045], label: 'RH fire extinguisher',
          action: 'Fire Extinguisher', actions: ['Fire Extinguisher', 'RH FIRE EXT'], also: ['Fire Extinguisher(s)'], values: ['As Required'] },

        // Its own check, and the spin recovery's two Rudder steps as a second control: the first
        // names this needle ("opposite direction of turn needle"), and in IMC the needle is also
        // what says rotation has stopped, so the second is read here too. The Rudder Pedals button
        // answers both as well, as what you move (the user, 2026-10-13).
        { box: [0.492, 0.294, 0.054, 0.117], label: 'Turn needle',
          action: 'Turn Indicator', actions: ['Turn Indicator', 'Rudder'],
          values: {
            'Turn Indicator': ['CHECKED'],
            Rudder: ['Full Deflection Opposite Direction Of Turn Needle', 'Neutralize After Rotation Stops'],
          } },
        // All three lights under one box. The step is to keep climbing until the visual warnings
        // cease, and these are the visual warnings.
        { id: 'terrain-warnings', box: [0.496, 0.252, 0.047, 0.035],
          label: 'Terrain warning lights',
          action: 'Continue Climb at Vx Until All Visual And Voice Warnings Cease',
          actions: ['Continue Climb at Vx Until All Visual And Voice Warnings Cease', 'Terrain Warning Lights'],
          fills: { 'Continue Climb at Vx Until All Visual And Voice Warnings Cease': 'Until All Visual And Voice Warnings Cease' } },
        // The EMER FREQ 121.5 button under the radio tuning unit, which Before Start 9's lamp test
        // lights. Rough, 2026-10-27: tune with ?spots.
        { id: 'emer-121', box: [0.630, 0.615, 0.014, 0.029], label: 'EMER FREQ 121.5 button',
          action: 'EMER 121.5' },
        // The rest of that dark reversionary panel (the user, 2026-11-14), measured off the sheet
        // at 400 dpi: TUNE and RMT TUNE beside the 121.5 button, and the row under them, DG FREE
        // and SLEW for each pilot either side of XPDR (the Transponder spot), ADC and AHRS. No
        // step names them, so they are `free`: named on hover, never marked wrong. NATOPS
        // §20.3.7.3.2 and .3 (TUNE, RMT TUNE), §20.3.5.3.1 (AHRS).
        { id: 'rev-tune', box: [0.585, 0.610, 0.012, 0.030], label: 'TUNE reversion switch (RTU / NORM / CDU)',
          action: 'TUNE Reversion Switch', free: true },
        { id: 'rev-rmt', box: [0.606, 0.610, 0.012, 0.030], label: 'RMT TUNE switch (NORM / DISABLE)',
          action: 'RMT TUNE Switch', free: true },
        { id: 'rev-dg-l', box: [0.532, 0.669, 0.012, 0.030], label: "Pilot's DG FREE / NORM switch",
          action: "Pilot's DG Switch", free: true },
        { id: 'rev-slew-l', box: [0.550, 0.672, 0.011, 0.022], label: "Pilot's SLEW switch (− / +)",
          action: "Pilot's Slew Switch", free: true },
        { id: 'rev-adc', box: [0.606, 0.667, 0.012, 0.030], label: 'ADC reversion switch (1 / NORM / 2)',
          action: 'ADC Reversion Switch', free: true },
        { id: 'rev-ahrs', box: [0.629, 0.667, 0.012, 0.030], label: 'AHRS reversion switch (1 / NORM / 2)',
          action: 'AHRS Reversion Switch', free: true },
        { id: 'rev-slew-r', box: [0.662, 0.671, 0.011, 0.022], label: "Copilot's SLEW switch (− / +)",
          action: "Copilot's Slew Switch", free: true },
        { id: 'rev-dg-r', box: [0.679, 0.668, 0.012, 0.030], label: "Copilot's DG FREE / NORM switch",
          action: "Copilot's DG Switch", free: true },

        { box: [0.276, 0.826, 0.012, 0.024], label: 'Windshield anti-ice',
          action: 'Windshield Heat', actions: ['Windshield Heat', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'], also: ['WSHLD ANTI-ICE'], values: ['As Required', 'BOTH, Then PILOT'] },
        // The knurled knob on the yellow housing that hangs below the bottom edge of the sub-panel,
        // which is where the PARKING BRAKE placard's leader arrow points — down and to the right of
        // the placard. The first cut of this box was on the placard and the arrow instead, which is
        // the label for the control rather than the control.
        { box: [0.361, 0.944, 0.027, 0.052], label: 'Parking brake',
          action: 'Stop the aircraft and set the parking brake.', also: ['Parking Brake'], values: ['SET', 'RELEASED'] },

        { box: [0.592, 0.764, 0.019, 0.121], label: 'Landing gear handle',
          action: 'Landing Gear', also: ['Landing gear', 'Gear', 'Landing Gear Handle'],
          values: ['UP', 'As Required', 'DOWN', 'DOWN/LOCKED', 'Ensure selected UP', 'DN', 'Select UP'] },
        { box: [0.629, 0.769, 0.011, 0.027], label: 'Vent blower',
          action: 'Vent Blower', actions: ['Vent Blower', 'Environmental Controls'], values: ['AUTO', 'SET'] },
        { box: [0.715, 0.737, 0.03, 0.059], label: 'Cabin temperature mode',
          action: 'Cabin Temperature Mode', actions: ['Cabin Temperature Mode', 'Environmental Controls'], values: ['OFF'] },
        // Both BLEED AIR VALVE toggles under one box. They are about six painted pixels apart and
        // the step moves them together, so a target per switch would be two things nobody can hit
        // where one thing everybody can hit says the same.
        { box: [0.626, 0.839, 0.031, 0.036], label: 'Bleed air valves',
          action: 'Bleed air valve', also: ['Bleed air valves'], values: ['Closed', 'OPEN or CLOSED', 'Checked', 'As required'] },

        // ---- For the normal checklists (Hollywood). Boxes ROUGH, placed 2026-10-12 off a grid
        // and not yet checked by eye: tune them with ?spots before trusting them. ----
        // `Annunciator Lights` is this box alone, not the lights drawn over it, so Before Start 9's
        // lamp test rings the panel as one. An action, not `also`: `also` would make it a spelling
        // of Annunciator Panel, which every light answers for.
        { box: [0.263, 0.036, 0.464, 0.057], label: 'Annunciator panel',
          action: 'Annunciator Panel', actions: ['Annunciator Panel', 'Annunciator Lights'], values: ['CHECKED'] },
        // PRESS TO TEST, right of the panel past the DIM knob: Before Start 9's lamp test.
        // 2026-10-30, drawn and checked by eye.
        { id: 'ann-press-to-test', box: [0.765, 0.046, 0.016, 0.034], label: 'Annunciator PRESS TO TEST button',
          action: 'Press to Test' },
        // The DIM knob beside it, checked dim and bright twice over (After Start 6's note: a panel
        // set too dim hides the transfer pump flicker). No step names it, so it is `free`.
        // 2026-11-08, placed by eye off the drawing.
        { id: 'ann-dim', box: [0.735, 0.042, 0.019, 0.042], label: 'Annunciator DIM knob',
          action: 'Annunciator Dim', free: true, engineInput: { annDim: true } },
        // The CABIN DOOR OPEN light in the annunciator row: Before Start item 11 is to ensure the
        // door is locked and this light is out. It sits inside the annunciator panel's box and is
        // drawn over it.
        { box: [0.48, 0.038, 0.032, 0.026], label: 'CABIN DOOR OPEN light',
          action: 'Cabin Door', actions: ['Cabin Door', 'Annunciator Panel'], values: ['LOCKED'] },
        // The lights a normal checklist step is checked against (a row's `watch` in
        // t44cNormals.js): the Right Starter step is RH IGN IND on and N1 rising, so both are
        // clicked as well as the starter. Each sits inside the annunciator panel's box and is drawn
        // over it, so each also answers Before Start 9, as a click anywhere on the panel did before
        // they were cut. Rough, 2026-10-16, off the panel's 15-column grid: tune with ?spots.
        { id: 'ann-lh-gen-out', box: [0.265, 0.038, 0.03, 0.024], label: 'LH GEN OUT light',
          action: 'LH GEN OUT', actions: ['LH GEN OUT', 'Annunciator Panel'] },
        { id: 'ann-l-fuel-pressure', box: [0.295, 0.038, 0.03, 0.024], label: 'L FUEL PRESSURE light',
          action: 'L FUEL PRESSURE', actions: ['L FUEL PRESSURE', 'Annunciator Panel'] },
        { id: 'ann-lh-no-fuel-transfer', box: [0.325, 0.037, 0.032, 0.025], label: 'LH NO FUEL TRANSFER light',
          action: 'LH NO FUEL TRANSFER', actions: ['LH NO FUEL TRANSFER', 'Annunciator Panel'] },
        { id: 'ann-fuel-crossfeed', box: [0.511, 0.038, 0.032, 0.026], label: 'FUEL CROSSFEED light',
          action: 'FUEL CROSSFEED', actions: ['FUEL CROSSFEED', 'Annunciator Panel'] },
        { id: 'ann-prop-rev-not-ready', box: [0.511, 0.062, 0.032, 0.026], label: 'PROP REV NOT READY light',
          action: 'PROP REV NOT READY', actions: ['PROP REV NOT READY', 'Annunciator Panel'] },
        { id: 'ann-rh-no-fuel-transfer', box: [0.634, 0.037, 0.031, 0.026], label: 'RH NO FUEL TRANSFER light',
          action: 'RH NO FUEL TRANSFER', actions: ['RH NO FUEL TRANSFER', 'Annunciator Panel'] },
        { id: 'ann-r-fuel-pressure', box: [0.665, 0.037, 0.032, 0.026], label: 'R FUEL PRESSURE light',
          action: 'R FUEL PRESSURE', actions: ['R FUEL PRESSURE', 'Annunciator Panel'] },
        { id: 'ann-rh-gen-out', box: [0.696, 0.037, 0.031, 0.026], label: 'RH GEN OUT light',
          action: 'RH GEN OUT', actions: ['RH GEN OUT', 'Annunciator Panel'] },
        { id: 'ann-lh-fire', box: [0.265, 0.062, 0.03, 0.025], label: 'LH FIRE light',
          action: 'LH FIRE', actions: ['LH FIRE', 'Annunciator Panel'] },
        { id: 'ann-lh-ign-ind', box: [0.296, 0.062, 0.029, 0.025], label: 'LH IGN IND light',
          action: 'LH IGN IND', actions: ['LH IGN IND', 'Annunciator Panel'] },
        { id: 'ann-lh-autofeather-armed', box: [0.327, 0.062, 0.029, 0.027], label: 'LH AUTOFEATHER ARMED light',
          action: 'LH AUTOFEATHER ARMED', actions: ['LH AUTOFEATHER ARMED', 'Annunciator Panel'] },
        { id: 'ann-lh-auto-ignition-armed', box: [0.388, 0.062, 0.03, 0.026], label: 'LH AUTO IGNITION ARMED light',
          action: 'LH AUTO IGNITION ARMED', actions: ['LH AUTO IGNITION ARMED', 'Annunciator Panel'] },
        { id: 'ann-rh-auto-ignition-armed', box: [0.573, 0.062, 0.029, 0.027], label: 'RH AUTO IGNITION ARMED light',
          action: 'RH AUTO IGNITION ARMED', actions: ['RH AUTO IGNITION ARMED', 'Annunciator Panel'] },
        { id: 'ann-rh-autofeather-armed', box: [0.635, 0.062, 0.028, 0.025], label: 'RH AUTOFEATHER ARMED light',
          action: 'RH AUTOFEATHER ARMED', actions: ['RH AUTOFEATHER ARMED', 'Annunciator Panel'] },
        { id: 'ann-rh-ign-ind', box: [0.666, 0.062, 0.028, 0.026], label: 'RH IGN IND light',
          action: 'RH IGN IND', actions: ['RH IGN IND', 'Annunciator Panel'] },
        { id: 'ann-rh-fire', box: [0.696, 0.062, 0.031, 0.026], label: 'RH FIRE light',
          action: 'RH FIRE', actions: ['RH FIRE', 'Annunciator Panel'] },
        // The CHIP DETECT lights, lit by EP recognition (t44cRecognition.js): the lamp-test grid's
        // cells 18 and 26 (t44cFaults.js LAMP_CELLS), computed from it rather than placed by eye.
        { id: 'ann-l-chip-detect', box: [0.2647 + 3 * 0.03074, 0.062, 0.029, 0.025], label: 'L CHIP DETECT light',
          action: 'L CHIP DETECT', actions: ['L CHIP DETECT', 'Annunciator Panel'] },
        { id: 'ann-r-chip-detect', box: [0.2647 + 11 * 0.03074, 0.062, 0.029, 0.025], label: 'R CHIP DETECT light',
          action: 'R CHIP DETECT', actions: ['R CHIP DETECT', 'Annunciator Panel'] },
        // ALT WARN, cell 22 of the lamp-test grid, lit by EP recognition's cabin altitude.
        { id: 'ann-alt-warn', box: [0.2647 + 7 * 0.03074, 0.062, 0.029, 0.025], label: 'ALT WARN light',
          action: 'ALT WARN', actions: ['ALT WARN', 'Annunciator Panel'] },
        // Breakers EP recognition's steps pull or check (NATOPS §15.18, §16.5): PRESS CONTROL by the
        // bleed air valve switches and LDG GR by the subpanel lights breakers. Placed by eye.
        { id: 'press-control-cb', box: [0.6975, 0.848, 0.010, 0.022], label: 'PRESS CONTROL circuit breaker',
          action: 'PRESS CONTROL circuit breaker', values: ['Pull'] },
        { id: 'ldg-gr-cb', box: [0.634, 0.897, 0.010, 0.022], label: 'LDG GR circuit breaker',
          action: 'Landing gear relay circuit breaker', also: ['Landing gear relay circuit breaker (LDG GR)'], values: ['Check', 'Pull'] },
        // GEAR under IND among the copilot's breakers, read as the landing gear indicator breaker.
        { id: 'gear-ind-cb', box: [0.8497, 0.848, 0.010, 0.022], label: 'GEAR (indicator) circuit breaker',
          action: 'Landing gear indicator circuit breaker', values: ['Check'] },
        // FAULT WARNING sits apart, left of the panel. Pressing it is how Before Start 9 ends and
        // seeing it flash is part of Before Start 10, so it does not answer for the panel.
        { id: 'ann-fault-warning', box: [0.228, 0.036, 0.024, 0.037], label: 'FAULT WARNING light',
          action: 'FAULT WARNING' },
        // The ET line-select key, bottom left of each PFD's bezel beside "< ET". The starter steps
        // start the elapsed time clock with it and the starter-off steps stop it. The pilot PFD is
        // dark until the avionics master is on, so the label says so; the key still counts.
        { id: 'et-pilot', box: [0.117, 0.580, 0.012, 0.018], label: 'Elapsed time key (not usable for start)',
          action: 'Elapsed Time Clock', also: ['ET'] },
        { id: 'et-copilot', box: [0.731, 0.580, 0.012, 0.018], label: 'Elapsed time key (copilot PFD)',
          action: 'Elapsed Time Clock', also: ['ET'] },
        // CABIN ALT and differential, beside CABIN CLIMB. The cruise Pressurization/Oxygen check
        // reads cabin altitude and differential here and oxygen pressure on the side panel, so
        // each gauge supplies its half and the step needs both.
        { box: [0.512, 0.859, 0.04, 0.086], label: 'Cabin altitude and differential',
          action: 'Pressurization/Oxygen', actions: ['Pressurization/Oxygen', 'Cabin Altitude'], fills: { 'Pressurization/Oxygen': 'Pressurization/' }, values: ['CHECKED'] },
        // The flight guidance panel (FGP), a target per control a checklist names, replacing one
        // box over the whole panel (the user, 2026-10-30): Before Takeoff 1 engages the autopilot
        // on AP, disconnects it with the control wheel's button and then the YD/AP DISC bar, and
        // presses each FD; Before Takeoff 13 sets SPEED, HDG and ALT. 2026-10-30, drawn and
        // checked by eye.
        { id: 'fgp-ap', box: [0.609, 0.157, 0.013, 0.019], label: 'AP button',
          action: 'Autopilot/Yaw Damp', actions: ['Autopilot/Yaw Damp', 'Autopilot'],
          values: { 'Autopilot/Yaw Damp': ['CHECKED/DISENGAGED'], Autopilot: ['As required'] } },
        { id: 'fgp-yd', box: [0.573, 0.157, 0.013, 0.019], label: 'YD button',
          action: 'Yaw damp', values: ['Off'] },
        { id: 'fgp-disc', box: [0.603, 0.186, 0.025, 0.025], label: 'YD/AP DISC bar',
          action: 'AP Disconnect Bar' },
        { id: 'fgp-fd-pilot', box: [0.347, 0.157, 0.013, 0.019], label: 'FD button (pilot)',
          action: 'FD Button' },
        { id: 'fgp-fd-copilot', box: [0.642, 0.157, 0.014, 0.019], label: 'FD button (copilot)',
          action: 'FD Button' },
        { id: 'fgp-speed', box: [0.440, 0.185, 0.017, 0.027], label: 'SPEED knob',
          action: 'SPEED Knob', actions: ['SPEED Knob', 'PFDs/FGP/ESIS'], values: { 'PFDs/FGP/ESIS': ['SET'] } },
        { id: 'fgp-hdg', box: [0.492, 0.184, 0.017, 0.028], label: 'HDG knob',
          action: 'HDG Knob', actions: ['HDG Knob', 'PFDs/FGP/ESIS'], values: { 'PFDs/FGP/ESIS': ['SET'] } },
        { id: 'fgp-alt', box: [0.545, 0.183, 0.016, 0.029], label: 'ALT knob',
          action: 'ALT Knob', actions: ['ALT Knob', 'PFDs/FGP/ESIS'], values: { 'PFDs/FGP/ESIS': ['SET'] } },
        // The red AP text across the top of the pilot's PFD, which flashes as the autopilot
        // disconnects (Before Takeoff 1's note). Rung, never clicked.
        { id: 'pfd-ap-annunciation', box: [0.161, 0.264, 0.066, 0.026], label: 'PFD autopilot annunciation',
          action: 'PFD AP Annunciation' },
        // The lower half of the pilot's PFD, the HSI and its data. One target for the display
        // (the user, 2026-10-30): the radar test, the altimeter check and the flight instrument
        // check each look at it.
        { id: 'pfd-lower', box: [0.134, 0.432, 0.12, 0.166], label: 'PFD (lower display)',
          action: 'PFD Display', actions: ['PFD Display', 'PFD', 'Flight Instruments', 'PFDs/FGP/ESIS', 'Instruments/Nacelles'] },
        // The engine gauges, one target per row: each row is the pair, left engine and right, so
        // one box per instrument rather than one per dial. A step that names a gauge needs THAT
        // gauge; "Engine Instruments" is any of them, oil and fuel flow included (the user's
        // ruling, 2026-10-12). "ITT and N1" needs both: each supplies its half of the step and
        // the line stays yellow until the other arrives. N1 is the gauge the sheet labels NG.
        // The four boxes split the one the user tuned for the whole column, 2026-10-12.
        { id: 'gauge-itt', box: [0.319, 0.234, 0.086, 0.091], label: 'ITT',
          action: 'ITT', also: ['Right Engine'],
          actions: ['ITT', 'ITT and N1', 'Engine Instruments', 'Instruments/Nacelles'],
          values: { ITT: ['Monitor ITT'], 'ITT and N1': ['Light-off, N1 stable above 50%'], 'Engine Instruments': ['CHECKED'] },
          fills: { 'ITT and N1': 'ITT and N1 - Light-off,' } },
        { id: 'gauge-trq', box: [0.319, 0.334, 0.085, 0.087], label: 'Torque',
          action: 'Torque', actions: ['Torque', 'Engine Instruments', 'Instruments/Nacelles'],
          values: { 'Engine Instruments': ['CHECKED'] } },
        { id: 'gauge-np', box: [0.319, 0.429, 0.085, 0.089], label: 'Prop RPM (Np)',
          action: 'Prop RPM', actions: ['Prop RPM', 'Engine Instruments', 'Instruments/Nacelles'],
          values: { 'Engine Instruments': ['CHECKED'] } },
        { id: 'gauge-n1', box: [0.319, 0.528, 0.085, 0.087], label: 'N1 (NG)',
          action: 'N1', actions: ['N1', 'ITT and N1', 'Engine Instruments', 'Instruments/Nacelles'],
          values: {
            N1: ['Above 12 percent', '70 percent (both engines)', 'IDLE (both engines)'],
            'ITT and N1': ['Light-off, N1 stable above 50%'],
            'Engine Instruments': ['CHECKED'],
          },
          fills: { 'ITT and N1': 'N1 stable above 50%' } },
        // The standby display, set and read (its altimeter, Before Takeoff 11, Approach 7); the
        // ESIS ON/OFF button above it is what Engine Runup 2 and Secure 6 press.
        { box: [0.415, 0.278, 0.071, 0.16], label: 'ESIS',
          action: 'ESIS Display', actions: ['ESIS Display', 'Flight Instruments', 'PFDs/FGP/ESIS', 'Instruments/Nacelles'], values: ['CHECKED/SET', 'SET'] },
        { id: 'esis-power', box: [0.445, 0.236, 0.015, 0.030], label: 'ESIS ON/OFF button',
          action: 'ESIS', values: ['ON', 'OFF'] },
        { box: [0.226, 0.285, 0.027, 0.143], label: 'Altimeter (pilot PFD)',
          action: 'Altimeters', also: ['Altitude'], actions: ['Altimeters', 'Flight Instruments', 'PFDs/FGP/ESIS', 'Instruments/Nacelles', 'PFD'], values: ['CHECKED/SET', 'SET', '___.___ SET', '____.____ SET', '5000 feet AGL minimum'] },
        // The pilot's display control panel (DCP), the strip between the PFD and the engine
        // gauges. NATOPS §20.3: the altimeter is set on its BARO knob, and minimums by pushing
        // REFS and turning the MENU knob. REFS and the MENU ADV knob are separate targets since
        // 2026-10-30 (the user): the radar test turns the knob and not REFS. Rough, 2026-10-12:
        // tune with ?spots.
        { id: 'dcp-baro', box: [0.295, 0.299, 0.013, 0.029], label: 'DCP BARO knob',
          action: 'Altimeters', values: ['CHECKED/SET', 'SET', '___.___ SET', '____.____ SET'] },
        { id: 'dcp-refs', box: [0.291, 0.377, 0.020, 0.018], label: 'DCP REFS button',
          action: 'Minimums', values: ['____ SET'] },
        { id: 'dcp-menu', box: [0.292, 0.416, 0.017, 0.035], label: 'DCP MENU ADV knob',
          action: 'Menu Advance Knob' },
        { id: 'dcp-radar', box: [0.291, 0.497, 0.020, 0.019], label: 'DCP RADAR button',
          action: 'DCP Radar' },
        { box: [0.417, 0.442, 0.133, 0.177], label: 'MFD',
          action: 'MFD', values: ['CHECKED/SET'] },
        // The V/UHF radio above and the radio tuning unit (RTU) below it, two targets since
        // 2026-10-30 (the user): Before Takeoff 13 sets each.
        { id: 'vuhf', box: [0.552, 0.263, 0.127, 0.143], label: 'V/UHF radio',
          action: 'Radios/NAVAIDs', actions: ['Radios/NAVAIDs', 'V/UHF Radio'], values: ['SET'] },
        { id: 'rtu', box: [0.564, 0.423, 0.11, 0.165], label: 'Radio tuning unit',
          action: 'Radios/NAVAIDs', actions: ['Radios/NAVAIDs', 'RTU'], values: ['SET'] },
        { box: [0.32, 0.626, 0.084, 0.088], label: 'Oil pressure and temperature',
          action: 'Oil Pressure', actions: ['Oil Pressure', 'Engine Instruments', 'Instruments/Nacelles'],
          // The Chip Detector EP's first step: its secondary indications are oil pressure and
          // temperature (NATOPS §15.9.1).
          also: ['Check for secondary indications.'],
          values: { 'Oil Pressure': ['Thumbs up to lineman'], 'Engine Instruments': ['CHECKED'] } },
        { box: [0.406, 0.625, 0.085, 0.089], label: 'Fuel flow',
          action: 'Fuel Flow', actions: ['Fuel Flow', 'Engine Instruments', 'Instruments/Nacelles'],
          values: { 'Fuel Flow': ['Note'], 'Engine Instruments': ['CHECKED'] } },
        // NATOPS §2.10.5: each shows its generator's load, and bus voltage while its pushbutton is
        // pressed. The PRESS FOR VOLTS pushbuttons are the two black buttons below and left of
        // each meter (the user, 2026-11-04); a press shows that meter's volts in the engine model
        // whatever step is open, as the real button does (`engineInput`).
        { box: [0.099, 0.693, 0.09, 0.066], label: 'Generator volt-loadmeters',
          action: 'Generator Load', also: ['Operating generator', 'Recheck loadmeters.'], values: ['CHECKED', 'Ensure load below 1.0'] },
        { id: 'volts-l', box: [0.0952, 0.7593, 0.014, 0.028], label: 'Left PRESS FOR VOLTS button',
          action: 'Generator Voltages', actions: ['Generator Voltages', 'Left Generator Voltage'], values: ['CHECKED'], engineInput: { pressVolts: 'L' } },
        { id: 'volts-r', box: [0.1417, 0.7593, 0.014, 0.028], label: 'Right PRESS FOR VOLTS button',
          action: 'Generator Voltages', actions: ['Generator Voltages', 'Right Generator Voltage'], values: ['CHECKED'], engineInput: { pressVolts: 'R' } },
        // Gauges and lights the normal checklists read and nothing names as a control. Rough,
        // 2026-10-16: tune with ?spots.
        // The BATT gauge reads volts on its left scale and amps on its right, so it is both the
        // battery ammeter and the battery voltage Start step 3 checks (the user, 2026-10-30).
        { id: 'batt-ammeter', box: [0.057, 0.696, 0.038, 0.082], label: 'Battery volt-ammeter',
          action: 'Battery Ammeter', actions: ['Battery Ammeter', 'Battery Voltage', 'Current limiter (battery ammeter)'], also: ['Battery/ammeter'],
          values: { 'Current limiter (battery ammeter)': ['Check for indication of discharging battery'] } },
        { id: 'prop-amps', box: [0.055, 0.818, 0.042, 0.062], label: 'Prop deice ammeter',
          action: 'Prop Amps' },
        { id: 'flap-indicator', box: [0.489, 0.752, 0.039, 0.081], label: 'Flap position indicator',
          action: 'Flap Position Indicator' },
        { id: 'gear-lights', box: [0.532, 0.775, 0.025, 0.053], label: 'Gear down lights',
          action: 'Gear Down Lights',
          also: ['Cockpit landing gear position indicators', 'Conduct press-to-test checks for faulty bulbs in position light indicators.'],
          values: ['Check'] },
        { id: 'cabin-climb', box: [0.46, 0.861, 0.038, 0.084], label: 'Cabin rate of climb',
          action: 'Cabin Climb' },
        // The LIGHTS panel, a switch apiece: every one answers a Lights step, and the steps
        // that name switches (Before Start, Before Takeoff, Secure) list theirs as a `watchOnly`
        // watch. Rough, 2026-10-27: tune with ?spots.
        { id: 'lt-landing-l', box: [0.258, 0.752, 0.012, 0.03], label: 'LEFT LANDING light switch',
          action: 'Left Landing Light', actions: ['Left Landing Light', 'Lights'], values: { Lights: ['SET', 'OFF'] } },
        { id: 'lt-landing-r', box: [0.274, 0.752, 0.012, 0.03], label: 'RIGHT LANDING light switch',
          action: 'Right Landing Light', actions: ['Right Landing Light', 'Lights'], values: { Lights: ['SET', 'OFF'] } },
        { id: 'lt-taxi', box: [0.291, 0.752, 0.012, 0.03], label: 'TAXI light switch',
          action: 'Taxi Light', actions: ['Taxi Light', 'Lights'], values: { Lights: ['SET', 'OFF'] } },
        { id: 'lt-nav', box: [0.307, 0.752, 0.012, 0.03], label: 'NAV light switch',
          action: 'Nav Lights', actions: ['Nav Lights', 'Lights'], values: { Lights: ['SET', 'OFF'] } },
        { id: 'lt-ice', box: [0.324, 0.752, 0.012, 0.03], label: 'ICE light switch',
          action: 'Ice Light', actions: ['Ice Light', 'Lights'], values: { Lights: ['SET', 'OFF'] } },
        { id: 'lt-beacon', box: [0.340, 0.752, 0.012, 0.03], label: 'BEACON switch',
          action: 'Beacon', actions: ['Beacon', 'Lights'], values: { Lights: ['SET', 'OFF'] } },
        { id: 'lt-strobe', box: [0.398, 0.752, 0.012, 0.03], label: 'STROBE switch',
          action: 'Strobe', actions: ['Strobe', 'Lights'], values: { Lights: ['SET', 'OFF'] } },
        { box: [0.259, 0.826, 0.012, 0.024], label: 'De-ice cycle',
          action: 'DE-ICE CYCLE', actions: ['DE-ICE CYCLE', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'], values: ['SINGLE, Then MANUAL'] },
        { box: [0.352, 0.827, 0.013, 0.024], label: 'Autofeather',
          action: 'Autofeather', also: ['Autofeather/Autoignition', 'Autofeather switch'],
          values: ['ARMED', 'OFF', 'CHECKED/OFF', 'As required', 'Hold in TEST until the prop feathers'] },
        { box: [0.382, 0.826, 0.012, 0.024], label: 'Prop governor test',
          action: 'Overspeed Governors', values: ['CHECKED'] },
        { box: [0.448, 0.828, 0.01, 0.018], label: 'Prop sync',
          action: 'Prop Sync', values: ['OFF', 'As required'] },
        { box: [0.259, 0.883, 0.028, 0.034], label: 'Pitot heat',
          action: 'LEFT & RIGHT PITOT', actions: ['LEFT & RIGHT PITOT', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'], values: ['ON', 'OFF', 'SET', 'CHECKED AS REQUIRED'] },
        { box: [0.291, 0.883, 0.029, 0.035], label: 'Fuel control heat',
          action: 'Fuel Control Heat', actions: ['Fuel Control Heat', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'], values: ['ON', 'OFF'] },
        // NATOPS §2.20.3.1: the two PULL FOR ENGINE ICE PROTECTION controls below the left
        // subpanel, which Before Start item 7 pushes in. Rough, 2026-10-27: tune with ?spots.
        { id: 'ice-vane-l', box: [0.173, 0.932, 0.045, 0.046], label: 'Left engine ice vane control',
          action: 'Left Ice Vane', actions: ['Left Ice Vane', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'] },
        { id: 'ice-vane-r', box: [0.229, 0.932, 0.045, 0.046], label: 'Right engine ice vane control',
          action: 'Right Ice Vane', actions: ['Right Ice Vane', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'] },
        { box: [0.325, 0.883, 0.011, 0.033], label: 'Prop deice',
          action: 'Propeller deicer', actions: ['Propeller deicer', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'], also: ['Propeller deice', 'Prop deice switch'], values: ['ON', 'OFF (if not previously secured)', 'Check Position'] },
        { box: [0.34, 0.882, 0.012, 0.035], label: 'Stall heat',
          action: 'Stall Heat', actions: ['Stall Heat', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'], values: ['ON'] },
        { box: [0.365, 0.886, 0.029, 0.036], label: 'Engine lip boots',
          action: 'LEFT & RIGHT ENG LIP BOOT', actions: ['LEFT & RIGHT ENG LIP BOOT', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'], values: ['ON'] },
        { box: [0.398, 0.886, 0.028, 0.032], label: 'Fuel vent heat',
          action: 'LEFT & RIGHT FUEL VENT', actions: ['LEFT & RIGHT FUEL VENT', 'Anti-Ice/Deice', 'Anti-Ice/Deice/Radar'], values: ['ON'] },
        { box: [0.464, 0.751, 0.016, 0.05], label: 'Fire detection test',
          action: 'Fire Detectors', values: ['CHECKED'] },
        { box: [0.585, 0.674, 0.009, 0.029], label: 'Transponder',
          action: 'Transponder', values: ['STANDBY', 'SET'] },
      ],
    },
    {
      id: 'quadrant',
      label: 'Power Quadrant',
      src: '/images/t44c-quadrant.webp',
      alt: 'T-44C pedestal: power, prop and condition levers with the reverse and feather gates, '
        + 'friction locks, the flap handle and the aileron and rudder trim wheels',
      spots: [
        { box: [0.11, 0.02, 0.31, 0.3], label: 'Power levers',
          action: 'Power Lever', actions: ['Power Lever', 'Power Quadrant'],
          also: ['Power Levers', 'Power Lever (Failed Engine)', 'Power', 'Power lever (operating engine)'],
          values: ['IDLE', 'As Required', 'Max Continuous', 'Ensure a minimum of 500 lb.ft.',
            'Max Continuous, Establish Positive Rate Of Climb (VXSE Minimum)', 'As required, Establish Positive Rate of Climb (VX minimum)', 'SET'] },
        { box: [0.2914, 0.3697, 0.164, 0.12], label: 'Reverse',
          action: 'Reverse', values: ['As Required'] },
        { box: [0.4418, 0.047, 0.2092, 0.292], label: 'Prop levers',
          action: 'Prop Lever', actions: ['Prop Lever', 'Power Quadrant'],
          // The last of these is a step phrased as a sentence rather than "control - setting", so
          // it reads as its own control until it is said here that it is this lever.
          also: ['Prop Lever (Failed Engine)', 'Prop', 'Props',
            'Attempt To Adjust Prop RPM to Normal Operating Range',
            // The normal checklists' prop-lever checks: feathering by hand and the primary
            // governor check are both done on these levers.
            'Manual Feather', 'Primary Governors',
            // Prop Linkage Failure, two sentences done on the lever (NATOPS §15.14.2).
            'Manipulate the prop lever to positively determine if the cockpit-prop control is lost.',
            "If cockpit prop control is lost and rpm remains within safe limits, match the opposite prop's speed with the uncontrolled one and land as soon as practicable."],
          values: ['FEATHER', 'Full Forward', '1900 RPM', 'CHECKED', '1,900 rpm', 'Unfeather'] },
        { box: [0.71, 0.07, 0.263, 0.248], label: 'Condition levers',
          action: 'Condition Lever', actions: ['Condition Lever', 'Power Quadrant'],
          also: ['Condition Levers', 'Condition Lever (Failed Engine)', 'Right Condition Lever', 'Condition lever (failed prop)'],
          values: ['FUEL CUTOFF', 'LOW IDLE', 'FUEL CUTOFF (Dec. Below 790°C)', 'HIGH IDLE'] },
        { box: [0.653, 0.462, 0.17, 0.123], label: 'Flap handle',
          action: 'Flaps',
          values: ['UP', 'APPROACH', 'APPROACH (Unless Already UP)', 'Approach (Unless Already Up)',
            'As Required', 'Maintain Current Setting', 'CORRESPOND', 'CHECKED/UP', 'Up/Approach/Down'] },

        // Normal checklists. Rough, 2026-10-12: tune with ?spots. Three wheels, one step; each
        // also answers by name, since Before Takeoff 9 takes all three.
        { id: 'trim-elevator', box: [0.11, 0.322, 0.092, 0.334], label: 'Elevator trim',
          action: 'Trim', actions: ['Trim', 'Elevator Trim'], values: ['CHECKED/SET', 'SET ZERO'] },
        { id: 'trim-aileron', box: [0.24, 0.67, 0.24, 0.186], label: 'Aileron trim',
          action: 'Trim', actions: ['Trim', 'Aileron Trim'], values: ['CHECKED/SET', 'SET ZERO'] },
        { id: 'trim-rudder', box: [0.619, 0.758, 0.233, 0.178], label: 'Rudder trim',
          action: 'Trim', actions: ['Trim', 'Rudder Trim'], values: ['CHECKED/SET', 'SET ZERO'] },
      ],
    },
    {
      id: 'fuel',
      label: 'Fuel Control',
      src: '/images/t44c-fuel.webp',
      alt: 'T-44C fuel control panel: left and right fuel quantity gauges, transfer pump, boost '
        + 'pump and crossfeed switches, and the red firewall valve handles at each end',
      // The fuel quantity in pounds over each gauge's hub, as the repeater draws it.
      readouts: [
        around('L.qty', 0.3031, 0.4083, 0.105, 0.070),
        around('R.qty', 0.6840, 0.4083, 0.105, 0.070),
      ],
      spots: [
        // One step, one control, drawn at each end of the panel. Same `action`, different `id`.
        { id: 'firewall-left', box: [0.15, 0.78, 0.06, 0.2], label: 'Left firewall valve',
          action: 'Firewall Valve', actions: ['Firewall Valve', 'Fuel Panel'], also: ['Firewall Valves'], values: ['CLOSED', 'OPEN', 'CHECKED/SET'] },
        { id: 'firewall-right', box: [0.785, 0.78, 0.055, 0.2], label: 'Right firewall valve',
          action: 'Firewall Valve', actions: ['Firewall Valve', 'Fuel Panel'], also: ['Firewall Valves'], values: ['CLOSED', 'OPEN'] },
        // The FUEL SYSTEM circuit breaker strip between the firewall valves, which Before Start 8
        // checks set. 2026-10-30, drawn and checked by eye.
        { id: 'fuel-cbs', box: [0.226, 0.735, 0.542, 0.2], label: 'Fuel system circuit breakers',
          action: 'Fuel Circuit Breakers', actions: ['Fuel Circuit Breakers', 'Fuel Panel'] },
        // Each pump also answers for itself by side, which Before Start 8 (boost pumps) and After
        // Start 6 (transfer pumps) ask for one at a time, to light what each one moves.
        { id: 'boost-left', box: [0.132, 0.339, 0.044, 0.073], label: 'Left boost pump',
          action: 'Boost Pumps', actions: ['Boost Pumps', 'Fuel Panel', 'Left Boost Pump'], also: ['Failed boost pump', 'Boost pump'], values: ['OFF', 'ON'] },
        { id: 'boost-right', box: [0.813, 0.346, 0.046, 0.066], label: 'Right boost pump',
          action: 'Boost Pumps', actions: ['Boost Pumps', 'Fuel Panel', 'Right Boost Pump'], also: ['Failed boost pump', 'Boost pump'], values: ['OFF', 'ON'] },

        // Normal checklists. Rough, 2026-10-12: tune with ?spots.
        { id: 'transfer-left', box: [0.13, 0.209, 0.048, 0.069], label: 'Left transfer pump',
          action: 'Transfer Pumps', actions: ['Transfer Pumps', 'Fuel Panel', 'Left Transfer Pump'], also: ['Transfer pump'], values: ['CHECKED/AUTO', 'OFF', 'OVERRIDE', 'AUTO'] },
        { id: 'transfer-right', box: [0.813, 0.201, 0.046, 0.081], label: 'Right transfer pump',
          action: 'Transfer Pumps', actions: ['Transfer Pumps', 'Fuel Panel', 'Right Transfer Pump'], also: ['Transfer pump'], values: ['CHECKED/AUTO', 'OFF', 'OVERRIDE', 'AUTO'] },
        // FUEL QUANTITY TOTAL-NACELLE (NATOPS §2.9.8): Before Takeoff checks both, and the climb
        // and cruise Instruments/Nacelles put it back to TOTAL. `free`, as no step's control is
        // it. 2026-11-08, placed by eye off the drawing.
        { id: 'fuel-qty-switch', box: [0.48, 0.385, 0.04, 0.08], label: 'Fuel quantity TOTAL/NACELLE switch',
          action: 'Fuel Quantity Switch', free: true, engineInput: { qtySel: true },
          // Transfer Pump Failure's first step (NATOPS §15.10.2) is read through this switch.
          also: ['Check total and nacelle fuel quantity.'] },
        // TRANSFER TEST, held to L or R through After Start 6. 2026-10-30, drawn and checked by eye.
        { id: 'transfer-test', box: [0.468, 0.21, 0.056, 0.095], label: 'Transfer test switch',
          action: 'Transfer Test' },
        { box: [0.811, 0.473, 0.048, 0.072], label: 'Crossfeed',
          action: 'Crossfeed', actions: ['Crossfeed', 'Fuel Panel'], values: ['CHECKED/AUTO', 'CLOSED', 'OPEN', 'As required', 'AUTO'] },
        { id: 'fuel-qty-left', box: [0.201, 0.261, 0.203, 0.258], label: 'Left fuel quantity',
          action: 'Fuel Quantity', actions: ['Fuel Quantity', 'Instruments/Nacelles', 'Left Fuel Quantity'], also: ['Fuel Quantity Indicators', 'Fuel Quantity (Current Limiters)'],
          values: ['___ LBS, ___ LBS REQUIRED', 'Checked', 'CHECKED'] },
        { id: 'fuel-qty-right', box: [0.581, 0.264, 0.205, 0.255], label: 'Right fuel quantity',
          action: 'Fuel Quantity', actions: ['Fuel Quantity', 'Instruments/Nacelles', 'Right Fuel Quantity'], also: ['Fuel Quantity Indicators', 'Fuel Quantity (Current Limiters)'],
          values: ['___ LBS, ___ LBS REQUIRED', 'Checked', 'CHECKED'] },
      ],
    },
    {
      // The right side panel, cut 2026-10-12 for the normal checklists; T44CEPsLimits.js draws it
      // under the fuel panel, which is not where it sits in the aeroplane but keeps every gauge
      // a checklist reads on screen. Boxes rough: tune with ?spots=gauges.
      id: 'gauges',
      label: 'Side Panel Gauges',
      src: '/images/t44c-gauges.webp',
      alt: 'T-44C right side panel: gyro suction, pneumatic pressure and oxygen supply pressure '
        + 'gauges, the flight hour meter, the pilot\'s emergency static air source lever and the '
        + 'engine circuit breaker block',
      // The engine model's readings on the three dials, over each hub, as the repeater draws them.
      readouts: [
        around('S.suction', 0.1389, 0.300, 0.105, 0.105),
        around('S.pneumatic', 0.3317, 0.300, 0.105, 0.105),
        around('S.oxygen', 0.5017, 0.308, 0.125, 0.105),
      ],
      spots: [
        // Suction & Pneumatic Pressure names two gauges, so the step watches both (and the
        // condition levers it is checked at, HIGH IDLE).
        { id: 'gyro-suction', box: [0.06, 0.12, 0.155, 0.37], label: 'Gyro suction',
          action: 'Suction & Pneumatic Pressure', actions: ['Suction & Pneumatic Pressure', 'Gyro Suction'], values: ['CHECKED'] },
        { id: 'pneumatic-pressure', box: [0.255, 0.12, 0.155, 0.37], label: 'Pneumatic pressure',
          action: 'Suction & Pneumatic Pressure', actions: ['Suction & Pneumatic Pressure', 'Pneumatic Pressure'], values: ['CHECKED'] },
        { box: [0.425, 0.13, 0.15, 0.36], label: 'Oxygen supply pressure',
          action: 'Pressurization/Oxygen', actions: ['Pressurization/Oxygen', 'Oxygen Supply Pressure'], fills: 'Oxygen - CHECKED', values: ['CHECKED'] },
      ],
    },
    {
      id: 'elec',
      label: 'Start & Electrical',
      src: '/images/t44c-elec.webp',
      alt: 'T-44C right subpanel: ignition and engine start, engine auto ignition, avionics '
        + 'master, inverters, auxiliary battery, the master switch gang bar, the FMS, the audio '
        + 'and TACAN panels, the cabin pressurization controls and the circuit breaker panels',
      spots: [
        // Abnormal Start names the starter on two steps running. Both are answered by clicking
        // it twice: a click fills the open step and the next click moves to the next open one.
        { box: [0.164, 0.041, 0.149, 0.032], label: 'Ignition and engine start',
          action: 'Starter', actions: ['Starter', 'Electrical Panel'],
          also: ['Right Starter', 'Left Starter', 'Starter (failed engine)', 'Starter (N1 above 50 percent)'],
          values: ['Starter Only (For The Remainder Of The 40 Seconds)', 'Off (at 40 seconds)', 'On, Ignition, rotation', 'OFF', 'SET',
            'IGN & ENG START (check ignition indicator light on)'] },
        { box: [0.164, 0.134, 0.149, 0.035], label: 'Engine auto ignition',
          action: 'Autoignition', actions: ['Autoignition', 'Electrical Panel'], values: ['ARMED', 'OFF'] },
        // NATOPS §20.4.1 calls this out by name: "MIC MASK/BOOM Selector Switch -- This two
        // position switch enables the appropriate crew member to select either the boom mike or
        // the oxygen mask position for transmitting." The step is "Oxygen masks/MIC switches (100
        // percent)", and this is the MIC switches half. The 100-percent half is the diluter-demand
        // regulator on the side console (§2.19.2), which the sheet does not draw — a named control
        // that is drawn gets a target even when its partner is missing.
        { id: 'mic-pilot', box: [0.363, 0.478, 0.025, 0.022], label: "Pilot's MIC MASK/BOOM",
          action: 'Oxygen Mask/MIC Switches (100 Percent)', also: ['Oxygen Mask Mic', 'Oxygen masks/MIC switches (100 percent)'],
          actions: ['Oxygen Mask/MIC Switches (100 Percent)', "Pilot's MIC Switch"], values: ['As Required', 'CHECKED/OPEN'] },
        // The same control drawn twice, so the same settings: a record answers only the settings
        // it lists (controlMatch.js `settingsFor`), and the copilot's listing one fewer made it
        // refuse the Oxygen Mask Mic check the pilot's answered.
        { id: 'mic-copilot', box: [0.847, 0.478, 0.022, 0.024], label: "Copilot's MIC MASK/BOOM",
          // Each seat's own name (in `actions`, not `also`, which would make the two one control)
          // is what After Start's Oxygen Mask Mic watches: both switches.
          action: 'Oxygen Mask/MIC Switches (100 Percent)',
          actions: ['Oxygen Mask/MIC Switches (100 Percent)', "Copilot's MIC Switch"], values: ['As Required', 'CHECKED/OPEN'] },
        // The AUX ON / AUX TEST lamp above it, lit by the engine model (After Start 3). `free`:
        // no step's control is it. 2026-11-10, placed by eye off the drawing.
        { id: 'aux-on', box: [0.374, 0.135, 0.047, 0.016], label: 'AUX ON light', action: 'AUX ON', free: true },
        { id: 'aux-test', box: [0.374, 0.152, 0.047, 0.016], label: 'AUX TEST light', action: 'AUX TEST', free: true },
        { box: [0.376, 0.232, 0.043, 0.036], label: 'Auxiliary battery',
          action: 'AUX BATT Switch', actions: ['AUX BATT Switch', 'Electrical Panel'], values: ['OFF'] },
        { box: [0.0855, 0.32, 0.306, 0.022], label: 'Master switch gang bar',
          action: 'Gang Bar', actions: ['Gang Bar', 'Electrical Panel'], also: ['Gangbar'], values: ['OFF'] },
        // NATOPS §2.18.11.1's cabin pressure control switch (TEST / PRESS / DUMP). It shares the
        // control word with the cabin pressure controller below, and the two divide the
        // Pressurization steps by setting (controlMatch.js `settingOk`): DUMP is this switch
        // alone, SET and CHECKED the controller alone. The user's ruling, 2026-10-13.
        // Loss of Pressurization's press dump test switch (NATOPS §15.18) is this switch too.
        { box: [0.36, 0.902, 0.048, 0.037], label: 'Cabin pressure control switch',
          action: 'Pressurization', actions: ['Pressurization', 'Press dump test switch'],
          values: { Pressurization: ['DUMP'], 'Press dump test switch': ['TEST (hold 15 seconds)'] } },
        // The LDG GEAR MOTOR breaker (NATOPS §16.5.2 step 3). Placed by eye.
        { id: 'ldg-gear-motor-cb', box: [0.5426, 0.7473, 0.030, 0.022], label: 'LDG GEAR MOTOR circuit breaker',
          action: 'Landing gear motor circuit breaker', values: ['Check'] },

        // Normal checklists. Rough, 2026-10-12: tune with ?spots. The two generator switches sit
        // on the master-switch bar, inside the gang bar's box, so they come after it and are drawn
        // over it; the gang bar's own box is left as it was.
        { box: [0.058, 0.225, 0.041, 0.041], label: 'Avionics master',
          action: 'Avionics Master', actions: ['Avionics Master', 'Electrical Panel'], also: ['AUX/BATT/Avionics Master', 'AUX BATT/Avionics Master'],
          values: ['CHECKED/ON', 'OFF'] },
        // BATT, which Before Start's Fuel Panel step turns ON (FTI Appendix F, item e). Rough,
        // 2026-10-27: tune with ?spots.
        { id: 'batt', box: [0.127, 0.336, 0.038, 0.032], label: 'BATT switch',
          action: 'Battery' },
        { box: [0.218, 0.341, 0.04, 0.032], label: 'GEN NO 1 (left)',
          action: 'Left Generator', actions: ['Left Generator', 'Electrical Panel', 'Generator (failed engine)', 'Generator'],
          values: ['RESET, ON. Switch, light, load'] },
        { box: [0.314, 0.341, 0.041, 0.03], label: 'GEN NO 2 (right)',
          action: 'Right Generator', actions: ['Right Generator', 'Electrical Panel', 'Generator (failed engine)', 'Generator'],
          values: ['Reset, On. Switch, Light, Load', 'Load below .5, OFF', 'Reset, On', 'OFF', 'RESET, ON. Switch, light, load'] },
        { box: [0.477, 0.01, 0.494, 0.403], label: 'FMS',
          action: 'FMS', values: ['CHECKED/SET', 'SET'] },
        // The L and R FUEL PANEL breakers (20 A) under the TACAN, one box over both: Before
        // Start 8's fuel panel circuit breakers (the user, 2026-11-19). Placed by eye.
        { id: 'fuel-panel-cbs', box: [0.251, 0.742, 0.045, 0.107], label: 'Fuel panel circuit breakers',
          action: 'Fuel Panel Circuit Breakers', actions: ['Fuel Panel Circuit Breakers', 'Fuel Panel'] },
        { id: 'tacan', box: [0, 0.53, 0.486, 0.121], label: 'TACAN',
          action: 'Radios/NAVAIDs', actions: ['Radios/NAVAIDs', 'TACAN'], values: ['SET'] },
        { id: 'cabin-controller', box: [0.145, 0.915, 0.052, 0.039], label: 'Cabin pressure controller',
          action: 'Pressurization', actions: ['Pressurization', 'Pressurization controller'],
          values: { Pressurization: ['SET', 'CHECKED', 'CHECKED/DEPRESSURIZED'], 'Pressurization controller': ['Checked'] } },
        // RATE INC, bottom left of the pressurization panel, which Before Takeoff 7 sets to
        // mid-travel. 2026-10-30, drawn and checked by eye.
        { id: 'rate-knob', box: [0.058, 0.958, 0.042, 0.036], label: 'Cabin rate control knob',
          action: 'Rate Control Knob' },
      ],
    },
  ],

  // What is left after the poster: the steps with nothing on the sheet to point at. A step that
  // HAS a target does not keep a button as well — five of these went when their controls were
  // found, because a second way to answer a step you can already click is a second thing to read
  // past, and one of them (Adjust Prop RPM) had become an alias of the prop lever and was
  // answering five other steps under a caption that described none of them.
  //
  //   Announce "Abort" / Crew - Alerted   spoken, not actuated. The cabin CABIN SIGN switch was
  //                                       considered for Crew and declined: it alerts passengers,
  //                                       not the other pilot, and a target that teaches the wrong
  //                                       switch is worse than no target. Worth revisiting if the
  //                                       side consoles are ever cut as a region.
  //   Brakes - As Required                toe brakes, on rudder pedals the sheet does not draw.
  //   Rudder - Full Deflection… /         The RUDDER TAB wheel on the pedestal is trim, and the
  //   Rudder - Neutralize…                parking brake is a different control. NATOPS §2.12.2
  //                                       calls them rudder pedals ("adjustable rudder/brake
  //                                       pedals", §2.12), so one Rudder Pedals button takes
  //                                       every rudder and brake input (the user, 2026-10-13).
  //                                       The spin recovery's two are also on the turn needle.
  //   Evacuate Aircraft                   no door or exit on the sheet.
  //   Land as soon as possible.           a decision, not a control.
  //   Emergency Shutdown Checklist        cross-references to another checklist.
  //   Alternate Prop Feather Checklist
  //
  // Two more turn on the control wheel, which the sheet does not draw anywhere. NATOPS settles
  // both. Figure 1.2-3 callout 12 is "PITCH TRIM/AP/YD DISCONNECT & MIC SWITCHES" and §2.12.1
  // says "a microphone, AP/YD/trim disconnect, elevator trim and map light is incorporated in each
  // control wheel", so:
  //
  //   A/P/Trim Disconnect (control wheel)   the step names the wheel-mounted switch. §20.6 lists
  //                                         seven ways to disconnect and treats the wheel switch
  //                                         and the FGP's AP/YD DISC switch-bar as two of them, so
  //                                         the YD/AP DISC drawn on the autopilot controller is a
  //                                         DIFFERENT named control, not this one. Button.
  //   Control Wheel - Rapidly Forward       the attitude indicator was tried as a stand-in and
  //                                         rejected: you do not fly off it outside real IMC.
  //                                         Button.
  // `ep` marks a button only the EPs use and `normal` one only the normal checklists use, so each
  // card shows only its own (T44CEPsLimits.js); Rudder Pedals and Crew serve both.
  actions: [
    { label: 'Announce "Abort"', action: 'Announce "Abort"', ep: true },
    // Rudder and toe brakes are the one pair of pedals, so this answers both the spin recovery's
    // Rudder steps and the Brakes steps. `Brakes` is in `also` rather than `actions` because the
    // step's own text is what gets written, so the button never has to choose between them.
    { label: 'Rudder Pedals', action: 'Rudder', also: ['Brakes'],
      values: ['Full Deflection Opposite Direction Of Turn Needle', 'Neutralize After Rotation Stops',
        'As Required', 'CHECKED'] },
    { label: 'Crew', action: 'Crew', values: ['Alerted', 'BRIEFED'] },
    // Everything done on or to the control wheel, which the sheet does not draw: flying it (the
    // spin recovery), checking it (Controls), the AP/YD/trim disconnect switch on its grip
    // (NATOPS §2.12.1) and the control lock pinned through its column. One button for the wheel,
    // the user's ruling 2026-10-12, rather than one per thing on it. "Wings - Level" is a second
    // control on the same button (the user, 2026-10-13): you level them with the wheel and read
    // them off the attitude indicator, so both answer it. "Yaw damp - Off" too (the pre-stall
    // checks), by the AP/YD disconnect on its grip, as well as the FGP's YD button (the user,
    // 2026-11-19).
    { label: 'Control Wheel', action: 'Control Wheel',
      actions: ['Control Wheel', 'Wings', 'Yaw damp'],
      also: ['Controls', 'A/P/Trim Disconnect (control wheel)', 'Control Lock'],
      values: {
        'Control Wheel': ['Rapidly Forward', 'Pull Out Of Dive By Exerting Smooth, Steady Back Pressure', 'CHECKED',
          'Depress Fully and Hold.', 'INSTALLED'],
        Wings: ['Level'],
        'Yaw damp': ['Off'],
      } },
    { label: 'Descend', action: 'Descend', values: ['As Required'], ep: true },
    { label: 'Evacuate Aircraft', action: 'Evacuate Aircraft', ep: true },
    { label: 'Land ASAP', action: 'Land as soon as possible.', ep: true },
    { label: 'Emer Shutdown Checklist', action: 'Emergency Shutdown Checklist', values: ['Execute'], ep: true },
    { label: 'Alt Prop Feather Checklist', action: 'Alternate Prop Feather Checklist', values: ['As Required'], ep: true },

    // The normal checklists' steps with nothing on the sheet to point at: a briefing item (spin
    // recovery, loose gear, stall speeds) or something the sheet does not draw (seatbelts, the
    // oxygen push-pull knob behind the overhead, the chocks). Everything else a normal checklist names is a target: a check of a
    // whole panel (Electrical Panel, Fuel Panel, Anti-Ice/Deice...) is answered by any control on
    // it, through those records' `actions`. `normal` keeps these off the EPs, which never name
    // them. Control Wheel serves both, since the normal Controls check is the wheel and pedals.
    { label: 'Seatbelts', action: 'Seatbelts', values: ['FASTENED'], normal: true },
    { label: 'Oxygen', action: 'Oxygen', values: ['CLOSED'], normal: true },
    { label: 'Wheels', action: 'Wheels', values: ['CHOCKED'], normal: true },
    { label: 'Spin Recovery', action: 'Spin Recovery Procedures', values: ['Briefed per NATOPS'], normal: true },
    { label: 'Loose Gear', action: 'Loose gear', values: ['Stowed'], normal: true },
    { label: 'Stall Speeds', action: 'Stall Speeds', values: ['Reviewed'], normal: true },
  ],
};

export const T44C_ALIASES = aliasesFrom(T44C_POSTER);

export const t44cRegion = (id) => T44C_POSTER.regions.find((r) => r.id === id);
