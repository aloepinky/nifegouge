#!/usr/bin/env node
//
// End-to-end checks of the plain-text copies for AI agents (lambda/discussApi/agentText.mjs and
// the mirror writes that call it), run in process against the fakes in tools/lib/fakeAws.mjs.
//
//   node tools/agent-text-api-test.mjs
//
// Exits non-zero if any check fails.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LAMBDA = path.join(ROOT, 'lambda', 'discussApi');

process.env.DISCUSS_ADMIN_TOKEN = 'test-token';

const load = (file) => import(pathToFileURL(file));
const { FakeDynamo, FakeS3 } = await load(path.join(ROOT, 'tools', 'lib', 'fakeAws.mjs'));
const { setClients } = await load(path.join(LAMBDA, 'clients.mjs'));
const { handler } = await load(path.join(LAMBDA, 'index.mjs'));

const mirrorDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-text-test-'));
setClients({ dynamo: new FakeDynamo(null), s3: new FakeS3(mirrorDir) });

let failures = 0;
function ok(condition, message) {
  console.log(`${condition ? 'PASS' : 'FAIL'} ${message}`);
  if (!condition) failures += 1;
}

const quiet = (fn) => async (...args) => {
  const log = console.log;
  console.log = () => {};
  try { return await fn(...args); } finally { console.log = log; }
};

const op = quiet(async (name, { body, method = 'POST', headers = {} } = {}) => {
  const out = await handler({
    httpMethod: method,
    path: `/discuss/${name}`,
    pathParameters: { proxy: name },
    queryStringParameters: null,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? null : JSON.stringify(body),
  });
  return { status: out.statusCode, ...JSON.parse(out.body || '{}') };
});

const admin = { 'X-Admin-Token': 'test-token' };
const file = (key) => path.join(mirrorDir, ...key.split('/'));
const text = (key) => (fs.existsSync(file(key)) ? fs.readFileSync(file(key), 'utf8') : null);

const stalls = {
  slug: 'full-panel-approach-to-stalls',
  title: 'Full-panel approach-to-stalls',
  aircraft: 'T-44C',
  school: 'Advanced',
  lede: 'Start approaches to stall on assigned altitude and heading at 150 KIAS.',
  numbers: [{ id: 'num-01', label: 'Entry airspeed', value: '150 KIAS', refs: [1] }],
  sections: [
    {
      id: 'dirty-power-on',
      title: 'Dirty, power on',
      refs: [1],
      numbered: true,
      items: [
        { id: 'dn-01', text: 'Power - 400 ft-lbs.' },
        { id: 'dn-02', kind: 'warning', text: 'Solos shall not practice stalls.' },
        { id: 'dn-03', decision: true, text: 'If the horn sounds:' },
        { id: 'dn-04', text: 'Recover.' },
      ],
    },
    {
      id: 'speeds',
      title: 'Speeds',
      unit: 'VT-31',
      tables: [{ id: 'tb-01', caption: 'Stall speeds', cols: ['Flaps', 'KIAS'], rows: [['Up', '89 | idle']], refs: [1] }],
    },
  ],
  seeAlso: ['stalls-and-spin-recovery'],
  references: [{ n: 1, work: 'ME FTI', loc: '§104 — High-Work', pages: 'p. 1-15' }],
  gouge: [{ id: 'gg-01', text: 'IPs like 9 NH.' }],
};
const spins = {
  slug: 'stalls-and-spin-recovery',
  title: 'Stalls and spin recovery',
  aircraft: 'T-44C',
  school: 'Advanced',
  lede: 'Spins are prohibited.',
  references: [],
};
const th73 = { slug: 'hover', title: 'Hover', aircraft: 'TH-73A', school: 'TH-73A', lede: 'Hover.' };

let r = await op('import-items', { body: { items: [stalls, spins, th73] }, headers: admin });
ok(r.status === 200, 'the pages import');

