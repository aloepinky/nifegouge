# CLAUDE.md

Guidance for Claude Code in this repository. It is written for any agent working here: the
maintainer's, or one a contributor has set up by following `README.md`. The maintainer also keeps a
`CLAUDE.local.md` (gitignored) with deployment and AWS notes; if you have one, it applies too.

## Working for a contributor

Most people who contribute are naval aviators with no coding background, driving you in plain
language. Work accordingly:

- **Explain in their terms.** Say what changed on the page, not which component. Show them the change
  running at `http://localhost:3000` before calling it done, and tell them exactly where to click.
- **Work on a branch in their fork and finish with a pull request** against
  `aloepinky/nifegouge` `main`. Write the PR description in plain language: what was wrong, what it
  says now, and the publication, section and page that says so. Never push to this repository's
  `main`: a push there deploys the live site and the server.
- **Community content is not in this repository.** Discussion item pages, briefs, shared jet logs,
  NIFE questions, docs and links, and the words on the course rules page live on the server (see
  below). If the contributor wants to change
  one of those, tell them to click `[edit]` (or the equivalent) on pinksheetmafia.com instead; do not
  edit it through code.
- **A local copy reads and writes the live server.** `npm start` shows real content, and publishing
  anything from it publishes to the live site. Don't publish, vote or submit from a local copy unless
  the contributor means to change the live site.
- **Never run the admin tools or anything against production.** Scripts that take `X-Admin-Token` or
  AWS credentials are for the maintainer; a contributor won't have either, and shouldn't be asked for
  them.
- **The reference publications are not in the repository.** `_reference-docs/` is gitignored, so
  where a rule below points into it, you won't have it. Every factual change still needs a source:
  ask the contributor for the publication, section and page (a photo or PDF of the page is ideal),
  and read it before writing anything. If they can't supply one, don't make the change; say so in
  the PR instead.
- **Nothing marked CUI, FOUO or classified goes in**, in code, a commit, an image or a PR. If a
  contributor offers such a page as a source, decline it and explain why.

## Commands

```bash
npm start        # Dev server at http://localhost:3000
npm run build    # Production build → /build
npm test         # Tests (interactive watch mode)
```

On Windows PowerShell, set env vars first (`$env:PORT=3100; npm start`), never `VAR=x cmd`.

## What this is

**pinksheetmafia.com** — a free, community-built naval aviation training tool, deployed on Netlify
(`public/_redirects` is the SPA fallback). Programs: **NIFE** (C172, `/nife/*`), **TW4 Primary**
(T-6B, `/primary/*`), **Advanced** (T-44C, `/t44c/*`). Primary was `/tw4` until 2026-10-02; `/tw4/*` redirects, and a
stored link is read through `currentPath()` (programs.js), so old `href` rows on the server still
resolve. The program's `id` is still `tw4` (it keys stored data). Programs and their tabs are listed in
`src/components/programs.js` (`PROGRAMS`, `PROGRAM_TABS`), which `TopNav.js` reads.

**T-54A (`/t54a/*`, "Advanced - T-54A")** has been listed since 2026-10-03 (it was `unlisted`,
live by link only, while it was tested). Its images
live in `src/components/T54A/images/` (imported, not `public/`) and its limits sheet reuses the
`.t44c-*` classes; its leaderboard is `T-54A`.

**TH-73A (`/th73a/*`, "Advanced - TH-73A", school `TH-73A`)** is `unlisted` since 2026-10-15:
served by link, hidden from the program menu, the landing page and the other About pages. Four
tabs, About, EPs/Limits, Discussion Items (494 pages and three syllabi, published 2026-10-17 for
outside review while the program stays unlisted) and Briefs. There is no TH-73A exam sheet, so
its EPs are the 37 NATOPS Ch. 12 procedures with asterisked (memory) steps, memory steps only,
and its limits sheet is the site's own selection from NATOPS Ch. 4 (`TH73A/th73aData.js` says
which; the page says so too). Same layout as the T-54A: images in `src/components/TH73A/images/`,
`.t44c-*` sheet classes, leaderboard `TH-73A`. The poster is Leonardo's training-academy sheet,
cut by `tools/crop-posters.py`.

## Architecture

- **Routing** (`App.js`): paths namespaced by program. Pages with tabs take a `:tab` param and
  navigate with `useNavigate`, not local state. Every page but the landing page is `React.lazy`;
  import new pages the same way. `discuss/warm.js` warms the Discuss mirror from the entry bundle and
  must repeat its syllabus ids/route prefixes rather than import them.
- **Draft tabs**: a flag like `discuss: 'draft'` must be read through `shown()`, never for truth
  (`'draft'` is truthy). Drafts are hidden from nav/About and guarded by `DRAFT` in `App.js`.
- **Big inline data files** (edit directly): `EPDivsData.js`, `QuadfoldData.js`,
  `CourseRulesFeatures.js`, `*ModalData.js`. `QuadfoldData.js.bak` is a backup — don't delete or import.
- **Runtime CSVs**: `public/TTC.csv`, `Cruise.csv`, `Airport Info.csv`, fetched in `TW4JetLog.js`
  and `Nav/JetLog.js`. `TW4JetLog.js` addresses cells as `r{row}c{col}`; alternate rows use `r200+`.
- **Sub-nav tabs**: `Nav.js` (Problem Generator / Jet Log), `Systems.js` (`TABS` config),
  EPs/Limits pages via `EPsLimitsShell.js`.
- **Styling**: all global classes in `src/style.css` (no CSS modules). The only inline-style
  exception is `src/components/systems/**` (computed from `THEME`). Primary colors `#01202C` and
  `#003B4F`, teal accents. No "AI vibes": no neon, no triple coloring (bg/border/text in one
  color family).
- **Light and dark themes** (since 2026-10-21): every colour is a token from the `:root` block at
  the top of `style.css`, redefined under `html[data-theme="dark"]`. The attribute is set before
  first paint by a script in `public/index.html` (saved choice in localStorage `psm-theme`, else
  the device setting) and flipped by the footer's toggle (`components/theme.js`). New CSS and
  inline styles use the plain role names (`--surface`, `--ink`, `--ink-accent`, `--line`,
  `--btn`, `--band`, `--wash`, `--ok-bg`…), never a raw grey or white; hex-suffixed names
  (`--surface-f2f6f8`) are shades the file already had, kept exact in light. Saturated status
  colours, dark pills and scrims stay literal. The nav, sub-nav and footer are brand navy in
  both modes. The systems diagrams follow the theme through their own `--sys-*` tokens at the
  end of each block (see Systems diagrams); the course rules map inverts its OpenStreetMap
  tiles under dark (a filter on `.leaflet-tile-pane`, the KML overlay pane untouched) and
  Leaflet's white chrome takes the site's surfaces; the landing page has its own dark palette.
- **Filesystem is case-insensitive NTFS.** Never create a file whose name differs from an existing
  one only by case — it overwrites it and breaks the Linux build.
- `leftovers.js` is a gitignored scratch file.

## Systems diagrams

Six systems (`hyds`, `prop`, `oil`, `elec`, `obogs`, `fuel`) in `src/components/systems/<system>/`:
`T6B*Diagram.js` (SVG, keyframes, sim state, interactivity) + `*ModalData.js` (**pure data, no
JSX**: text, EPs, EICAS, per-component `*_INFO`). Adding a system: the directory pair + one `TABS`
row in `Systems.js`.

Shared, at `systems/` root:
- `DiagramShell.js` — all chrome (background, card, briefing-tab grid, sim-fault grid, attribution,
  `BriefingModal`); owns `briefingTab`. A diagram passes `briefing`, `sims`, `keyframes` and its
  schematic as `children` (optionally a function receiving `{ openBriefing }`). Injects
  `HOT_STYLES` and `SIGNAL_KEYFRAMES`.
- `BriefingModal.js`, `InfoModal.js` — memoized; keep `onClose` stable.
- `Hot.js` (`<Hot>`, `<HotRing>`), `Notation.js` (`T`, `<Lbl>`, `<Ldr>`, `<El>`, `<Mech>`),
  `diagramTheme.js` (`THEME`, `DIAGRAM_FONT`, `WIRE_KEYFRAMES`). Fluid-line styles stay local.

**Ethos** — a quick-reference study tool that comes alive, not a simulator:
1. Follow the NATOPS figure's geometry; simplify by removing, never rearranging.
2. Cut anything that doesn't answer "what does this do, what breaks it, what do I see". No page
   furniture (pause buttons, sliders, on-canvas instructions).
3. Interactivity is the lesson: controls change the schematic; sim faults show indication and
   source. Compressed timings display the true published value counting down.
4. Every part has a `<Hot>` target; it opens a modal only if its `*_INFO` has `items` (else
   `{ title }` only). No padded modals, no orphan records/targets (except a part drawn several
   times, commented). Where the figure numbers parts, so does the diagram (oil). Descriptions from
   T6BDriver decks; NATOPS is the authority; EP steps from TO 1T-6B-1CL-1.
5. Voice: short, plain, lead with the number. Placards in caps as on the aircraft; modal prose in
   sentence case. Never round a figure. EP entries are checklist steps only. **EICAS entries are
   minimal**: `label` is the exact message (no severity — `color` has it); `cause` is one sentence;
   `response` names the EP and stops.

**Styling**: both themes. `const C = { ...THEME, ...LOCAL }`. `THEME` and a diagram's neutral
`LOCAL` fills are `var(--sys-*)` strings (tokens at the end of each block in `style.css`, light
values the colours the diagrams were drawn with), so a value cannot take an alpha suffix
(`${C.text}22`); a translucent shade is its own token (`rule`). Fluid lines, bus colours,
hardware placards, instrument faces and the energized-wire yellow stay literal. The teal is
`accent` as a fill and `accentInk` as text, a stroke or a border. Red/amber/green only for
warning/caution/advisory (except hardware placarded that color, e.g. OBOGS levers). Flow-line `d`
is authored in flow direction. A line is colored only when its fluid is in it, and only segments
with real flow animate. Animate a valve only when something on the diagram commands it. Unknown
connections are plain `sense` lines, not wires. Each EICAS message gets its own wire entering level
with it. Dark fills only for instrument faces (gauges, screens). One flow idiom: saturated conductor
+ white dashes. Every electrical wire is `El`, elec and prop included (`dim` pales secondary
power); only elec draws a dead wire solid, for clarity on a page of wires. Static chrome built at module scope. `sims` entries carry
`col`/`row`. Legend only when >2–3 line functions (`fuel`, `elec`).

## Discussion Items

Community-edited pages distilling JPPT **Discuss Items** into what a student says at the brief table.
Code in `src/components/discuss/` (route shell `Discuss.js`, `ItemPage.js`, `EventHub.js`,
`BlockPage.js`, `CourseFlow.js`, `StageNav.js`, `SearchBox.js`, `GENERATED.js`,
`SyllabusContext.js`, `edit/`, `jppt/` parser, `upload/`), backend `lambda/discussApi/`.

### Server

- **Content lives on the server, not the repo.** Every item page and syllabus is a revisioned
  DynamoDB row written through `lambda/discussApi`, mirrored to S3 as gzipped JSON
  (`items/index.json`, `items/<slug>.json`, `syllabi/index.json`, `syllabi/<id>.json`). The site
  reads only the mirror (`cache: 'no-cache'`); no Lambda on the read path. A page edit is a POST
  `save-item`, not a repo edit. Archived seed files in `_reference-docs/.../discuss-items-archive/`
  are migration source only.
- **Local dev**:
  ```
  node tools/discuss-dev-server.js --reset
  DISCUSS_ADMIN_TOKEN=dev node tools/discuss-migrate.js --api=http://localhost:8787/discuss --mirror=http://localhost:8787/mirror --verify
  DISCUSS_ADMIN_TOKEN=dev node tools/jetlog-migrate.js  --api=http://localhost:8787/discuss --mirror=http://localhost:8787/mirror --verify
  ```
  then (PowerShell) `$env:REACT_APP_DISCUSS_API='http://localhost:8787/discuss'`,
  `$env:REACT_APP_DISCUSS_MIRROR='http://localhost:8787/mirror'`, `$env:PORT=3100`, `npm start`.
