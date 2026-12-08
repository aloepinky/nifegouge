// Works every EPs/Limits page the way a student does, in a real (headless) Chrome: every limit and
// EP step typed a key at a time in table, Random, Single and Game Mode, and the buttons pressed
// part way through. Prints what went wrong; changes nothing.
//
//   npm start                                   (or any copy of the site)
//   PUPPETEER=<folder with puppeteer-core in node_modules> \
//     node tools/eps-limits-e2e.mjs [school ...] [--only=table,random,single,eps,epclick,game,buttons]
//
// puppeteer-core is not a dependency of the site: `npm i puppeteer-core` in any other folder.
// Every request that is not a GET is refused, so no score, vote or edit can reach the live server.
// The answers are read off the page itself (All Answers, Reveal Answers), so this holds none.
import { createRequire } from 'module';
import path from 'path';

const req = createRequire(path.join(process.env.PUPPETEER || process.cwd(), 'x.js'));
const puppeteer = req('puppeteer-core');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SITE = process.env.SITE || 'http://localhost:3000';
const KEY = Number(process.env.KEY_MS || 120); // a key every 120 ms is about 100 words a minute's half
const SCHOOLS = ['nife', 'primary', 't44c', 't54a', 'th73a'];

const args = process.argv.slice(2);
const only = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const schools = args.filter((a) => !a.startsWith('--'));
const want = (t) => !only.length || only.includes(t);
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

let bugs = 0;
const bug = (where, what) => { bugs += 1; console.log(`BUG  ${where}: ${what}`); };
const ok = (where, what) => console.log(`ok   ${where}: ${what}`);

async function open(browser, url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1500, height: 1000 });
  await page.setRequestInterception(true);
  page.blocked = [];
  page.on('request', (r) => {
    if (r.method() === 'GET') return r.continue();
    page.blocked.push(`${r.method()} ${r.url()}`);
    return r.abort();
  });
  page.on('pageerror', (e) => bug(url, `page error: ${String(e.message || e).split('\n')[0]}`));
  await page.goto(SITE + url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.limits-eps-container input, .limits-eps-container button', { timeout: 30000 });
  await wait(800);
  return page;
}

const press = (page, text) => page.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(t) && !x.disabled && x.offsetParent);
  if (b) b.click();
  return !!b;
}, text);

// The answer boxes on screen, in page order (never EPDrill's hidden sizer, which is readOnly).
const BOXES = `[...document.querySelectorAll('.limits-eps-container input[type=text], .limits-eps-container textarea')].filter((e) => !e.readOnly && !e.disabled)`;
const boxes = (page) => page.evaluate(`${BOXES}.map((e, i) => ({ i, v: e.value, c: e.className, near: (e.getAttribute('aria-label') || (e.closest('td,li,.epl-step,.epl-single-card') || e.parentElement).textContent).trim().slice(0, 70) }))`);
const focusBox = (page, i) => page.evaluate(`(() => { const e = ${BOXES}[${i}]; e.focus(); e.select(); })()`);
const focused = (page) => page.evaluate(`${BOXES}.indexOf(document.activeElement)`);
const hinted = (page) => page.evaluate(`${BOXES}.findIndex((e) => e.classList.contains('correct-answer-hint-input'))`);
const green = (b) => /(^| )correct-answer( |$)/.test(b.c);
const type = (page, text, ms = KEY) => page.keyboard.type(text.replace(/\u200B/g, ''), { delay: ms });

async function limitAnswers(page) {
  await press(page, 'All Answers'); await wait(300);
  const all = await boxes(page);
  await press(page, 'Reset'); await wait(200);
  const left = (await boxes(page)).filter((b) => b.v);
  if (left.length) bug('limits', `Reset left ${left.length} boxes filled`);
  return all;
}

async function table(browser, s) {
  const page = await open(browser, `/${s}/eps-limits/limits`);
  const key = await limitAnswers(page);
  const blank = key.filter((b) => !b.v);
  if (blank.length) bug(`${s} limits`, `All Answers left empty: ${blank.map((b) => b.near).join(' | ')}`);
  for (const b of key) {
    await focusBox(page, b.i); await type(page, b.v, 15); await wait(80);
  }
  await press(page, 'Check Answers'); await wait(300);
  const now = await boxes(page);
  now.forEach((b, i) => { if (!green(b)) bug(`${s} table`, `"${key[i].v}" typed for "${b.near}" reads "${b.v}" and is not green`); });
  ok(`${s} table`, `${key.length} limits typed`);
  await page.close();
}

