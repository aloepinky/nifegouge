// "Degrees" is here because the symbol drops out too, so "15°" and "15 degrees" are one answer.
const STOP_WORDS = new Set(['degree','degrees','deg','a','an','the','and','or','of','for','by','with','to','in','on','at','be','is']);

const ABBREVS = {
  'req':  'required',
  'reqd': 'required',
  'ft':   'feet',
  'kt':   'knots',
  'kts':  'knots',
  'max':  'maximum',
  'pwr':  'power',
  'eng':  'engine',
  'gen':  'generator',
  'elec': 'electrical',
  'emer': 'emergency',
  'xfr':  'transfer',
  'incr': 'increase',
  'decr': 'decrease',
  'gnd':  'ground',
  'lbs':  'pounds',
  // A time limit is written as a word on the sheets ("5 MINUTES", "40 SECONDS"), so the
  // singular and the usual shorthands all have to land on one spelling.
  // "min" alone is a minimum; after a number it is minutes (normalizeAnswer sees to that).
  'min':     'minimum',
  'mins':    'minutes',
  'minute':  'minutes',
  'sec':     'seconds',
  'secs':    'seconds',
  'second':  'seconds',
};

// `keep` is stop words that are not filler here, and are compared like any other word.
export function normalizeAnswer(str, keep) {
  let s = str.toString().toLowerCase();
  // Strip zero-width/soft-hyphen invisible Unicode that appears in answer keys
  s = s.replace(/[​‌‍﻿­]/g, '');
  // The degree sign drops out rather than becoming a space, so "790°C" is "790C" and nobody has
  // to find the symbol on a keyboard to answer a temperature limit.
  s = s.replace(/(\d)\s*(?:°|degrees?|deg\b)?\s*c\b/g, '$1').replace(/°/g, '');
  // "Announce Abort" needs no quotation marks, and "req'd" no apostrophe.
  s = s.replace(/["'“”‘’]/g, '');
  s = s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  s = s.replace(/%/g, ' percent ');
  s = s.replace(/(\d)\s*(?:s|secs?|seconds?)\b/g, '$1 seconds').replace(/(\d)\s*(?:mins?|minutes?)\b/g, '$1 minutes');
  s = s.replace(/nose[\s-]+up\b/g, 'noseup');
  // An ampersand drops out like the "and" it stands for, and a checklist's blanks ("___ LBS")
  // drop out too, so the words around them are the answer.
  s = s.replace(/[,\-–—−:;()./&_]/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) return '';
  let words = s.split(' ');
  words = words.map(w => ABBREVS[w] ?? w);
  words = words.filter(w => w && (!STOP_WORDS.has(w) || (keep && keep.has(w))));
  words.sort();
  return words.join(' ');
}

// One typed answer against its key: 'correct', 'partial' (every word typed is in the key but
// something is missing), 'incorrect', or '' for a blank box. An empty key accepts anything.
// This is Primary's EP checker, shared so every school's EPs grade the same way.
//
// In a step's setting (after " - ") ON and IN are positions, not filler: "Master - ON" needs the
// ON, and "Master" alone is partial. A key with no setting is all setting when it is nothing but
// stop words ("ON"), or it would accept any answer at all.
const POSITIONS = new Set(['on', 'in']);

// The ways a key may be written: "Extinguisher(s)" in the singular or the plural, and with or
// without the crewmember the checklist prints at the end, "(PF)" or "(PF, PM)".
const CREW = /\s*\((?:PF|PM|LS|RS|OBS)(?:,\s*(?:PF|PM|LS|RS|OBS))*\)\s*$/;

function wordings(key) {
  const plural = key.includes('(s)') ? [key, key.replace(/\(s\)/g, ''), key.replace(/\(s\)/g, 's')] : [key];
  return CREW.test(key) ? plural.flatMap((k) => [k, k.replace(CREW, '')]) : plural;
}

// Words may come in any order but numbers may not: "110 until final; 120 on final" is not
// "120 until final; 110 on final".
const numberOrder = (str) => (String(str).replace(/(\d),(?=\d{3}(?!\d))/g, '$1').match(/\d+(?:\.\d+)?/g) || []).join(' ');
const sameNumbers = (a, b) => numberOrder(a) === numberOrder(b);

export function gradeAnswer(user, correct) {
  const marks = wordings(String(correct || '')).map((key) => gradeWording(user, key));
  return ['correct', '', 'partial'].find((m) => marks.includes(m)) ?? 'incorrect';
}

function gradeWording(user, key) {
  const at = key.indexOf(' - ');
  const setting = at >= 0 ? key.slice(at + 3) : normalizeAnswer(key) ? '' : key;
  const said = normalizeAnswer(setting, STOP_WORDS).split(' ');
  const keep = new Set(at >= 0 ? said.filter((w) => POSITIONS.has(w)) : said);
  const u = normalizeAnswer(user || '', keep);
  const c = normalizeAnswer(key, keep);
  if (u === c) {
    if (u === '' && c !== '') return '';
    return sameNumbers(user || '', key) ? 'correct' : 'incorrect';
  }
  if (u === '') return '';
  if (c === '') return 'correct';
  const words = new Set(c.split(' '));
  return u.split(' ').every((w) => words.has(w)) ? 'partial' : 'incorrect';
}

// A limit: numbers compared as numbers (7 is 7.0), ranges written with "to" or "-", and the
// punctuation around them ignored. Every school's limits table uses it.
// A limit that is words (a starter duty cycle, a prohibited maneuver) is graded as an EP step
// is, word for word in any order.
export function gradeLimit(user, correct) {
  if (String(user || '').trim() === '') return '';
  const numeric = /^\s*-?[\d.]+\s*((to|-|–)\s*-?[\d.]+)?\s*$/i.test(String(correct));
  if (!numeric) {
    return normalizeAnswer(user) === normalizeAnswer(correct) && sameNumbers(user, correct) ? 'correct' : 'incorrect';
  }
  // A limit that is a number is its numbers and nothing else: units, words and punctuation are
  // ignored, so "2,700 RPM MAX" is 2700 and "871 to 1000" is 871 and 1000. A range written with
  // a hyphen matches one written with "to".
  const un = numbersIn(user);
  const cn = numbersIn(correct);
  const same = (a) => un.length === a.length && un.every((n, i) => n === a[i]);
  // A range from below zero (the G limits) may be given from either end.
  const eitherWay = cn.length === 2 && Math.min(...cn) < 0;
  return same(cn) || (eitherWay && same([...cn].reverse())) ? 'correct' : 'incorrect';
}

// The numbers in an answer, in the order they are written. A hyphen between two digits is a
// range and is spelled out first, so what is left of a minus sign is a sign: -40 is not 40, and
// the sheet prints no sign outside the box.
function numbersIn(s) {
  const text = String(s || '')
    .replace(/[–—−]/g, '-')
    .replace(/\+\s*\/\s*-|±/g, ' ')
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/(\d)\s*-\s*(\d)/g, '$1 to $2');
  // A number written without its leading zero is still that number: the sheets print ".48 Mach"
  // and "±.8 VDC", and a student typing 0.48 has not got it wrong.
  return (text.match(/-?(?:\d+(?:\.\d+)?|\.\d+)/g) || []).map(Number);
}
