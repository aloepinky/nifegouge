// The discussion items as plain text, for AI agents and crawlers.
//
// The site is a single-page app: fetching a page's address returns the empty app shell, and
// the words arrive later as JSON. A fetcher that runs no JavaScript sees nothing. So every
// write that mirrors a page or a syllabus as JSON also mirrors it as markdown, and every index
// rebuild writes /llms.txt (the llmstxt.org convention: what the site holds, and where its
// clean text is) and /sitemap.xml. Netlify proxies /md/*, /llms.txt and /sitemap.xml to the
// bucket (public/_redirects), so all of it is read at pinksheetmafia.com.
//
//   md/<school ns>/<slug>.md     one discussion item
//   md/<school ns>/index.md      every page of one school, A to Z
//   md/syllabi/<id>.md           one syllabus: stages, blocks, events, each event's items
//   llms.txt, sitemap.xml
//
// Everything reachable by link goes in, unlisted programs (the TH-73A) included; hidden pages
// and syllabi do not, since the site does not serve them either. Pure: no AWS here.

import { schoolNs } from './namespace.mjs';

export const SITE = 'https://pinksheetmafia.com';

// Where each school's Discussion Items tab is mounted, and the syllabus it opens on. A
// syllabus that is not its school's built-in one lives under /s/<id>.
export const PROGRAMS = {
  Primary: { base: '/primary/discuss', builtIn: 'delta-primary', name: 'TW-4 / TW-5 Primary', aircraft: 'T-6B' },
  NIFE: { base: '/nife/discuss', builtIn: 'nife-flight', name: 'NIFE', aircraft: 'C172' },
  Advanced: { base: '/t44c/discuss', builtIn: 't44c-p8', name: 'Advanced', aircraft: 'T-44C' },
  'T-54A': { base: '/t54a/discuss', builtIn: 't54a-me', name: 'Advanced', aircraft: 'T-54A' },
  'TH-73A': { base: '/th73a/discuss', builtIn: 'th73a-sna', name: 'Advanced', aircraft: 'TH-73A' },
};
const ORDER = ['NIFE', 'Primary', 'Advanced', 'T-54A', 'TH-73A'];

const programOf = (school) => PROGRAMS[school] || null;

export const mdItemKey = (school, slug) => `md/${schoolNs(school)}/${slug}.md`;
export const mdIndexKey = (school) => `md/${schoolNs(school)}/index.md`;
export const mdSyllabusKey = (id) => `md/syllabi/${id}.md`;

export const pageUrl = (school, slug) => {
  const p = programOf(school);
  return p ? `${SITE}${p.base}/${slug}` : null;
};
export const mdUrl = (school, slug) => `${SITE}/${mdItemKey(school, slug)}`;
export function syllabusUrl(school, id) {
  const p = programOf(school);
  if (!p) return null;
  return id === p.builtIn ? `${SITE}${p.base}` : `${SITE}${p.base}/s/${id}`;
}
function eventUrl(school, syllabusId, eventId) {
  const at = syllabusUrl(school, syllabusId);
  return at ? `${at}/e/${eventId}` : null;
}