// The whole answer is typed without looking, as a student does; it must land in the one box.
async function walk(page, s, mode, key) {
  let asked = 0;
  const seen = new Set();
  for (let guard = 0; guard < key.length + 20; guard += 1) {
    const at = await hinted(page);
    if (at < 0) break;
    asked += 1; seen.add(at);
    const f = await focused(page);
    if (f !== at) bug(`${s} ${mode}`, `cursor is in box ${f}, the box asked is ${at} (${key[at].near})`);
    await focusBox(page, at);
    await type(page, key[at].v);
    await wait(750);
    const after = await boxes(page);
    const next = await hinted(page);
    if (next === at) { bug(`${s} ${mode}`, `stuck on "${key[at].near}": typed "${key[at].v}", box reads "${after[at].v}"`); await press(page, 'Next Answer'); await wait(700); }
    if (next >= 0 && next !== at && after[next].v) bug(`${s} ${mode}`, `typing "${key[at].v}" for "${key[at].near}" spilled "${after[next].v}" into the next box`);
  }
  return { asked, missed: key.filter((b) => !seen.has(b.i)) };
}

async function random(browser, s) {
  const page = await open(browser, `/${s}/eps-limits/limits`);
  const key = await limitAnswers(page);
  await press(page, 'Random Mode'); await wait(500);
  const { asked, missed } = await walk(page, s, 'random', key);
  if (missed.length) bug(`${s} random`, `never asked: ${missed.map((b) => `${b.near} (${b.v})`).join(' | ')}`);
  ok(`${s} random`, `${asked} of ${key.length} limits asked`);
  await page.close();
}

async function single(browser, s) {
  const page = await open(browser, `/${s}/eps-limits/limits`);
  const total = (await limitAnswers(page)).length;
  await press(page, 'Single Mode'); await wait(300);
  await press(page, 'Random Mode'); await wait(300); // sheet order, but still on the card that was up
  while (await page.evaluate(() => { const b = document.querySelector('.epl-single-nav button'); if (b.disabled) return false; b.click(); return true; })) await wait(20);
  const card = () => page.evaluate(() => document.querySelector('.epl-single-card').textContent.trim());
  const count = () => page.evaluate(() => document.querySelector('.epl-single-count').textContent);
  let cards = 0; let typed = 0;
  for (let guard = 0; guard < 200; guard += 1) {
    cards += 1;
    const name = await card();
    await press(page, 'Reveal Answers'); await wait(120);
    const key = await boxes(page);
    await press(page, 'Reset'); await wait(150);
    await focusBox(page, 0);
    let stuck = false;
    for (const b of key) {
      const f = await focused(page);
      if (f !== b.i) { bug(`${s} single`, `"${name}": cursor is in box ${f + 1}, not box ${b.i + 1}`); await focusBox(page, b.i); }
      await type(page, b.v); typed += 1;
      if (b !== key[key.length - 1]) {
        await wait(150);
        const n = await boxes(page);
        if (!green(n[b.i])) { bug(`${s} single`, `"${name}": "${b.v}" reads "${n[b.i].v}", not green`); stuck = true; break; }
        if (n[b.i + 1].v) { bug(`${s} single`, `"${name}": typing "${b.v}" spilled "${n[b.i + 1].v}" into the next box`); await focusBox(page, b.i + 1); }
      }
    }
    const last = await page.evaluate(() => [...document.querySelectorAll('.epl-single-nav button')].pop().disabled);
    await wait(900);
    const moved = (await card()) !== name;
    if (!last && !moved && !stuck) bug(`${s} single`, `"${name}" will not move on: ${JSON.stringify((await boxes(page)).map((b) => b.v))}`);
    if (moved) { const n = await boxes(page); if (n.some((b) => b.v)) bug(`${s} single`, `after "${name}" the next card opened holding "${n.map((b) => b.v).join('|')}"`); }
    if (last) break;
    if (!moved) { await press(page, 'Next'); await wait(200); }
  }
  ok(`${s} single`, `${cards} cards, ${typed} limits typed, sheet has ${total}; ${await count()}`);
  await page.close();
}

const epTitle = (page) => page.evaluate(() => {
  const t = document.querySelector('.epl-card-slot .epl-card-title');
  if (t) return t.textContent;
  const c = document.querySelector('.checklist-counter');
  return c ? c.textContent : '';
});
const epCount = (page) => page.evaluate(() => {
  const t = (document.querySelector('.epl-count, .checklist-counter') || {}).textContent || '';
  const m = t.match(/(\d+) of (\d+)/); return m ? [Number(m[1]), Number(m[2])] : [1, 1];
});

