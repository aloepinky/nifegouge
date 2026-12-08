import { useEffect, useRef, useState } from 'react';
import { gradeLimit } from '../../utils/answerUtils';
import arrowMove from './arrowKeys';
import { moreToType, TYPING_MS } from './useSingleMode';

// The behaviour every school's limits table shares: Random mode, live checking, Next Answer,
// All Answers, Reset, and the game hand-off. What the table *looks* like stays bespoke to its
// school's exam sheet — see CLAUDE.md — so this holds no markup at all.
//
//   answers   { fieldKey: 'the answer' }, one entry per blank on the sheet
//   groups    blanks that are asked together in Random mode, as arrays of field keys: the two
//             ends of a range, the cells of one row of an engine grid. A key in no group is
//             asked on its own. Order inside a group is kept; the groups themselves shuffle.
//
// Random mode walks the open blanks one group at a time, each turning green and moving on the
// moment it is right. A game runs Random mode and ends when the last blank is right.
//
// Single Mode (useSingleMode.js) runs on the same answers: `onChange` with `live` marks a blank
// green the moment it is right and returns the marks as they then stand, and `fill` puts in the
// answers to the blanks it is given.

function focusHint() {
  setTimeout(() => {
    const el = document.querySelector('.correct-answer-hint-input');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
      if (el.select) el.select();
    }
  }, 100);
}

// The open blanks in a shuffled order, with each group's members kept adjacent and in the
// order they were written. A group whose members are all answered already drops out.
function shuffledGroups(open, groups) {
  const owner = new Map();
  groups.forEach((g, i) => g.forEach((k) => owner.set(k, i)));
  const buckets = [];
  const at = new Map();
  for (const k of open) {
    const key = owner.has(k) ? `g${owner.get(k)}` : `k${k}`;
    if (!at.has(key)) { at.set(key, buckets.length); buckets.push([]); }
    buckets[at.get(key)].push(k);
  }
  for (let i = buckets.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [buckets[i], buckets[j]] = [buckets[j], buckets[i]];
  }
  return buckets.flat();
}

export default function useLimitsDrill(answers, groups = [], { isGameActive = false, onGameComplete } = {}) {
  const KEYS = Object.keys(answers);
  const [data, setData] = useState({});
  const [results, setResults] = useState({});
  const [queue, setQueue] = useState(null); // the Random-mode order, or null when off
  const [at, setAt] = useState(0);
  const locked = useRef(null);
  // The move on to the next blank, waiting to happen.
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const moveOn = (ms) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(advance, ms);
  };
  // The game ends once. Enter on the last blank checks the whole sheet, and the move on that the
  // same answer scheduled would end it a second time, 300 ms later, over the first result.
  const done = useRef(false);

  const complete = () => {
    if (!isGameActive || done.current) return;
    done.current = true;
    onGameComplete?.();
  };

  const current = queue ? queue[at] : null;

  const stopRandom = () => {
    clearTimeout(timer.current);
    locked.current = null;
    setQueue(null);
    setAt(0);
  };

  const startRandom = () => {
    const open = KEYS.filter((k) => results[k] !== 'correct');
    if (!open.length) return;
    done.current = false;
    setQueue(shuffledGroups(open, groups));
    setAt(0);
    focusHint();
  };

  useEffect(() => {
    if (isGameActive) startRandom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGameActive]);

  const advance = () => {
    locked.current = null;
    if (at + 1 >= queue.length) {
      stopRandom();
      complete();
      return;
    }
    setAt(at + 1);
    focusHint();
  };

  // A blank that has turned green in Random mode stays shut for the rest of the run. The 300 ms
  // lock below covers the moment it turns green; this covers the moment after, when the queue
  // has moved on but the focus has not yet, and a fast typist's next figures were landing in
  // the box they had just got right. The blank being asked is the exception until it locks: one
  // that is right but may have more to come (`moreToType`) can still be typed in.
  const onChange = (field, value, live = false) => {
    if (locked.current === field) return null;
    if (queue && field !== current && results[field] === 'correct') return null;
    if (field === current) clearTimeout(timer.current);
    setData((d) => ({ ...d, [field]: value }));
    if (live && gradeLimit(value, answers[field]) === 'correct') {
      const out = { ...results, [field]: 'correct' };
      setResults(out);
      return out;
    }
    if (field === current && gradeLimit(value, answers[field]) === 'correct') {
      const more = moreToType(value, answers[field]);
      if (!more) locked.current = field;
      setResults((r) => ({ ...r, [field]: 'correct' }));
      moveOn(more ? TYPING_MS : 300);
      return null;
    }
    setResults((r) => ({ ...r, [field]: '' }));
    return null;
  };

  const check = () => {
    const out = {};
    for (const k of KEYS) out[k] = gradeLimit(data[k], answers[k]);
    setResults(out);
    if (KEYS.every((k) => out[k] === 'correct')) complete();
    return out;
  };

  const fill = (fields) => {
    const out = { ...results };
    fields.forEach((k) => { out[k] = 'correct'; });
    setData((d) => ({ ...d, ...Object.fromEntries(fields.map((k) => [k, answers[k]])) }));
    setResults(out);
    return out;
  };

  const next = () => {
    const field = current || KEYS.find((k) => results[k] !== 'correct');
    if (!field) return;
    setData((d) => ({ ...d, [field]: answers[field] }));
    setResults((r) => ({ ...r, [field]: 'correct' }));
    if (current) { locked.current = field; moveOn(300); }
  };

  const all = () => {
    setData({ ...answers });
    setResults(Object.fromEntries(KEYS.map((k) => [k, 'correct'])));
    stopRandom();
  };

  const reset = () => {
    setData({});
    setResults({});
    stopRandom();
    done.current = false;
  };

  const inputClass = (field) => {
    if (field === current) return 'correct-answer-hint-input';
    if (results[field] === 'correct') return 'correct-answer';
    if (results[field] === 'incorrect') return 'incorrect-answer';
    return '';
  };

  // Enter in any answer box checks, on every EPs and limits page; the arrow keys walk the blanks
  // (arrowKeys.js).
  const onKeyDown = (e) => {
    if (arrowMove(e)) return;
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') check();
  };

  return {
    answers,
    value: (field) => data[field] || '',
    results,
    onChange,
    fill,
    stopRandom,
    inputClass,
    queue,
    at,
    check,
    next,
    all,
    reset,
    toggleRandom: () => (queue ? stopRandom() : startRandom()),
    onKeyDown,
  };
}
