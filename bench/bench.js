// Copies synthetic texts down a random family tree, with the kinds of change the tool looks for,
// then asks it to recover the tree. `npm run bench`
const K = require('../kulaktan.js');
let seed = 3; const R = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(R() * a.length)], int = (a, b) => a + Math.floor(R() * (b - a + 1));
const W = 'harbour bridge council river market school engine garden window doctor winter letter island museum station farmer copper lantern signal forest village tunnel orchard ferry border harvest ladder mirror needle pepper quarry ribbon saddle timber valley wagon anchor basket candle desert'.split(' ');
const V = 'opened closed moved reached crossed counted repaired visited measured painted'.split(' ');
const sentence = () => [pick(['The', 'A', 'Some']), pick(W), pick(['may have ' , '', '']) + pick(V), int(3, 900), pick(W) + 's', 'near the', pick(W), pick(W), 'and the', pick(W), pick(W), pick(['yesterday', 'on Monday', 'last week', 'this morning'])].join(' ').replace(/ +/g, ' ') + '.';
function change(s) {
  const k = R(); if (k < .4) return s.replace(/\d+/, d => pick([d * 10, +d + int(5, 60), Math.max(1, d - int(1, 40))])); if (k < .55) return s.replace('may have ', ''); if (k < .65) return s.replace(/^Some/, 'All');
  const w = s.slice(0, -1).split(' '), i = int(1, w.length - 1); if (k < .85) w[i] = pick(W); else w.splice(i, 1); return w.join(' ') + '.';
}
const T = +process.argv[2] || 200;
console.log(`${T} families of 8 texts, 7 sentences at the start. Share of texts whose parent was found.\n`);
console.log('changes per copy  with times  "certain" links right  marked uncertain  without times (either direction)');
for (const rate of [0, 1, 2, 4]) {
  let ok = 0, n = 0, sureOk = 0, sure = 0, und = 0;
  for (let t = 0; t < T; t++) {
    const docs = [{ s: Array.from({ length: 7 }, sentence), p: -1 }];
    for (let i = 1; i < 8; i++) { const p = int(0, i - 1); let s = docs[p].s.slice(); if (s.length > 4 && R() < .5) s.splice(int(0, s.length - 1), 1); for (let k = 0; k < rate; k++) { const j = int(0, s.length - 1); s[j] = change(s[j]); } if (R() < .3) s.push(sentence()); docs.push({ s, p }); }
    const input = docs.map((d, i) => ({ name: 'T' + i, time: `${String(8 + i).padStart(2, '0')}:00`, text: d.s.join('\n') }));
    const r = K.analyze(input), q = K.analyze(input.map(d => ({ ...d, time: '' }))), link = new Set(q.nodes.map((x, i) => [i, x.parent].sort((a, b) => a - b).join()));
    docs.forEach((d, i) => { if (!i) return; n++; const good = r.nodes[i].parent === d.p; ok += good; if (r.nodes[i].sure === 'likely') { sure++; sureOk += good; } und += link.has([d.p, i].sort((a, b) => a - b).join()); });
  }
  const pc = x => (100 * x).toFixed(0).padStart(3) + '%'; console.log(String(rate).padStart(16), pc(ok / n).padStart(11), pc(sureOk / sure).padStart(22), pc(1 - sure / n).padStart(17), pc(und / n).padStart(33));
}
let links = 0; for (let t = 0; t < T; t++) links += K.analyze(Array.from({ length: 8 }, (_, i) => ({ name: 'U' + i, time: `${8 + i}:00`, text: Array.from({ length: 7 }, sentence).join('\n') }))).nodes.filter(x => x.parent >= 0).length;
console.log(`\nunrelated texts built from the same words: ${links} false links in ${T * 7}`);
