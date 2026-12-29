/*! Finds articles about one event and reads them. Works inside the extension, which may open other sites. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.kulaktanCollect = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const MAX = 14, AT_ONCE = 4, WAIT = 12000, SPAN = 4 * 864e5;
  const NOISE = new Set(('son dakika flaş haber haberi haberler haberleri video foto galeri canlı güncel işte neden nasıl nedir kimdir mi mı mu mü ne oldu olan olarak için ile ve bir bu şu da de ki gibi göre daha çok en az önce sonra var yok ' +
    'the a an of in on at to for from and or is are was were be as by with after over into new news live video breaking why how what who says say said').split(' '));
  const tidy = s => String(s || '').replace(/[\u200b\u200e\u200f\u00ad]/g, '').replace(/[ \t\u00a0]+/g, ' ').trim();
  const words = s => (tidy(s).replace(/['’]\p{L}+/gu, '').toLocaleLowerCase('tr').match(/[\p{L}\d]+(?:[.,]\d+)*/gu) || []).filter(w => !NOISE.has(w) && (w.length > 2 || /\d/.test(w)));
  const stem = w => (/\d/.test(w) ? w : w.slice(0, 5));

  function queryFor(title, max = 7) { // "Son dakika! Datça'da 4,8 büyüklüğünde deprem | Site" -> the words that carry the event
    const head = tidy(title).split(/\s[|–—]\s|\s-\s(?=[^-]*$)/)[0], out = [];
    for (const w of words(head)) if (!out.some(x => stem(x) === stem(w))) out.push(w);
    return out.slice(0, max).join(' ');
  }
  function readFeed(xml) {
    const x = new DOMParser().parseFromString(xml, 'text/xml');
    return [...x.querySelectorAll('item')].map(i => {
      const g = n => tidy([...i.children].find(c => c.nodeName === n || c.localName === n)?.textContent); let url = g('link');
      try { url = new URL(url).searchParams.get('url') || url; } catch { return null; }
      return /^https?:\/\//.test(url) ? { url, title: g('title'), about: g('description'), source: g('Source'), time: Date.parse(g('pubDate')) || null } : null;
    }).filter(Boolean);
  }
  async function search(q, lang) {
    const r = await fetch(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=${lang}&cc=${lang === 'tr' ? 'TR' : 'US'}`, { credentials: 'omit', signal: AbortSignal.timeout(WAIT) });
    if (!r.ok) throw new Error('search ' + r.status); return readFeed(await r.text());
  }
  async function page(url) {
    const r = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(WAIT) }); if (!r.ok || !/html/.test(r.headers.get('content-type') || 'html')) throw new Error('page ' + r.status);
    const buf = await r.arrayBuffer(), head = new TextDecoder('latin1').decode(buf.slice(0, 3000)), cs = /charset=["']?([\w-]+)/i.exec(r.headers.get('content-type') || '') || /charset=["']?([\w-]+)/i.exec(head); // older Turkish sites use windows-1254
    let dec; try { dec = new TextDecoder(cs ? cs[1] : 'utf-8'); } catch { dec = new TextDecoder(); }
    return new DOMParser().parseFromString(dec.decode(buf), 'text/html');
  }

  // Many Turkish sites print their local time without saying so. Turkey is UTC+3 all year.
  function when(s, local = '+03:00') {
    s = tidy(s); if (!s) return null; if (/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(s)) s = s.replace(' ', 'T').replace(/(\.\d{3})\d+$/, '$1') + local;
    return Date.parse(s) || null;
  }
  // ---------- one article ----------
  const SKIP = /^(reklam|haberin devamı|i̇?lgili haber|ilginizi çekebilir|bunlar da ilginizi|kaynak\s*:|editör\s*:|muhabir\s*:|foto(ğraf)?\s*:|haber(i)? giriş|son güncelleme|güncelleme\s*:|yayınlan|abone ol|bizi takip|whatsapp|google news|tüm hakları|yorum yap|paylaş|advertisement|read more|related|sign up|subscribe|follow us|share this|all rights reserved|copyright|©)|telif hakkı|iktibas edilemez|izinsiz kullanılamaz|emoji ile tepki/i;
  function jsonLd(doc) {
    const found = []; const walk = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk); if (/Article|Posting/.test([].concat(o['@type'] || '').join())) found.push(o); walk(o['@graph']); walk(o.mainEntity); walk(o.mainEntityOfPage); };
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) { try { walk(JSON.parse(s.textContent.replace(/[\u0000-\u001f]+/g, ' '))); } catch { /* many sites ship broken JSON here */ } }
    return found.find(o => o.articleBody) || found[0] || {};
  }
  const meta = (doc, ...names) => { for (const n of names) { const v = tidy(doc.querySelector(`meta[property="${n}"],meta[name="${n}"],meta[itemprop="${n}"]`)?.getAttribute('content')); if (v) return v; } return ''; };
  const noTags = h => new DOMParser().parseFromString('<!doctype html><html><head></head><body>' + String(h).replace(/<\/(p|div|h\d|li)>|<br\s*\/?>/gi, '\n') + '</body></html>', 'text/html').body.textContent;
  const lines = e => { let s = ''; (function go(n) { for (const c of n.childNodes) { if (c.nodeType === 3) s += c.data.replace(/\s+/g, ' '); else if (/^br$/i.test(c.nodeName)) s += '\n'; else if (c.nodeType === 1 && !/^(script|style)$/i.test(c.nodeName)) go(c); } })(e); return s.split('\n').map(tidy).filter(Boolean).join('\n'); };
  function paragraphs(doc) { // the block whose own paragraphs hold the most text that is not links
    const sum = new Map();
    for (const p of doc.querySelectorAll('p,h2,h3')) {
      if (p.closest('nav,footer,aside,header,form,figure,[class*="comment"],[class*="related"],[id*="comment"]')) continue;
      const t = lines(p), link = [...p.querySelectorAll('a')].reduce((s, a) => s + a.textContent.length, 0); if (t.length < 25 || link > t.length * 0.6) continue;
      for (let e = p.parentElement, k = 1; e && k < 4; e = e.parentElement, k++) { const o = sum.get(e) || { n: 0, ps: [] }; o.n += t.length / k; o.ps.push(t); sum.set(e, o); }
    }
    return [...sum.values()].sort((a, b) => b.n - a.n)[0]?.ps || [];
  }
  function article(doc, item = {}) {
    const ld = jsonLd(doc); let ps = paragraphs(doc); const body = ld.articleBody ? noTags(ld.articleBody).split(/\n+/).map(tidy).filter(Boolean) : [];
    const flat = a => a.join(' ').replace(/\s+/g, ''); // some sites put only the opening line in one place and the rest in the other
    if (body.length) ps = flat(body).length > flat(ps).length * 0.6 ? body : flat(ps).includes(flat(body)) ? ps : [...body, ...ps];
    const seen = new Set(), kept = ps.flatMap(t => t.split('\n')).filter(t => { const k = t.toLocaleLowerCase('tr'); if (SKIP.test(t) || seen.has(k)) return false; seen.add(k); return true; });
    const time = when(ld.datePublished) || when(meta(doc, 'article:published_time', 'datePublished', 'pubdate', 'publishdate')) || item.time || null;
    let host = ''; try { host = new URL(item.url).hostname.replace(/^www\./, ''); } catch { /* unknown address */ }
    const title = tidy(ld.headline ? noTags(ld.headline) : '') || meta(doc, 'og:title') || tidy(doc.title);
    return { url: item.url || '', title, time, name: (item.source || meta(doc, 'og:site_name') || tidy(ld.publisher?.name) || host || '?').replace(/[|\n]/g, ' ').slice(0, 40), text: kept.join('\n').slice(0, 9000) };
  }

  // ---------- same event? ----------
  function vectors(texts) { // weights rare words up, so "Datça" counts and "vatandaş" hardly does
    const bags = texts.map(t => { const m = new Map(); for (const w of words(t)) m.set(stem(w), (m.get(stem(w)) || 0) + 1); return m; }), df = new Map(); for (const b of bags) for (const w of b.keys()) df.set(w, (df.get(w) || 0) + 1);
    return bags.map(b => { let n = 0; const v = new Map(); for (const [w, c] of b) { const x = (1 + Math.log(c)) * Math.log(1 + (texts.length + 1) / df.get(w)); v.set(w, x); n += x * x; } n = Math.sqrt(n) || 1; for (const [w, x] of v) v.set(w, x / n); return v; });
  }
  const like = (a, b) => { let s = 0; for (const [w, x] of a) s += x * (b.get(w) || 0); return s; };
  function sameEvent(docs, start) { // grow outward from the first article, or from the best connected one
    const V = vectors(docs.map(d => d.title + ' ' + d.title + ' ' + d.text)), near = (i, j) => (!docs[i].time || !docs[j].time || Math.abs(docs[i].time - docs[j].time) < SPAN) ? like(V[i], V[j]) : 0;
    if (start < 0) { let top = -1; docs.forEach((_, i) => { const s = docs.reduce((t, _, j) => t + (j !== i && near(i, j) > 0.2 ? near(i, j) : 0), 0); if (s > top) { top = s; start = i; } }); }
    return docs.filter((_, i) => i === start || near(start, i) >= 0.2);
  }

  const stamp = t => { const d = new Date(t), p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  async function collect(topic, { seed, lang = 'tr', progress = () => {} } = {}) {
    if (!seed && /^https?:\/\/\S+$/.test(topic.trim())) { const url = topic.trim(); seed = article(await page(url), { url }); }
    const q = queryFor(seed ? seed.title : topic), items = [], add = l => { for (const i of l) if (!items.some(x => x.url === i.url) && i.url !== seed?.url) items.push(i); };
    add(await search(q, lang)); if (items.length < 8 && q.split(' ').length > 3) add(await search(q.split(' ').slice(0, 4).join(' '), lang));
    const wanted = new Set(q.split(' ').map(stem)), hits = i => words(i.title + ' ' + i.about).map(stem).filter((w, k, a) => wanted.has(w) && a.indexOf(w) === k).length;
    const list = items.map(i => ({ ...i, hits: hits(i) })).sort((a, b) => b.hits - a.hits).slice(0, MAX), docs = seed?.text?.length > 200 ? [{ ...seed }] : []; let next = 0, done = 0;
    progress(0, list.length);
    await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < list.length) { const i = list[next++]; try { const a = article(await page(i.url), i); if (a.text.length > 200) docs.push(a); } catch { /* closed, slow or gone: counted below */ } progress(++done, list.length); } }));
    const same = sameEvent(docs, seed && docs[0]?.url === seed.url ? 0 : -1).sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity)), names = new Map();
    const out = same.map(d => { const n = (names.get(d.name) || 0) + 1; names.set(d.name, n); return { name: d.name + (n > 1 ? ` (${n})` : ''), time: d.time ? stamp(d.time) : '', url: d.url.replace(/\|/g, '%7C'), text: d.text.replace(/^\s*-{3,}\s*$/gm, '') }; });
    return { docs: out, failed: list.length + (seed?.text?.length > 200 ? 1 : 0) - out.length };
  }
  return { collect, article, _internals: { queryFor, readFeed, sameEvent, words, stem, vectors, like, when, noTags, tidy } };
});
