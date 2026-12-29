// How well does it catch? Takes real articles from the robot's working state, makes copies with one planted
// mistake (or only harmless edits) and counts what the comparison reports. Prints numbers, never the texts.
'use strict';
const fs = require('fs'), path = require('path'), K = require('../kulaktan.js'), { splitSentences, tokenize, negated } = K._internals;
let seed = 17; const R = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, pick = a => a[Math.floor(R() * a.length)];
const arts = Object.values(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.state', 'articles.json')))).filter(a => a.text && a.text.length > 500).sort((a, b) => (a.url < b.url ? -1 : 1));
const swap = (s, a, b, w) => s.slice(0, a) + w + s.slice(b), isShout = s => s === s.toLocaleUpperCase('tr');
const SYN = [['açıkladı', 'duyurdu'], ['belirtti', 'ifade etti'], ['söyledi', 'dile getirdi'], ['meydana geldi', 'yaşandı'], ['gerçekleştirildi', 'yapıldı'], ['nedeniyle', 'sebebiyle'], ['kapsamında', 'çerçevesinde'], ['olay yerine', 'bölgeye']];
// Each planter returns the changed sentence, or null if the sentence offers nothing to change.
const PLANT = {
  number: s => { const N = tokenize(s, true).filter(k => k.digits && !k.clock && k.num >= 3 && !(k.num > 1900 && k.num < 2100) && /^\d+$/.test(s.slice(k.at, k.to))); if (!N.length) return null; const k = pick(N), v = +s.slice(k.at, k.to); return swap(s, k.at, k.to, String(pick([v * 10, v + 7, v * 2 + 1]))); },
  reversed: s => { const m = /(\p{Ll}{2,}(?:ıl|il|ul|ül|ın|in|un|ün|an|en|ar|er|ir|ır))(dı|di|du|dü|acak|ecek|ması|mesi|dığı|diği|duğu|düğü)(?=[\p{Ll}]*[\s,.])/u.exec(s); if (!m) return null; const back = /[aıou]/.test(m[1].match(/[aeıioöuü](?=[^aeıioöuü]*$)/)[0]), i = m.index + m[1].length, end = /^[\p{Ll}]*/u.exec(s.slice(i))[0], tail = end.replace(/^([ae])c/, 'y$1c').replace(/[ıiuü]/g, back ? 'ı' : 'i'); return swap(s, i, i + end.length, (back ? 'ma' : 'me') + tail); },
  certain: s => { const m = /(iddia edildi|öne sürüldü|iddia edilen|öne sürülen|yaklaşık |iddiaya göre,? ?|muhtemelen |belki )/i.exec(s); if (!m) return null; const w = { 'iddia edildi': 'tespit edildi', 'öne sürüldü': 'tespit edildi', 'iddia edilen': 'olan', 'öne sürülen': 'olan' }[m[0].toLocaleLowerCase('tr')] ?? ''; const t = swap(s, m.index, m.index + m[0].length, w); return t.charAt(0).toLocaleUpperCase('tr') + t.slice(1); },
  broader: s => { const m = /(?<![\p{L}])(bazı|birkaç|kimi)(?![\p{L}])/iu.exec(s); return m ? swap(s, m.index, m.index + m[0].length, m.index ? 'tüm' : 'Tüm') : null; },
};
const harmless = L => { let out = L.slice(); if (out.length > 5) out.splice(1 + Math.floor(R() * (out.length - 1)), 1); out = out.map(s => { for (const [a, b] of SYN) if (R() < 0.6 && s.includes(a)) return s.replace(a, b); return s; }); if (out.length > 4 && R() < 0.5) { const i = 1 + Math.floor(R() * (out.length - 2)); [out[i], out[i + 1]] = [out[i + 1], out[i]]; } return out; };
const run = (a, L) => K.analyze([{ name: 'A', time: '2026-01-01 10:00', text: splitSentences(a.text).join('\n') }, { name: 'B', time: '2026-01-01 11:00', text: L.join('\n') }]);
const SERIOUS = /number|reversed|certain|broader|quote/, out = { articles: arts.length, planted: {}, clean: { copies: 0, linked: 0, alarms: 0 }, apart: { pairs: 0, linked: 0 } }, missed = {};
for (const kind in PLANT) {
  const r = out.planted[kind] = { tried: 0, found: 0 }; const why = missed[kind] = [];
  for (const a of arts) {
    if (r.tried >= 300) break; const L = splitSentences(a.text), spots = L.map((s, i) => [i, isShout(s) || s.length < 30 ? null : PLANT[kind](s)]).filter(x => x[1] && x[1] !== L[x[0]]); if (!spots.length) continue;
    const [i, t] = pick(spots), copy = L.slice(); copy[i] = t; let h = harmless(copy); if (!h.includes(t)) h = copy; const res = run(a, h), hit = res.changes.some(c => c.type === kind && SERIOUS.test(c.type)); r.tried++; if (hit) r.found++; else if (why.length < 6) { const d = tokenize(L[i], true), e = tokenize(t, true); why.push(d.filter(k => !e.some(x => x.w === k.w)).map(k => k.w).slice(0, 3).join(' ') + ' > ' + e.filter(k => !d.some(x => x.w === k.w)).map(k => k.w).slice(0, 3).join(' ') + ` [${d.length}w]`); }
  }
}
for (const a of arts.slice(0, 400)) { const r = run(a, harmless(splitSentences(a.text))); out.clean.copies++; if (r.nodes[1].parent === 0) out.clean.linked++; const bad = r.changes.filter(c => SERIOUS.test(c.type)); if (bad.length) { out.clean.alarms++; (missed.alarms ||= []).push(bad.map(c => c.type + ': ' + c.from + ' > ' + c.to).join('; ').slice(0, 100)); } }
for (let i = 0; i < 400; i++) { const a = pick(arts), b = pick(arts); if (a === b || a.title === b.title) continue; out.apart.pairs++; if (run(a, splitSentences(b.text)).nodes[1].parent === 0) out.apart.linked++; }
console.log('CHECK ' + JSON.stringify(out)); for (const k in missed) console.log('missed ' + k + ': ' + missed[k].slice(0, 10).join(' | '));
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify([{ made: Date.now(), ...out }]));
