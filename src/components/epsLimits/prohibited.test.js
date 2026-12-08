import { isManeuver, maneuverBox } from './prohibited';

const KEYS = {
  vmo: '316',
  prohib3: 'AGGRAVATED SPINS PAST TWO TURNS',
  prohib4: 'SPINS WITH PCL ABOVE IDLE',
  prohib7: 'SPINS BELOW 10000 FEET PRESSURE ALTITUDE',
};

test('a maneuver is found whichever box it is typed in', () => {
  expect(maneuverBox('spins with pcl above idle', KEYS, {})).toBe('prohib4');
  expect(maneuverBox('spins with pcl above', KEYS, {})).toBe(null);
  expect(maneuverBox('316', KEYS, {})).toBe(null);
  expect(maneuverBox('', KEYS, {})).toBe(null);
});

test('one already answered is not taken twice', () => {
  expect(maneuverBox('spins with pcl above idle', KEYS, { prohib4: 'correct' })).toBe(null);
});

test('figures and shorthands as NATOPS and students write them', () => {
  expect(isManeuver('Spins below 10,000 feet pressure altitude', KEYS.prohib7)).toBe(true);
  expect(isManeuver('spins below 10,000 ft pressure altitude', KEYS.prohib7)).toBe(true);
  expect(isManeuver('spins with landing gear, flaps, or speedbrakes extended',
    'SPINS WITH THE LANDING GEAR FLAPS OR SPEED BRAKE EXTENDED')).toBe(true);
});
