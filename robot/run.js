// Reads the news feeds, groups reports of the same event, compares them and writes data/stories.json.
// Runs on a timer (see .github/workflows/site.yml). Full texts stay in the working state and are never published.
'use strict';
const fs = require('fs'), path = require('path'), { DOMParser } = require('linkedom'); globalThis.DOMParser = DOMParser;
const K = require('../kulaktan.js'), C = require('../collect.js'), { words, stem, vectors, like, when, noTags, tidy } = C._internals;
const ROOT = path.join(__dirname, '..'), STATE = path.join(ROOT, '.state', 'articles.json'), OUT = path.join(ROOT, 'data', 'stories.json');
const AGENT = 'KulaktanKulagaBot/0.3 (+https://github.com/ustaz34/kulaktan-kulaga)', HOUR = 36e5, KEEP = 40 * HOUR, now = Date.now();
const MAX_PAGES = +process.env.MAX_PAGES || 260, PER_HOST = 14, SAME = 0.3, SPAN = 20 * HOUR, MIN_SOURCES = 3, MAX_STORIES = 48;
const sleep = ms => new Promise(r => setTimeout(r, ms)), log = (...a) => console.log(...a);

async function get(url, type) {
  const r = await fetch(url, { headers: { 'user-agent': AGENT, accept: type, 'accept-language': 'tr' }, signal: AbortSignal.timeout(15000), redirect: 'follow' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer()), head = buf.subarray(0, 3000).toString('latin1'), cs = /charset=["']?([\w-]+)/i.exec(r.headers.get('content-type') || '') || /(?:charset|encoding)=["']?([\w-]+)/i.exec(head);
  let dec; try { dec = new TextDecoder(cs ? cs[1] : 'utf-8'); } catch { dec = new TextDecoder(); } return dec.decode(buf);
}
// robots.txt: the group for this robot, or for everyone. The longest matching rule wins.
const robots = new Map();
async function allowed(url) {
  const u = new URL(url); if (!robots.has(u.origin)) robots.set(u.origin, get(u.origin + '/robots.txt', 'text/plain').then(parseRobots).catch(() => [])); const rules = await robots.get(u.origin), p = u.pathname + u.search; let best = { n: -1, ok: true };
  for (const r of rules) { const re = new RegExp('^' + r.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$$/, '$')); if (re.test(p) && (r.path.length > best.n || (r.path.length === best.n && r.ok))) best = { n: r.path.length, ok: r.ok }; } return best.ok;
}
function parseRobots(t) {
  const groups = []; let g = null, open = false;
  for (const l of t.split(/\r?\n/)) { const m = /^\s*([\w-]+)\s*:\s*([^#]*)/.exec(l); if (!m) continue; const k = m[1].toLowerCase(), v = m[2].trim(); if (k === 'user-agent') { if (!open) groups.push(g = { who: [], rules: [] }); g.who.push(v.toLowerCase()); open = true; } else { open = false; if (g && (k === 'allow' || k === 'disallow') && v) g.rules.push({ ok: k === 'allow', path: v }); } }
  const mine = groups.filter(x => x.who.some(w => w !== '*' && AGENT.toLowerCase().includes(w))); return (mine.length ? mine : groups.filter(x => x.who.includes('*'))).flatMap(x => x.rules);
}
function readFeed(xml, name) {
  const x = new DOMParser().parseFromString(xml, 'text/xml');
  return [...x.querySelectorAll('item,entry')].map(i => {
    const g = (...n) => { for (const c of i.children) if (n.includes(c.nodeName.toLowerCase())) return tidy(c.textContent.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '')); return ''; };
    const link = g('link') || [...i.children].find(c => c.nodeName.toLowerCase() === 'link')?.getAttribute('href') || g('guid'); if (!/^https?:\/\//.test(link)) return null;
    let time = when(g('pubdate', 'published', 'dc:date', 'updated')) || now; if (time > now + 10 * 6e4) time -= 3 * HOUR; if (time > now) time = now; // local time sent with a GMT label
    return { url: link.split('#')[0].replace(/[?&]utm_[^&]*/g, ''), name, title: tidy(noTags(g('title'))), about: tidy(noTags(g('description', 'summary'))).slice(0, 600), body: noTags(g('content:encoded', 'content')).split(/\n+/).map(tidy).filter(s => s.length > 24).join('\n'), time };
  }).filter(i => i && i.title && now - i.time < KEEP);
}

// Nearest-neighbour grouping: an article joins the group whose centre it resembles most.
function group(list, vec, limit) {
  const groups = [];
  list.map((a, i) => i).sort((a, b) => list[a].time - list[b].time).forEach(i => {
    let best = null, top = limit; for (const g of groups) { if (list[i].time - g.last > SPAN) continue; let s = 0; for (const j of g.ids) s += like(vec[i], vec[j]); s /= g.ids.length; if (s > top) { top = s; best = g; } }
    if (best) { best.ids.push(i); best.last = Math.max(best.last, list[i].time); } else groups.push({ ids: [i], last: list[i].time });
  }); return groups;
}
const sources = (list, g) => new Set(g.ids.map(i => list[i].name)).size;

(async () => {
  let state = {}; try { state = JSON.parse(fs.readFileSync(STATE)); } catch { log('no earlier state'); }
  for (const u in state) if (now - state[u].time > KEEP) delete state[u];
  const feeds = JSON.parse(fs.readFileSync(path.join(__dirname, 'feeds.json'))), health = [];
  await Promise.all(feeds.map(async f => { try { const items = readFeed(await get(f.url, 'application/rss+xml,application/xml,text/xml,*/*'), f.name); let fresh = 0; for (const i of items) if (!state[i.url]) { state[i.url] = i; fresh++; } health.push([f.name, items.length, fresh, '']); } catch (e) { health.push([f.name, 0, 0, String(e.cause?.code || e.message).slice(0, 60)]); } }));
  health.sort((a, b) => b[1] - a[1]).forEach(h => log(`${h[1] ? 'ok  ' : 'FAIL'} ${h[0].padEnd(20)} items ${String(h[1]).padStart(3)} new ${String(h[2]).padStart(3)} ${h[3]}`));

  // First pass on headlines: only events that several outlets carry are worth opening.
  let list = Object.values(state); const rough = group(list, vectors(list.map(a => a.title + ' ' + a.title + ' ' + a.about)), 0.2).filter(g => sources(list, g) >= 2).sort((a, b) => sources(list, b) - sources(list, a));
  const queue = [], host = {}; for (const g of rough) for (const i of g.ids) { const a = list[i]; if (a.text || a.tried >= 2) continue; if (a.body.length > 700) { a.text = a.body.slice(0, 9000); continue; } const h = new URL(a.url).host; host[h] = (host[h] || 0) + 1; if (host[h] <= PER_HOST && queue.length < MAX_PAGES) queue.push(a); }
  log(`\n${list.length} headlines, ${rough.length} events in two or more outlets, opening ${queue.length} pages`);
  const byHost = {}; for (const a of queue) (byHost[new URL(a.url).host] ||= []).push(a); let read = 0; const why = {};
  await Promise.all(Object.values(byHost).map(async q => { for (const a of q) { a.tried = (a.tried || 0) + 1; try { if (!(await allowed(a.url))) { a.tried = 9; throw new Error('robots.txt'); } const d = C.article(new DOMParser().parseFromString(await get(a.url, 'text/html'), 'text/html'), { url: a.url, source: a.name, time: a.time }); if (d.text.length < 180) throw new Error('no text'); a.text = d.text; if (d.time && d.time <= now && now - d.time < KEEP) a.time = d.time; a.body = ''; read++; } catch (e) { const k = `${a.name}: ${String(e.cause?.code || e.message).slice(0, 40)}`; why[k] = (why[k] || 0) + 1; } await sleep(700); } }));
  log(`read ${read} pages`); for (const k in why) log('  not read', why[k], k);

  // Second pass on full texts.
  list = Object.values(state).filter(a => a.text); const V = vectors(list.map(a => a.title + ' ' + a.title + ' ' + a.text)), stories = [];
  for (const g of group(list, V, SAME)) {
    if (sources(list, g) < MIN_SOURCES) continue; const seen = new Set(), docs = []; for (const i of g.ids.sort((a, b) => list[a].time - list[b].time)) if (!seen.has(list[i].name) && docs.length < 16) { seen.add(list[i].name); docs.push(list[i]); }
    const r = K.analyze(docs.map(a => ({ name: a.name, time: stamp(a.time), url: a.url, text: a.text }))), d = K.digest(r), centre = g.ids.map(i => [i, g.ids.reduce((s, j) => s + like(V[i], V[j]), 0)]).sort((a, b) => b[1] - a[1])[0][0];
    const links = r.nodes.filter(n => n.parent >= 0).length, strong = d.changes.filter(c => c.type !== 'word');
    stories.push({ id: 'h' + hash(docs[0].url), title: list[centre].title, last: Math.max(...docs.map(a => a.time)), links, score: (strong[0]?.rank || 0) + docs.length * 0.8 + links * 0.7 - (now - g.last) / HOUR * 0.5, ...d });
  }
  stories.sort((a, b) => b.score - a.score); const top = stories.slice(0, MAX_STORIES);
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(OUT, '[\n' + top.map(s => JSON.stringify(s)).join(',\n') + '\n]\n'); fs.writeFileSync(path.join(path.dirname(OUT), 'about.json'), JSON.stringify([{ made: now, feeds: new Set(health.filter(h => h[1]).map(h => h[0])).size, headlines: Object.keys(state).length, read: list.length, stories: top.length }])); fs.writeFileSync(STATE, JSON.stringify(state));
  log(`\n${stories.length} stories, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB\n`);
  for (const s of top) { log(`# ${s.docs.length} src, ${s.links} links | ${s.title}${s.common ? ' [' + s.common.name + ']' : ''}`); for (const c of s.changes.filter((c, i) => c.type !== 'word' || i < 2)) { const id = Object.values(c.places)[0][0], b = s.store[id], a = s.store[b.from]; log(`   ${c.type} ${c.rank}: "${c.from}" -> "${c.to}" @${s.docs[c.doc].name} (${c.carriers.length})\n      A ${a?.text}\n      B ${b.text}`); } for (const x of s.sums) log('   SUM', s.docs[x.doc].name, x.a, x.b, x.said, x.real.toFixed(1)); }
  if (process.env.PRINT) { for (const s of top) log('@@' + JSON.stringify(s)); log('@A' + fs.readFileSync(path.join(path.dirname(OUT), 'about.json'), 'utf8')); }
  if (!top.length && !health.some(h => h[1])) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
function hash(s) { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); }
function stamp(t) { return new Date(t).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(0, 16); }
