#!/usr/bin/env node
//
// Checks netlify/edge-functions/lib/render.js: which addresses it answers, and the page it makes
// from a mirror record, injected into public/index.html.
//
//   node tools/prerender-test.mjs
//
// Exits non-zero if any check fails.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = await import(pathToFileURL(path.join(ROOT, 'netlify', 'edge-functions', 'lib', 'render.js')));
const shell = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');

let failures = 0;
function ok(condition, message) {
  console.log(`${condition ? 'PASS' : 'FAIL'} ${message}`);
  if (!condition) failures += 1;
}

const item = R.routeOf('/t44c/discuss/full-panel-approach-to-stalls');
ok(item?.kind === 'item' && item.slug === 'full-panel-approach-to-stalls' && item.mount.ns === 'advanced', 'an item address is read');
ok(R.itemUrl(item) === `${R.MIRROR}/items/advanced/full-panel-approach-to-stalls.json`, 'and its mirror record found');
ok(R.routeOf('/t54a/discuss/e/I2101')?.syllabus === 't54a-me', 'an event of the built-in syllabus');
ok(R.routeOf('/t44c/discuss/s/t44c-e2d/e/I2101')?.syllabus === 't44c-e2d', 'an event of another syllabus');
for (const p of ['/t44c/discuss', '/t44c/discuss/upload', '/t44c/discuss/b/I21', '/t44c/discuss/x/history', '/t44c/eps-limits/x', '/foo/discuss/x']) {
  ok(R.routeOf(p) === null, `${p} is left alone`);
}

const record = {
  slug: 'full-panel-approach-to-stalls',
  item: {
    title: 'Full-panel approach-to-stalls',
    aircraft: 'T-44C',
    lede: 'Approaches to stalls are practiced in order to **recognize** an approaching stall <quickly>.',
    numbers: [{ id: 'n1', label: 'Entry airspeed', value: '150 KIAS', refs: [1] }],
    sections: [{
      id: 's1',
      title: 'Dirty, power on',
      unit: 'VT-31',
      numbered: true,
      refs: [1],
      items: [{ id: 'a', text: 'Power - 400 ft-lbs.' }, { id: 'b', decision: true, text: 'If the horn sounds:' }, { id: 'c', kind: 'warning', text: 'Recover.' }],
    }],
    references: [{ n: 1, work: 'ME FTI', loc: '§104 — High-Work', pages: 'p. 1-15' }],
  },
};
const page = R.renderItem(record, item);
ok(page.title === 'Full-panel approach-to-stalls (T-44C) | Pink Sheet Mafia', 'the title names the page and aircraft');
ok(page.description.startsWith('Approaches to stalls are practiced in order to recognize'), 'the description is the lede, plain');
ok(page.html.includes('&lt;quickly&gt;') && page.html.includes('<strong>recognize</strong>'), 'text is escaped and bold kept');
ok(page.html.includes('<h2>Dirty, power on (VT-31 only)</h2>') && page.html.includes('<em>If the horn sounds:</em>') && page.html.includes('<strong>WARNING:</strong> Recover.'), 'sections, conditions and NWCs');
ok(page.html.includes('<li>ME FTI, §104 — High-Work, p. 1-15</li>'), 'references');

const out = R.inject(shell, { ...page, url: 'https://pinksheetmafia.com/t44c/discuss/full-panel-approach-to-stalls' });
ok(out.includes('<title>Full-panel approach-to-stalls (T-44C) | Pink Sheet Mafia</title>'), 'the shell takes the title');
ok((out.match(/<title>/g) || []).length === 1, 'once');
ok(out.includes(`<meta name="description" content="${R.esc(page.description)}" />`) && (out.match(/<meta name="description"/g) || []).length === 1, 'and the description, once');
ok((out.match(/og:title/g) || []).length === 1 && out.includes('og:title" content="Full-panel approach-to-stalls (T-44C)"'), 'one og:title, the page\'s');
ok(out.includes('og:image') && out.includes('rel="canonical" href="https://pinksheetmafia.com/t44c/discuss/full-panel-approach-to-stalls"'), 'keeps the image, adds the canonical address');
ok(/<div id="root"><article class="psm-prerender">/.test(out), 'the text goes in #root');
ok(out.includes('<link rel="alternate" type="text/markdown" href="https://pinksheetmafia.com/md/advanced/full-panel-approach-to-stalls.md" />'), 'the head names the markdown copy');
ok(page.html.includes('<a href="https://pinksheetmafia.com/llms.txt">'), 'an item page points to llms.txt');
ok(shell.includes('<a href="https://pinksheetmafia.com/llms.txt">') && shell.includes('rel="alternate" type="text/plain" href="https://pinksheetmafia.com/llms.txt"'), 'the shell points agents to llms.txt');
ok(out.includes('html.js .psm-prerender { display: none; }') && out.includes("classList.add('js')"), 'and is hidden from readers running the app');

const syllabus = {
  name: 'T-44C P-8',
  doc: { courseLength: { rows: [{ label: 'USN P-8' }, { label: 'USMC C-130' }] }, postFlows: [{ label: 'E-6' }, { label: 'USMC C-130' }], events: [{ id: 'I2101', title: 'Basic Instruments', items: [{ label: 'Instrument crosscheck', slug: 'instrument-crosscheck' }, { label: 'no page' }] }] },
};
const ev = R.renderEvent(syllabus, R.routeOf('/t44c/discuss/e/I2101'));
ok(ev.title === 'I2101 Basic Instruments discussion items (T-44C P-8) | Pink Sheet Mafia', 'an event page is titled');
ok(ev.description === 'T-44C I2101 discussion items: Instrument crosscheck, no page. Pipelines: USN P-8, USMC C-130, E-6.', 'and described by its items and pipelines');
ok(ev.html.includes('<a href="/t44c/discuss/instrument-crosscheck">Instrument crosscheck</a>') && ev.html.includes('<li>no page</li>'), 'its items are linked');
ok(ev.html.includes('https://pinksheetmafia.com/md/syllabi/t44c-p8/I2101.md') && ev.html.includes('/llms.txt'), 'an event page points to its own text and llms.txt');
ok(R.renderEvent(syllabus, R.routeOf('/t44c/discuss/e/X9999')) === null, 'an unknown event is passed through');

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