// Every EP typed in Simple Mode, then checked. `how` picks extra ways in (Primary's Full EPs).
async function eps(browser, s) {
  const page = await open(browser, `/${s}/eps-limits/eps`);
  await press(page, 'Simple Mode'); await wait(300);
  const key = {};
  const [, n] = await epCount(page);
  for (let i = 0; i < n; i += 1) {
    const title = await epTitle(page);
    await press(page, 'All Answers'); await wait(250);
    const ans = await boxes(page);
    ans.forEach((b) => { if (!green(b)) bug(`${s} eps`, `${title}: All Answers leaves "${b.v}" ${b.c}`); });
    await press(page, 'Reset'); await wait(150);
    if ((await boxes(page)).some((b) => b.v)) bug(`${s} eps`, `${title}: Reset left text`);
    for (const b of ans) { await focusBox(page, b.i); await type(page, b.v, 4); }
    await page.keyboard.press('Enter'); await wait(150);
    (await boxes(page)).forEach((b, j) => { if (!green(b)) bug(`${s} eps`, `${title}: typed "${ans[j].v}" gives "${b.v}" [${b.c}]`); });
    key[title] = ans.map((b) => b.v);
    if (i < n - 1) { await press(page, 'Next'); await wait(150); }
  }
  ok(`${s} eps`, `${n} EPs, ${Object.values(key).flat().length} steps typed`);
  await page.close();
  return key;
}

