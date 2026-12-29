/*!
 * Kulaktan Kulağa — who copied whom, and what changed on the way.
 * No dependencies. Browser global `kulaktan`, or require() in Node. MIT licence.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.kulaktan = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const COPIED = 0.55;     // sentence similarity above which one is taken to descend from the other
  const MIN_SHARE = 0.25;  // share of a text that must be copied before we draw a line
  const MIN_WORDS = 5;     // ... and the least amount of copied text, in words
  const set = s => new Set(s.split(' '));

  // ---------- language ----------
  const STOP = set('ve ile bir bu şu o da de ki mi için gibi daha çok en ise ya veya ama ancak olan olarak the a an and or of to in on at is are was were it its that this with for by from as be been has have had');
  const HEDGE = /(iddia|(?<!\p{L})öne sür|(?<!\p{L})ileri sür|olabil|muhteme|sanıl|tahmin|belki|yaklaşık|civarın|bekleniyor|düşünül|varsay|şüphesi|söylenti|doğrulanma|alleg|report(ed)?ly|\bmay\b|\bmight\b|\bcould\b|possibl|probabl|perhaps|approximately|\babout\b|roughly|\bseems?\b|believed|unconfirmed|suspected|estimat)/iu;
  const SOFT = /(değerlendiril|öngör|[ae]bil(ir|ec|diğ)|görün(üyor|mekte)|düşün|beklen)/i; // enough to keep a sentence uncertain, not enough to call its loss a change
  const SAID = /(göre\b|\bdedi\b|dediler|konuştu|açıkla|söyle(di|yen)|belirt|ifade|aktar|anlat|bildir|duyur|kaydet|kaydedil|öğrenil|paylaş|vurgula|savun|according to|\bsaid\b|\bsays\b|\btold\b|stated|announc|reported by)/i;
  const SOME = set('bazı kimi birkaç kısmen some several few partly'), ALL = set('tüm bütün hepsi her herkes tamamı tamamen all every everyone entire whole entirely');
  const WORDNUM = { iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90, yüz: 100, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
  const SCALE = { bin: 1e3, milyon: 1e6, milyar: 1e9, thousand: 1e3, million: 1e6, billion: 1e9, hundred: 100 };
  const ABBR = /(?:^|\s)(?:dr|prof|doç|av|sn|vb|vs|yy|bkz|no|st|mr|mrs|ms|jr|inc|ltd|şti|[a-zçğıöşü])\.$/i;
  const isTr = t => (t.match(/[ğışİçöü]|\b(ve|bir|bu|için|ile)\b/g) || []).length > (t.match(/\b(the|and|of|is|was)\b/gi) || []).length;
  const low = (s, tr) => s.replace(/[’‘`´]/g, "'").toLocaleLowerCase(tr ? 'tr' : 'en');

  function splitSentences(text) {
    const out = [];
    text = String(text).replace(/\r/g, '')
      .replace(/((?:[\p{Lu}\d][\p{Lu}\d'’.,:;%-]*\s+){3,})(?=[\p{Lu}]['’]?[\p{Ll}])/gu, (m, h) => (/[\p{Lu}]{3}/u.test(h) ? '\n' + h + '\n' : m)) // a heading that ran into the text
      .replace(/(\p{Lu}{3})(?=\p{Lu}\p{Ll}{2})/gu, '$1\n')
      .replace(/([\p{Ll}\d]["”’)]?[.!?]["”’)]?)(?=[\p{Lu}][\p{L}])/gu, '$1 '); // "bitti.Sonra"
    for (const line of text.split(/\n+/)) {
      let start = 0; const re = /[.!?…]+["”’»)]*\s+(?=["“‘«(]?[\p{Lu}\d])/gu; let m;
      while ((m = re.exec(line))) {
        const head = line.slice(start, m.index + 1);
        if (line[m.index] === '.' && ABBR.test(head)) continue;
        out.push(line.slice(start, m.index + m[0].length)); start = m.index + m[0].length;
      }
      out.push(line.slice(start));
    }
    return out.map(s => s.trim()).filter(s => /[\p{L}\d]/u.test(s));
  }
  // "1.250,5" and "1,250.5"; a lone separator before exactly three digits is a thousands mark.
  function number(s, tr) {
    const both = /\..*,|,.*\./.test(s); let dec = '';
    if (both) dec = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
    else if (/^\d{1,3}([.,]\d{3})+$/.test(s) && !/^0/.test(s)) dec = ''; else dec = s.includes(',') ? ',' : '.';
    return Number(dec ? s.split(dec === ',' ? '.' : ',').join('').replace(dec, '.') : s.replace(/[.,]/g, ''));
  }
  function tokenize(s, tr) {
    const toks = []; const re = /\d+(?:[.,:]\d+)*|[\p{L}]+/gu, t = low(s, tr); let m, inQuote = 0, last = 0;
    while ((m = re.exec(t))) {
      for (const ch of s.slice(last, m.index)) { if (ch === '“' || ch === '«') inQuote = 1; else if (ch === '”' || ch === '»') inQuote = 0; else if (ch === '"') inQuote = 1 - inQuote; }
      if (last && t[m.index - 1] === "'" && toks.length) { toks[toks.length - 1].suffix = m[0]; toks[toks.length - 1].to = m.index + m[0].length; last = re.lastIndex; continue; } // Karaburun'da -> karaburun
      const digits = /^\d/.test(m[0]), hm = /^([01]?\d|2[0-3])[.:]([0-5]\d)(?:[.:][0-5]\d)?$/.exec(m[0]), clock = !!hm && (m[0].includes(':') || /^(saat|saati|at)$/.test(toks.at(-1)?.w || '')); // saat 14.26 is a time, not 14 and a quarter
      const num = clock ? +hm[1] * 60 + +hm[2] : digits ? number(m[0].replace(/:.*/, ''), tr) : WORDNUM[m[0]] ?? null;
      toks.push({ w: m[0], stem: m[0].slice(0, 5), num, digits, clock, at: m.index, to: re.lastIndex, quote: !!inQuote, wt: STOP.has(m[0]) ? 0.35 : 1 });
      last = re.lastIndex;
    }
    // "According to X, ..." says where a text got it; adding or dropping it is not a change to the story.
    const by = /^(?:according to[^,]+,|.{3,60}?(?:haberine|aktardığına|yazdığına|bildirdiğine) göre)/.exec(t); if (by) for (const k of toks) if (k.at < by[0].length) k.wt = 0.05;
    for (let i = 0; i < toks.length; i++) { // 1,5 milyon ; 81 bin 377 ; bin 667 ; yirmi beş ; iki yüz
      const k = toks[i]; if (k.clock || (k.num === null && !(k.w === 'bin' && tr && toks[i + 1]?.digits))) continue;
      let total = 0, cur = k.num, last = Infinity, j = i, word = !k.digits; if (k.num === null) { total = 1000; last = 1000; }
      while (j + 1 < toks.length && !toks[j].suffix && /^\s*$/.test(t.slice(toks[j].to, toks[j + 1].at))) {
        const n = toks[j + 1], sc = SCALE[n.w]; if (n.clock) break;
        if (n.w === 'yüz' && word && cur > 1 && cur < 10) cur *= 100;
        else if (sc && cur !== null && sc < last && n.w !== 'hundred') { total += cur * sc; last = sc; cur = null; }
        else if (n.num !== null && cur === null && n.num < last && Number.isInteger(n.num)) { cur = n.num; word = !n.digits; }
        else if (n.num !== null && word && !n.digits && cur >= 20 && cur % 10 === 0 && n.num < (cur % 100 ? 10 : 100)) cur += n.num;
        else break; j++;
      }
      k.num = +(total + (cur || 0)).toPrecision(12); if (j > i) { k.to = toks[j].to; k.suffix = toks[j].suffix; toks.splice(i + 1, j - i); }
    }
    toks.forEach((k, i) => { if (k.num !== null) { k.percent = /^(yüzde|percent)$/.test(toks[i - 1]?.w || '') || toks[i + 1]?.w === 'percent' || t[k.at - 1] === '%' || t[k.to] === '%'; k.unit = k.percent ? '%' : k.clock ? 'clock' : (toks[i + 1]?.stem || ''); } });
    return toks;
  }

  function readDoc(d, i) {
    const tr = isTr(d.text), time = parseTime(d.time);
    const sentences = splitSentences(d.text).map((text, j) => { const toks = tokenize(text, tr); return { doc: i, i: j, text, toks, weight: toks.reduce((s, k) => s + k.wt * (k.quote ? 0.35 : 1), 0), full: toks.reduce((s, k) => s + k.wt, 0) }; });
    return { i, name: d.name || `#${i + 1}`, time, timeText: d.time || '', url: d.url || '', text: d.text, tr, sentences, weight: sentences.reduce((s, x) => s + x.weight, 0) };
  }
  function parseTime(t) {
    if (!t) return null; let m;
    if ((m = /(\d{4})-(\d\d?)-(\d\d?)(?:[T ]+(\d\d?)[:.](\d\d))?/.exec(t))) return Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    if ((m = /(\d\d?)[./](\d\d?)[./](\d{4})(?:\D+(\d\d?)[:.](\d\d))?/.exec(t))) return Date.UTC(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
    if ((m = /^\s*(\d\d?)[:.](\d\d)\s*$/.exec(t))) return (+m[1] * 60 + +m[2]) * 60000;
    return null;
  }

  // ---------- two sentences ----------
  const match = (a, b) => a.num !== null && b.num !== null ? (a.num === b.num ? 1 : 0.45) : a.w === b.w ? 1 : a.w.length > 3 && b.w.length > 3 && a.stem === b.stem ? 0.75 : 0;
  function align(p, c) { // weighted longest common subsequence
    const stems = p.stems ||= new Set(p.toks.map(k => (k.num !== null ? '#' : k.stem))); let cap = 0; // cannot reach the threshold: skip the work
    for (const k of c.toks) if (stems.has(k.num !== null ? '#' : k.stem)) cap += k.wt; if (cap < 0.5 * Math.max(Math.min(p.full, c.full), 0.6 * Math.max(p.full, c.full))) return { T: null, sim: 0 };
    const A = p.toks, B = c.toks, n = A.length, m = B.length, T = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) { const s = match(A[i], B[j]) * Math.min(A[i].wt, B[j].wt); T[i][j] = Math.max(T[i + 1][j], T[i][j + 1], s ? T[i + 1][j + 1] + s : 0); }
    const small = Math.min(p.full, c.full), big = Math.max(p.full, c.full);
    // The same phrases with none of the same numbers: a report on another event, not a changed copy.
    const N = A.filter(k => k.num !== null), Q = B.filter(k => k.num !== null); if (N.length > 1 && Q.length > 1 && !N.some(k => Q.some(x => x.num === k.num && x.clock === k.clock))) return { T, sim: 0 };
    return { T, sim: small < 2.5 ? (T[0][0] >= big * 0.95 ? 1 : 0) : T[0][0] / Math.max(small, 0.6 * big) };
  }
  function pairs(p, c, T) {
    const out = []; let i = 0, j = 0;
    while (i < p.toks.length && j < c.toks.length) { const s = match(p.toks[i], c.toks[j]) * Math.min(p.toks[i].wt, c.toks[j].wt); if (s && Math.abs(T[i][j] - T[i + 1][j + 1] - s) < 1e-9) out.push([i++, j++]); else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
    return out;
  }

  // Copies that share the same mistake are kin. So what matters is not only how much two sentences
  // share but how little had to change: every new word costs twice what a kept word earns.
  function kinship(p, c, T) {
    let kept = 0, fresh = c.full, lost = p.full;
    for (const [i, j] of pairs(p, c, T)) { const a = p.toks[i], b = c.toks[j], same = a.num !== null && b.num !== null ? a.num === b.num : a.w === b.w; lost -= a.wt; if (same) { kept += b.wt; fresh -= b.wt; } else if (a.num === null && a.stem === b.stem) { kept += b.wt * 0.5; fresh -= b.wt * 0.6; } }
    return Math.max(0.15 * kept, kept - 2 * fresh - lost);
  }

  // ---------- who copied whom ----------
  function credits(docs, known) {
    const out = docs.map(() => []), ghosts = new Map();
    const clean = s => low(s, true).replace(/[^\p{L}\d]+/gu, '');
    docs.forEach((d, c) => {
      docs.forEach((q, p) => { if (p === c || clean(q.name).length < 3) return;
        // Karar, Sabah and Akşam are newspapers and everyday words, so a bare name is not a credit.
        const nm = q.name.replace(/\s*\(\d+\)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), tr = new RegExp(`(?<![\\p{L}\\d])${nm}['’]\\p{L}+(?: \\p{L}+){0,3} (?:haber|göre|yaz|aktar|bildir|konuş|açıkla)`, 'u'), en = new RegExp(`(?:according to|report(?:ed)? (?:by|in)|citing|told)(?: \\p{L}+){0,4} ${nm}(?![\\p{L}\\d])`, 'iu');
        if (tr.test(d.text) || en.test(d.text)) out[c].push(p); });
      // "X'in haberine göre", "according to X" where X is not among the texts
      const re = /([\p{Lu}][\p{L}\d.]*(?: [\p{Lu}][\p{L}\d.]*){0,3})(?:['’]\p{L}+)?(?: \p{L}+){0,2} (?:haberine|aktardığına|yazdığına|bildirdiğine) göre|(?:according to a report (?:by|in)|first reported by|citing) ([\p{Lu}][\p{L}\d.]*(?: [\p{Lu}][\p{L}\d.]*){0,3})/gu; let m;
      while ((m = re.exec(d.text))) { const name = (m[1] || m[2]).trim(); const k = clean(name); if (docs.some(q => { const w = clean(q.name); return w.length > 3 && (w.includes(k) || k.includes(w)); })) continue; if (!ghosts.has(k)) ghosts.set(k, { name, by: [] }); if (!ghosts.get(k).by.includes(c)) ghosts.get(k).by.push(c); }
    });
    return { out, ghosts: [...ghosts.values()] };
  }

  function analyze(input) {
    const docs = input.filter(d => d && String(d.text || '').trim()).map((d, i) => readDoc(d, i)), n = docs.length;
    const { out: cred, ghosts } = credits(docs);
    const best = docs.map(() => docs.map(() => null)); // best[p][c][sentence of c] = {from, sim, T}
    for (let p = 0; p < n; p++) for (let c = 0; c < n; c++) if (p !== c) best[p][c] = docs[c].sentences.map(s => { let b = { from: -1, sim: 0 }; for (const q of docs[p].sentences) { const r = align(q, s); if (r.sim > b.sim + 1e-9) b = { from: q.i, sim: r.sim, T: r.T }; } return b; });
    const allowed = (p, c) => { // can c descend from p?
      if (cred[c].includes(p) && !cred[p].includes(c)) return true; if (cred[p].includes(c) && !cred[c].includes(p)) return false;
      const a = docs[p].time, b = docs[c].time; return a === null || b === null || a <= b;
    };
    const directed = (p, c) => (cred[c].includes(p) !== cred[p].includes(c)) || (docs[p].time !== null && docs[c].time !== null && docs[p].time !== docs[c].time);
    const score = docs.map(() => new Array(n).fill(0)), share = docs.map(() => new Array(n).fill(0));
    for (let p = 0; p < n; p++) for (let c = 0; c < n; c++) if (p !== c && allowed(p, c)) {
      let close = 0, words = 0; docs[c].sentences.forEach((s, j) => { const b = best[p][c][j]; if (b.sim >= COPIED) { words += s.weight * b.sim; close += kinship(docs[p].sentences[b.from], s, b.T); } });
      share[p][c] = docs[c].weight ? words / docs[c].weight : 0; const linked = cred[c].includes(p);
      if ((share[p][c] >= MIN_SHARE && words >= MIN_WORDS) || linked) score[p][c] = Math.max(0, close) + (linked ? 6 : 0) + 0.01;
    }
    const parent = arborescence(score, n);
    const nodes = docs.map((d, c) => {
      const p = parent[c]; if (p < 0) return { parent: -1, others: [], second: -1, share: 0, sure: 'root', directed: true, clash: false };
      const rivals = docs.map((_, q) => q).filter(q => q !== p && score[q][c] > score[p][c] - 1 && !under(parent, q, c));
      let second = -1, gain = 0; // a text can draw on two sources
      for (let q = 0; q < n; q++) if (q !== p && score[q][c] > 0 && !under(parent, q, c)) { let g = 0; d.sentences.forEach((s, j) => { const a = best[p][c][j], b = best[q][c][j]; if (b.sim >= 0.65) { const more = kinship(docs[q].sentences[b.from], s, b.T) - (a.sim >= COPIED ? Math.max(0, kinship(docs[p].sentences[a.from], s, a.T)) : 0); if (more > 1) g += more; } }); if (g >= 4 && g > gain) { gain = g; second = q; } }
      return { parent: p, others: rivals, second, share: share[p][c], sure: rivals.length || (share[p][c] < 0.5 && !cred[c].includes(p)) ? 'maybe' : 'likely', directed: directed(p, c), clash: cred[c].includes(p) && docs[p].time !== null && d.time !== null && docs[p].time > d.time, credited: cred[c].includes(p) };
    });
    docs.forEach((d, c) => d.sentences.forEach((s, j) => { // where each sentence came from
      s.origin = null; const { parent: p, second: q } = nodes[c]; let from = p;
      if (q >= 0 && best[q][c][j].sim >= COPIED && (p < 0 || best[p][c][j].sim < COPIED || kinship(docs[q].sentences[best[q][c][j].from], s, best[q][c][j].T) > kinship(docs[p].sentences[best[p][c][j].from], s, best[p][c][j].T) + 1)) from = q;
      if (from >= 0 && best[from][c][j].sim >= COPIED) { const b = best[from][c][j]; s.origin = { doc: from, i: b.from, sim: b.sim, T: b.T }; return; }
      // Not in the parent at all: it may still have come from an earlier text. Prefer the family's own line.
      let top = null; for (let q = 0; q < n; q++) { if (q === c || under(parent, q, c) || !allowed(q, c)) continue; if (!directed(q, c) && !under(parent, c, q)) continue; const b = best[q][c][j]; if (b.sim < 0.65) continue; const k = b.sim + (under(parent, c, q) ? 0.05 : 0); if (!top || k > top.k + 1e-9) top = { k, doc: q, i: b.from, sim: b.sim, T: b.T }; }
      if (top) s.origin = { doc: top.doc, i: top.i, sim: top.sim, T: top.T, loose: true };
    }));
    const changes = findChanges(docs, nodes);
    const order = docs.map((_, i) => i).sort((a, b) => (docs[a].time ?? Infinity) - (docs[b].time ?? Infinity) || depth(parent, a) - depth(parent, b) || a - b);
    const reach = docs.map((_, i) => docs.filter((_, j) => j !== i && under(parent, j, i)).length);
    return { docs, nodes, ghosts, changes, order, reach, common: commonSource(docs), sums: docs.flatMap(checkSums), timed: docs.every(d => d.time !== null) };
  }
  // Reports that all lean on one institution (AFAD, NASA) look alike without copying each other.
  function commonSource(docs) {
    const by = new Map(), hit = (n, i) => { if (!by.has(n)) by.set(n, new Set()); by.get(n).add(i); }; if (docs.length < 3) return null;
    docs.forEach((d, i) => {
      for (const m of d.text.matchAll(/(?<![\p{L}])(AA|DHA|İHA|ANKA|AFP|Reuters)(?:['’]\p{L}+)?(?= muhabir| ekib|\)| yer alan| haber|\s*$|\s*-)/gmu)) hit(m[1], i); // news agencies
for (const m of d.text.matchAll(/(?<![\p{L}])(AFAD|TÜİK|MGM|MASAK|TCMB|BDDK|SPK|EPDK|ÖSYM|YÖK|YSK|RTÜK|BTK|KAP|DSÖ|WHO|NASA|EMSC|USGS|IMF|OECD|UEFA|FIFA|TFF|UNICEF)(?![\p{L}])/gu)) hit(m[1], i); // institutions that publish the facts others retell
    });
    const top = [...by].sort((a, b) => b[1].size - a[1].size)[0]; return top && top[1].size >= Math.max(3, docs.length * 0.5) ? { name: top[0], docs: [...top[1]] } : null;
  }
  const depth = (P, i) => { let d = 0; while (P[i] >= 0 && d < 999) { i = P[i]; d++; } return d; };
  const under = (P, x, top) => { for (let k = 0; x >= 0 && k < 999; k++) { if (x === top) return true; x = P[x]; } return false; };

  // Best tree in which every text has at most one parent (Chu–Liu/Edmonds). Without clock times the
  // links could otherwise run in a circle.
  function arborescence(score, n) {
    const edges = []; for (let p = 0; p < n; p++) for (let c = 0; c < n; c++) if (score[p][c] > 0) edges.push({ u: p + 1, v: c + 1, w: score[p][c], p, c });
    for (let c = 0; c < n; c++) edges.push({ u: 0, v: c + 1, w: 0, p: -1, c });
    const pick = solve(n + 1, 0, edges), P = new Array(n).fill(-1); for (const e of pick) P[e.c] = e.p; return P;
    function solve(N, r, E) {
      const inn = new Array(N).fill(null); for (const e of E) if (e.v !== r && e.u !== e.v && (!inn[e.v] || e.w > inn[e.v].w)) inn[e.v] = e;
      const id = new Array(N).fill(-1), seen = new Array(N).fill(-1); let k = 0; const cyc = [];
      for (let s = 0; s < N; s++) { let v = s; while (v !== r && seen[v] === -1 && inn[v]) { seen[v] = s; v = inn[v].u; } if (v !== r && seen[v] === s && id[v] === -1) { const C = []; let x = v; do { id[x] = k; C.push(x); x = inn[x].u; } while (x !== v); cyc[k++] = C; } }
      if (!k) return inn.filter(Boolean).map(e => e.orig || e);
      const cycles = k; for (let v = 0; v < N; v++) if (id[v] === -1) id[v] = k++;
      const E2 = E.filter(e => id[e.u] !== id[e.v]).map(e => ({ u: id[e.u], v: id[e.v], w: e.w - (id[e.v] < cycles ? inn[e.v].w : 0), src: e, orig: undefined }));
      const sub = solve(k, id[r], E2.map(e => ({ ...e, orig: e })));
      const chosen = sub.map(e => e.src), enter = new Set(chosen.map(e => e.v)), res = [...chosen];
      for (let q = 0; q < cycles; q++) for (const v of cyc[q]) if (!enter.has(v)) res.push(inn[v]);
      return res.map(e => e.orig || e);
    }
  }

  // ---------- what changed ----------
  const shout = t => { const l = t.match(/\p{L}/gu) || []; return l.filter(c => c !== c.toLocaleLowerCase('tr')).length > l.length * 0.6; }; // headings in capitals
  const nums = s => s.toks.filter(k => k.num !== null && !(k.num > 1900 && k.num < 2100 && k.digits));
  // yasaklandı / yasaklanmadı, yapılacak / yapılmayacak, ediliyor / edilmiyor, gelir / gelmez, bulunduğu / bulunmadığı
  const fold = w => w.replace(/[ıiuü]/g, 'i').replace(/[ae]/g, 'a').replace(/t(?=[iaı])/g, 'd').replace(/ğ/g, 'g'); // vowel harmony aside
  function negated(a, b) { // is b the negative of a?
    if ((a === 'var' && b === 'yok') || (a === 'vardı' && b === 'yoktu')) return true; if (a.length < 4 || b.length < 5) return false; const A = fold(a);
    for (let i = 2; i < b.length - 1; i++) { if (b[i] !== 'm') continue; const h = b.slice(0, i), t = b.slice(i);
      let m; if ((m = /^m[ae]y([ae]c.*)$/.exec(t)) || (m = /^m([ıiuü]yor.*)$/.exec(t)) || (m = /^m[ae](.{2,})$/.exec(t))) { if (fold(h + m[1]) === A) return true; }
      if ((m = /^m[ae]z(.*)$/.exec(t)) && new RegExp('^' + fold(h) + '[ia]?r' + fold(m[1]) + '$').test(A)) return true; }
    return false;
  }
  const hasNot = s => s.toks.some(k => /^(değildir?|not|never|didn|isn|wasn|won|cannot|aren|weren|doesn)$/.test(k.w));
  const show = (s, k) => s.text.slice(k.at, k.to);

  function findChanges(docs, nodes) {
    const list = [];
    const add = (c, s, o, type, sev, from, to, test) => list.push({ doc: c, sentence: s.i, parentDoc: o.doc, parentSentence: o.i, type, sev, from, to, test });
    docs.forEach((d, c) => d.sentences.forEach(s => {
      const o = s.origin; if (!o || shout(s.text)) return; const p = docs[o.doc].sentences[o.i], pr = pairs(p, s, o.T);
      if (o.loose && nodes[c].parent < 0) return; // alike by chance or by translation, not by copying
      const cover = o.T[0][0] / Math.max(p.full, s.full); // how much of the longer sentence the two share
      const lostT = p.toks.filter(k => !s.toks.some(q => q.w === k.w)), newT = s.toks.filter(k => !p.toks.some(q => q.w === k.w)), twin = cover >= 0.8 && lostT.length <= 3 && newT.length <= 3; // the same sentence but for a word or two
      // A long quotation can make two different sentences look alike, so the word beside the change must match too.
      const beside = (x, y) => [-1, 1].some(e => { const a = p.toks[p.toks.indexOf(x) + e], b = s.toks[s.toks.indexOf(y) + e]; return a && b && (a.w === b.w || (a.w.length > 3 && a.stem === b.stem)) && pr.some(([i, j]) => p.toks[i] === a && s.toks[j] === b); });
      // numbers
      const A = nums(p), B = nums(s), a = A.filter(x => !B.some(y => y.num === x.num)), b = B.filter(y => !A.some(x => x.num === y.num));
      for (const x of a) {
        const hit = pr.find(([i, j]) => p.toks[i] === x && b.includes(s.toks[j])), y = hit ? s.toks[hit[1]] : b.find(k => k.unit === x.unit) || (a.length === 1 && b.length === 1 ? b[0] : null); if (!y || x.unit !== y.unit || cover < 0.6 || !hit || !(beside(x, y) || twin)) continue; b.splice(b.indexOf(y), 1);
        // If either value also stands elsewhere in the other text, the two sentences are about different things.
        if (!twin && (docs[o.doc].sentences.some(q => q.toks.some(k => k.num === y.num)) || d.sentences.some(q => q.toks.some(k => k.num === x.num)))) continue;
        const ratio = Math.max(x.num, y.num) / Math.max(1e-9, Math.min(x.num, y.num)), round = ratio < 1.06, v = y.num;
        add(c, s, o, round ? 'rounded' : 'number', round ? 1 : Math.min(10, 6 + 2 * Math.log10(ratio) * 2), show(p, x), show(s, y), t => nums(t).some(k => k.num === v));
        Object.assign(list[list.length - 1], { was: x.num, now: y.num, unit: y.percent ? '%' : y.clock ? '' : (s.toks[s.toks.indexOf(y) + 1]?.w || ''), clock: y.clock });
      }
      // meaning turned round
      let turned = false;
      const pw = p.toks.filter(k => !s.toks.some(q => q.w === k.w)), sw = s.toks.filter(k => !p.toks.some(q => q.w === k.w));
      if (cover >= 0.72 || twin) for (const x of pw) for (const y of sw) if (!turned && d.tr && x.num === null && beside(x, y) && (negated(x.w, y.w) || negated(y.w, x.w))) { turned = true; const w = y.w; add(c, s, o, 'reversed', 10, show(p, x), show(s, y), t => t.toks.some(k => k.w === w)); }
      if (!turned && hasNot(p) !== hasNot(s) && cover >= (d.tr ? 0.85 : 0.7)) { const had = hasNot(s); add(c, s, o, 'reversed', 9, had ? '' : word(p, hasNot), had ? word(s, hasNot) : '', t => hasNot(t) === had); }
      // certainty, source, scope
      if (o.sim < 0.7) return; // too loose to say that a word was dropped on purpose
      const h1 = HEDGE.exec(low(p.text, d.tr)), h2 = HEDGE.exec(low(s.text, d.tr));
      const near = [s.i - 1, s.i + 1].some(i => d.sentences[i] && HEDGE.test(low(d.sentences[i].text, d.tr)));
      const doubt = twin && lostT.find(k => HEDGE.test(k.w) && k.w !== 'iddiaya'), still = newT.some(k => HEDGE.test(k.w) || SOFT.test(k.w)) || (doubt && p.toks.filter(k => HEDGE.test(k.w)).length > 1 && h2);
      const instead = newT.filter(k => k.num === null && k.wt === 1); // "iddiasıyla" became "amacıyla"
      if (doubt && !still) add(c, s, o, 'certain', 7, show(p, doubt), instead.length === 1 && beside(doubt, instead[0]) ? show(s, instead[0]) : '', t => !t.toks.some(k => k.w === doubt.w));
      else if (h1 && !h2 && !near && cover >= 0.6 && !SOFT.test(low(s.text, d.tr))) add(c, s, o, 'certain', 7, whole(p, h1.index), '', t => !HEDGE.test(low(t.text, d.tr)));
      if (!h1 && h2) add(c, s, o, 'softer', 2, '', whole(s, h2.index), t => HEDGE.test(low(t.text, d.tr)));
      const a1 = SAID.exec(low(p.text, d.tr)), a2 = SAID.exec(low(s.text, d.tr));
      if (a1 && !a2 && !(h1 && !h2 && whole(p, h1.index) === whole(p, a1.index))) add(c, s, o, 'unsourced', 5, whole(p, a1.index), '', t => !SAID.test(low(t.text, d.tr)));
      const some = lostT.find(k => SOME.has(k.w)), every = newT.find(k => ALL.has(k.w));
      if (some && every && cover >= 0.6) { const w = every.w; add(c, s, o, 'broader', 7, show(p, some), show(s, every), t => t.toks.some(k => k.w === w)); }
      // words put in someone's mouth
      const q1 = p.toks.filter(k => k.quote), q2 = s.toks.filter(k => k.quote);
      const even = x => ((x.text.match(/["“”]/g) || []).length % 2) === 0; if (q1.length > 3 && q2.length > 3 && even(p) && even(s)) { const bare = k => (k.num !== null ? '#' + k.num : k.w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 5)), gone = q1.filter(k => !q2.some(x => bare(x) === bare(k)) && k.wt === 1), neu = q2.filter(k => !q1.some(x => bare(x) === bare(k)) && k.wt === 1); if (neu.length && gone.length && neu.length < 5 && gone.length < 5 && !list.some(l => l.doc === c && l.sentence === s.i && l.type !== 'softer')) { const w = neu[0].w; add(c, s, o, 'quote', 6, gone.map(k => show(p, k)).join(' '), neu.map(k => show(s, k)).join(' '), t => t.toks.some(k => k.w === w)); } }
      // one word swapped in an otherwise identical sentence: "öldürüldü" / "hayatını kaybetti"
      if (o.sim >= 0.8 && !list.some(l => l.doc === c && l.sentence === s.i)) {
        const G = p.toks.filter(k => k.wt === 1 && k.num === null && !s.toks.some(q => q.stem === k.stem)), F = s.toks.filter(k => k.wt === 1 && k.num === null && !p.toks.some(q => q.stem === k.stem));
        const run = (S, L) => { const a = L[0], b = L.at(-1), i = S.toks.indexOf(a), j = S.toks.indexOf(b); return j - i < 4 ? S.text.slice(a.at, b.to) : ''; };
        if (G.length && F.length && G.length < 4 && F.length < 4) { const from = run(p, G), to = run(s, F), w = F[0].w; const flat = x => low(x, true).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const same = (a, b) => (!a && !b) || pr.some(([i, j]) => p.toks[i] === a && s.toks[j] === b), sits = same(p.toks[p.toks.indexOf(G[0]) - 1], s.toks[s.toks.indexOf(F[0]) - 1]) && same(p.toks[p.toks.indexOf(G.at(-1)) + 1], s.toks[s.toks.indexOf(F.at(-1)) + 1]); // same place in the sentence
          if (sits && cover >= 0.7 && from && to && !SAID.test(from + ' ' + to) && !shout(from) && !shout(to) && flat(from).slice(0, 4) !== flat(to).slice(0, 4)) add(c, s, o, 'word', 1.5, from, to, t => t.toks.some(k => k.w === w)); }
      }
    }));
    // how far each change travelled: follow the sentence, not just the tree
    for (const m of list) {
      m.carriers = [m.doc]; const at = new Map([[m.doc, [m.sentence]]]); let grew = true;
      while (grew) { grew = false; docs.forEach((d, i) => { if (at.has(i)) return; const mine = d.sentences.filter(s => s.origin && at.get(s.origin.doc)?.includes(s.origin.i) && m.test(s)); if (mine.length) { at.set(i, mine.map(s => s.i)); m.carriers.push(i); grew = true; } }); }
      m.places = Object.fromEntries(at); delete m.test; m.rank = m.sev * (1 + Math.log2(m.carriers.length));
    }
    return list.sort((a, b) => b.rank - a.rank);
  }
  function word(s, f) { return s.toks.filter(k => f({ toks: [k] })).map(k => show(s, k))[0] || ''; }
  function whole(s, at) { const k = s.toks.find(k => k.at <= at && k.to > at) || s.toks.find(k => k.at >= at); return k ? show(s, k) : ''; }

  // "400'den 500'e, yüzde 50 arttı": does the percentage follow from the two numbers?
  function checkSums(d) {
    const out = [];
    for (const s of d.sentences) {
      const N = s.toks.filter(k => k.num !== null && !k.clock), pc = N.filter(k => k.percent), rest = N.filter(k => !k.percent), t = low(s.text, d.tr); if (pc.length !== 1 || rest.length < 2) continue;
      for (let i = 0; i + 1 < rest.length; i++) {
        const a = rest[i], b = rest[i + 1], gap = t.slice(a.to, b.at), tr = /^[dt][ae]n$/.test(a.suffix || '') && /^(y?[ae]|n[ae])$/.test(b.suffix || ''), en = /\bfrom\s+[^\d\s]?$/.test(t.slice(0, a.at)) && /\bto\b/.test(gap);
        if (!(tr || en) || !a.num) continue;
        const real = 100 * (b.num - a.num) / a.num, said = pc[0].num; if (Math.abs(Math.abs(real) - said) > Math.max(1, said * 0.04)) out.push({ doc: d.i, sentence: s.i, a: a.num, b: b.num, said, real, unit: s.toks[s.toks.indexOf(b) + 1]?.w || '' });
      }
    }
    return out;
  }

  // Words of a sentence that differ from the sentence it came from: character ranges in the text.
  function diff(result, doc, i) {
    const s = result.docs[doc].sentences[i], o = s.origin; if (!o) return { fresh: [], lost: [] };
    const p = result.docs[o.doc].sentences[o.i], a = new Set(), b = new Set(); for (const [x, y] of pairs(p, s, o.T)) { const P = p.toks[x], S = s.toks[y]; if (P.num !== null && S.num !== null ? P.num === S.num : P.w === S.w) { a.add(P); b.add(S); } }
    return { fresh: s.toks.filter(k => !b.has(k)).map(k => [k.at, k.to]), lost: p.toks.filter(k => !a.has(k)).map(k => [k.at, k.to]) };
  }
  // The value a number change is about, in every text that still tells that part of the story.
  function values(result, m) {
    const root = trace(result, m.parentDoc, m.parentSentence).at(-1), out = [];
    for (const i of result.order) for (const s of result.docs[i].sentences) {
      const end = trace(result, i, s.i).at(-1); if (end.doc !== root.doc || end.sentence !== root.sentence) continue;
      const N = nums(s).filter(k => m.unit === '%' ? k.percent : !k.percent), hit = N.find(k => k.num === m.now) || N.find(k => k.num === m.was) || (N.length === 1 ? N[0] : null); if (hit) { out.push({ doc: i, sentence: s.i, value: hit.num }); break; }
    }
    return out;
  }
  // What may be shown in public: links, times and the few sentences that changed, clipped. Never the full texts.
  function digest(result, max = 220) {
    const { docs, nodes } = result, ids = new Map(), store = [], focus = new Map(); // where to centre a clipped sentence
    for (const m of result.changes) { if (m.to) focus.set(m.doc + ':' + m.sentence, m.to); if (m.from) focus.set(m.parentDoc + ':' + m.parentSentence, m.from); }
    const clip = (t, spans) => { if (t.length <= max) return { t, d: 0, end: t.length }; const at = spans.length ? spans[0][0] : 0; let a = Math.max(0, Math.min(at - max * 0.35, t.length - max)); if (a) a = t.indexOf(' ', a) + 1; let b = Math.min(t.length, a + max); if (b < t.length) b = t.lastIndexOf(' ', b); return { t: (a ? '…' : '') + t.slice(a, b) + (b < t.length ? '…' : ''), d: a - (a ? 1 : 0), end: b }; };
    const keep = (doc, i) => { const k = doc + ':' + i; if (ids.has(k)) return ids.get(k); const s = docs[doc].sentences[i], o = s.origin, from = o ? keep(o.doc, o.i) : -1, df = diff(result, doc, i), f = focus.has(k) ? s.text.indexOf(focus.get(k).split(' ')[0]) : -1, c = clip(s.text, f >= 0 ? [[f]] : df.fresh), id = store.length; ids.set(k, id);
      store.push({ doc, from, text: c.t, fresh: df.fresh.filter(([a, b]) => a >= c.d && b <= c.end).map(([a, b]) => [a - c.d, b - c.d]), lost: o ? df.lost.slice(0, 12).map(([a, b]) => docs[o.doc].sentences[o.i].text.slice(a, b)).join(' ') : '' }); return id; };
    const changes = result.changes.filter(m => !/unsourced|softer|rounded/.test(m.type)).filter((m, i, l) => m.type !== 'word' || l.slice(0, i).filter(x => x.type === 'word').length < 4).map(m => ({ type: m.type, from: m.from, to: m.to, was: m.was, now: m.now, unit: m.unit, clock: m.clock || undefined, doc: m.doc, parentDoc: m.parentDoc, carriers: m.carriers, rank: +m.rank.toFixed(1), places: Object.fromEntries(Object.entries(m.places).map(([d, l]) => [d, [keep(+d, l[0])]])), values: m.type === 'number' && !m.clock ? values(result, m).map(v => ({ doc: v.doc, value: v.value })) : undefined }));
    return { digest: true, docs: docs.map(d => ({ name: d.name, timeText: d.timeText, url: d.url })), nodes, ghosts: result.ghosts, common: result.common, order: result.order, reach: result.reach, sums: result.sums.map(s => ({ ...s, sentence: undefined })), changes, store };
  }
  // The path of one sentence, newest first.
  function trace(result, doc, i) {
    const out = []; let cur = result.docs[doc]?.sentences[i];
    for (let k = 0; cur && k < 99; k++) { out.push({ doc: cur.doc, sentence: cur.i, text: cur.text }); cur = cur.origin ? result.docs[cur.origin.doc].sentences[cur.origin.i] : null; }
    return out;
  }
  // "Name | 2026-12-29 14:05" then the text; texts separated by a line of ---
  function parse(text) {
    return String(text).replace(/\r/g, '').split(/^\s*-{3,}\s*$/m).map(b => b.trim()).filter(Boolean).map(b => { const [h, ...r] = b.split('\n'); if (!r.length) return { name: '', time: '', text: h }; const [name, ...t] = h.split('|'); const url = /^\s*https?:\/\/\S+\s*$/.test(t.at(-1) || '') ? t.pop().trim() : ''; return { name: name.trim(), time: t.join('|').trim(), url, text: r.join('\n').trim() }; });
  }
  const format = docs => docs.map(d => `${d.name}${d.time || d.url ? ' | ' + (d.time || '') : ''}${d.url ? ' | ' + d.url : ''}\n${d.text}`).join('\n---\n');
  return { analyze, trace, diff, values, digest, parse, format, _internals: { splitSentences, tokenize, number, align, arborescence, negated } };
});