- **Writes are revisions.** `DiscussItems` (PK `slug`, SK `rev`; meta row at rev 0). A save is
  conditional on `baseRev` being newest → stale gets 409. Nothing is deleted; undo = restore from
  History. `DiscussSyllabi` (PK `syllabusId`, SK `rev`, `docJson`); Delta is `delta-primary`.
- **Open editing**: optional display name, required summary. Admin ops (`import-items`,
  `import-syllabus`, `hide-item`, `hide-syllabus`, `rebuild-index`, `tag-program`, `set-author`)
  need `X-Admin-Token`. A revision you publish for someone carries their name, never Claude's
  (`tools/discuss-set-author.js` corrects slips).
- **No lint on save** — the server checks shape only (ids, citations, figure alt, even table rows);
  prose rules in `tools/lib/discussRules.mjs` are CLI-only.
- **Every page and syllabus carries `aircraft` and `school`** (`requireProgram` in `http.mjs`);
  entered via `ProgramFields` (`edit/fields.js`), guessed by `guessProgram`. `DEFAULT_PROGRAM` is
  T-6B/Primary.
- **Create page** makes a stub and can relink an event row in the same request. **Figure upload**:
  WebP in browser → presigned PUT under `figures/<slug>/` (Safari refused).
- **Deploy**: one push to `main` deploys both Lambda and site. Function, tables, bucket and API
  route are created by hand once (`lambda/discussApi/README.md`).
- **Plain text for AI agents** (since 2026-12-09, the user: everything reachable by link goes
  in, unlisted programs included): every mirror write of a page or syllabus also writes
  markdown (`md/<school ns>/<slug>.md`, `md/syllabi/<id>.md`), and every index rebuild writes
  `md/<school ns>/index.md`, `llms.txt` and `sitemap.xml` (`agentText.mjs`, pure; tested by
  `node tools/agent-text-api-test.mjs`). `public/_redirects` proxies `/md/*`, `/llms.txt` and
  `/sitemap.xml` to the bucket. The other index is read back from the mirror, never by scanning
  a table on a page save. Legacy un-namespaced keys write no markdown. Existing pages first get
  theirs from `rebuild-index` `{ what: 'all', remirror: true }`, which runs past the Lambda's
  30 s timeout: run it locally against AWS. A syllabus also writes one file per event
  (`md/syllabi/<id>/<EVENT>.md`, front matter, items linked inline, a note where another
  syllabus of the school shares the code), an event list (`<id>/index.md`) and `<id>/about.json`
  (pipelines, event ids), which `llms.txt` (pipeline-to-syllabus map), the sitemap (event
  pages) and the other syllabi read. Pipelines are the publication's own Course Data rows plus
  community charts not already named (`pipelinesOf`, copied in the edge function's render.js).
  Asked for by an agent that used the files (2026-12-09); remirror syllabi twice on a backfill
  so each sees the others' `about.json`.
- **Server-rendered item and event pages** (since 2026-12-09): the Netlify Edge Function
  `netlify/edge-functions/prerender.js` answers `/<program>/discuss/<slug>` and `/e/<event>`
  (and `/s/<id>/e/<event>`) with the page's title, description, preview tags, canonical and
  text in `#root`, read from the mirror (`lib/render.js`, pure; `node tools/prerender-test.mjs`).
  `index.html` hides `.psm-prerender` once its script runs, and the app replaces `#root`. On
  any failure it serves the plain shell. Tab titles in the app: `discuss/pageTitle.js`.

### Outdated marks

The first step short of editing (since 2026-10-23). Ops in `lambda/discussApi/outdated.mjs`
(table `DiscussOutdated`, PK `id`, mirrored whole to `outdated/index.json`); client store and
matching in `discuss/outdated.js` (tested), UI in `discuss/OutdatedMarks.js`;
`node tools/outdated-api-test.mjs` runs the ops against the fakes.
- A reader marks a **section, subsection or the Numbers box** outdated (`mark-outdated`, one per
  browser, taken back by clicking again). Never the page, the lede, gouge, See also or a
  reference. The section is tinted `--outdated-1/2/3` by its count (capped at 3).
- **A publication is reported updated** (`report-outdated-pub`): a section, a chapter or the
  whole work, from the References heading's `[mark pub as outdated]` (a pick of the page's references) or All Events' **Report an outdated
  pub**. Nothing is stored on pages; `refMatches` tints every section citing that part.
  Chapters are read off `loc` (`Ch. N`, `§12.2.3`, AIM `§1-1-9`, an FTI's hundreds `§403`,
  appendices); a section report covers the sections numbered under it. Bad reports:
  `hide-outdated-pub` (admin).
- **Clearing**: the publish step lists the marked parts, the ones the edit changed ticked;
  `save-item`'s `clearOutdated` zeroes their marks and records `cleared[id]`, so reports made
  before it stop tinting. Nothing is deleted.