const humanize = (slug) => String(slug).replace(/-/g, ' ');
const day = (iso) => (iso ? String(iso).slice(0, 10) : '');
const cell = (text) => String(text ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ');
const cites = (refs) => (refs && refs.length ? ` [${refs.join('][')}]` : '');
const NWC = { warning: 'WARNING', caution: 'CAUTION', note: 'NOTE' };

// A See also entry or hatnote target: a slug of the same school, or { href, label }.
function link(entry, school, titleOf) {
  if (!entry) return null;
  if (typeof entry === 'object') {
    if (!entry.href) return null;
    const href = /^https?:/.test(entry.href) ? entry.href : `${SITE}${entry.href}`;
    return `[${entry.label || entry.href}](${href})`;
  }
  return `[${titleOf(entry) || humanize(entry)}](${mdUrl(school, entry)})`;
}

function listLines(items, numbered, depth = 0) {
  const out = [];
  const pad = '   '.repeat(depth);
  let n = 0;
  for (const x of items || []) {
    // A condition NATOPS prints unnumbered ("If fire is confirmed:") takes no number.
    if (x.decision) {
      out.push(`${pad}*${x.text || ''}*${cites(x.refs)}`);
      continue;
    }
    n += 1;
    const mark = numbered ? `${n}.` : '-';
    const text = x.kind ? `**${NWC[x.kind] || x.kind.toUpperCase()}:** ${x.text || ''}` : (x.text || '');
    out.push(`${pad}${mark} ${text}${cites(x.refs)}`);
    if (x.sub && x.sub.length) out.push(...listLines(x.sub, false, depth + 1));
  }
  return out;
}

function figureLines(f, mirrorUrl) {
  const shots = Array.isArray(f.images) && f.images.length ? f.images : [f];
  const out = [];
  for (const im of shots) {
    if (!im.src) continue;
    const src = /^https?:/.test(im.src) ? im.src : `${mirrorUrl}/${String(im.src).replace(/^\//, '')}`;
    out.push(`![${cell(im.alt || '')}](${src})`);
  }
  if (f.caption) out.push(`*${f.caption}*${cites(f.refs)}`);
  return out;
}

function tableLines(t) {
  const out = [];
  if (t.caption) out.push(`**${t.caption}**${cites(t.refs)}`, '');
  const cols = t.cols || [];
  out.push(`| ${cols.map(cell).join(' | ')} |`, `|${cols.map(() => ' --- ').join('|')}|`);
  for (const row of t.rows || []) out.push(`| ${row.map(cell).join(' | ')} |`);
  return out;
}

function blockLines(b, level, ctx) {
  const out = [];
  const unit = b.unit ? ` (${b.unit} only)` : '';
  out.push(`${'#'.repeat(level)} ${b.title}${unit}`, '');
  const main = (b.main || []).map((e) => link(e, ctx.school, ctx.titleOf)).filter(Boolean);
  if (main.length) out.push(`Main page: ${main.join(', ')}`, '');
  const further = (b.further || []).map((e) => link(e, ctx.school, ctx.titleOf)).filter(Boolean);
  if (further.length) out.push(`Further information: ${further.join(', ')}`, '');
  if (b.refs && b.refs.length) out.push(`Source:${cites(b.refs)}`, '');
  for (const f of b.figures || []) out.push(...figureLines(f, ctx.mirrorUrl), '');
  for (const t of b.tables || []) out.push(...tableLines(t), '');
  for (const p of b.paras || []) out.push(`${p.text || ''}${cites(p.refs)}`, '');
  if (b.items && b.items.length) out.push(...listLines(b.items, !!(b.ep || b.numbered)), '');
  for (const sub of b.subsections || []) out.push(...blockLines(sub, level + 1, ctx));
  return out;
}

// One page as markdown. `record` is the mirror's item record (itemRecord in mirror.mjs).
export function itemMarkdown(record, { titleOf = () => null, mirrorUrl = '' } = {}) {
  const item = record.item || {};
  const school = item.school || '';
  const p = programOf(school);
  const ctx = { school, titleOf, mirrorUrl };
  const out = [`# ${item.title || humanize(record.slug)}`, ''];
  const facts = [
    `Program: ${p ? `${p.name}, ${item.aircraft || p.aircraft}` : [school, item.aircraft].filter(Boolean).join(', ')}`,
    pageUrl(school, record.slug) && `Page: ${pageUrl(school, record.slug)}`,
    `Last updated: ${day(record.contentUpdatedAt || record.updatedAt)}`,
  ].filter(Boolean);
  out.push(...facts.map((f) => `${f}  `), '');
  out.push(
    'A community-written study page from pinksheetmafia.com. Each statement cites the publication it comes from (numbers in brackets, listed under References); the publication is the authority.',
    '',
  );

  if (item.stub) {
    out.push('This page has no content yet.', '');
    if (item.sourcingLead) out.push(`Where to start: ${item.sourcingLead}`, '');
  }
  if (item.note) out.push(`> ${item.note}`, '');
  if (item.lede) out.push(item.lede, '');
  if (item.generated) {
    out.push('This page is a list built on the site from the syllabus (the maneuvers discussed so far), not written text. See the event pages in the syllabus files.', '');
  }

  if (item.numbers && item.numbers.length) {
    out.push('## Numbers', '', '| Item | Value |', '| --- | --- |');
    for (const n of item.numbers) out.push(`| ${cell(n.label)} | ${cell(n.value)}${cites(n.refs)} |`);
    out.push('');
  }

  for (const s of item.sections || []) out.push(...blockLines(s, 2, ctx));

  const seeAlso = (item.seeAlso || []).map((e) => link(e, school, titleOf)).filter(Boolean);
  if (seeAlso.length) out.push('## See also', '', ...seeAlso.map((l) => `- ${l}`), '');

  if (item.references && item.references.length) {
    out.push('## References', '');
    for (const r of item.references) {
      out.push(`${r.n}. ${[r.work, r.loc, r.pages, r.date].filter(Boolean).join(', ')}`);
    }
    out.push('');
  }

  if (item.gouge && item.gouge.length) {
    out.push(
      '## Random gouge',
      '',
      'Uncited facts students added from what they were asked or heard in a brief. Not checked against any publication.',
      '',
      ...item.gouge.map((g) => `- ${g.text}`),
      '',
    );
  }
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

// One syllabus: its stages, the blocks of each in flow order, and every event with discussion
// items, each item linked to its page's markdown. Rows with no page are listed as text.
export function syllabusMarkdown(record, { titleOf = () => null } = {}) {
  const doc = record.doc || {};
  const school = record.school || doc.school || '';
  const p = programOf(school);
  const out = [`# ${record.name}${/syllabus$/i.test(record.name) ? '' : ' syllabus'}: discussion items by event`, ''];
  out.push(`Program: ${p ? `${p.name}, ${record.aircraft || p.aircraft}` : school}  `);
  const at = syllabusUrl(school, record.id);
  if (at) out.push(`Page: ${at}  `);
  if (doc.source && (doc.source.title || doc.source.instruction)) {
    out.push(`Syllabus: ${[doc.source.instruction, doc.source.title, doc.source.date].filter(Boolean).join(', ')}  `);
  }
  out.push(`Last updated: ${day(record.updatedAt)}`, '');
  out.push('Each event lists the discussion items the syllabus assigns it, in the syllabus\'s own words. A linked item has a page; its markdown is at the link.', '');

  const events = new Map((doc.events || []).map((e) => [e.id, e]));
  const stages = doc.stages || [];
  const blocks = doc.blocks || [];
  const stageIds = stages.map((s) => s.id);
  const loose = blocks.filter((b) => !stageIds.includes(b.stage));
  const groups = [...stages.map((s) => ({ s, blocks: blocks.filter((b) => b.stage === s.id) })), { s: null, blocks: loose }];

  for (const { s, blocks: inStage } of groups) {
    const shown = inStage
      .map((b) => ({ b, evs: (b.events || []).map((e) => events.get(e.id) || e).filter((e) => (e.items || []).length) }))
      .filter((x) => x.evs.length);
    if (!shown.length) continue;
    out.push(`## ${s ? `${s.label} (${s.id})` : 'Other blocks'}`, '');
    for (const { b, evs } of shown) {
      out.push(`### ${b.id}${b.title ? ` ${b.title}` : ''}`, '');
      for (const note of b.syllabusNotes || []) out.push(`- Syllabus note: ${note}`);
      if (b.ssr) out.push(`- Special syllabus requirement: ${b.ssr}`);
      if ((b.syllabusNotes || []).length || b.ssr) out.push('');
      for (const e of evs) {
        const url = eventUrl(school, record.id, e.id);
        out.push(`#### ${e.id}${e.title ? ` ${e.title}` : ''}`, '');
        if (url) out.push(`Event page: ${url}`, '');
        if (e.ssr) out.push(`Special syllabus requirement: ${e.ssr}`, '');
        for (const note of [].concat(e.syllabusNotes || [])) out.push(`Syllabus note: ${note}`, '');
        for (const row of e.items || []) {
          if (row.slug) {
            const title = titleOf(row.slug);
            const differs = title && title.toLowerCase() !== String(row.label).toLowerCase();
            out.push(`- [${row.label}](${mdUrl(school, row.slug)})${differs ? ` (page: ${title})` : ''}`);
          }
          else if (row.href) out.push(`- [${row.label}](${/^https?:/.test(row.href) ? row.href : SITE + row.href})`);
          else out.push(`- ${row.label}`);
        }
        out.push('');
      }
    }
  }
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

const bySchool = (list) => {
  const map = new Map();
  for (const x of list) {
    if (!programOf(x.school)) continue;
    if (!map.has(x.school)) map.set(x.school, []);
    map.get(x.school).push(x);
  }
  return ORDER.filter((s) => map.has(s)).map((s) => [s, map.get(s)]);
};

// Every page of one school, A to Z. `items` are index entries ({ slug, title, school, stub }).
export function schoolIndexMarkdown(school, items) {
  const p = programOf(school);
  const pages = items.filter((x) => !x.stub).sort((a, b) => a.title.localeCompare(b.title));
  const out = [`# ${p.name} ${p.aircraft} discussion items, A to Z`, ''];
  out.push(`${pages.length} pages. Tab: ${SITE}${p.base}`, '');
  for (const x of pages) out.push(`- [${x.title}](${mdUrl(school, x.slug)})`);
  return `${out.join('\n')}\n`;
}

// llms.txt: what the site is, and where each program's text is. Short on purpose: the page
// lists are in each school's index.md, since 1,400 links in one file is more than many
// fetchers read.
export function llmsTxt(items, syllabi) {
  const out = [
    '# Pink Sheet Mafia',
    '',
    '> pinksheetmafia.com is a free, community-built study site for U.S. Navy and Marine Corps flight students: NIFE (C172), Primary (T-6B) and Advanced (T-44C, T-54A, TH-73A). Its Discussion Items are one page per item the training syllabus tells students to discuss before a flight or simulator event, compiled from the aircraft NATOPS manual, the Flight Training Instructions (FTI), squadron SOPs and other publications, with every statement cited.',
    '',
    'Each page and syllabus below is plain markdown. To answer a question about an event (for example "I2101"), open that program\'s syllabus file, find the event, and follow its item links. The cited publication is the authority; pages are community-edited and the "Random gouge" section of a page is uncited.',
    '',
  ];
  const syl = new Map(bySchool(syllabi));
  for (const [school, list] of bySchool(items)) {
    const p = programOf(school);
    const n = list.filter((x) => !x.stub).length;
    out.push(`## ${p.name}: ${p.aircraft}`, '');
    out.push(`- [All ${n} ${p.aircraft} discussion item pages, A to Z](${SITE}/${mdIndexKey(school)})`);
    for (const s of syl.get(school) || []) {
      const name = /syllabus$/i.test(s.name) ? s.name : `${s.name} syllabus`;
      out.push(`- [${name}, by event](${SITE}/${mdSyllabusKey(s.id)})`);
    }
    out.push('');
  }
  return `${out.join('\n').trim()}\n`;
}

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The pages a person reads, by their own addresses: each school's tab, each syllabus and each
// page that has content.
export function sitemapXml(items, syllabi) {
  const urls = [];
  const add = (loc, lastmod) => urls.push(`  <url><loc>${xml(loc)}</loc>${lastmod ? `<lastmod>${day(lastmod)}</lastmod>` : ''}</url>`);
  for (const s of syllabi) {
    const at = syllabusUrl(s.school, s.id);
    if (at) add(at, s.updatedAt);
  }
  for (const x of items) {
    if (x.stub) continue;
    const at = pageUrl(x.school, x.slug);
    if (at) add(at, x.updatedAt);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
