// What a discussion item or event page says, as HTML, for whoever reads the page without
// running the app: search engines that do not render JavaScript, link previews (iMessage,
// Slack, Discord), and AI agents' fetch tools. Pure, so tools/prerender-test.mjs runs it in Node;
// ../prerender.js is the Netlify Edge Function that calls it.
//
// The words come from the same public mirror the app reads. The app replaces #root's contents
// when it mounts, and a reader with JavaScript never sees this copy (index.html hides it).

export const SITE = 'https://pinksheetmafia.com';
export const MIRROR = 'https://pinksheetmafia-discuss.s3.us-east-2.amazonaws.com';
export const SITE_NAME = 'Pink Sheet Mafia';

// Each Discussion Items tab: its school's mirror folder, the syllabus it opens on, and what
// a title calls it.
export const MOUNTS = {
  primary: { ns: 'primary', builtIn: 'delta-primary', aircraft: 'T-6B' },
  nife: { ns: 'nife', builtIn: 'nife-flight', aircraft: 'C172' },
  t44c: { ns: 'advanced', builtIn: 't44c-p8', aircraft: 'T-44C' },
  t54a: { ns: 't-54a', builtIn: 't54a-me', aircraft: 'T-54A' },
  th73a: { ns: 'th-73a', builtIn: 'th73a-sna', aircraft: 'TH-73A' },
};

// Pages under a tab that are not items (paths.js; RESERVED_SLUGS in the lambda's lint.mjs).
const RESERVED = new Set(['e', 'b', 's', 'upload', 'edit']);

// /t44c/discuss/full-panel-approach-to-stalls -> { kind: 'item', mount, slug }
// /t44c/discuss/e/I2101, /t44c/discuss/s/t44c-e2d/e/I2101 -> { kind: 'event', mount, syllabus, event }
export function routeOf(pathname) {
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts.length < 3 || parts[1] !== 'discuss') return null;
  const mount = MOUNTS[parts[0]];
  if (!mount) return null;
  const rest = parts.slice(2);
  if (rest.length === 1 && !RESERVED.has(rest[0]) && /^[a-z0-9-]+$/.test(rest[0])) {
    return { kind: 'item', base: parts[0], mount, slug: rest[0] };
  }
  if (rest.length === 2 && rest[0] === 'e') {
    return { kind: 'event', base: parts[0], mount, syllabus: mount.builtIn, event: rest[1] };
  }
  if (rest.length === 4 && rest[0] === 's' && rest[2] === 'e') {
    return { kind: 'event', base: parts[0], mount, syllabus: rest[1], event: rest[3] };
  }
  return null;
}

export const itemUrl = (route) => `${MIRROR}/items/${route.mount.ns}/${route.slug}.json`;
export const syllabusUrl = (route) => `${MIRROR}/syllabi/${route.syllabus}.json`;

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// `**bold**` is the pages' only inline markup.
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const plain = (s) => String(s ?? '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\s+/g, ' ').trim();
const sup = (refs) => (refs && refs.length ? `<sup>[${refs.join('][')}]</sup>` : '');

// A description of about a search snippet's length, cut at a word.
export function describe(text, max = 160) {
  const t = plain(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20))}…`;
}

const NWC = { warning: 'WARNING', caution: 'CAUTION', note: 'NOTE' };

function list(items, numbered) {
  if (!items || !items.length) return '';
  const lis = items.map((x) => {
    const lead = x.kind ? `<strong>${NWC[x.kind] || esc(x.kind)}:</strong> ` : '';
    const body = x.decision ? `<em>${inline(x.text)}</em>` : `${lead}${inline(x.text)}`;
    return `<li>${body}${sup(x.refs)}${list(x.sub, false)}</li>`;
  }).join('');
  return numbered ? `<ol>${lis}</ol>` : `<ul>${lis}</ul>`;
}

function table(t) {
  const head = (t.cols || []).map((c) => `<th>${esc(c)}</th>`).join('');
  const rows = (t.rows || []).map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('');
  return `<table>${t.caption ? `<caption>${esc(t.caption)}${sup(t.refs)}</caption>` : ''}<thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

function block(b, level, base) {
  const h = `h${level}`;
  const link = (slug) => (typeof slug === 'string' ? `<a href="/${base}/discuss/${esc(slug)}">${esc(slug.replace(/-/g, ' '))}</a>` : '');
  const hat = (label, slugs) => (slugs && slugs.length ? `<p><em>${label}: ${slugs.map(link).filter(Boolean).join(', ')}</em></p>` : '');
  return [
    `<${h}>${esc(b.title)}${b.unit ? ` (${esc(b.unit)} only)` : ''}</${h}>`,
    hat('Main page', b.main),
    hat('Further information', b.further),
    ...(b.figures || []).map((f) => (f.caption ? `<p><em>${esc(f.caption)}</em>${sup(f.refs)}</p>` : '')),
    ...(b.tables || []).map(table),
    ...(b.paras || []).map((p) => `<p>${inline(p.text)}${sup(p.refs)}</p>`),
    list(b.items, !!(b.ep || b.numbered)),
    ...(b.subsections || []).map((s) => block(s, level + 1, base)),
    b.refs && b.refs.length ? `<p><small>Source: ${sup(b.refs)}</small></p>` : '',
  ].join('');
}