const md = text('md/advanced/full-panel-approach-to-stalls.md');
ok(md && md.startsWith('# Full-panel approach-to-stalls'), 'a page is written as markdown under its school');
ok(md && md.includes('Page: https://pinksheetmafia.com/t44c/discuss/full-panel-approach-to-stalls'), 'it names the page it copies');
ok(md && md.includes('| Entry airspeed | 150 KIAS [1] |'), 'the Numbers box is a table, cited');
ok(md && md.includes('1. Power - 400 ft-lbs.') && md.includes('2. **WARNING:** Solos shall not practice stalls.'), 'numbered steps and NWCs read in order');
ok(md && md.includes('*If the horn sounds:*\n3. Recover.'), 'a NATOPS condition line takes no number');
ok(md && md.includes('## Speeds (VT-31 only)'), 'a squadron section says whose it is');
ok(md && md.includes('| Up | 89 \\| idle |'), 'a table cell keeps a pipe escaped');
ok(md && md.includes('1. ME FTI, §104 — High-Work, p. 1-15'), 'the references are listed');
ok(md && /## Random gouge\n\nUncited/.test(md), 'gouge is included and called uncited');
ok(text('md/th-73a/hover.md') !== null, 'an unlisted program is included');

ok(text('llms.txt')?.includes('https://pinksheetmafia.com/md/advanced/index.md'), 'llms.txt points to each school\'s list');
ok(text('md/advanced/index.md')?.includes('[Stalls and spin recovery](https://pinksheetmafia.com/md/advanced/stalls-and-spin-recovery.md)'), 'a school list links every page');
ok(text('sitemap.xml')?.includes('<loc>https://pinksheetmafia.com/th73a/discuss/hover</loc>'), 'the sitemap lists page addresses');

// A save brings the linked page's title in, read from the mirror's index.
r = await op('save-item', {
  body: { slug: stalls.slug, school: 'Advanced', baseRev: 1, item: { ...stalls, lede: 'Changed.' }, summary: 'Edit' },
});
ok(r.status === 200, 'a page saves');
const saved = text('md/advanced/full-panel-approach-to-stalls.md');
ok(saved?.includes('Changed.'), 'a save rewrites the markdown');
ok(saved?.includes('- [Stalls and spin recovery](https://pinksheetmafia.com/md/advanced/stalls-and-spin-recovery.md)'), 'See also names the page by its title');

const doc = {
  aircraft: 'T-44C',
  school: 'Advanced',
  source: { instruction: 'CNATRAINST 1542.168C', date: '10 Sep 2024' },
  courseLength: { rows: [{ label: 'USN P-8' }, { label: 'USMC C-130' }] },
  postFlows: [
    { id: 'e-6', label: 'E-6', NODES: [], EDGES: [], LEGEND: [], VIEWBOX: '0 0 1 1' },
    { id: 'c', label: 'USMC C-130', NODES: [], EDGES: [], LEGEND: [], VIEWBOX: '0 0 1 1' },
  ],
  stages: [{ id: 'I', label: 'Instrument Training' }],
  blocks: [{ id: 'I21', stage: 'I', title: 'Basic Instruments', briefed: true, events: [{ id: 'I2101' }], syllabusNotes: ['Emphasize control and performance.'] }],
  events: [{
    id: 'I2101',
    title: 'Basic Instruments',
    block: 'I21',
    items: [
      { label: 'full-panel approach-to-stalls', slug: 'full-panel-approach-to-stalls' },
      { label: 'spins', slug: 'stalls-and-spin-recovery' },
      { label: 'something with no page' },
    ],
  }],
};
r = await op('import-syllabus', { body: { id: 't44c-e2d', name: 'T-44C E-2D', doc }, headers: admin });
ok(r.status === 200, 'a syllabus imports');
const syl = text('md/syllabi/t44c-e2d.md');
ok(syl?.includes('#### I2101 Basic Instruments'), 'the syllabus lists its events');
ok(syl?.includes('Event page: https://pinksheetmafia.com/t44c/discuss/s/t44c-e2d/e/I2101'), 'a syllabus that is not the built-in one is addressed under /s/');
ok(syl?.includes('- [spins](https://pinksheetmafia.com/md/advanced/stalls-and-spin-recovery.md) (page: Stalls and spin recovery)'), 'a row worded unlike its page names the page');
ok(syl?.includes('- something with no page'), 'a row with no page is listed as text');
ok(syl?.includes('- Syllabus note: Emphasize control and performance.'), 'block notes are carried');
ok(text('llms.txt')?.includes('Syllabus id `t44c-e2d`: [events](https://pinksheetmafia.com/md/syllabi/t44c-e2d/index.md), [whole syllabus](https://pinksheetmafia.com/md/syllabi/t44c-e2d.md)'), 'llms.txt lists the syllabus');
ok(text('sitemap.xml')?.includes('<loc>https://pinksheetmafia.com/t44c/discuss/s/t44c-e2d</loc>'), 'the sitemap lists the syllabus');

const evMd = text('md/syllabi/t44c-e2d/I2101.md');
ok(evMd?.startsWith('---\nevent: I2101'), 'each event has its own file, with front matter');
ok(evMd?.includes('pipelines: [USN P-8, USMC C-130, E-6]'), 'naming the pipelines, Course Data first, then a community chart not already named');
ok(evMd?.includes('- [spins](https://pinksheetmafia.com/md/advanced/stalls-and-spin-recovery.md) (page: Stalls and spin recovery)'), 'its items are linked inline');
ok(text('md/syllabi/t44c-e2d/index.md')?.includes('[I2101 Basic Instruments](https://pinksheetmafia.com/md/syllabi/t44c-e2d/I2101.md) (3 items)'), 'the syllabus has an event list');
ok(text('md/syllabi/t44c-e2d.md')?.includes('Pipelines: USN P-8, USMC C-130, E-6'), 'the whole syllabus names its pipelines');
ok(text('llms.txt')?.includes('- USMC C-130 (T-44C) → `t44c-e2d`'), 'llms.txt maps each pipeline to its syllabus');
ok(text('llms.txt')?.includes('/md/syllabi/{syllabus}/{EVENT}.md'), 'and states the event file pattern');
ok(text('sitemap.xml')?.includes('<loc>https://pinksheetmafia.com/t44c/discuss/s/t44c-e2d/e/I2101</loc>'), 'the sitemap lists event pages');

r = await op('import-syllabus', { body: { id: 't44c-p8', name: 'T-44C P-8', doc: { ...doc, postFlows: [], courseLength: { rows: [{ label: 'USN P-8' }] } } }, headers: admin });
ok(text('md/syllabi/t44c-p8/I2101.md')?.includes('Note: the T-44C E-2D syllabus also has a I2101, with its own items: https://pinksheetmafia.com/md/syllabi/t44c-e2d/I2101.md'), 'an event code another syllabus shares points to the other');

r = await op('hide-item', { body: { slug: 'hover', school: 'TH-73A', hidden: true }, headers: admin });
ok(r.status === 200 && text('md/th-73a/hover.md') === null, 'a hidden page loses its markdown');
ok(!text('sitemap.xml')?.includes('/th73a/discuss/hover'), 'and leaves the sitemap');

r = await op('hide-syllabus', { body: { id: 't44c-e2d', hidden: true }, headers: admin });
ok(r.status === 200 && text('md/syllabi/t44c-e2d.md') === null, 'a hidden syllabus loses its markdown');
ok(!text('llms.txt')?.includes('t44c-e2d'), 'and leaves llms.txt');

fs.rmSync(mirrorDir, { recursive: true, force: true });
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
