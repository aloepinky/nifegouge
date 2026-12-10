import { gzipSync, gunzipSync } from 'node:zlib';
import { PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getS3, presignPut, CONFIG } from './clients.mjs';
import { itemId, splitItemId, isNamespaced } from './namespace.mjs';
import {
  listItemMetas, listSyllabi, newestSyllabus, listJetLogMetas, newestJetLog, listBriefMetas,
  newestBrief,
} from './store.mjs';
import {
  itemMarkdown, syllabusMarkdown, schoolIndexMarkdown, llmsTxt, sitemapXml, eventMarkdown,
  eventIndexMarkdown, aboutOf, mdItemKey, mdIndexKey, mdSyllabusKey, mdEventKey, mdEventIndexKey,
  aboutKey, PROGRAMS,
} from './agentText.mjs';

// The read path. Every write mirrors the newest version of what it touched to the public
// bucket as pre-gzipped JSON, and the site reads only from here — no Lambda in the way of a
// page load. `Cache-Control: no-cache` means a browser revalidates with its ETag on every
// load, so an edit is visible on the next navigation while an unchanged page costs a 304.
//
//   items/index.json      { generatedAt, items: [{ slug, title, rev, updatedAt, aircraft, school,
//                           maneuver?, stub?, generated? }] }
//   items/<slug>.json     { slug, rev, updatedAt, contentUpdatedAt, author, summary, item }
//   syllabi/index.json    { generatedAt, syllabi: [{ id, name, rev, updatedAt, aircraft, school }] }
//   syllabi/<id>.json     { id, name, rev, updatedAt, aircraft, school, doc }
//   jetlogs/index.json    { generatedAt, logs: [{ id, name, group, folder, mode, rev, updatedAt }] }
//   jetlogs/<id>.json     { id, rev, updatedAt, author, summary, log }
//   briefs/index.json     { generatedAt, briefs: [{ id, title, short, aircraft, school, unit?, order, rev, updatedAt }] }
//   briefs/<id>.json      { id, rev, updatedAt, author, summary, brief }
//   figures/<slug>/<stamp>-<name>.webp
//   md/..., llms.txt, sitemap.xml    the same pages as plain text, for agents (agentText.mjs)
//
// The jet log index carries what the list on the jet log page draws — a name, where it is
// filed and its mode — and not the document, which is fetched when a log is applied. At the
// corpus's size that is 3 KB against 58 KB, and the gap widens with every syllabus added.

export async function putJson(key, value) {
  await getS3().send(new PutObjectCommand({
    Bucket: CONFIG.bucket,
    Key: key,
    Body: gzipSync(Buffer.from(JSON.stringify(value))),
    ContentType: 'application/json',
    ContentEncoding: 'gzip',
    CacheControl: 'no-cache',
  }));
}