// An item record from the mirror -> { title, description, html }.
export function renderItem(record, route) {
  const item = record.item || {};
  const aircraft = item.aircraft || route.mount.aircraft;
  const title = `${item.title || route.slug} (${aircraft}) | ${SITE_NAME}`;
  const description = describe(item.lede || item.note || `${item.title}: ${aircraft} discussion item.`);
  const refs = (item.references || []).map((r) => (
    `<li>${esc([r.work, r.loc, r.pages, r.date].filter(Boolean).join(', '))}</li>`
  )).join('');
  const numbers = (item.numbers || []).length
    ? `<table><caption>Numbers</caption><tbody>${item.numbers.map((n) => (
      `<tr><th>${esc(n.label)}</th><td>${esc(n.value)}${sup(n.refs)}</td></tr>`
    )).join('')}</tbody></table>`
    : '';
  const html = [
    `<article class="psm-prerender">`,
    `<p><a href="/${route.base}/discuss">${esc(aircraft)} discussion items</a></p>`,
    `<h1>${esc(item.title || route.slug)}</h1>`,
    item.note ? `<p><em>${inline(item.note)}</em></p>` : '',
    item.lede ? `<p>${inline(item.lede)}</p>` : '',
    numbers,
    ...(item.sections || []).map((s) => block(s, 2, route.base)),
    refs ? `<h2>References</h2><ol>${refs}</ol>` : '',
    `<p><small>Plain text of this page: <a href="${SITE}/md/${route.mount.ns}/${esc(route.slug)}.md">${SITE}/md/${route.mount.ns}/${esc(route.slug)}.md</a>. Every page and syllabus: <a href="${SITE}/llms.txt">${SITE}/llms.txt</a>.</small></p>`,
    `</article>`,
  ].join('');
  return { title, description, html, markdown: `${SITE}/md/${route.mount.ns}/${route.slug}.md` };
}

// The pipelines a syllabus trains, in its own words (a copy of pipelinesOf in
// lambda/discussApi/agentText.mjs: the edge cannot import the lambda).
export function pipelinesOf(doc) {
  const out = ((doc.courseLength || {}).rows || []).map((r) => r.label).filter(Boolean);
  const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '');
  for (const f of doc.postFlows || []) {
    if (f.label && !out.some((o) => norm(o).includes(norm(f.label)))) out.push(f.label);
  }
  return out;
}

// A syllabus record and one of its events -> { title, description, html }, or null.
export function renderEvent(record, route) {
  const doc = record.doc || {};
  const ev = (doc.events || []).find((e) => e.id === route.event);
  if (!ev) return null;
  const items = ev.items || [];
  const syllabus = record.name || route.syllabus;
  const pipelines = pipelinesOf(doc);
  const aircraft = record.aircraft || doc.aircraft || route.mount.aircraft;
  const title = `${ev.id}${ev.title ? ` ${ev.title}` : ''} discussion items (${syllabus}) | ${SITE_NAME}`;
  const description = describe(`${aircraft} ${ev.id} discussion items: ${items.map((r) => r.label).join(', ')}.${pipelines.length ? ` Pipelines: ${pipelines.join(', ')}.` : ''}`, 300);
  const lis = items.map((r) => {
    if (r.slug) return `<li><a href="/${route.base}/discuss/${esc(r.slug)}">${esc(r.label)}</a></li>`;
    return `<li>${esc(r.label)}</li>`;
  }).join('');
  const html = [
    `<article class="psm-prerender">`,
    `<p><a href="/${route.base}/discuss">${esc(syllabus)} discussion items</a></p>`,
    `<h1>${esc(ev.id)}${ev.title ? ` ${esc(ev.title)}` : ''}</h1>`,
    pipelines.length ? `<p>${esc(aircraft)}, ${esc(syllabus)} syllabus. Pipelines: ${esc(pipelines.join(', '))}.</p>` : '',
    ev.ssr ? `<p>Special syllabus requirement: ${esc(ev.ssr)}</p>` : '',
    `<h2>Discussion items</h2><ul>${lis}</ul>`,
    `<p><small>Plain text of this event: <a href="${SITE}/md/syllabi/${esc(route.syllabus)}/${esc(ev.id)}.md">${SITE}/md/syllabi/${esc(route.syllabus)}/${esc(ev.id)}.md</a>. Every page and syllabus: <a href="${SITE}/llms.txt">${SITE}/llms.txt</a>.</small></p>`,
    `</article>`,
  ].join('');
  return { title, description, html, markdown: `${SITE}/md/syllabi/${route.syllabus}/${ev.id}.md` };
}

// index.html with a page's own title, description, preview tags and content.
export function inject(shell, { title, description, html, url, markdown }) {
  const tags = [
    `<link rel="canonical" href="${esc(url)}" />`,
    markdown ? `<link rel="alternate" type="text/markdown" href="${esc(markdown)}" />` : '',
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${esc(title.replace(` | ${SITE_NAME}`, ''))}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta name="twitter:card" content="summary" />`,
  ].join('\n    ');
  return shell
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(description)}" />`)
    // The shell's own site-wide preview tags give way to the page's.
    .replace(/<meta property="og:(?:title|description|url|type)"[^>]*>\s*/g, '')
    .replace('</head>', `    ${tags}\n  </head>`)
    .replace(/<div id="root">\s*<\/div>/, `<div id="root">${html}</div>`);
}
