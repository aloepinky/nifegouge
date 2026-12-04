import { createT44CEngine, oneOfEachGroup, RANDOM } from './t44cEngineStore';
import { faultsFor } from './t44cFaults';

// The store against the clock is the browser's business; these are its decisions.

it('takes a second press of the condition lever during a start as an abort', () => {
  const engine = createT44CEngine();
  engine.open('start-right');
  // Before the fuel is in, the lever is the start's own step 3, not an abort.
  engine.fire('sr1');
  expect(engine.abortByLever(['Condition Lever'])).toBeNull();
  engine.fire('sr3');
  expect(engine.abortByLever(['Power Lever'])).toBeNull();
  expect(engine.abortByLever(['Condition Lever'])).toEqual({ epId: 'abnormal-start', stepId: 'as1' });
  // Once cut off, a further press is not an abort again.
  expect(engine.abortByLever(['Condition Lever'])).toBeNull();
  engine.dispose();
});

it('takes the starter pressed again with no rotation as an abort', () => {
  const engine = createT44CEngine();
  engine.setScenario('noRotation');
  engine.open('start-right');
  engine.skip(['sr1'], 'sr2');
  expect(engine.abortByLever(['Starter', 'Right Starter'])).toEqual({ note: expect.stringMatching(/aborted/) });
  // The starter is off now: a further press is not an abort again.
  expect(engine.abortByLever(['Starter'])).toBeNull();
  engine.setScenario('normal');
  engine.dispose();
});

it('does not take the starter as an abort while the engine turns', () => {
  const engine = createT44CEngine();
  engine.setScenario('normal');
  engine.open('start-right');
  engine.skip(['sr1'], 'sr2');
  expect(engine.abortByLever(['Starter'])).toBeNull();
  engine.dispose();
});

it('refuses an abort when only the fuel flow gauge has failed', () => {
  const engine = createT44CEngine();
  engine.setScenario('ffGauge');
  engine.open('start-right');
  engine.skip(['sr1'], 'sr2');
  engine.skip(['sr3'], 'sr4');
  engine.skip(['sr4'], 'sr5');
  const snap = engine.getSnapshot();
  expect(snap.readouts.R.ff).toBe('0');
  expect(Number(snap.readouts.R.itt)).toBeGreaterThan(30);
  expect(engine.abortByLever(['Condition Lever'])).toEqual({ note: expect.stringMatching(/^Wrong/) });
  // The Malfunction button finds the failed gauge, which stays failed.
  expect(engine.discrepancy()).toEqual({ note: expect.stringMatching(/^Malfunction found/) });
  expect(engine.getSnapshot().readouts.R.ff).toBe('0');
  // The fuel stays in: the start carries on to the starter off.
  engine.skip(['sr5'], 'sr6');
  expect(Number(engine.getSnapshot().readouts.R.n1)).toBeGreaterThan(50);
  // Only during its own start: on to the left start, the right gauge reads again.
  engine.setScenario('normal');
  engine.open('start-left');
  expect(Number(engine.getSnapshot().readouts.R.ff)).toBeGreaterThan(0);
  engine.dispose();
});

it('never says which start Random drew', () => {
  const engine = createT44CEngine();
  engine.open('start-right');
  engine.setScenario(RANDOM);
  expect(engine.getSnapshot().scenario).toBe(RANDOM);
  engine.setScenario('normal');
  engine.dispose();
});

it('jumps the engines on to the next step when a step is skipped', () => {
  const engine = createT44CEngine();
  engine.setScenario('normal');
  engine.open('start-right');
  // Right Starter skipped: N1 is above 12 percent for step 2.
  engine.skip(['sr1'], 'sr2');
  expect(Number(engine.getSnapshot().readouts.R.n1)).toBeGreaterThan(12);
  // Steps 3 and 4 skipped: light-off for step 5.
  engine.skip(['sr3'], 'sr4');
  engine.skip(['sr4'], 'sr5');
  expect(Number(engine.getSnapshot().readouts.R.itt)).toBeGreaterThan(30);
  // Step 5 skipped: N1 above 50 for the starter.
  engine.skip(['sr5'], 'sr6');
  expect(Number(engine.getSnapshot().readouts.R.n1)).toBeGreaterThan(50);
  engine.dispose();
});

it('skips the overspeed governor check to 1900 rpm with the switch released', () => {
  const engine = createT44CEngine();
  engine.open('engine-runup');
  engine.skip(['er5:Condition Lever', 'er5#1', 'er5', 'er5#2'], 'er6');
  expect(engine.getSnapshot().readouts.R.n1).toBe('71.5');
  engine.skip(['er6:Prop Lever', 'er6#1', 'er6', 'er6#2', 'er6:Power Lever', 'er6#3'], 'er7');
  expect(Math.abs(Number(engine.getSnapshot().readouts.R.np) - 1900)).toBeLessThan(25);
  engine.dispose();
});

it('draws one fire detector fault at a time, even at 100 percent', () => {
  const defs = faultsFor('before-start', 'bs10');
  expect(defs.filter((d) => d.single === 'fire')).toHaveLength(3);
  [0, 0.5, 0.99].forEach((r) => {
    const picked = oneOfEachGroup(defs, () => r);
    expect(picked.filter((d) => d.single === 'fire')).toHaveLength(1);
    expect(picked.filter((d) => !d.single)).toEqual(defs.filter((d) => !d.single));
  });
});