// Every EP done on the poster: Hint, then click what it rings, until the card is done.
async function epclick(browser, s, tab = 'eps') {
  const page = await open(browser, `/${s}/eps-limits/${tab}`);
  const [, n] = await epCount(page);
  let clicks = 0;
  for (let i = 0; i < n; i += 1) {
    const title = await epTitle(page);
    for (let k = 0; k < 60; k += 1) {
      const state = await page.evaluate(`JSON.stringify(${BOXES}.map((e) => [e.value, e.className]))`);
      if (!/\["",|partial|incorrect/.test(state)) break;
      await press(page, 'Hint'); await wait(120);
      // Each ringed control is clicked once a step: a second click on a control already in is wrong.
      const rings = await page.evaluate((step) => {
        const els = [...document.querySelectorAll('.epl-hint, .correct-answer-hint, .correct-answer-hint-image, .correct-answer-hint-button')];
        if (window.e2eStep !== step) { window.e2eStep = step; window.e2eUsed = new Set(); }
        window.e2eRings = els.filter((e) => !window.e2eUsed.has(e));
        return els.length ? window.e2eRings.length : -1;
      }, `${title}#${(await boxes(page)).filter((b) => b.v && !/partial|incorrect/.test(b.c)).length}`);
      if (rings < 0) { bug(`${s} poster`, `${title}: Hint rings nothing; ${state}`); break; }
      let moved = false;
      if (rings) {
        await page.evaluate(() => { const e = window.e2eRings[0]; window.e2eUsed.add(e); e.click(); });
        clicks += 1; await wait(100); moved = true;
      }
      if (!moved) { bug(`${s} poster`, `${title}: clicking every ringed control does nothing; ${state}`); break; }
    }
    const end = await boxes(page);
    end.forEach((b) => { if (!green(b)) bug(`${s} poster`, `${title}: finished with "${b.v}" [${b.c}]`); });
    if (i < n - 1) { await press(page, 'Next'); await wait(200); }
  }
  ok(`${s} poster`, `${n} EPs on the poster, ${clicks} clicks`);
  await page.close();
}

async function startGame(page, mode) {
  await press(page, 'Game Mode'); await wait(200);
  await page.select('#game-mode', mode);
  await page.evaluate(() => document.querySelector('.game-modal .game-button-primary').click());
  await wait(900);
}
const timing = (page) => page.evaluate(() => !!document.querySelector('.timer-display'));

// A whole EPs & Limits game. `key` is each EP's answers by title, or for Primary (whose cards
// carry no title class) looked up by the card's own heading.
async function game(browser, s) {
  const read = await open(browser, `/${s}/eps-limits/eps`);
  await press(read, 'Simple Mode'); await wait(300);
  const head = (page) => page.evaluate(() => {
    const t = document.querySelector('.epl-card-slot .epl-card-title');
    if (t) return t.textContent;
    const inp = [...document.querySelectorAll('.limits-eps-container input[type=text]')].find((e) => !e.readOnly);
    let el = inp; while (el && !/350px/.test(el.style.maxWidth)) el = el.parentElement;
    return el ? el.firstElementChild.textContent : '?';
  });
  const key = {}; const [, n] = await epCount(read);
  for (let i = 0; i < n; i += 1) {
    const t = await head(read);
    await press(read, 'All Answers'); await wait(200);
    key[t] = (await boxes(read)).map((b) => b.v);
    await press(read, 'Next'); await wait(150);
  }
  await read.close();
  const lim = await open(browser, `/${s}/eps-limits/limits`);
  const limits = await limitAnswers(lim); await lim.close();

  const page = await open(browser, `/${s}/eps-limits/eps`);
  await press(page, 'Simple Mode'); await wait(300);
  await startGame(page, 'EPs_and_Limits');
  await press(page, 'Simple Mode'); await wait(300);
  const done = [];
  for (let i = 0; i < n; i += 1) {
    const t = await head(page);
    if (!key[t]) { bug(`${s} game`, `card ${i + 1} is "${t}", which the EP list does not have`); break; }
    if (done.includes(t)) bug(`${s} game`, `"${t}" came up twice`);
    done.push(t);
    const now = await boxes(page);
    if (now.some((b) => b.v)) bug(`${s} game`, `"${t}" opened with text in it`);
    for (let j = 0; j < key[t].length; j += 1) { await focusBox(page, j); await type(page, key[t][j], 2); }
    await page.keyboard.press('Enter'); await wait(i === n - 1 ? 1200 : 900);
    if (i < n - 1 && (await head(page)) === t) { bug(`${s} game`, `"${t}" will not move on: ${JSON.stringify(await boxes(page))}`); break; }
  }
  if (!/limits$/.test(page.url())) bug(`${s} game`, `after ${done.length} of ${n} EPs the page is ${page.url()}`);
  else {
    const { asked, missed } = await walk(page, s, 'game', limits);
    await wait(800);
    if (await timing(page)) bug(`${s} game`, `${asked} limits answered and the game did not end`);
    if (missed.length) bug(`${s} game`, `ended without asking: ${missed.map((b) => `${b.near} (${b.v})`).join(' | ')}`);
    ok(`${s} game`, `${done.length} EPs and ${asked} of ${limits.length} limits`);
  }
  await page.close();

  // Enter pressed twice on a finished EP.
  const dbl = await open(browser, `/${s}/eps-limits/eps`);
  await press(dbl, 'Simple Mode'); await wait(200);
  await startGame(dbl, 'EPs');
  await press(dbl, 'Simple Mode'); await wait(200);
  const seen = [];
  for (let i = 0; i < n; i += 1) {
    if (!(await timing(dbl))) break;
    const t = await head(dbl).catch(() => '?');
    if (!key[t]) { bug(`${s} game, Enter twice`, `after ${seen.length} EPs the card is "${t}"`); break; }
    seen.push(t);
    for (let j = 0; j < key[t].length; j += 1) { await focusBox(dbl, j); await type(dbl, key[t][j], 1); }
    await dbl.keyboard.press('Enter'); await wait(150); await dbl.keyboard.press('Enter'); await wait(1300);
  }
  if (seen.length !== n) bug(`${s} game, Enter twice`, `${seen.length} of ${n} EPs were asked; game ${(await timing(dbl)) ? 'still running' : 'over'}; page ${await dbl.evaluate(() => (document.body.innerText.trim() ? 'up' : 'BLANK'))}`);
  else ok(`${s} game, Enter twice`, `${n} EPs`);
  await dbl.close();
}

async function buttons(browser, s) {
  // Limits: odd orders of the buttons.
  let page = await open(browser, `/${s}/eps-limits/limits`);
  const key = await limitAnswers(page);
  const prog = () => page.evaluate(() => (document.body.innerText.match(/Random Mode: Limit (\d+) of (\d+)/) || [])[0] || null);
  await press(page, 'All Answers'); await press(page, 'Random Mode'); await wait(400);
  if (await prog()) bug(`${s} buttons`, `Random Mode with every limit already right shows "${await prog()}"`);
  await page.reload(); await wait(2000);
  await press(page, 'Random Mode'); await wait(400); await press(page, 'Next Answer'); await wait(700); await press(page, 'Reset'); await wait(300);
  if (await prog()) bug(`${s} buttons`, `Reset during Random Mode leaves "${await prog()}" with every box cleared, so the ones already done are not asked again`);
  await page.reload(); await wait(2000);
  await press(page, 'Random Mode'); await wait(400); await press(page, 'All Answers'); await wait(600);
  if (await prog()) bug(`${s} buttons`, `All Answers during Random Mode leaves "${await prog()}"`);
  await page.reload(); await wait(2000);
  // Single Mode: Next to the last card of the walk, skipping the lot.
  await press(page, 'Single Mode'); await wait(300);
  for (let i = 0; i < 120; i += 1) { if (!(await page.evaluate(() => { const b = [...document.querySelectorAll('.epl-single-nav button')].pop(); if (b.disabled) return false; b.click(); return true; }))) break; await wait(15); }
  await press(page, 'Reveal Answers'); await wait(600); await press(page, 'Check Answers'); await wait(900);
  const stuck = await page.evaluate(() => [...document.querySelectorAll('.epl-single-nav button')].map((b) => b.disabled));
  console.log(`     ${s} single: last card done after skipping the rest; Previous/Next disabled = ${stuck}`);
  // Single Mode to the table and back keeps answers.
  await press(page, 'Table Mode'); await wait(300);
  await focusBox(page, 0); await type(page, key[0].v, 20); await press(page, 'Single Mode'); await wait(300); await press(page, 'Table Mode'); await wait(300);
  if ((await boxes(page))[0].v !== key[0].v) bug(`${s} buttons`, 'a limit typed on the table is lost going to Single Mode and back');
  await page.close();

  // EPs: All Answers with a half-typed step (yellow), which must not hang the page.
  page = await open(browser, `/${s}/eps-limits/eps`);
  await press(page, 'Simple Mode'); await wait(200);
  const [, n] = await epCount(page);
  for (let i = 0; i < n; i += 1) {
    await press(page, 'All Answers'); await wait(150);
    const a = await boxes(page);
    await press(page, 'Reset'); await wait(150);
    if (a.length > 1) {
      await focusBox(page, 0); await type(page, a[0].v.split(/\s+/)[0], 5); await press(page, 'Check'); await wait(150);
      const half = (await boxes(page))[0];
      const t = await epTitle(page);
      const r = await Promise.race([
        (async () => { await press(page, 'All Answers'); await wait(200); return (await boxes(page))[0]; })(),
        wait(6000).then(() => 'HUNG'),
      ]);
      if (r === 'HUNG') { bug(`${s} buttons`, `"${t}": first step yellow ("${half.v}"), then All Answers: the page freezes`); break; }
      if (!green(r)) bug(`${s} buttons`, `"${t}": first step ${half.c} ("${half.v}"), then All Answers: reads "${r.v}" [${r.c}]`);
      else { ok(`${s} buttons`, 'All Answers after a half-typed step'); break; }
    }
    await press(page, 'Next'); await wait(150);
  }
  await Promise.race([page.close(), wait(3000)]);

  // Pause: typing must not be possible while the clock is stopped.
  page = await open(browser, `/${s}/eps-limits/limits`);
  await startGame(page, 'Limits');
  await press(page, 'Pause'); await wait(300);
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press('Tab');
    if ((await focused(page)) >= 0) { await type(page, '1', 5); break; }
  }
  if ((await boxes(page)).some((b) => b.v)) bug(`${s} buttons`, 'answers can be typed while a game is paused (Tab reaches the boxes)');
  await press(page, 'Exit Game'); await wait(300);
  if (await timing(page)) bug(`${s} buttons`, 'Exit from pause leaves the game running');
  // Back during a game.
  await startGame(page, 'EPs_and_Limits');
  await page.goBack(); await wait(800);
  console.log(`     ${s} game, browser Back: ${page.url()} timer ${await timing(page)}`);
  await page.close();
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--mute-audio'], protocolTimeout: 60000 });
const TESTS = { table, random, single, eps, epclick, game, buttons };
for (const s of schools.length ? schools : SCHOOLS) {
  for (const [name, run] of Object.entries(TESTS)) {
    if (!want(name)) continue;
    try { await run(browser, s); } catch (e) { console.log(`FAIL ${s} ${name}: ${String(e.stack || e).split('\n').slice(0, 3).join(' ')}`); }
  }
}
console.log(`${bugs} problems`);
await Promise.race([browser.close(), wait(5000)]);
process.exit(0);
