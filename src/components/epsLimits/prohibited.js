import { normalizeAnswer } from '../../utils/answerUtils';

// The T-6B sheet's prohibited maneuvers, taken in any order. Punctuation, word order and the
// usual shorthands do not count: "10,000 ft" is "10000 feet".
const said = (s) => normalizeAnswer(String(s || '')
  .replace(/(\d),(?=\d{3})/g, '$1')
  .replace(/landing\s+gear/gi, 'gear')
  .replace(/speed\s*brakes?/gi, 'speed brake')
  .replace(/\b(ft|feet)\b\.?/gi, 'feet'));

export const isManeuver = (typed, key) => said(typed) !== '' && said(typed) === said(key);

// The box a typed maneuver belongs in, or null if it is none of them or already answered.
export function maneuverBox(typed, answers, results) {
  return Object.keys(answers).find((f) => f.startsWith('prohib')
    && results[f] !== 'correct' && isManeuver(typed, answers[f])) || null;
}
