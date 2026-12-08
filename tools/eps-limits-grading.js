// What the EPs/Limits graders take and refuse. Every answer key on every aircraft is put through
// the ways a student reasonably types it (each should be right) and through mistakes (each should
// be wrong), using the site's own graders. Prints the disagreements, grouped by the habit.
//
//   node tools/eps-limits-grading.js [--all]      --all lists every answer, not three examples
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'src');
const loader = require('./lib/loadSrc.js');
const load = (f) => (loader.load || loader.loadSrc || loader)(path.join(src, f));
const { gradeAnswer, gradeLimit } = load('utils/answerUtils.js');
const { isManeuver } = load('components/epsLimits/prohibited.js');

// Primary's keys sit in files with JSX, which loadSrc does not read: the object is cut out.
function literal(file, name) {
  const s = fs.readFileSync(path.join(src, file), 'utf8').replace(/\r\n/g, '\n');
  const at = s.indexOf(`export const ${name} = {`);
  const from = s.indexOf('{', at);
  return new Function(`return ${s.slice(from, s.indexOf('\n}', from) + 2)}`)(); // eslint-disable-line no-new-func
}

const EPS = []; const LIMITS = [];
for (const [k, v] of Object.entries(literal('components/EPDivsData.js', 'EP_ANSWERS'))) EPS.push(['T-6B', k, v.join('').replace(/​/g, '')]);
for (const [k, v] of Object.entries(literal('components/TW4Limits.js', 'T6B_LIMITS'))) LIMITS.push(['T-6B', k, v]);
for (const [name, f, p] of [['C172', 'Flight/c172Data', 'C172'], ['T-44C', 'T44C/t44cData', 'T44C'], ['T-54A', 'T54A/t54aData', 'T54A'], ['TH-73A', 'TH73A/th73aData', 'TH73A']]) {
  const m = load(`components/${f}.js`);
  m[`${p}_EPS`].forEach((e) => e.rows.forEach((r) => r.text && EPS.push([name, e.title, r.text])));
  Object.entries(m[`${p}_LIMITS`]).forEach(([k, v]) => LIMITS.push([name, k, v]));
}
const limit = (craft, k) => (craft === 'T-6B' && k.startsWith('prohib')
  ? (u, c) => (isManeuver(u, c) ? 'correct' : 'incorrect') : gradeLimit);
const words = (t) => (u) => u.replace(t[0], t[1]);
const swapNums = (t) => { const n = t.match(/\d+(?:\.\d+)?/g) || []; if (n.length < 2 || n[0] === n[1]) return t; let i = 0; return t.replace(/\d+(?:\.\d+)?/g, (x) => [n[1], n[0]][i++] ?? x); };