- **Settling a report** (since 2026-11-04): the publish step also lists the publication reports
  the page cites, unticked; ticking one (`save-item`'s `resolvePubs`, report ids) takes it off
  every page, and only a page citing that work can. Unticked, a report settles itself once every
  part it tints on every page is cleared after it (`settleCleared`): its row keeps the parts
  still waiting (`open`), worked out on the first publish that needs it by reading every page,
  and dropped by any new vote, since a vote moves its time on. A settled report keeps
  `resolved` (`auto: true` when it settled itself) and counts from one if made again. The
  matching is copied to the server as `lambda/discussApi/pubMatch.mjs`; change it with
  `outdated.js`, whose agreement `outdated-api-test.mjs` checks. No new route or header.
- **Last updated** under the title is the mirror's `contentUpdatedAt`: a revision that changes
  only the gouge keeps the previous one (`contentAt` on the revision row).

### Mounts and programs

`Discuss` takes `base`, `school` and a built-in syllabus: Primary (`/primary/discuss`, Delta), NIFE
(`/nife/discuss`), Advanced (`/t44c/discuss`). A page is identified by (school, slug).
Advanced has two syllabi, `t44c-p8` (1542.168C, default) and `t44c-e2d` (1542.175D), both
`T-44C`/`Advanced`, sharing one corpus — never put the community in `school`. Seeded by
`tools/t44c-syllabus.js` (a new school can't be bootstrapped via the site because its built-in
syllabus is required).
- **A seed tool seeds once.** It publishes the whole generated document, so re-importing puts
  the traced chart back and throws away every hand repair — which is most of what the flow
  editor exists for. `t44c-syllabus.js` therefore has no `--replace` and stops on the server's
  409; after the seed, a correction is an ordinary revision made on the site.
  `discuss-migrate.js --overwrite` can still do this to Delta, whose chart also has hand repairs.
- **T-54A** (`/t54a/discuss`, `T54ADiscuss.js`, syllabus `t54a-me` from 1542.198, seeded by
  `tools/t54a-syllabus.js`) is its own school, `T-54A`, so its pages cite only T-54A
  publications. A page both aircraft brief has the same slug in both schools; the two are not
  linked (a T-44C | T-54A switch was built and removed 2026-10-03: the T-44C is being phased
  out). Lint `wrong-aircraft-work` catches a T-44C citation left on a T-54A page or the reverse.
  Match schools with `schoolOf(p)`, never `p.label` — both programs are labelled Advanced.
- **TH-73A** (`/th73a/discuss`, `TH73ADiscuss.js`, school `TH-73A`) has three syllabi on one
  corpus, like the T-44C's pair: `th73a-sna` (CNATRAMCG 1542.186D, the built-in), `th73a-tr`
  (1542.188C Tilt-Rotor) and `th73a-coptr` (the wing's COPT-R/CORPS SGTO 2.0, a notice with no
  instruction number). Seeded by `tools/th73a-syllabus.js`; `jppt/th73a.test.js` pins the
  parse. Their quirks the parser now reads: a `CNATRAMCG` running head, body chapter headings
  missing from the text layer (the chapter comes off the page footer and the contents), the
  student letter on every event and chart box (`DAY2001A`, `NAV0101-2A`), a chart over five
  sheets with the legend on the first only (captions inside the keys; `lesson`/`test` kinds
  for its thin and thick octagons, `study` for Self Study, whose key is a filled ring; an
  Opt Flow dashed line and a Start / End capsule as keys; START/END capsules drawn as
  `terminal` boxes), and an event id leading the Discuss Items line. The pass
  lives in `_reference-docs/TH-73A Advanced/discuss-pass/` (repairs, groups, inventory, stubs).

### Routes (`/primary/discuss` shown)

`/` All Events (flow chart + nav) · `/e/:event` event hub · `/b/:block` block page · `/:item`
item page (canonical) · `/:item?from=N3101` with event context strip · `/:item/history`
(`?rev=N`) · `/upload` · `/edit` Delta flow editor · `/s/:syllabus` generated syllabus (with
`/b/`, `/e/`, `/edit`). Declare new routes before the `:item` catch-all. **An item has exactly one
URL**; event context is only `?from=`. Never route an item under an event. There is no flat item
index — items are reached via event, block or search.

### Syllabus model

- **One page per discuss item, never per event.** Pages are keyed by canonical slug; each event
  stores its own JPPT wording as the row `label`. An event owns no content.
- A syllabus document has `stages`, `blocks` (skeleton, each with `briefed`) and `events`. Stage and
  block are derived from the event id. Block array order is **JPPT flow order**, not numeric (FAM61
  before FAM13). A/B variants collapse to one event (`PR0102`). `doc.events[].block` is unreliable —
  read a block's events off `doc.blocks[].events[]`.
- **Special Syllabus Requirements**: `events[].ssr` (and `blocks[].ssr` when the JPPT gives one
  sentence for the whole block), verbatim from the block's `3.` section, shown on event and
  block pages. NIFE's two (C4101, C4102) are typed in `tools/discuss-jppt-fields.js`, since the
  MCG isn't a JPPT the parser reads.
- **Syllabus notes** are block-wide: a lettered list, stored as `blocks[].syllabusNotes` (one
  string per item, letters dropped) and shown lettered on the block page only. An event's own
  notes are the lines that start with its id (laid out like SSRs) → `events[].syllabusNotes`,
  shown on its event page. An id followed by a lowercase word ("FAM0201 has no…") is a block
  sentence. `tools/discuss-jppt-fields.js` rewrites both fields (and SSRs) on published
  syllabi from the PDFs, changing nothing else; before 2026-10-01 every event carried its whole
  block's notes run together, and Delta's were migration-era paraphrases.
- **Event row shapes**: `{ slug, label }` page; `{ href, label }` elsewhere on site (a "PSM tab");
  `{ label }` no page yet (tagged, offers Create page); `{ label, noPage: true }` deliberately no
  page (no tag, skipped by re-match). These two are different facts — never collapse them, never
  delete a row. `rowTo()` returns null for both; every consumer must tolerate that.
- **Briefed gate**: `hasDiscussItems()` / `briefedBlocksIn()` / `briefedEvents()` are the single
  gate — never re-derive. It's a per-block flag, not a rule (every derivation is wrong); correct it
  against that block's own JPPT entry only. An unbriefed block appears only (faded) on the flow chart;
  its block page still renders. Briefing is still per event within a block.

### Course-flow chart

Generated from the JPPT's flow figure (`tools/extract-jppt-flow.py` / `jppt/flowExtract.js`) —
regenerate, don't hand-edit fixtures; the live flow is edited in the flow editor.
- Three states that must stay distinct: has a page (full), items but no page (tinted, link), no
  items (faint, no link). Unlinked boxes paint first so links' borders win.
- A box is a block; a lone event with a row links straight to it, else the block page. `kind`
  decides shape and stroke weight; colour carries only coverage. A–F connectors navigate nowhere —
  clicking lights same-letter circles.
- **Track progress** (All Events, since 2026-11-22): a button over the chart; while on, a click
  checks a box (green tint, outline, corner check) instead of opening it. Purely cosmetic, kept
  in this browser only (`discuss/progress.js`, localStorage `discussProgress:<syllabus id>`,
  keys `<chart>:<node id>`, `core` or the community's id); checked boxes still show with it off
  but take no clicks. The flow editor's preview passes no `chart`, so it never tracks.
- Static chrome memoized per syllabus. The chart scrolls in `.discuss-flow` (`overflow-x: auto`,
  SVG `min-width`).
- **Multi-community syllabi** (T-44C): `doc.flow` stays the one course flow; `doc.postFlows` holds
  each community chart (`{ id, label, band, VIEWBOX, NODES, LEGEND, EDGES }`), picked by a second
  dropdown (remembered per syllabus) that drives the chart and course summary only.
  `syllabusStats(doc, platform)` counts that community's blocks and matches its Course Data row
  exactly-then-by-containment (ambiguous = none); a community with no row takes its band sibling's
  (E-6 → P-8), else shows none. `t44c.test.js` pins the published totals. Community charts have
  `LEGEND: []`, borrow the core chart's categories, and draw at the core scale.
- **A chart continued over pages** (same title within 3 pages, not a POST page; the T-54A's I-5
  to (A) to I-7) is traced page by page and stacked (`stackCharts`, JS only): connectors
  renumbered across the join, the fullest legend kept, cited `pp. I-5 to I-7`. `t54a.test.js`
  pins it; a one-page chart never reaches that code.
- **A chart drawn as buses** (the TH-73A's three): a box leaves by a headless stub onto a
  shared line, heads sit at the destinations (a dashed bus has heads at both ends), a head may
  point into a junction or a block's frame, and START/END capsules sit mid-route. The pairwise
  resolver inverts such a chart, so `resolveBusEdges` (flowExtract.js, **JS only**, not in the
  Python) reads it as a graph: every head names a target, every headless end on a box a source,
  sources found by walking back through junctions, one edge per source. Chosen per chart when
  the pairwise reading leaves more than `BUS_THRESHOLD` (10) connectors unresolved on any
  sheet or over all its sheets together (the SNA's leave 6 to 9 a sheet, 30 in all); Delta,
  the T-44C (7) and the T-54A (4) keep the pairwise reading. An arrow that runs mostly along
  dashed lines carries `dashed: true` and is drawn dashed (the legend's Opt Flow). Its rules the charts forced: a head's tip is
  the vertex farthest along its line (squat heads fool the centroid) with a base square to the
  line; a touching box beats a junction beats a box 8 pt off beats a frame (a head on a frame
  takes the frame before a junction); a point on three
  lines joins all three; a feeder-less headed line is fed where another crosses it; a headless
  stub flows into a box below the junction and out of one above; a sheet with no heads at all
  flows down the page; a source reached only through a headless joint never sits below its
  target; a closed line of box size holding an event id is a box (`promoteBoxes`, a seamed
  outline closed by `h` included); two lines meeting under one arrowhead stay two lines (the
  chainer never joins at a head's base); a legend key is the shape immediately left of its
  caption, not the nearest in height; slants are squared with a corner at the end. New kinds `lesson` (thin octagon) and `test` (thick) for
  the helicopter legends.
- **Sheets**: a chart over several pages is still stacked in `flow` (every consumer reads one
  chart), and `flow.sheets[]` records each page's band (`y`, `h`) and the publication's own
  caption (`AHTS COURSE FLOW (2 OF 5)`). `CourseFlow` shows such a chart one sheet at a time in a
  carousel (`.discuss-flow-sheet`, arrows and keyboard, caption and count in the foot), the
  figure gallery's idiom; the flow editor edits the stacked whole. A syllabus seeded before
  `sheets` existed (the T-54A's) stays stacked until its document gains the key.
- Legend captions may sit inside keys (`LEGEND[].inside`, centred and wrapped) and in multiple
  columns; `CourseFlow` widens the viewBox for captions. A caption beside a key sits beside the
  column's widest key, or beside the key itself when the key is narrower and set at the
  column's left (the TH-73A's lettered circle, `letter`); a caption the publication prints on
  two lines keeps them (`lines`). Keys of `shape: 'line'` (dashed sample) and `'capsule'`
  (filled START/END) are drawn by `Legend` and key no box.
- **A label that doesn't fit its shape wraps** (`discuss/flowText.js` `fitLines`, drawn by
  `CourseFlow`'s `Label`), breaking where the halves come out evenest, as the publication breaks
  SERVICE-SPECIFIC / COURSE FLOW and its inside captions. A **single word never breaks** — an
  event id is one token. Width is estimated at ~half the type size per character and a curved
  shape gets less of its box (`USABLE`); keep the estimate forgiving, since breaking a label
  that would have fitted looks worse than a hair of overrun. It lives apart from `CourseFlow.js`
  because that file imports react-router-dom, whose v7 exports map CRA 5's Jest cannot resolve —
  which is also why `App.test.js` fails to run.
- Tracer facts to preserve (in both Python and JS): separators are typed dashes; subpaths closed
  with `s`/`b` must count as closed; arrowheads that repeat their first point must dedupe it (else
  every arrow reverses); edge ends snap onto box sides and add an orthogonal step rather than make a
  diagonal. Never "simplify" the extractor into a regex sweep or dedupe arrowheads by position. Run it
  as `PYTHONIOENCODING=utf-8:replace python tools/extract-jppt-flow.py`.
- Landing tiles name a school's syllabi by what differs (`platformName`, `coveredBy`). A school
  whose syllabi run to different lengths gets a **course-length row of its own**, with the unit
  said once at the left and each figure centred over its own communities, parted by a rule
  (`.landing-weeks`); the list is plain commas, no "and". The two groups never wrap apart — the
  rule means "between" and would start a line.

### Generated syllabi (Submit a new JPPT/MCG)

- The PDF never leaves the browser; `jppt/parseJppt.js` produces the document. `pdfSource.js`
  (pdf-lib, `ParseSpeeds.Fastest`), `flowExtract.js` (line-for-line port of the Python —
  `jppt.test.js` requires it reproduce `FLOW.js` exactly; change both together), `pdfText.js` /
  `pdfWorker.js` (pdf.js **3.11 legacy**; 4.x breaks CRA 5), `syllabusExtract.js`,
  `courseLength.js`, `matchItems.js`.
- Extraction rules: media/title boundary is the media column's span; a range-only event id must
  appear in the block's own `2. Events` table; items split on commas outside parens, keeping known
  multi-comma wordings.
- All syllabi render via `fromDoc()` → `buildSyllabus()`. Delta is `builtIn: true`; any other syllabus adds `&s=<id>` to `?from=` (and `&at=` for a page an event lists twice).
  Item pages are shared (`/primary/discuss/:slug`, never under `/s/`). `fromDoc` re-matches unmatched
  rows on load; Delta is never re-matched.
- `buildMatcher`: exact → plurals → spaces → token Dice ≥ 0.8 → containment. `suggest()` is a
  separate, looser, rarity-weighted pass for the **Items** tab (`upload/LinkReview.js`), never
  auto-linked. Keep the two stems separate. Items tab answers: pick a page, **New page**, **Link
  another page** (split into one row per page), **No page**; **Other page** hides the typed box.
- Upload is a walk-through: `FlowEditor review` → items → preview → **Publish** only on Preview.
  Editing a published syllabus saves from anywhere. Drafts in localStorage.
- Flow editor (`upload/FlowEditor.js`, `flowOps.js`, tested in `flowOps.test.js`): arrows stay
  orthogonal (dragging a corner drags neighbours, squaring a crooked segment too; ends slide on
  their box's sides). Mid-segment handles add corners; a corner is removed by selecting it and
  pressing Delete or **Remove corner** — **not** a double-click, because `setPointerCapture`
  retargets the pointer to the `<svg>` and the gesture fires once and then never again.
  - A dragged end **settles on the middle of a side**; one merely carried along by a corner's
    squaring must not, or the snap puts back the bend just taken out.
  - An end follows a corner only as far as its own box reaches, then holds — that slanted segment
    is the cue to add a corner. The **last** corner comes out only where the boxes overlap on an
    axis (re-laid as that straight line); on the diagonal it is refused, and the editor greys the
    control by asking `removePoint` whether it would do anything.
  - **Arrows meet other arrows**, at either end: I3501-2 puts its head on the trunk into I4401-3,
    and the stub into the E-2D's B connector leaves the trunk below G0701-2. `joinEdge` draws the
    first, `branchEdge` the second. `from`/`to` always stay **boxes** (`joinTo` takes the host's
    destination, `joinFrom` its source), or `orderBlocks` and the checks can't read the arrow;
    `joinFrom`/`joinTo` say only that one drawn end sits on an arrow, so `seatEnds` and `dragEnds`
    leave it alone and `removePoint` may move it.
  - A join meets its host **at a right angle** — alongside it reads as two arrows drawn on each
    other. The click picks only the length; along it the foot goes level with the box (one straight
    line, as the publication draws), else that length's middle. The host's own coordinate is taken
    **unsnapped**, or the join sits a tenth beside the line.
  - The connect button's wording changes twice mid-gesture, so it carries a `min-width`: without
    one the toolbar reflows under the pointer and the second click lands on the wrong thing.
- `checks()` asks every chart (core + `postFlows`) whether a block is drawn, or blocks after the
  split report as missing.

### Page content model and Manual of Style

An item page: `lede`, `numbers` infobox, `sections`, optional `seeAlso`, `references`, optional
`note`, optional `gouge`. Sections may have `subsections` (H3, same fields; two levels max). Every section, item and
number has a stable id (`cp-04`) — **add ids, never rename or renumber them**.

- **Random gouge** (`gouge: [{ id, text }]`, ids `gg-01`…) is the informal block under the lead,
  a closed `<details>` with a count, not a section (no heading rule, no contents-rail row; the
  browser remembers it open): facts students were asked or heard in a brief, **uncited by design** and outside the MOS, the
  sourcing rules and the prose lint (`idsOf` tracks its ids; `textsOf` never reads it). The box
  on the page publishes a fact at once as its own revision (summary `Added gouge: "…"`, author
  the browser's saved name, no name box; with a draft open the fact joins the draft instead; a
  409 retries once onto the newest revision). Rewording and removal go through `[edit]` →
  Save → Publish (`edit/GougeEditor.js`, also embedded in `PageEditor`). Shown on stubs too.
  Never move gouge into sections, cite it, or lint it.

- **Lede** summarizes the page, no heading, and is not repeated in the body.
- **Headings**: sentence case, noun phrases, unique, unnumbered, no questions/second person/markup,
  don't restate the title. Titles are noun phrases even when the JPPT phrase isn't.
- **Hatnotes**: `section.main` / `section.further`. **Appendix order**: body, See also (internal,
  not already linked), References.
- **Page name vs label**: hatnotes/See also/search show the page `title`; an event hub and its
  prev/next strip show the row `label` (edited to read as a capitalized name). Two rows resolving to
  one page is normal.
- **Subsections**: demote a section whose scope is inside a sibling's; promote the members of a
  section that names a set. Keep original ids on the subsections when restructuring.
- **Squadron/wing material** goes in a section titled exactly as the `work` name (`TW-4 SOP`,
  `VT-27 SOP`, `VT-28 SOP`, `TW-4 Formation Supplement`, `TW-4 Briefing Guide`) — one per page. A
  minority of local material: one section last, but before `Common errors` (which is always last).
  Local throughout: SOP sections are the top level. Fleet-wide rules an SOP repeats stay in the body.
  CNAF 3710-only rules go under `CNAF 3710`; students are held to their own publications first.
- **The lead applies to every student** (lede, note, Numbers box); a wing's or squadron's rule goes in
  its section. A wing or squadron section is marked `unit` (`TW-4`, `TW-5`, `VT-27`…, in
  `discuss/units.js`) by the writer's tick, "Only for one wing or squadron"; the mark, not the
  heading, is what the reader's **My squadron** picker folds. Sources and headings only prompt an
  advisory (editor `validate.js`, lint `unit-unmarked` / `unit-order`), never a fold.
- **Wing pages.** An item that is one wing's throughout (course rules, OLFs, home-field arrival) has a
  page per wing: the original slug titled `<Title> (TW-4)`, and `<slug>-tw-5` titled `<Title> (TW-5)`;
  its syllabus row is two rows, one per page. On a page titled for a wing (`pageWing`), that wing's
  own sections are the page and are not marked or advised on.
- **`**bold**`** is the only inline markup (lede, paragraph and list text), for mnemonics.
- **Numbers**: `label` + `value`, terse, must contain digits, units spelled as spoken
  (`210 knots GS`). Consecutive same labels render once. Figures recalled in the air belong; ground
  calculation outputs don't. Box is content-sized — never fixed width, `table-layout: fixed` or
  `nowrap`.
- **Figures**: `{ id, src, alt, caption, refs }` or `images: [{ src, alt, label? }]` (carousel;
  never both). `alt` required and distinct from caption. Don't add before the file exists. A
  publication's own figure is cropped and uploaded as-is, captioned with its figure number — don't
  redraw.
- **Prose or list**: prose by default. Lists only for a parallel set, a sequence (`numbered: true`),
  or scan-under-pressure lookups. Consistent grammatical form; a >2-line bullet is a paragraph.
- **Link items**: any EP wording (incl. critical-action variants) is an `href` row to
  `/primary/eps-limits`, displayed as "Any critical action emergency procedure", not searchable
  (`LINK_ROWS`). A named EP is a page with a `Procedure` section (`ep: true`, NATOPS steps verbatim,
  NWCs as `kind: 'warning'|'caution'|'note'` entries where NATOPS puts them; styles copy
  `NWC_BUBBLE_STYLES`). Shared procedures live on an umbrella page (`abnormal-starts`) with `main`
  hatnotes. Day/night emergency items are pages.
- **Generated items** ("any previously discussed maneuver" etc.) use a `generated` spec instead of
  `sections` (`true`, `{ stage }`, `{ all: true }`, `{ block: true }`), built by `GENERATED.js`
  from the reader's last-opened syllabus. CS spans all stages. Maneuvers are flagged
  `maneuver: true`. Never type the list into the page. A differently-worded question gets its own
  page.
- Night/variant items get their own page carrying only the deltas.

### Sourcing and prose

Writing a page is **compilation, not composition**. Every sentence is either (1) source text,
verbatim or trimmed, or (2) a plain structural sentence asserting nothing beyond a source. Anything
else is deleted.

- Keep the source's register and vocabulary (second person, prescriptive) — fidelity beats uniform
  voice.
- **Banned**: X-not-Y antithesis; verbless emphatic fragments; personifying aircraft/controls;
  editorial framing ("the point is", "note that", "in practice"…); unsourced comparative judgments;
  aphorisms; colloquial verbs (chase, grab, fight, ride…); tricolon/repetition for rhythm.
- Em dashes: prefer period/comma/colon in rendered text (advisory, not a ban).
- **No invented topic sentences or closing summaries.** Leave gaps between sourced facts unbridged.
  If a section needs composed prose, it lacks sources and shouldn't exist. The lede is assembled
  from source opening sentences.
- One item per page; sibling material gets a clause and a link at most.
- **Removals are rulings.** Read history summaries before rewriting; don't restore removed material.
  Retired content is in `RETIRED` in `discussRules.mjs` (lint `retired-content`); add an entry
  when a removal is a ruling.
- Conversion: FAM, F, N, CS stages and I21/22/31/32/41–44/61/62/63 are done. A clean
  lint is not proof a page is compliant.

**Content ethos**: the JPPT sets the items (don't invent, merge or rephrase). Write less than feels
complete. **Order of work: start from the gouge** (`_reference-docs/T6b Primary/Discuss Items/`) for
scope, depth and order; take sentences from the publications; apply MOS; then cite every claim.
Authority: NATOPS > TO 1T-6B-1CL-1 > stage FTI > wing/squadron SOP > AIM/FIH. Fix gouge errors
against the publication. **The gouge is never cited, named or mentioned on the site.**

**Citations**: blocks carry `refs`; a section whose blocks share one ref collapses to a SOURCE line
(set `refs` on the section). Reference format:
- `{ n, work, loc, pages }` — the section and its **first** page only: `{ work: 'VNAV FTI', loc:
  '§403 — Chart Preparation', pages: 'p. 4-5' }`. § not ¶; no `§403.2`; no sub-parts in `loc`.
- NATOPS: `Ch. N — Section` (`Ch. 1 — Head Up Display (HUD)`, `Ch. 8-2 — …`, `Ch. A3 — …`).
- Dates come from `discuss/works.js`; set `date` only for an unlisted work or other edition.
- `work` has no document numbers and one unambiguous name (`Delta JPPT`, `VT-27 SOP`, never
  `JPPT` or `Squadron SOP`). One entry per section. Ranges use "to" (`pp. 4-5 to 4-9`).
- **Every block cites or carries `unsourced: '<why>'`** (≥10 words; section-level covers children).
  Never invent a citation. Stubs carry `sourcingLead`.

### Reading reference PDFs

`pdftotext -layout` for prose only. It silently loses glyphs (U+FFFD: degrees, **fractions**,
bullets), shears table columns, and returns nothing for image-only pages. `VT 27 SOP.pdf` /
`VT-28 SOP.pdf` are OCR — a finding aid only. **Every table, fraction and figure: render the page**
(`pdftoppm -f N -l N -r 150 -png in.pdf out`) and read it. NATOPS WARNING/CAUTION labels and daggers
are vector art — render to classify NWCs.

### Styling and edit layer

- Global `.discuss-` classes in `style.css`; no inline styles (the chart included). Site palette.
  Quiet ref markers. Numbers table and chart scroll in their own containers; the body never scrolls
  sideways. Inside `.sub-navbar`, style spans with two classes (`.discuss-search-result .discuss-search-x`).
- `edit/`: `[edit]` per heading/infobox, `[edit page] [history]` by the `<h1>`. Drafts in
  localStorage with `baseRev`, merged over the record in `ItemPage`, published via `PublishDialog`;
  409 keeps the draft. `PageEditor` embeds `SectionEditor`s and `NumbersEditor` (`embedded`, one
  Save). **Keep Save and Publish separate**; Save scrolls to and focuses the draft banner's Publish.
- UI words are for students: no rules, no maintainer vocabulary (stub, slug, hatnote, lint), no
  ids shown. "+ source" adds a reference where it's cited.
- **Ids**: never typed, never shown, never renumbered (`ids.js` scans the whole page). New section
  ids derive from the heading while `__new`, fixed on first save. References are the exception: `n`
  equals position, and reordering rewrites all `refs` (`remapRefs`).
- `validate.js` checks structure only — not a lint port. Errors block Save; warnings don't.
- No `window.confirm/alert` — `ConfirmButton`, `RowTools confirmRemove`; unavailable actions are
  disabled with the reason in `title`. One editor open at a time. `.discuss-editor` has `clear: both`.
  Drafts show only in `ItemPage`, never in nav/search.

## Course rules

`/primary/courserules` (`TW4CourseRules.js`). The **map** is code: `public/kml/course-rules.kml`
and the route graph in `CourseRulesFeatures.js` (names, folders, `nextNode`, `dependentNode`,
`endNote`). The **words** are the community's since 2026-10-21: one document per wing (`tw4`) in
table `CourseRules`, ops in `lambda/discussApi/courseRules.mjs`, mirrored to
`courserules/tw4.json`, same revision/409/history model, no deletes. Code in
`src/components/courserules/`.
- Document: `legs` and `airfields`, keyed by the page's feature ids
  (`${category}-${subType}-${n}`, numbered in KML placemark order: reorder the KML and every key
  orphans; `courserules-api-test.mjs` checks the keys). A leg has `rule` (paragraphs, `heading`
  for the manual's underlined subheads), `comms`, `examples`, optional `page`; an airfield a
  `title` and `blocks` of heading/lines/`warning`.
- Plain text only; the server refuses tags and `rules.js` escapes everything before it becomes
  HTML. `**bold**` and `[[words]]` (a quiz blank) are the markup. **The quiz is made from the
  marks** (`quizOf`: a question per paragraph with a blank), so there is no separate question to
  go stale. `withText` merges the document into the shape the page has always read.
- Popups are built on open from the current document and carry an edit link; the editor
  (`LegEditor.js`) offers to change legs with word-for-word the same rule together.
- `tools/courserules-seed.js` seeded it once from the text in commit `e61e4c6`, read out of git.
  Don't put words back into `CourseRulesFeatures.js`.

## Shared jet logs

Community-edited presets on the same server/model (revisions, 409, no deletes). Transport in
`src/components/serverApi.js` (shared with `discussApi.js`); UI in `src/components/jetlogs/`;
ops in `lambda/discussApi/jetlogs.mjs`. Table `JetLogs` (PK `logId`, SK `rev`), mirrored to
`jetlogs/index.json` (name/filing/mode only) and `jetlogs/<id>.json` (fetched on apply, prefetched
on hover).
- Meta row stores name as `title` and filing in `flags` (`name`/`group`/`mode` are DynamoDB
  reserved words; `fakeAws.mjs` `RESERVED` mirrors that).
- Group → folder. `JETLOG_GROUPS` is a constant so empty groups exist; folders in curriculum order.
  Free text server-side (no enum). Group/folder live on the document, so restore/refile are revisions.
- `params` is an allowlist (`ROUTE_PARAM_KEYS`) — never capture the pilot's own fuel/STTO. Applying
  resets route params, then applies the log's.
- A 409 offers to publish over (one atomic document; history keeps both).
- `tools/jetlog-seed.json` is the migration record only; `import-jetlogs` stores documents verbatim.
- **My jet logs** stays localStorage-only.

## NIFE Questions

`/nife/questions`: a community quiz on the same server. Ops in `lambda/discussApi/questions.mjs`,
table `NIFEQuestions`, mirrored to `questions/nife/approved.json` and `pending.json`. UI in
`src/components/questions/` (`questionsApi.js` holds every server call); `Questions.js` keeps the
quiz. `node tools/questions-api-test.mjs` runs the ops against the fakes.
- `status` is the lifecycle (`pending`/`approved`/`rejected`/`merged`); nothing is deleted.
  The old function deleted rows, which is why pre-2026-09-24 edit lineage is gone.
- **A question keeps one id for life.** Approving an edit merges it in: the question takes the
  edit's words (`explanation` included), its score restarts at 0, and the old words and score go
  onto `history` (GET `question-history`). `replaced` rows are from the 2026-09-24/25 interim;
  `fold-replaced-questions` (admin, dry run by default) folds them into history.
- The server decides approval at net +5/−5; one vote per browser id, **never per IP** (a whole
  apartment complex shares one address). A live question at a net of −20 thumbs (`REMOVE_AT`)
  is hidden by the community (`hiddenBy: 'community'`, in the Removed tab); put back, it starts at 0.
- A pending vote is `approve`/`reject` (`better`/`worse` for edits). Before 2026-09-25 the
  thumbs sent `good`/`bad`, counted as rejections; the server now reads them as approve/reject.
- **Topics and lectures are a document** (`questionSections.mjs`, table `QuestionSections`,
  mirror `questions/nife/sections.json`, UI `questions/sections.js` + `SectionsPage`), anyone-edits
  with revisions like jet logs. A saved section or lecture id is never removed: the server
  refuses a save that drops one; retire it instead (hidden with its questions everywhere).
  Submit/edit are checked against the list. `TOPICS` in `questionsApi.js` is only the fallback.
- A quiz numbers and scores only the questions drawn at its start. After every 5th, one pending
  item may follow as an unscored "Bonus review" (`PendingCard`); it never replaces a drawn
  question. Review pending (`PendingQueue`) walks the whole queue. A live question at net ≤ −10
  prompts an edit once answered. `pending.json` carries `threshold`.
- Bulk upload (`/nife/questions/upload`, `parseUpload.js` + tests) reads spreadsheet paste, CSV and
  Quizlet exports into pending via `submit-questions` (≤100, shared `batchId`). A question has a
  link, `/nife/questions/q/<id>`. Explanations for disputed questions come from
  `tools/question-explanations-drafts.json` via `tools/questions-submit-explanations.mjs`, as edits
  (all 30 live since 2026-09-27). An explanation copies the NIFE guide's wording without quotation
  marks, cites a section (never a page), and uses no semicolons or dashes.
- **CORS preflight is answered by API Gateway, not the Lambda** (OPTIONS on `/discuss/{proxy+}`).
  A new request header needs the maintainer to add it to Access-Control-Allow-Headers and redeploy
  the stage, or browsers refuse the call ("Could not reach the server") while curl and the dev
  server work. Say so in the PR.
- Admin ops need `X-Admin-Token`; the panel (`?admin`) asks for it once. Its tabs: Pending
  (diffs, bulk), Live (hide, restore a version), Removed (put back, send back for a vote).
  `hidden` is a status; `tools/questions-report.mjs` lists duplicates, lowest scores, queue.

## Docs and Useful Links

`/nife/docs` (`Docs.js`) and `/primary/docs` (`TW4Docs.js`) are one page, `docs/DocsPage.js`; each
file only passes its school's topics, program and localStorage keys (keep the keys as they are —
they hold the votes browsers have already cast).
Data is not in the repo: `lambda/submitDoc` over tables `NIFEDocuments` / `NIFELinks`, behind
API Gateway resources declared one path at a time (an unknown path 403s before reaching the
Lambda, so a new op is a console change — or a new `voteType` on an existing path).
- **Outdated votes** (`src/components/docs/Outdated.js`): anyone votes an entry outdated, *still
  useful* or *obsolete*, one vote per browser, through `vote-document` / `vote-link` with
  `voteType: 'outdated'`. Counts `outdatedUseful` / `outdatedObsolete`, latest reason
  `outdatedNote`, last vote `outdatedAt`. A vote of either kind shows the orange **Potentially
  Outdated** badge, and 3 votes in total (`CONFIRMED_AT`) a red **Outdated** one. Potentially
  Outdated clears 45 days after the last vote (`OUTDATED_FOR_DAYS`); Outdated never does; the list order is left alone. A useful
  vote cancels an obsolete one, and `get-*` stop listing an entry once obsolete − useful ≥ 3
  (`REMOVE_AT`, in the Lambda and the component both), or once the good/bad gouge score
  (upvotes − downvotes) is −5 or lower (`SCORE_REMOVE_AT`). Nothing is deleted.
- Links show `submittedAt`, docs `uploadedAt`: the date added, not the material's own date.
- Local: `node tools/docs-dev-server.mjs` (port 8788; copies the live lists read-only on first
  run, writes to gitignored `_docs-dev/`), then `$env:REACT_APP_DOCS_API='http://localhost:8788'`
  before `npm start`. Opening a document does not work locally (no S3).

## Briefs

`/primary/briefs` (and `/nife/briefs` via `BriefsPage` with `base`, `school`, `told`). Code in
`src/components/briefs/`, ops in `lambda/discussApi/briefs.mjs` (table `Briefs`, PK `briefId`,
SK `rev`); same revision/409/history model. No seed — briefs come from uploading the guide.
The one exception is the TH-73A, which has no uploadable guide: its three briefs (NATOPS,
Mission, Formation) were compiled from NATOPS Ch. 6 §6.4, the TW-5 example NATOPS brief and
the Navigation, Night FAM and Formation FTIs, and published once by `tools/th73a-briefs.mjs`
(seeds once, refuses an id already on the index); every later change is an edit on the site.
- Document: `{ id, title, short, aircraft, school, order, note, source, sections: [{ id, title,
  column, break?, fixed?, text?, items: [{ id, label, fixed?, subtext?, text }] }] }`. Plain text;
  nesting is two-space indentation; `**bold**` only.
- `fixed` = always shown, not clickable (item or whole section). `subtext` = lines shown under an
  item's name.
- `parseBriefGuide.js` reads both the expanded guide (content) and the card (names/layout), matching
  by title then order; mismatches warn, never guess. OCR text → use `loadTextItems` raw runs. One
  general `readOutline` — never add a per-guide reader: a marker's style (`1.`, `(a)`, `i)`,
  bullet…) plus its indent and count decide its level, so TW-4, NIFE, T-44C and the TW-5 FWOP
  appendix (pp. 196-202) all read the same way; names by bold run, wraps by right margin, running
  heads/page numbers dropped by repetition. Untitled pages are one brief the uploader names.
  Cards (layout) are read by the same outline reader once `columnsOf` splits the gutters (side
  tables like TW-5's KIO list dropped); `fillCard` fills each card item from the guide by name
  (`nameScore`: acronyms, reordered words), at any depth, else by position. The upload takes an
  optional **abbreviated guide** file as the card — TW-5's expanded guide misnests its outline,
  so its card is the layout. Reading TW-4's guide and card as two uploads equals reading it whole
  (tested).
  `source.unit` rides in the index as `unit`; a school with 2+ units gets the wing dropdown
  (remembered as `briefUnit-<school>`), and upload never replaces across units. Bold lead-ins per card rules;
  `repeatsCard` makes card-duplicate items inert; `dropDuplicatedRules`.
- First-letter mode hides only unfixed item `text`. There is no words-to-memorize count: each guide marks what is said differently, so it cannot be worked out from the page.
- Editing is in place (`[edit]` per block, one publish bar). UI words: **Title**, **Text**,
  **Always Expanded** (`fixed`; ticking it on a section writes its items into the text box),
  **Subtitle** (`subtext`), **New Page** (`break`).
- A new edition replaces matching briefs (by id, then stages) as new revisions; unwanted briefs
  (Solo) left unticked. Replacement preview diffs via `briefDiff.js` (display only).
- `source` (`unit`, `date`, `publication`) required; filled from the guide where stated
  (`programFor`, `unitFrom`), otherwise blank — never guessed. School box = `programs.js` programs
  with `briefs: true`.

## EPs/Limits

Shared parts in `src/components/epsLimits/` (`EPsLimitsShell`, `EPDrill`, `useLimitsDrill`,
`CockpitPoster`, `ActionButtons`, `controlMatch`, `stepFlow`, `SpotEditor`), leaderboard in
`src/components/leaderboard/` + `lambda/discussApi/scores.mjs` (table `EPsLimitsScores`; add new
schools to `SCHOOLS` and redeploy). Data: NIFE `Flight/c172Data.js`, `c172Poster.js`,
`C172Limits.js`; Advanced `T44C/t44cData.js`, `t44cPoster.js`, `T44CLimits.js`; T-54A and
TH-73A likewise under `T54A/` and `TH73A/`. Grading in
`utils/answerUtils.js`. Tools: `tools/crop-posters.py`, `tools/check-posters.js` (acceptance test —
run after any poster/EP edit; fails on NO CONTROL, NO SETTING, CANNOT FINISH).

- **Primary (`TW4EPsLimits.js`, `TW4Cockpit.js`) is the reference and is left alone**; only its
  shell and leaderboard are shared. NIFE and Advanced use `EPDrill`.
- EP format: `{ id, title, rows }`; rows are steps `{ id, critical, concur?, text }` ("Control -
  SETTING"), `{ decision }` or `{ note }`.
- Games end only when all correct; leaderboard ranks time; every run a row; best per window (UTC).
- Look and behaviour match Primary: `.epl-*` copies Primary's inline styles value for value. Button
  row under Previous/Next: Order, Skip, All Answers, Check, Reset, (Auto NWC). Game mode shows only
  Check. Skip/Hint take the first empty or partial box. Enter checks. Markings persist until
  retyped/rechecked. Card hugs its steps; its slot is sized to the tallest EP by measuring.
- Every cockpit, Primary included (since 2026-11-19): two wrong clicks in a row on the poster
  press Hint (not in a game), and a click for the step after a yellow one leaves that step
  yellow and goes on (EPDrill `leftOpen`, TW4Cockpit `leftRef`; the poster's `nextAlt` lets a
  shared target answer for that next step).
- **NWCs**: `nwc` map keyed by step id (EP id = before the procedure); only critical-action NWCs,
  deliberately. Modal shows the whole procedure's numbered, closed chips; `nwcHints` optional.
  Modal is portalled — CSS hangs off `.epl-nwc-modal`. Three copies of the NWC box styles
  (`NWC_BUBBLE_STYLES`, `.epl-nwc--*`, `.discuss-nwc--*`) — change together.
- **Limits tables are bespoke per school**; behaviour via `useLimitsDrill(answers, groups)`. Arrow
  keys walk the blanks by screen position (`epsLimits/arrowKeys.js`, Primary's sheet too), so a
  sheet needs no markup for it. Sheets
  never reflow and never scroll sideways: fluid, no min/fixed width or nowrap; alignment read off
  `pdftohtml -xml` coordinates. `gradeLimit` keeps minus signs and reads ranges; `gradeAnswer`
  ignores order/stop words (stop-word-only keys compared literally).
- **Posters**: a control is `{ action, also, values, label, box? }`; with `box` a hotspot (fractions
  of the region image), without one a button. `values` lists every setting the EPs use; a click
  fills the open step's own answer or marks it red — it never cycles settings (`stepFlow.js`:
  `openStep`, `clickOutcome`, shared with Primary). `fill` adopts the target step's spelling.
  `also` = other spellings of one control; a target serving several steps uses `actions: [...]`
  and per-control `values` maps (`valuesFor`).
- **Never chop up a schematic**: regions are whole sub-panels; a too-small control means a bigger
  poster. Place panels where they are in the aircraft. Every panel a step touches is on screen.
  Hint/Skip `reveal` the region (a counter); CockpitPoster switches region during render.
- Posters show the aircraft students fly (C172P). Undrawn controls become buttons, never invented
  targets; an instrument the step is worked against may be a target, but never as a stand-in for an
  undrawn control. Check NATOPS before deciding a control isn't drawn. Boxes go on the control,
  not its region.
- `?spots[=region]` (dev, or live for a poster flagged `publicSpots`: the TH-73A's while its
  boxes are first-pass) opens `SpotEditor`; `?boxes` outlines targets. Its "Copy data file"
  loses the comments in the regions array: after a paste, `node tools/merge-spot-boxes.js <poster
  file> <EXPORT>` puts the committed file back with only the boxes moved.
- T-44C: critical-action steps only, checked against NATOPS. Site
  follows NATOPS over the exam sheet in two places (`Firewall Valve`, `Prop Lever - Full Forward`);
  otherwise reproduces the sheet's style. 118 limits verified; three stored as min/max pairs.
- T-44C starts, the Engine Runup and the Full Anti-Ice/Deice Check run a live engine model
  (starts since 2026-11-03, the other two since 2026-11-04): `T44C/t44cEngine.js` (pure, tested
  in `t44cEngine.test.js`), clocked by `t44cEngineStore.js`, passed to EPDrill as `engine`.
  After Start (fuel pressure, crossfeed and no-fuel-transfer lights, the avionics load, the
  AUX TEST/AUX ON lamp that the AUX BATT switch lights and the avionics master puts out) runs on
  it too. `STEP_EVENTS[procedure][id]` is what a step's control does, `<id>:<piece>` a watched
  piece, `<id>#<n>` the nth piece of its `sequence` (After Start's ids repeat Abnormal Start's,
  hence the procedure). Since the engines answer the levers, multi-control steps list their
  `sequence` (t44cNormals.js; the user, 2026-11-04 and 11-08): Runup 6 is prop, test switch,
  power (HIGH IDLE leaves the props under 1900 rpm); Runup 8 the condition levers first, the power levers, then the ENG AUTO IGN switches off and the generator load once the test is over (gates on the watched pieces, `:Autoignition` and `:Generator Load`; 2026-11-19 and 11-30; the test runs about 42 s, half 9718's pace); Before Start 8 orders only the crossfeed and the pumps before the battery;
  After Start 7 seven clicks (CLOSED then AUTO is one). The power lever is a position whose
  N1 HIGH IDLE raises only near the idle stop, so LOW IDLE at the 1900 rpm setting leaves
  about 524 lb-ft (the user's figure). Skip fires a step's remaining events and runs the model
  on until the next step's gate passes or the engines settle (store `skip`), so a skipped step
  leaves the gauges where the next step expects them. ESIS ON/OFF is the button above the
  display; PROP REV NOT READY lights with a prop lever out of full forward. An Abnormal Start
  opened as a detour is drawn red, as an EP. Opened from the EP list it runs no model (EPDrill `viaAbort`,
  store `follows`; the user, 2026-11-14): live only when a start leads into it. Light-off is passed the moment ITT reads above 30 °C;
  Abnormal Start 3 is refused until the starter itself has run 40 s (gates take the procedure,
  since After Start repeats its ids). After Start 2 is both PRESS FOR VOLTS buttons (spots with an
  `engineInput`, poked into the model whatever step is open); each shows 28.25 on its meter for
  3 s. The stopwatch is drawn only on the starts and Abnormal Start. A
  scripted check rings its own gauges in place of the click's (`highlight` in the model,
  `useEngineRings` in CockpitPoster): Runup 6 Np, then ITT and torque, then none; Runup 8 torque
  to each light's flash, then Np a second later. Each test draws every engine's switch points
  afresh (truncated normal, 410 ±50 and 200 ±40, the FTI's; `drawAuto`). The battery is owed for every starter-second, assisted or
  not; it is paid back from the generator coming on, on 19 s, so a lone generator is below .5 about 20 s on (the user's figure, over 9716's flat 20 s). Chaos (2026-11-04): a slider above the card sets the odds that a check goes
  wrong, and a Malfunction button says it has (called Discrepancy until 2026-11-11; the code
  still says `discrepancy`). `T44C/t44cFaults.js` lists every fault (step,
  when it shows, what it was, its causes with sources; the user chose the steps and struck the
  unsourced ones), the model draws its effects by id (`drawn`, `chaosLights`,
  `chaosReadouts`, `engineFx`), and the store draws one as a step opens (`arm`, once a run),
  finds it (`discrepancy`, which puts it right) or reports it gone past (`onMiss`). Gone past
  means a click on a LATER step, leaving the card, or Runup 8's test ending; never the click that
  shows it (RH GEN OUT staying lit as the right generator goes on is missed only when the left
  generator is clicked; the user, 2026-11-05). A standing condition (`early`: door, loads, fuel
  imbalance) is drawn as the card opens, so it shows before its step. Faults never wait on each
  other (`state.faults`, a list): at 100 percent every step that has faults draws all of them (the user,
  2026-11-08 and 11-11), but one of a `single` group (the fire detector test's three, 11-14); below that, a step draws one at most. Malfunction finds the seen faults of the open step and those before it first, so
  CABIN DOOR OPEN stays lit while an earlier step's fault is found. The fuel gauge's current
  limiter fails only once the right generator is off after the left start (the start broke it). Before Start and Before Takeoff now run on the model too (Before Start: boost
  pumps 11 A each; the lamp test lights all 30 cells of the panel, blanks included, from the
  poster's `lampTest` grid; the fire detector test is one 3-second turn, the knob being
  undrawable through its zones). The runup's lever
  moves are scripted for the student once the control is clicked (`script`), and the
  autofeather and auto-ignition lights follow torque (410/225 lb-ft, 9718), the feathering one
  flashing. Fuel quantity counts down from the fuel flow on the fuel panel's gauges; prop amps
  read on the main panel. Shots still wanted are in that folder's `filming-list.md`. The
  poster's gauge windows (`readouts` on the main region) show its digits, drawn larger than
  the window so they read at page width, and the needle-only gauges (oil, battery,
  generators, suction, pneumatic, oxygen) carry digits as the instructor station's repeater
  draws them. A stopwatch, drawn as an iPad on a stand left of the pilot's PFD (`stopwatch`
  box), is the elapsed time clock the student runs: the whole iPad answers for it, as the ET
  keys do, and either starts or stops it. Under it in small red is the starter's actual time.
  N1 off the plateau answers the condition lever, never the generator (the user's ruling). The GEN OUT and IGN IND lights are lit by the
  model, not by a `shows` ring. Size readout text in container units on the child only:
  the box's own padding in `cqw` or `%` swells the box. Every curve is from the sim repeater
  clips catalogued in `_reference-docs/T44C Advanced/Fundamental References/Quadfold Videos and
  Photos/engine-videos.md`, timed from its own input. When an input belongs is the FTI's (`gate`);
  a click before then is refused with the reason. Normal, long (N1 50 percent 41 s after the
  starter), hot, hung and three no starts (no light-off, no fuel flow, no rotation; the sim's,
  2026-11-08), or Random, drawn per start and never shown, are picked right above the checklist
  card; with no rotation the condition lever, already at cutoff, opens Abnormal Start. The
  gauges are dark until the battery is on (oxygen, and the battery volts and amps on the hot
  battery bus, excepted, so one boost pump drawing nothing shows before the battery). HIGH IDLE to LOW IDLE takes about
  8 s; the feather time constant is 11 s. A poster spot may be `free` (CockpitPoster): it fills
  only a step that names it and is never marked wrong, so the annunciator DIM knob (a click runs its check: the
  lit lights fade evenly to out and back to full bright, twice, 1.25 s a cycle; `annLevel`) and the FUEL QUANTITY TOTAL-NACELLE switch (nacelle 61 gal at 6.75 lb, NATOPS §2.9) work any time. Runup 8's
  late switch faults show once torque is below 360 or 160 with the light unchanged, and finding
  one stops the test (`stopTest`). The hot
  start runs on past the clip to 1150 °C (the user's figure). A second condition lever press
  during a start cuts the fuel and opens Abnormal Start with its step 1 done (EPDrill
  `abortedBy`), from the Hollywood checklists too, which do not list it (EPDrill `detours`: a
  procedure shown over the card until Previous or Next). Once a start is aborted or done, the
  slot over the card says which start it was. Text goes in that slot, never in the side
  columns, which hold only controls (the user, 2026-11-04). The left start finds the right engine at HIGH IDLE
  (the FTI's step 8 to 23), and a right generator goes on only at 70 to 73 percent N1. The
  generators share one load, split evenly between those on line (9716: 0.75 alone, then
  0.38 and 0.39), the bus's own plus what the battery start is owed.
  Don't add a curve no clip shows.
- The Hollywood set has `crew` (EPDrill): while the open step is theirs, a box the card's height
  left of it for LS/PF, right of it for RS/PM, and a small one under the card for OBS (the user,
  2026-11-11), absolutely placed outside the card so nothing moves.
- **Voice Checklists** (`/t44c/eps-limits/voice`, `T44C/VoiceChecklists.js`, script in
  `T44C/voiceScript.js`, tested): the Hollywood checklists read aloud for one student (the user,
  2026-11-12). Every checklist but the two start procedures. The student picks PF or PM; the browser's speech synthesis says the other seat's
  and the observer's lines, and its speech recognition moves on when the student stops talking
  or says the line's last word (Next and the space bar where it can't listen). The PM reads
  challenges; a memory step's challenge is said in the PF's first line; `act` lines and radio
  calls are shown, not spoken. No engine model, no comms. Recognition needs a secure page
  (https or localhost). An iPhone's recogniser dings at every start and hears nothing through
  Bluetooth earbuds (the user's Powerbeats Pro, worn for their mic), so the default "AI
  continues when you stop talking" recognises no words: it opens the mic once per run
  (getUserMedia) and watches its level, from the "Mic activation time" before or after the
  computer's line ends. "Say your call" is the recogniser, with spoken commands; "press your earbud"
  plays a looped silent WAV to get the button presses (Media Session). Voices are known by
  voiceURI (an iPhone lists "Tom" twice, compact and Enhanced); Apple's gag voices are cut by
  name and the Eloquence family, never the whole com.apple.speech.synthesis family (real
  voices live there); "Show every voice" lifts the filter. The PF opens every checklist by its
  title; the PM answering its own challenge waits 2 s (`PM_ACTION`); a reply's `after`
  (t44cNormals.js) is a wait before it (0: the PM answers at once). The Full Anti-Ice/Deice
  Check is not on the voice page's list: Settings picks pitot heat only or the full check for
  Before Takeoff 6, and the full one is said there in place of the step's own lines (`branch`,
  `insert`, `inInsert` on its replies).
  **The voice is recorded** (since 2026-11-12, the user: an iPhone's downloaded voices are not
  offered to web pages): every line in Amazon Polly's generative voices (PM Matthew, PF
  Stephen, OBS Ruth), one MP3 per seat and words in `public/voice/t44c/`, listed in
  `T44C/voiceClips.json`. **After changing any checklist line, run `node
  tools/t44c-voice-record.js --record`** (maintainer, `aws sso login`): it records only the
  lines it lacks, about $30 a million characters, the whole set about 10¢. A line without a
  clip falls back to the browser's voice.
- A step that only looks at an instrument is `look: true` (t44cNormals.js), and so is, in
  effect, a step whose control is in and which is missing only instruments (`glances`, set from
  `GAUGES` there). Clicking a later step's control with nothing but such steps between does
  them too (EPDrill `lookAhead`), and only once that click is taken: a click the gauges refuse
  passes nothing. The elapsed time clock is operated, not a gauge.
- **The T-44C's sets are tabs** (since 2026-12-04, the user): EPs | Limits | Hollywood | SSE Cases |
  Interactive EPs (hidden from the bar, reached by its address, until the user lists it), one shared drill (`T44CEPs`, EPDrill `setId`/`onSet`, no Checklists dropdown);
  a practice button switches tab. No tab or title says Cockpit.
- **EP recognition** (`/t44c/eps-limits/interactive`, tab **Interactive EPs**, since 2026-12-04, the user): the
  poster shows a failure's gauges and lights, the student picks what failed, which side and which
  EP (`RecognitionPick` in `T44CEPsLimits.js`), then does the EP on the poster. Data
  `T44C/t44cRecognition.js` (tested), gauges `t44cRecognitionStore.js` (the engine store's face,
  so `CockpitPoster` draws it; EPDrill's set flag `recognize` locks the card until named, and a
  click while locked goes to the store's `inspect`: the boost pump's crossfeed check, NATOPS
  §15.10.3). Scope: memory EPs and the -1C back page that gauges or lights show, plus Boost Pump,
  Transfer Pump and Prop Linkage Failure (NATOPS Ch. 15). Failure names, `why` and steps are
  NATOPS's words. Baseline is the user's (near max continuous at 1900: 1500 ft-lbs, ITT 780,
  N1 100.8, FF 390, oil 55 °C / 99 psi, 1000 lb a side); `FLAMEOUT`'s windmilling figures are
  placeholders awaiting the user's sim numbers. Not in Game Mode. Cards are failure × stage
  (`FAILURE_SCENARIOS[].stages`, `rec-<failure>-<stage>`, only where NATOPS gives that stage's
  EP). Layout (the user): Random EP alone (any stage, a card never the one showing); Stage,
  Failure?; EP?, Side?; Check, Reveal, Play. Stage shows the card's own stage. Steps that are not
  memory items are `shown` (printed, EPDrill; a click or Skip still marks them). **Single-engine
  cruise** (`se`): one engine secured (`SECURED`, GEN OUT lit) for the current limiter cases of
  NATOPS §15.13.1 b and c, two failures to choose between (same side: that PFD dark, a region's `screens`, and fuel quantity 0;
  opposite: battery discharging), EP Generator Failure from step 4. A red annunciator coming on
  (`RED_LIGHT`, NATOPS Figure 12.2-1) flashes FAULT WARNING; pressing it resets it (the store's
  `press`, which CockpitPoster asks before a click goes to a step), and a red light coming on
  again flashes it again, one lit as a card opens included. A generator is off line (GEN OUT,
  load 0) with its N1 below `GEN_OFF_N1` (40, the user's). No Previous/Next or order button on
  Recognition (EPDrill `recognize`). A card shows the whole EP, every branch (the user): `fork` is the way
  this failure goes, a branch's steps carry `branch`, the first decision or note of each branch is
  its answer (`opt`), the shutdown checklists' decision line carries both as buttons (`ask`).
  EPDrill asks once the steps before the tree are in and takes no step past it until it is right;
  the other way fades. Play picks it itself. On deck reads the Engine Runup's opening low idle, steady. Every failure starts normal and eases in after
  `ONSET`, on opening as on Play (the user). **Reveal** fills the answer;
  **Play** (the user: seeing an EP matters more than clicking it) runs normal flight for `ONSET`,
  the failure, then each step (EPDrill `playEp`: Hint's ring, then Skip's fill, `PLAY` timings),
  with Pause/Resume/Restart. Steps move the gauges by `EFFECTS` (matched on step text; plural
  levers move both engines; `down`/`up` never reverse a gauge; gang bar darkens all, NATOPS
  §15.7); figures marked ESTIMATE there are the site's. A tree is a slash path (`fork:
  'drops/normal'`, two levels for the loadmeter's two tests); a decision with no step after it is
  still asked. **Choose EP** (beside Random EP, always reading "Choose EP") opens a failure named,
  at this stage if it has one. **Secondaries** (2026-12-04): prop fails to feather (the shutdown
  checklist's third way, Alternate Prop Feathering printed under it), starter-assisted airstart,
  loadmeter over 1.0 (relay, charge rate, ground fault), landing gear fails to extend (approach
  stage), prop deice zero / over 23 A, and **pressurization** (restored, not restored): altitude
  on the pilot's PFD, cabin altitude by the standard atmosphere (`cabinOf`), differential and
  cabin climb live, ALT WARN at 9,750 ft cabin, PRESS CONTROL breaker. A card with `lead` waits
  for that control before it fails (the store's `press`). A printed step no spot or button claims
  is clicked on the card (`tap`, set by `cardOf`; check-posters skips them); add no poster button
  for one. Hint rings a tap step, a tree's right way, or the lead. Painted lamps put out are
  `screens` with `lamp: true` (the gear lights); what a check finds that the panel does not draw
  is the scenario's `says`, shown under the stage. The generators share one load
  (`GEN_SHARE`), and a generator that dropped off line stays off until reset. Recognition keeps
  no fixed card height.
- T-54A: two sets, EPs | Checklists (`T54A/t54aNormals.js`, NATOPS Ch. 7). NATOPS §7.2 keeps
  memorized flows apart from read checklists, so the page does: flows are typed and asterisked
  and drilled only with the EPs, under "Include Flows" (an `extra` with its own footnote);
  checklists are `read` and never asterisked. A flow row's `who` is its table column (LS/RS or
  PF/PM), `num` that column's number. The T-54A poster has no target covering a whole panel:
  each control answers for its panel (`Engine Instruments`, `Fuel Panel`, `Lights`…).

## T-44C Pattern Work

`/t44c/pattern` (`practice/t44c/pattern/`, since 2026-11-19): a model T-44C flying the VFR pattern
round the runways at Cabaniss and Navy Corpus (no wind). Comms (every spoken line) pop in
and out: PF box left, PM box right, and the radio box laid over both while Tower or the PM
transmits. Below them an FTI procedures box, always on, holds the newest two `do` steps. Then
the pattern box: one line of boxes, a flight parameter each (bank and an estimated pitch included; no bank
in the sketch notes while the angles are in dispute),
over the drawing, which carries the user's sketch notes (`NOTES`) and whose circles jump the
pass to that point. No sound (the user, 2026-11-19). Torque 1000 ft-lbs crosswind and 600
downwind are the user's.
**A racetrack** (the user's ruling): two half circles 1 nm across (1 nm over the sketch's bank
angles, so about 23°), the crosswind turn 1,000 ft past the departure end at exactly 500 ft
(level there if reached early), climbing a steady 770 ft/min at 1000 ft-lbs to 800 ft (the BI
model's rate, the user's choice 2026-12-09), then 600 ft-lbs level (the user's figures; NATOPS Ch. 27 has no gear-down, approach-flap climb chart), the 180 abeam the groove and the start of the approach turn,
the groove 1,200 ft from the threshold at 250 ft, aimed straight at the intended point of landing 500 ft
past the threshold (the user, 2026-11-24). Pattern types: approach flap, no flap, full
flap, SSE (from an SSE wave-off at 200 ft), SSE full stop, and Cases 1 to 5 (a touch-and-go, the
simulated failure, a touch-and-go).
**How a pass ends** (the user, 2026-11-20): every pass, single-engine and Cases included, ends in
a touch-and-go, the gouge's "simulated full stop" (no SSE full-stop brief, cleared for the
option, the rest of a Case's shutdown checklist treated as done on deck). The SSE full stop is
its own pattern (`ssefs`): the brief before the 180 (FTI p. 1-42: none without it), cleared to
land, the rollout. The MCG grades it once in FAM42; the FTI's Case 5 "SSE full-stop procedures"
text is for a real failure. A **Wave off** button, drawn on the pattern under the final between
the runway and the "~2 football fields" note, over the aircraft (`WaveoffOnMap`; dimmed but from
375 ft on the approach to the touchdown, `waveoffWindow`; the user, 2026-11-20) lets the student
call it; one called in the approach turn finishes the turn onto the runway heading as it climbs: `waveoffOf(pass, t)` gives the pass it
begins, `buildPass(id, …, from)`, flown from where the aircraft was. On one engine at 200 ft or
above an SSE wave-off into the SSE pattern (SSE full stop again off that pattern); below 200 ft,
and on two engines, a wave-off on both (NATOPS §12.1.1), into the same two-engine pattern. Memory
items NATOPS §16.2/§7.18, every one said aloud (the user, 2026-11-20): PF "Power max continuous"
(two engines "Power set", R&I Whiskey: say what is set), "Flaps are approach" when they already
are (R&I Whiskey; "Flaps are up", or "Flaps approach" : "Approach" from full flaps), "Landing
gear up" : "Landing gear selected up", "Landing gear up", "Flaps up" : "Up", "Props 1900".
"Clear left, going left" only just before the crosswind turn. A Case 4 or 5 waved off on one
engine then calls for the rest of the shutdown checklist (FTI p. 1-40 note 2; `rest`). Every
touch-and-go takes off on both engines (NATOPS §12.1.1). The IFG's 4,490 × 75 ft serves an SSE
touch-and-go, so only the SSE full stop needs 4,900 × 100 (`sseFullStop`).
`patternModel.js` is pure and tested: a pass is a chain
of legs, each with its airspeed and altitude, timed by flying it; touchdown to rotate and rotate
to 300 ft keep the user's stopwatch times; 120 KIAS comes a few seconds after rotate.
Two fields, Cabaniss 13 and Navy Corpus 13L (`FIELDS`, runway ends from OpenStreetMap); a
Satellite view lays the drawing over USGS National Map aerial tiles (Esri's had cloud over
NGP), turned and scaled to the runway (`siteOf`). The sketch notes are the user's (PPTTT is power, pitch, trim, turn, talk); no line is tagged Technique (the user, 2026-11-20); the cases'
crew lines are `T44C/t44cCases.js`'s Figure F-1 wording.
**The cases' spoken lines** (the user, 2026-11-19): crews say what they set, never NATOPS's "As
required" (Case 1: "Power max allowable, landing gear up, airspeed 102."), in the on-wing gouge's
words with no tag (the user), the PM's answers that nothing prints as Generated comms. The FTI's
momentary hold after the first three items is a step in the FTI box only; the PF asks "Did the
prop feather?" and "Is it a fire or fuel leak?". Their answers are drawn per pass (`drawCase`:
no feather 25%, fire 25%, fuel leak 25%). A no runs NATOPS §15.14.3 Alternate Prop Feathering
step by step, the PM reading and the PF answering (generated), unless it would hold the
crosswind turn, delay the 180 or run the talk past the 90: then the instructor says it feathered
(`buildPass`; the user, 2026-11-20). A yes runs the F-1 firewall, extinguisher and bleed air
items, every simulated one answered "Simulate" (the PF too, for the right extinguisher and the
bleed air). Then "Declare an emergency.", "Continue the checklist." and steps 7 to 18 of NATOPS
§15.2 (PM reads, the left seat answers its own; failed-engine switches "Simulate"; generated),
"Hold the checklist." where the Landing Checklist needs the time (`holdAt`). The Landing
Checklist is never interrupted (FTI Case 3 note 2): it runs whole before the 180 call or after
Tower's answer, and the crew is quiet while the radio is (`hush`). Case 3 comes in two (the
user, 2026-11-20): before midfield (clean up, gear and flaps up, Landing Checklist again before
the 180) and past midfield (`case3b`: no clean-up, the checklist already done). **Keep to the normal pattern**
(the user: it is shared with other traffic; a change is the exception). `buildPass` flies a pass
again only where the calls cannot fit: Case 1 holds the crosswind turn until the prop is
feathered (FTI p. 1-38, about 1,300 ft on, 2,300 with the alternate checklist), and the Landing
Checklist may run into the approach turn but must be done by the 90 (p. 1-40); only when it
cannot is the 180 delayed (p. 1-36), in 400 ft steps to the least that works (only Case 3 with a
fire, a fuel leak or an unfeathered prop, 800 to 2,800 ft), the approach notes moving with it.
Calls are spaced about as fast as a crew talks; the 90's "Down and locked" waits for a Case 4
shutdown item in progress. The SSE full-stop
brief `yields`: gone at the next spoken line. The PM answers "Speed checks, flaps approach".
**Break** is a choice in the dropdown (`buildBreak`; the user, 2026-11-19): the page opens on
Approach flap at the touchdown and every other pattern starts there, no break; Break flies the
break and then goes round the approach-flap pattern from the touchdown. On every pattern a
circle at the break entry flies a break into that pattern (`buildBreak(id)`): no flap keeps
the flaps up, the engine-out patterns come in as the approach-flap one does. FTI p. 1-29: 1,000 ft, 200 KIAS on the overhead offset
150 ft to the pattern side; "numbers for the break" at the approach end, Tower clears the left or
right break (generated), and it breaks at the departure end (the user); one constant-bank idle turn
(about 41°) to a mile abeam, flaps below 174, gear below 155, then slow to 120 and descend to 800
on the downwind, from where it flies the approach-flap pass to the touchdown. While it is flown
the break's notes replace the pattern's; once on the downwind its line is rubbed out after the
aircraft and the pattern's notes come up. Its circle at the break entry is on every pattern.
**Every runway at both fields** (`RUNWAYS`): Cabaniss 13, 18 left and 31, 36 right; Navy Corpus 13L,
31L, 36, 4 left and 13R, 31R, 18, 22 right (course rules). All drawn 5,000 ft but 13R/31L at 8,000
(the crosswind turn and the break follow the length). The model works in a frame with y toward
the pattern side; a right-hand pattern is drawn mirrored (`frameOf` in PatternWork.js: lines and
circles mirrored, words placed where the mirror puts them but not flipped), and `siteOf` puts y
on the runway's right. The 180 call stays the ME FTI App. B wording ("left/right 180, three down
and locked"); the course rules' "180, gear down" is another field's.

**In the Practice Flight** (`/t44c/practice`, since 2026-11-19, the user): from the initial call
(Navy Corpus's, Cabaniss's, or Tower's "report the numbers" after Sunrise) the pattern is flown on
this model in place of the step card and map (`practice/t44c/PatternFlight.js`, which imports
PatternWork's exported `Comms`, `Gauges`, `PatternView`, `Procedures`, `frameOf`,
`waveoffOpen`; keep those exports). The break first (approach flap; no numbers call where Cabaniss cleared the break at the
initial), then at every touchdown the flight pauses and asks the next lap (`patternLaps.js`: a
lap is a `fly` step, `lap` the pattern id, its spoken lines go into the flight log as said). The
Wave off button ends a lap where it is pressed (reducer `waveoff`: `waveT` on the lap, `from` on
the choice after it): after an SSE wave-off the choice is SSE or SSE full stop, flown on from it
with the same engine; after one on both engines any pattern, a two-engine one flown on from it,
and no Full stop. Full stop (Navy Corpus) ends the flight, Depart Cabaniss leaves. Any other lap
starts from its own start point: the aircraft jumps there.

## T-44C BI Patterns

`/t44c/bi` (`components/bi/`, since 2026-12-07, the user): the turn pattern, Oscar, Bravo, Charlie and
Yankee flown on buttons: torque (50 ft-lbs), AOB (5°) and nose (½°), each with a **Next** that jumps to
the pattern's next setting. Map above, PFD lower left, torquemeters, buttons and clock lower right.
The aircraft goes where it is flown, over a faint line of the pattern flown right; nothing is graded.
- `biModel.js` is pure and tested. It is tuned to the BI gouge's settings (sim instructors' numbers, the
  nose attitudes partly estimates), not worked from aerodynamics; the correct line is flown on the same
  model (`idealFlight`).
- `Pfd.js` follows NATOPS Figs. 20.3-2 to 20.3-7 and the poster's colours: HSI in the 360 format,
  decluttered only as far as the aircraft's can be. NATOPS lists no NONE for the NAV source, so no
  source is VOR1 flagged red: course pointer, 315 until typed over (the
  user), no deviation bar, scale or TO/FROM. The heading bug has only Next and Sync; the altitude
  bug's Next is the next target altitude on the chart, the Charlie's 5,000 at e and 7,000 at h
  included, by the clock alone (`nextLevel`): in a level it is already the one after. The stopwatch
  beside the buttons can be hidden (`showClock`), leaving the PFD's ET as the clock (the user). Beside the map is the side view (`BiProfile.js`).
- The letters' circles on the map jump there (`marksOf`), five seconds before, the clock running at
  the FTI's time. The map is to scale, so unlike the FTI's figure the Bravo's circles overlap. Dark in both themes. Its pitch scale is wider than the aircraft's.
- The airspeed tape's low speed cue (Fig. 20.3-4 item 8) runs up to `issOf`: Fig. 11.7-1's 9,000 lb stall
  speed plus the middle of the stall horn's 4 to 10 knots, 91 clean as in the user's sim, never moved by bank; the readout is yellow
  within 5 kt of it and red at or below (the yellow margin is the site's guess). From Vmo (227, `VMO`) up the same
  column is drawn, and the readout is red over it; the ESIS has a red band at both ends.
- **Random drift** (a checkbox): each press misses a little, afresh (`missOf`), and on a timer a control is
  disturbed by an error that wavers and dies away (`driftOn`), ended by touching it. Only the instruments
  show either; the panel reads what was aimed for, and ± goes to the next step from what is had. Next goes by the
  pattern's clock (`settingTimes`, `offered`), never by the bank. Torque, AOB and nose always offer the same letter's
  settings, unchanged ones too (`Hold`). The VSI lags (`vsi`, settles in 7.5 s; PHAK says 6 to 9).
  The menu at the foot of the page sets how much (`TUNING`), and adds creep, off by default: a control
  wanders off and stays off until touched.
- The turn pattern is untimed: no clock, and its Nexts go by the turning (`turnOn`). Its first turn may be
  begun any time, either way, and the map then puts the aircraft at a.
- Keys: W/S nose up and down, A/D roll, up and down arrows torque, space plays. A tap is one increment;
  a key held past 250 ms runs the setting on (600 ft-lbs, 25° bank, 4° nose a second) and goes on to the
  next increment when released, the panel showing that increment while held, the aircraft keeping
  pace with the key rather than lagging at its own rates (the user).
- The Yankee picks the engine out (100 ft-lbs, NATOPS's zero thrust at 1900 rpm) and has one button for
  approach flaps and gear.
- **Stalls, Unusual attitudes, Free flight** (2026-12-09, the user): `free` in `PATTERNS`, no line, no letters,
  no clock, the map off until shown (`showFreeMap`); Next steps through `stepsOf` in order (the ME FTI §104.4 entries' torque and bank, ending in
  max continuous, 1520; §202.1's recovery). Flaps (up, approach, full) and gear are their own buttons on two
  engines; their drag and nose are the site's estimates. Stall speeds are NATOPS Fig. 11.7-1 at 9,000 lb
  (`stallSpeed`, bank and power included); the STALL WARNING light (grey lens, light red lit, as the poster) 7 kt above, the buffet (the instrument shakes)
  4 above clean (the user's) and with the stall at full flaps. Indications only (the user): stalled, it sinks
  and rocks its wings but never breaks. An unusual attitude is set up with the instruments covered
  (`unusualAttitude`, 3 s), then "Your controls".
- **ESIS** (a checkbox on `ESIS_OK`, the I2103 CTS's ESIS maneuvers: Oscar, stalls, unusual attitudes,
  free flight) replaces the PFD with `Esis.js` (drawn as the cockpit poster's; the vertical speed is the box under the
  altimeter setting, with no lag, the user)
  and `TurnSlip.js` right of it: the needle only (no yaw, so no ball); the needle a plain rectangle under the fixed white index
  (wide top, a neck the needle's width); at standard rate its top corner meets the neck's foot corner (the user). Past 10° the ESIS ladder marks every 5°, unlabelled. No approach turn stall on the ESIS (FTI §204.2).

## Instrument Navigation

`/primary/inav` (`components/inav/`, since 2026-12-04, the user): radial intercepts,
point-to-point, arcing and holding round CRP (Corpus Christi VORTAC, 115.5, `VOR` in
`inavModel.js`), a map above a heading-up HSI between two control columns (the user,
2026-12-04): left, a large stopwatch, then heading, heading bug and course boxes, then the turn
(left, level, right, one row each); right, play and speed, wind, map options, then the hints. The site sets
the task (a clearance, a random start) and grades nothing. A point-to-point or holding fix is
40° to 140° of radial from the start, so the heads are well apart (the user: no fix along the
radial you're on or its reciprocal). `inavModel.js` is pure and tested; turns are integrated
exactly, and the page steps at most a second at a time so the track keeps its curve to 50×.
- `Hsi.js` follows NATOPS Fig. 1-59 (Dial) Sheet 2 and pp. 1-116 to 1-118, not the phone app the
  user brought as reference (`_reference-docs/T6b Primary/inav/`): VOR source, white CDI,
  bearing pointer #1 green on the VOR, its circle on the head (toward the station) with the
  line stopping at the circle's edge, the tail plain (the user, 2026-12-04; as #2's symbol, a
  stem into a diamond and two lines out, never crossing it), #2 OFF, magenta heading bug, the
  orange ground track diamond
  only with wind. The heading readout's digits are one size (the user). VOR deviation is 5° a
  dot (inferred from the FTI's localizer "1.25° per dot, 4 times more sensitive"). Clicking CRS,
  the heading bug caption or the heading readout focuses its box.
- No sub-nav (the user): a bar above the clearance picks Single (round keys, one kind) or
  Mixed (checkboxes, at least one); the old `/primary/inav/<tab>` paths still open, read once
  as the kind to start on. Changing the kind sets a new task. **Custom task** beside New task
  opens a form (the start as radial, DME, heading; the task's own figures; `customTask`, tested)
  whose task is flown whatever is ticked (`custom`); the next one follows the ticks.
- Hints, all listed all the time in the right column, grouped by the task they serve (Point to point,
  Radial intercepts, Arcing, Holding), greyed when the task in hand has no use for one, all off
  again with each new task, chained ones too (the user). The leads are the FTI's (§605, §607;
  `leadDme`, `leadRadial`): radial to arc, a lead point DME 0.5% of groundspeed short of the
  arc; arc to radial, a lead radial (60 / DME) × that short. Each lead is given twice, for a
  standard rate turn (0.5%) and for half standard rate (1.0%, the FTI's note). Every hint but
  holding's is on the HSI (the user): the leads' figures in yellow under the DME, the lead
  radials yellow marks on the card (filled SRT, hollow ½). Clicking the turn already selected levels the wings. The user asked for them the other
  way round; the FTI names them so. Also: ruler on needles (eighths, quarters labelled, drawn over the needles),
  the pencil (aircraft to fix only; a line through the centre gives the answer away, the user),
  the 20° arc, and on Holding the holding pattern and the entry (`holdEntry`, AIM Fig 5-3-4: parallel
  the 110° wedge on the holding side beyond the fix, teardrop the 70° wedge on the non-holding
  side, the turn back from a parallel toward the holding side as the IFH says; from the heading to the fix, kept inside 2 NM). Yellow on the HSI, which NATOPS doesn't
  use. Sectional, spiderweb, track and magnetic or true north up are map options, not hints;
  Hide map sits at the map's top right.
- Arcing starts half the time tracking a radial to the arc, half with a point to point to a fix
  on the arc (the user).
- **A task done, the next follows on from where the aircraft is** (every tab; `progress` and
  `nextTask`, tested; the user, 2026-12-04): an intercept is done within 2 radials tracking the
  right way (30°), a point to point within 0.5 NM, an arc after 10 radials within 0.5 NM of it
  the way cleared (so an arc names no radial to stop at), a hold back over the fix inbound at
  least 150 s after first reaching it (the site's rule). Chaining: arc to radial carries on round
  the arc to a radial 30° to 90° ahead; radial to arc carries on along the radial to an arc 3 to
  6 NM on; radial to hold holds on that radial ahead or at the VOR; anything else, arc to hold
  included, starts with a point to point.
- The T-6B on the map is drawn in feet to its own proportions, in the T-44C model's manner
  (white, red tips, tailplane and fin, anti-glare panel, tandem canopy, insignia).
- The map is the VOR's magnetic north up. The sectional is the site's own seamless join of the
  FAA's San Antonio and Brownsville GeoTIFFs at 28° N (`tools/inav-sectional.py`, numpy and
  Pillow, no GDAL; writes `public/inav/crp-sectional.webp` and `inav/sectionalImage.js` with
  the edition), true north up round CRP; it does not update itself, so rebuild it from a newer
  edition when wanted. The FAA's ArcGIS tiles (levels 9 to 12, which show the two charts' white
  seam) are fetched only where the map reaches past it. Both are turned by CRP's 9° E declination (1965) so its printed compass rose agrees
  with the radials; only the tiles under the map are fetched, at the least level giving about
  1.5 chart pixels a device pixel (`chartTiles`).
  The VORTAC is drawn as the chart prints it.
- On a touch screen a finger inside the compass card turns it and one on the aircraft drags it,
  both only while paused; anywhere else on the HSI or map it scrolls the page (the user).
- Every map line is drawn twice, a white halo under a dark line (`Haloed`), so radials, rings,
  task lines and the track read over the chart's own linework.
- `.inav-stage` has its own height (`100vh - 230px`, the window less what sits above it) so,
  as a size container, it can size the map and HSI from the window; without one Chrome reads
  `cqh` as 0. The page itself grows with the side columns (a fixed page height let the hints
  run over the footer). Three columns or one, nothing
  between (the user: two columns read badly): under 900 px one column, at most 680 px wide:
  task bar, clearance, map, HSI, the turn on one row (L SRT, L ½, Level, R ½, R SRT),
  Play/Restart, speed and TAS on one row, the three headings, the clock, then wind, map and hints folded behind one button (the side columns
  are `display: contents` there so their sections take `order`).
- The HSI is an instrument face, dark in both themes; the menu is PSM's (`.inav-*`), never
  PFD-styled. Each tab mounts its own trainer (keyed). Settings: localStorage `inavSettings`.

## Page views

The site counts its own views; Netlify sees only a visit's first page. `src/components/pageviews.js`
(hooked in `App.js`) sends the page once the address settles (a redirect is one view), from
pinksheetmafia.com only; a visitor is a browser per Central day, kept in localStorage, and nothing
identifying is sent. `lambda/discussApi/pageviews.mjs` adds to table `PageViews` (PK `day`, SK
`path`; `#total`, `#school/<school>` and `#section/<section>` rows, since visitors can't be summed
from pages); `page-stats` reads it with `X-Stats-Token`. Any `#` row is not a page. The Google Sheet pulls it via
`tools/pageviews-sheet.gs` (Apps Script, pasted into the sheet); the weekly report has a Site
traffic section.

## About pages and stats

`about/SchoolStats.js` + `about/stats.js`; each tab's `stats` in the page's `CONTENT`. Everything is
counted from data, never typed; missing figures are omitted, not zero. Flights/sims counted by
event number ≥2000. `pickCourseRows` chooses course-length rows per school. Server-side figures are
seeded from `about/serverStats.js` — **re-run `tools/about-stats.js` after publishing**. It loads
`stats.js` via `tools/lib/loadSrc.js` (Babel CJS, no JSX), so shared counting stays pure in
`stats.js`. `about/platforms.js` is a hand-kept per-aircraft table; to do: a single platform
registry.

## Tools

- `tools/convert-images.py` — PNG→WebP for `public/`, archives originals (Pillow; `--dry-run` first).
- `tools/discuss-inventory.js` — regenerates `discuss-inventory.md/.json` (Primary) and
  `discuss-inventory-<school>.md/.json` (`--school=nife`, `--school=advanced`) from the mirror;
  use it to sweep a new reference publication across all items. Never hand-edit.
- `tools/discuss-audit.js` (local, gitignored) — checks pages against the PDFs they cite (composed
  sentences, unsupported/off-page numbers). Advisory; findings mean "open the book".
- `tools/discuss-lint.js` — heading, prose, citation and id rules (`tools/lib/discussRules.mjs`).
  Flags: `--stage`, `--slug`, `--headings-only`, `--prose-only`, `--list`, `--from`, `--strict`.
  Errors: `unsourced-block`, `thin-justification`, `retired-content`, lost section ids. Prose rules
  are advisory, and a clean run isn't proof of compliance. `NOUN_ING` and `PROPER` are heading
  allowlists. **`--snapshot` writes `tools/discuss-ids.json`**: snapshot before an editing pass,
  never during.
- `tools/t44c-syllabus.js`, `tools/nife-syllabus.js` — seed syllabi via `import-syllabus`. They
  seed and do not republish; see Mounts and programs.
- `tools/extract-jppt-flow.py` — see Course-flow chart.
- `tools/weekly-report.mjs` — prints the weekly community-activity report that the `weeklyReport`
  Lambda emails on Sundays (`lambda/weeklyReport/report.mjs`, shared; setup in its README). Keeps
  its own vote snapshot in gitignored `_weekly-report/`, so local runs never change the email.
