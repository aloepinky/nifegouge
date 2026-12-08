import { gradeAnswer, gradeLimit } from './answerUtils';

test.each([
  ['Announce Abort', 'Announce "Abort"'],
  ['Announce “Abort”', 'Announce "Abort"'],
  ['descent below 10000 ft msl - initiate', 'DESCENT BELOW 10,000 FEET MSL - INITIATE'],
  ['Props - 1,900 RPM', 'Props - 1900 RPM'],
  ['PCL: OFF', 'PCL - OFF'],
  ['PCL — OFF', 'PCL - OFF'],
  ['airspeed - 110 kts (min)', 'AIRSPEED - 110 KNOTS (MINIMUM)'],
  ["brakes - as req'd", 'BRAKES - AS REQUIRED'],
  ['power - maximum continuous', 'Power - Max Continuous'],
  ['pcl - idle, above 13 percent n1', 'PCL - IDLE, ABOVE 13% N1'],
  ['Condition Lever - FUEL CUTOFF (Dec. Below 790 degrees)', 'Condition Lever - FUEL CUTOFF (Dec. Below 790°C)'],
  ['pitch - set and hold approximately 15 degrees nose up', 'Pitch - Set and Hold Approximately 15° Noseup'],
  ['fire extinguishers - as required', 'Fire Extinguisher(s) - As Required'],
  ['fire extinguisher - as required', 'Fire Extinguisher(s) - As Required'],
  ['Prop lever - feather', 'PROP lever - FEATHER (PF)'],
  ['Prop lever - feather (PF)', 'PROP lever - FEATHER (PF)'],
])('EP: %s is right', (typed, key) => expect(gradeAnswer(typed, key)).toBe('correct'));

test.each([
  ['FIREWALL SHUTOFF - PULL', 'FIREWALL SHUTOFF HANDLE - PULL', 'partial'],
  ['SEAT SAFETY PIN - INSTALL', 'SEAT SAFETY PIN - INSTALL (BOTH)', 'partial'],
  ['Prop lever - feather (PM)', 'PROP lever - FEATHER (PF)', 'incorrect'],
  ['Airspeed - 110 until final; 120 on final', 'Airspeed - 120 until final; 110 on final', 'incorrect'],
  ['', 'PCL - OFF', ''],
])('EP: %s for %s', (typed, key, mark) => expect(gradeAnswer(typed, key)).toBe(mark));

test.each([
  ['20sec', '20 SEC', 'correct'],
  ['20s', '20 SEC', 'correct'],
  ['20 seconds', '20 SEC', 'correct'],
  ['20', '20 SEC', 'incorrect'],
  ['5 min', '5 MINUTES', 'correct'],
  ['5 sec', '5 MINUTES', 'incorrect'],
  ['−40', '-40', 'correct'],
  ['40', '-40', 'incorrect'],
  ['+/-0.2', '0.2', 'correct'],
  ['-1.52 to 3.8', '3.8 to -1.52', 'correct'],
  ['100-85', '85-100', 'incorrect'],
  ['Crank 20 sec Cool 10 sec after 3 cycles 10 min cooling', 'Crank 10 sec Cool 20 sec after 3 cycles 10 min cooling', 'incorrect'],
])('limit: %s for %s', (typed, key, mark) => expect(gradeLimit(typed, key)).toBe(mark));