// [habit, change]; a change that leaves the key as it was is not tried.
const RIGHT = [
  ['lower case', (t) => t.toLowerCase()],
  ['no dash', (t) => t.replace(/ - /g, ' ')],
  ['em dash (a phone makes one from --)', (t) => t.replace(/ - /, ' — ')],
  ['colon for the dash', (t) => t.replace(/ - /, ': ')],
  ['no quotation marks', (t) => t.replace(/["“”]/g, '')],
  ['phone curly quotes', (t) => t.replace(/"([^"]*)"/g, '“$1”')],
  ['no comma in a number', (t) => t.replace(/(\d),(\d{3})/g, '$1$2')],
  ['comma in a number', (t) => t.replace(/\b(\d{1,2})(\d{3})\b/g, '$1,$2')],
  ['no commas or semicolons', (t) => t.replace(/[,;](?!\d)/g, '')],
  ['percent for %', (t) => t.replace(/%/g, ' percent')],
  ['degrees for the symbol', (t) => t.replace(/°C?/g, ' degrees')],
  ['degree symbol for the word', (t) => t.replace(/ degrees/i, '°')],
  ['ft for feet', words([/feet/i, 'ft'])],
  ['min for minimum', words([/minimum/i, 'min'])],
  ['max for maximum', words([/maximum/i, 'max'])],
  ['maximum for max', words([/\bmax\b/i, 'maximum'])],
  ["req'd for required", words([/required/i, "req'd"])],
  ['required for req', words([/\breq\b/i, 'required'])],
  ['kts for knots', words([/knots/i, 'kts'])],
  ['KIAS for knots', words([/knots/i, 'KIAS'])],
  ['prop/propeller', (t) => (/propeller/i.test(t) ? t.replace(/propeller/i, 'prop') : t.replace(/\bprop\b/i, 'propeller'))],
  ['nose up / noseup', words([/noseup/i, 'nose up'])],
  ['(s) typed as a plural', words([/\(s\)/, 's'])],
  ['(s) left off', words([/\(s\)/, ''])],
  ['switch left off', words([/ (switch|switches)\b/i, ''])],
  ['handle left off', words([/ handle\b/i, ''])],
  ['lever / levers', (t) => (/levers\b/i.test(t) ? t.replace(/levers/i, 'lever') : t.replace(/lever\b/i, 'levers'))],
  ['crew letters left off (PF, LS...)', (t) => t.replace(/ \((PF|PM|LS|RS|OBS)(, (PF|PM|LS|RS|OBS))*\)$/, '')],
  ['(BOTH) left off', words([/ \(both\)$/i, ''])],
  ['parenthesis left off', (t) => (/\((PF|PM|LS|RS|both|s)\b/i.test(t) ? t : t.replace(/ \([^)]*\)/g, ''))],
  ['as needed for as required', words([/as req(uired)?/i, 'as needed'])],
  ['closed for close', words([/- close\b/i, '- CLOSED'])],
  ['full stop at the end', (t) => `${t}.`],
  ['double space, trailing space', (t) => `${t.replace(/ /, '  ')} `],
];
const LRIGHT = [
  ['lower case', (t) => t.toLowerCase()],
  ['the number without its unit', (t) => t.replace(/^(\d+) (sec|seconds?|min|minutes?)$/i, '$1')],
  ['s for seconds', (t) => t.replace(/^(\d+) (sec|seconds?)$/i, '$1s')],
  ['no space before the unit (20sec)', (t) => t.replace(/^(\d+) (sec|seconds?|min|minutes?)$/i, '$1$2')],
  ['seconds/minutes short or long', (t) => t.replace(/\bseconds?\b/i, 'sec').replace(/\bminutes?\b/i, 'min')],
  ['comma in a number', (t) => t.replace(/\b(\d{1,2})(\d{3})\b/g, '$1,$2')],
  ['"to" for the range dash', (t) => t.replace(/(\d)-(-?\d)/, '$1 to $2')],
  ['dash for "to"', (t) => t.replace(/ to /, ' - ')],
  ['en dash range', (t) => t.replace(/(\d)-(\d)/, '$1–$2')],
  ['minus sign −', (t) => t.replace(/^-/, '−')],
  ['plus sign', (t) => (/^\d+(\.\d+)?$/.test(t) ? `+${t}` : t)],
  ['+/- in front', (t) => (/^\.?\d/.test(t) && Number(t) < 1 && Number(t) > 0 ? `+/-${t}` : t)],
  ['range the other way round (3.17 to -1.27)', (t) => t.replace(/^(-[\d.]+) to ([\d.]+)$/, '$2 to $1').replace(/^([\d.]+) to (-[\d.]+)$/, '$2 to $1')],
  ['unit after (KIAS)', (t) => (/^-?[\d.]+$/.test(t) ? `${t} KIAS` : t)],
  ['percent after', (t) => (/^[\d.]+$/.test(t) ? `${t}%` : t)],
  ['trailing .0', (t) => (/^-?\d+$/.test(t) ? `${t}.0` : t)],
  ['dropped .0', (t) => t.replace(/\.0$/, '')],
  ['maneuvers, singular', (t) => t.replace(/maneuvers/i, 'maneuver').replace(/spins/i, 'spin')],
  ['slash spelled "or"', (t) => t.replace(/(\w)\/(\w)/, '$1 or $2')],
  ['rime ice, light', (t) => t.replace('LIGHT RIME', 'rime')],
];
const WRONG = [
  ['two numbers swapped', swapNums],
  ['ON for OFF', words([/\bOFF\b/i, 'ON'])],
  ['OFF for ON', words([/ - ON\b/, ' - OFF'])],
  ['UP for DOWN or the reverse', (t) => (/\bUP\b/.test(t) ? t.replace(/\bUP\b/, 'DOWN') : t)],
  ['OPEN for CLOSED or the reverse', (t) => (/\bopen\b/i.test(t) ? t.replace(/\bopen\b/i, 'closed') : t.replace(/\bclosed?\b/i, 'open'))],
  ['above for below or the reverse', (t) => (/above/i.test(t) ? t.replace(/above/i, 'below') : t.replace(/below/i, 'above'))],
  ['"and" for "or"', (t) => t.replace(/\bor\b/i, 'and')],
  ['setting left off', (t) => t.replace(/ - .*$/, '')],
  ['control left off', (t) => t.replace(/^.* - /, '')],
  ['ON added to the end', (t) => `${t} ON`],
  ['a number changed', (t) => t.replace(/\d(?=\D*$)/, (d) => String((Number(d) + 1) % 10))],
  ['minus sign left off', (t) => t.replace(/^-/, '')],
  ['minus sign added', (t) => (/^[1-9]\d*(\.\d+)?$/.test(t) ? `-${t}` : t)],
  ['minutes for seconds', (t) => t.replace(/ sec(onds?)?$/i, ' minutes')],
  ['one end of the range only', (t) => t.replace(/^(-?[\d.]+)( to |-)(-?[\d.]+)$/, '$1')],
  ['a word left out', (t) => (t.split(' ').length > 3 ? t.split(' ').filter((_, i) => i !== t.split(' ').length - 1).join(' ') : t)],
];

const all = process.argv.includes('--all');
function run(title, habits, keys, grade, isBad) {
  console.log(`\n== ${title}`);
  for (const [habit, change] of habits) {
    const hits = []; let tried = 0;
    const seen = new Set();
    for (const [craft, k, key] of keys) {
      const typed = change(key);
      if (typed === key || !typed.trim() || seen.has(craft + typed)) continue;
      seen.add(craft + typed); tried += 1;
      const r = grade(craft, k)(typed, key);
      if (isBad(r)) hits.push(`${craft}: "${typed}" for "${key}" -> ${r}`);
    }
    if (!tried) continue;
    const by = {}; hits.forEach((h) => { const c = h.split(':')[0]; by[c] = (by[c] || 0) + 1; });
    console.log(`${hits.length ? 'X ' : '  '} ${habit}: ${hits.length} of ${tried}${hits.length ? ` ${JSON.stringify(by)}` : ''}`);
    hits.slice(0, all ? hits.length : 3).forEach((h) => console.log(`       ${h}`));
  }
}
const ep = () => gradeAnswer;
run('EP steps: reasonable answers refused', [['as printed', (t) => `${t} `], ...RIGHT], EPS, ep, (r) => r !== 'correct');
run('Limits: reasonable answers refused', [['as printed', (t) => `${t} `], ...LRIGHT], LIMITS, limit, (r) => r !== 'correct');
run('EP steps: wrong answers accepted', WRONG, EPS, ep, (r) => r === 'correct');
run('Limits: wrong answers accepted', WRONG, LIMITS, limit, (r) => r === 'correct');