// A mirrored JSON file read back, or null if there is none.
export async function getJson(key) {
  try {
    const out = await getS3().send(new GetObjectCommand({ Bucket: CONFIG.bucket, Key: key }));
    const bytes = Buffer.from(await out.Body.transformToByteArray());
    return JSON.parse((bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString('utf8'));
  } catch (error) {
    if (error.name === 'NoSuchKey' || error.name === 'NotFound') return null;
    throw error;
  }
}

// Plain text, uncompressed: a crawler that sends no Accept-Encoding still reads it.
export async function putText(key, body, type) {
  await getS3().send(new PutObjectCommand({
    Bucket: CONFIG.bucket,
    Key: key,
    Body: Buffer.from(body, 'utf8'),
    ContentType: `${type}; charset=utf-8`,
    CacheControl: 'no-cache',
  }));
}

export async function deleteKey(key) {
  try {
    await getS3().send(new DeleteObjectCommand({ Bucket: CONFIG.bucket, Key: key }));
  } catch (error) {
    if (error.name !== 'NoSuchKey' && error.name !== 'NotFound') throw error;
  }
}

export const itemKey = (slug) => `items/${slug}.json`;
export const syllabusKey = (id) => `syllabi/${id}.json`;
export const jetLogKey = (id) => `jetlogs/${id}.json`;
export const briefKey = (id) => `briefs/${id}.json`;

// `meta.slug` is the stored key, which carries the school. What the record and the index print
// is the bare slug, because that is what the document carries and what a URL shows; the school
// rides beside it in the flags, which is all a reader needs to compose the key again.
export function itemRecord(meta, row) {
  return {
    slug: splitItemId(meta.slug).slug,
    rev: row.rev,
    updatedAt: row.createdAt,
    // The page's "Last updated": the newest revision that changed more than its gouge.
    contentUpdatedAt: row.contentAt || row.createdAt,
    author: row.author || '',
    summary: row.summary || '',
    item: JSON.parse(row.docJson),
  };
}

export function syllabusRecord(row) {
  const doc = JSON.parse(row.docJson);
  return {
    id: row.syllabusId,
    name: row.name,
    rev: row.rev,
    updatedAt: row.createdAt,
    aircraft: row.aircraft || doc.aircraft || '',
    school: row.school || doc.school || '',
    doc,
  };
}

// A syllabus as the list and the index show it.
export function syllabusEntry(row) {
  return {
    id: row.syllabusId,
    name: row.name,
    rev: row.rev,
    updatedAt: row.createdAt,
    aircraft: row.aircraft || '',
    school: row.school || '',
  };
}

export function indexEntry(meta) {
  return {
    slug: splitItemId(meta.slug).slug,
    title: meta.title,
    rev: meta.latestRev,
    updatedAt: meta.updatedAt,
    ...(meta.flags || {}),
  };
}

// `titles` (slug -> title, this school's) names the pages a page links to; without it the
// markdown names them by their slug.
export async function mirrorItem(meta, row, titles) {
  const record = itemRecord(meta, row);
  await putJson(itemKey(meta.slug), record);
  // A legacy key (from before schools were part of a page's identity) is the twin of a
  // namespaced page; its text would overwrite the live page's, so it has none.
  if (!isNamespaced(meta.slug)) return;
  const school = record.item.school || (meta.flags || {}).school;
  if (!titles) titles = titlesOf(await pageTitles(), school);
  await putText(
    mdItemKey(school, record.slug),
    itemMarkdown(record, { titleOf: (slug) => titles?.get(slug) || null, mirrorUrl: CONFIG.mirrorUrl }),
    'text/markdown',
  );
}

// Taking a page off the mirror takes its text with it.
export async function unmirrorItem(meta) {
  await deleteKey(itemKey(meta.slug));
  const { ns, slug } = splitItemId(meta.slug);
  if (ns) await deleteKey(`md/${ns}/${slug}.md`);
}

export async function mirrorSyllabus(row, titles) {
  const record = syllabusRecord(row);
  if (!titles) titles = await pageTitles();
  const titleOf = (slug) => titles?.get(`${record.school}|${slug}`) || null;
  await putJson(syllabusKey(row.syllabusId), record);
  await putText(mdSyllabusKey(record.id), syllabusMarkdown(record, { titleOf }), 'text/markdown');
  const about = aboutOf(record);
  await putJson(aboutKey(record.id), about);
  // The same school's other syllabi, so an event code two of them share says so.
  const siblings = [about];
  for (const s of (await getJson('syllabi/index.json'))?.syllabi || []) {
    if (s.id === record.id || s.school !== record.school) continue;
    const a = await getJson(aboutKey(s.id));
    if (a) siblings.push(a);
  }
  await putText(mdEventIndexKey(record.id), eventIndexMarkdown(record), 'text/markdown');
  // A few hundred small files: written twenty at a time to stay inside the function's timeout.
  const events = record.doc.events || [];
  for (let i = 0; i < events.length; i += 20) {
    await Promise.all(events.slice(i, i + 20).map((e) => putText(
      mdEventKey(record.id, e.id),
      eventMarkdown(record, e, { titleOf, siblings }),
      'text/markdown',
    )));
  }
}

// The event files stay (nothing lists the bucket); nothing links them once the syllabus is gone.
export async function unmirrorSyllabus(id) {
  await deleteKey(syllabusKey(id));
  await deleteKey(mdSyllabusKey(id));
  await deleteKey(aboutKey(id));
  await deleteKey(mdEventIndexKey(id));
}

// The visible pages, each once (see rebuildItemsIndex), as index entries.
async function visibleItems() {
  const all = (await listItemMetas()).filter((m) => !m.hidden);
  const taken = new Set(all.filter((m) => isNamespaced(m.slug)).map((m) => m.slug));
  return all.filter((m) => (
    isNamespaced(m.slug) || !taken.has(itemId((m.flags || {}).school, m.slug))
  ));
}

// slug -> title for every visible page, keyed `${school}|${slug}`, read from the mirror's
// index (a GET, not a table scan).
export async function pageTitles() {
  const out = new Map();
  for (const e of (await getJson('items/index.json'))?.items || []) out.set(`${e.school}|${e.slug}`, e.title);
  return out;
}
export const titlesOf = (all, school) => new Map(
  [...all].filter(([k]) => k.startsWith(`${school}|`)).map(([k, v]) => [k.slice(school.length + 1), v]),
);

// llms.txt, sitemap.xml and each school's A-to-Z list, from the two indexes. Each rebuild
// passes the list it just wrote and the other is read back from the mirror: scanning the
// syllabus table on every page save would read every revision of every chart.
export async function rebuildAgentIndex({ items, syllabi } = {}) {
  items = items || (await getJson('items/index.json'))?.items || [];
  syllabi = syllabi || (await getJson('syllabi/index.json'))?.syllabi || [];
  const abouts = [];
  for (const s of syllabi) {
    const a = await getJson(aboutKey(s.id));
    if (a) abouts.push(a);
  }
  await putText('llms.txt', llmsTxt(items, syllabi, abouts), 'text/plain');
  await putText('sitemap.xml', sitemapXml(items, syllabi, abouts), 'application/xml');
  for (const school of Object.keys(PROGRAMS)) {
    const mine = items.filter((x) => x.school === school);
    if (mine.length) await putText(mdIndexKey(school), schoolIndexMarkdown(school, mine), 'text/markdown');
  }
}

export async function rebuildItemsIndex() {
  // Through the migration a page exists at both its namespaced key and the bare one it had
  // before schools were part of the identity. The namespaced row is the page; its legacy twin
  // is dropped so the index does not list the same page twice (visibleItems).
  const metas = await visibleItems();
  await putJson('items/index.json', {
    generatedAt: new Date().toISOString(),
    items: metas.map(indexEntry),
  });
  await rebuildAgentIndex({ items: metas.map(indexEntry) });
  return metas.length;
}

export async function rebuildSyllabiIndex() {
  const rows = (await listSyllabi()).filter((r) => !r.hidden);
  await putJson('syllabi/index.json', {
    generatedAt: new Date().toISOString(),
    syllabi: rows.map(syllabusEntry),
  });
  await rebuildAgentIndex({ syllabi: rows.map(syllabusEntry) });
  return rows.length;
}

export function jetLogRecord(meta, row) {
  return {
    id: meta.logId,
    rev: row.rev,
    updatedAt: row.createdAt,
    author: row.author || '',
    summary: row.summary || '',
    log: JSON.parse(row.docJson),
  };
}

export function jetLogEntry(meta) {
  return {
    id: meta.logId,
    name: meta.title,
    rev: meta.latestRev,
    updatedAt: meta.updatedAt,
    ...(meta.flags || {}),
  };
}

export async function mirrorJetLog(meta, row) {
  await putJson(jetLogKey(meta.logId), jetLogRecord(meta, row));
}

export async function rebuildJetLogsIndex() {
  const metas = (await listJetLogMetas()).filter((m) => !m.hidden);
  await putJson('jetlogs/index.json', {
    generatedAt: new Date().toISOString(),
    logs: metas.map(jetLogEntry),
  });
  return metas.length;
}

export async function remirrorJetLogs() {
  const metas = (await listJetLogMetas()).filter((m) => !m.hidden);
  for (const m of metas) {
    const found = await newestJetLog(m.logId);
    if (found) await mirrorJetLog(found.meta, found.row);
  }
  return metas.length;
}

export function briefRecord(meta, row) {
  return {
    id: meta.briefId,
    rev: row.rev,
    updatedAt: row.createdAt,
    author: row.author || '',
    summary: row.summary || '',
    brief: JSON.parse(row.docJson),
  };
}

export function briefEntry(meta) {
  return {
    id: meta.briefId,
    title: meta.title,
    rev: meta.latestRev,
    updatedAt: meta.updatedAt,
    ...(meta.flags || {}),
  };
}

export async function mirrorBrief(meta, row) {
  await putJson(briefKey(meta.briefId), briefRecord(meta, row));
}

// In button order: the order the guide printed them in, then by title.
//
// A brief last saved before the index carried its wing has none in its flags; its newest
// document says which, so the index reads it from there until the brief is next saved.
export async function rebuildBriefsIndex() {
  const entries = [];
  for (const meta of (await listBriefMetas()).filter((m) => !m.hidden)) {
    const entry = briefEntry(meta);
    if (!entry.unit) {
      const found = await newestBrief(meta.briefId);
      const unit = found && JSON.parse(found.row.docJson).source?.unit;
      if (unit) entry.unit = unit;
    }
    entries.push(entry);
  }
  entries.sort((a, b) => ((a.order ?? 999) - (b.order ?? 999)) || a.title.localeCompare(b.title));
  await putJson('briefs/index.json', { generatedAt: new Date().toISOString(), briefs: entries });
  return entries.length;
}

export async function remirrorBriefs() {
  const metas = (await listBriefMetas()).filter((m) => !m.hidden);
  for (const m of metas) {
    const found = await newestBrief(m.briefId);
    if (found) await mirrorBrief(found.meta, found.row);
  }
  return metas.length;
}

// Re-mirror every visible syllabus document. This is how syllabi published before the mirror
// existed first reach it.
export async function remirrorSyllabi() {
  const rows = (await listSyllabi()).filter((r) => !r.hidden);
  const titles = await pageTitles();
  for (const r of rows) {
    const newest = await newestSyllabus(r.syllabusId);
    if (newest && !newest.hidden) await mirrorSyllabus(newest, titles);
  }
  return rows.length;
}

// A presigned PUT for one figure. The key carries a timestamp so a replaced image never
// collides with a cached one. Only the content type is part of the signature, so the browser
// sends exactly `Content-Type: image/webp` and nothing else special.
export async function presignFigure(slug, name) {
  const key = `figures/${slug}/${Date.now().toString(36)}-${name}.webp`;
  const command = new PutObjectCommand({
    Bucket: CONFIG.bucket,
    Key: key,
    ContentType: 'image/webp',
  });
  const uploadUrl = await presignPut(command, 300);
  return { key, uploadUrl, publicUrl: `${CONFIG.mirrorUrl}/${key}` };
}
