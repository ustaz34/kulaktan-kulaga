const test = require('node:test'), assert = require('node:assert/strict');
const K = require('../kulaktan.js'), E = require('../examples.js'), I = K._internals;
const run = t => K.analyze(typeof t === 'string' ? K.parse(t) : t);
const tree = r => Object.fromEntries(r.nodes.map((n, i) => [r.docs[i].name, n.parent < 0 ? null : r.docs[n.parent].name]));
const two = (a, b) => run([{ name: 'A', time: '08:00', text: a }, { name: 'B', time: '09:00', text: b }]);
test('sentences: abbreviations, decimals and ordinals do not end one', () => {
  assert.deepEqual(I.splitSentences('Dr. Ece Tuna 3.5 metre dedi. Sonra 2. kez baktı! Gitti.'), ['Dr. Ece Tuna 3.5 metre dedi.', 'Sonra 2. kez baktı!', 'Gitti.']);
});
test('numbers: words, scales, separators', () => {
  const v = t => I.tokenize(t, true).filter(k => k.num !== null).map(k => k.num);
  assert.deepEqual(v('üç metre, 1.250 kişi, 1,5 milyon lira, yirmi beş yıl'), [3, 1250, 1.5e6, 25]);
  assert.deepEqual(v('1667 noktada, bin 667 noktada, 81 bin 377 kişi, 1 milyon 600 bin lira, 24 milyon 800 bin, iki yüz elli kişi, 8 bin 18 araç'), [1667, 1667, 81377, 1.6e6, 24.8e6, 250, 8018]);
  assert.equal(I.number('1,250.5', false), 1250.5);
});
test('the Turkish example gives the family tree it was written from', () => {
  const r = run(E.tr), post = r.docs.findIndex(d => /deniz/.test(d.name)), t = tree(r); // the post fits two parents equally well, and that must be said
  assert.equal(r.nodes[post].sure, 'maybe'); assert.deepEqual([t['Paylaşım: @denizkizi'], ...r.nodes[post].others.map(o => r.docs[o].name)].sort(), ['Son Dakika Mavi', 'Şok Haber 34']); delete t['Paylaşım: @denizkizi'];
  assert.deepEqual(t, { 'Körfez Postası': null, 'Sahil Haber': 'Körfez Postası', 'Ada Gazetesi': null, 'Gündem Anlık': 'Sahil Haber', 'Tatil Rotası': 'Körfez Postası', 'Şok Haber 34': 'Gündem Anlık', 'Bölge TV': 'Sahil Haber', 'Son Dakika Mavi': 'Şok Haber 34', 'Haber Meydanı': 'Şok Haber 34' });
});
test('a second source is noticed', () => { const r = run(E.tr), i = r.docs.findIndex(d => d.name === 'Son Dakika Mavi'); assert.equal(r.docs[r.nodes[i].second].name, 'Tatil Rotası'); });
test('3 became 13 at one outlet and travelled on', () => {
  const r = run(E.tr), m = r.changes[0]; assert.equal(m.type, 'number'); assert.deepEqual([m.was, m.now], [3, 13]); assert.equal(r.docs[m.doc].name, 'Gündem Anlık'); assert.equal(m.carriers.length, 5);
});
test('three and 3 are the same number', () => assert.ok(!two('Kıyıda 3 metre uzunluğunda bir canlı görüldü.', 'Kıyıda üç metre uzunluğunda bir canlı görüldü.').changes.length));
test('kinds of change', () => {
  const kinds = (a, b) => two(a, b).changes.map(c => c.type);
  assert.ok(kinds('Belediye denize girişin yasaklanmadığını duyurdu bugün.', 'Belediye denize girişin yasaklandığını duyurdu bugün.').includes('reversed'));
  assert.ok(kinds('The new bridge may open in March next year.', 'The new bridge will open in March next year.').includes('certain'));
  assert.ok(kinds('Bazı okullarda dersler bugün erken bitti.', 'Tüm okullarda dersler bugün erken bitti.').includes('broader'));
  assert.ok(kinds('The council did not close the city park on Monday.', 'The council did close the city park on Monday.').includes('reversed'));
  assert.deepEqual(kinds('Toplam 4.870 kişi törene katıldı dün akşam.', 'Toplam 5 bin kişi törene katıldı dün akşam.'), ['rounded']);
});
test('percentages are checked against their own numbers', () => {
  const s = two('Satış 40\'tan 50\'ye çıkarak yüzde 50 arttı.', 'Sales rose from 40 to 50, up 25 percent.').sums; assert.equal(s.length, 1); assert.equal(s[0].real, 25);
});
test('texts that share only a quotation or a subject are not called copies', () => {
  assert.deepEqual(run([{ name: 'A', time: '08:00', text: 'The mayor opened the new library this morning. "This building belongs to everyone in our town," she told the crowd.' }, { name: 'B', time: '09:00', text: 'Hundreds queued in the rain to see shelves built over three years. "This building belongs to everyone in our town," the mayor declared.' }]).nodes.map(n => n.parent), [-1, -1]);
});
test('a credited source outside the list is reported, one inside is linked', () => {
  const r = two('Mavi Ajans\'ın haberine göre köprü bugün trafiğe açıldı ve ilk araçlar geçti.', 'Yağmur yarın da sürecek.'); assert.deepEqual(r.ghosts.map(g => g.name), ['Mavi Ajans']);
});
test('no clock times: no circles, direction marked unknown', () => {
  const r = run(E.en.replace(/ \| .*/g, '').replace('According to a report in Harbour Post, a', 'A')); assert.ok(r.nodes.some(n => n.parent < 0)); r.nodes.forEach((n, i) => { let x = i, k = 0; while (r.nodes[x].parent >= 0 && k++ < 50) x = r.nodes[x].parent; assert.ok(k < 50); }); assert.ok(r.nodes.every(n => n.parent < 0 || !n.directed));
});
test('odd input does not break it', () => { for (const t of ['', '---', 'x', 'A | 10:00\n!!!\n---\nB\n???']) run(t); assert.equal(K.trace(run(E.tr), 9, 0).at(-1).sentence, 0); });
test('a change is found even when the sentence skipped a generation', () => {
  const r = run(E.tr), m = r.changes.find(c => c.type === 'reversed'); assert.equal(r.docs[m.doc].name, 'Şok Haber 34'); assert.deepEqual(m.carriers.map(i => r.docs[i].name), ['Şok Haber 34', 'Son Dakika Mavi', 'Haber Meydanı']);
});
test('clock times are not decimals', () => {
  assert.deepEqual(I.tokenize("Saat 14.26'da 4,8 büyüklüğünde", true).filter(k => k.num !== null).map(k => [k.num, k.clock]), [[866, true], [4.8, false]]);
});
test('two reports from one template about different events are not a changed copy', () => {
  const r = two('Saat 09.10\'da Kuzey Koyu\'na 147,5 kilometre uzaklıkta 4,1 büyüklüğünde deprem kaydedildi.', 'Saat 16.40\'ta Kuzey Koyu\'na 121,3 kilometre uzaklıkta 3,6 büyüklüğünde deprem kaydedildi.');
  assert.equal(r.changes.length, 0); assert.equal(r.nodes[1].parent, -1);
});
test('texts that all lean on one institution say so', () => {
  const r = run([['A', 'AFAD verilerine göre barajlarda doluluk yüzde 61 oldu.'], ['B', 'Kentteki barajların durumu açıklandı.\nAFAD, doluluk oranının yüzde 61 olduğunu bildirdi.'], ['C', 'Yağışlar barajlara yaradı; AFAD kayıtlarına göre oran yükseldi.']].map(([name, text], i) => ({ name, text, time: `1${i}:00` })));
  assert.equal(r.common.name, 'AFAD'); assert.equal(r.common.docs.length, 3); assert.equal(run(E.tr).common, null);
});
test('false alarms seen in real news', () => {
  const kinds = (a, b) => two(a, b).changes.map(c => c.type);
  assert.deepEqual(kinds('Ekipler ilde 1667 noktada, 8 bin 18 araçla görev yapacak.', 'Ekipler ilde bin 667 noktada, 8 bin 18 araçla görev yapacak.'), []);
  assert.deepEqual(kinds('Polis olayla ilgili iki şüpheliyi dün akşam yakaladı.', 'Polis olayla ilgili iki kişiyi dün akşam yakaladı.').filter(k => k === 'certain'), []);
  assert.ok(!kinds('Oran geçen yıl yüzde 40 olarak hesaplandı burada.\nBu yıl oran yüzde 50 olarak hesaplandı burada.', 'Bu yıl oran yüzde 50 olarak hesaplandı burada.').includes('number'));
  assert.deepEqual(I.splitSentences('Araç kaldırıldı.Ekipler geldi. SÜRÜCÜ GÖZALTINA ALINDI Polis inceleme başlattı.'), ['Araç kaldırıldı.', 'Ekipler geldi.', 'SÜRÜCÜ GÖZALTINA ALINDI', 'Polis inceleme başlattı.']);
});
test('one syllable, from a real story', () => {
  const m = two('Dernek, uygun kadro bulunmasının bu hakkı ortadan kaldırmayacağını savundu.', 'Dernek, uygun kadro bulunmamasının bu hakkı ortadan kaldırmayacağını savundu.').changes; assert.equal(m[0].type, 'reversed');
  assert.ok(!two('Ekipler kent genelinde belirlenen 40 noktada denetim yapacak.', 'Ekipler kent genelinde belirlenen 40 yerde denetim yapacak.').changes.some(c => c.type === 'reversed'));
});
test('the public digest carries clipped sentences only', () => {
  const d = K.digest(run(E.tr)); assert.ok(d.changes.length > 3); assert.ok(d.store.every(s => s.text.length <= 230)); assert.ok(!JSON.stringify(d).includes('Kahveci Nuri')); const m = d.changes[0], s = d.store[m.places[m.doc][0]]; assert.deepEqual(s.fresh.map(([a, b]) => s.text.slice(a, b)), ['13']);
});
test('a newspaper called Karar is not credited by the word karar', () => {
  const r = run([{ name: 'Karar', time: '09:00', text: 'Belediye yeni parkın yerini bugün açıkladı ve çalışmalar başladı.' }, { name: 'B', time: '10:00', text: 'Mahkeme dün önemli bir karar verdi. Karar taraflara tebliğ edildi.' }]); assert.equal(r.nodes[1].parent, -1);
  assert.equal(run([{ name: 'Karar', time: '09:00', text: 'Belediye yeni parkın yerini bugün açıkladı.' }, { name: 'B', time: '10:00', text: "Karar'ın haberine göre belediye parkın yerini duyurdu." }]).nodes[1].parent, 0);
});
test('negatives in all their Turkish shapes', () => {
  for (const [a, b] of [['yasaklandı', 'yasaklanmadı'], ['uygulanacak', 'uygulanmayacak'], ['ediliyor', 'edilmiyor'], ['bulunduğu', 'bulunmadığı'], ['edilir', 'edilmez'], ['yapıldığını', 'yapılmadığını'], ['geçti', 'geçmedi'], ['var', 'yok']]) { assert.ok(I.negated(a, b), b); assert.ok(!I.negated(b, a), b); }
  for (const [a, b] of [['açık', 'açıklama'], ['çalışan', 'çalışma'], ['kaldı', 'kalmak'], ['yapılan', 'yapılması'], ['alan', 'alman'], ['toplandı', 'toplam']]) assert.ok(!I.negated(a, b), a + ' ' + b);
});
test('a changed number is seen even when the old one stands elsewhere', () => {
  const m = two('Kazada 5 kişi yaralandı ve hastaneye kaldırıldı.\nYaralılardan sonra 5 araç yoldan çekildi.', 'Kazada 12 kişi yaralandı ve hastaneye kaldırıldı.\nYaralılardan sonra 5 araç yoldan çekildi.').changes; assert.equal(m[0]?.type, 'number');
});
test('the page demo finds what was changed', () => {
  const k = two('Sahilde balıkçılar yaklaşık 3 metre uzunluğunda bir canlı gördü.\nBelediye, denize girişin yasaklanmadığını açıkladı.', 'Sahilde balıkçılar 13 metre uzunluğunda bir canlı gördü.\nBelediye, denize girişin yasaklandığını açıkladı.').changes.map(c => c.type).sort(); assert.deepEqual(k, ['certain', 'number', 'reversed']);
});
test('a shared quotation does not make two sentences one', () => {
  const q = '"Bu görüşmeler kısa süre sonra yapılacak yerel seçimle ilgiliydi, protestolarla ilgili hiçbir şey konuşulmadı, bunu herkes okuyabilir ve görebilir" dedi.';
  assert.ok(!two('Konuşmaların içeriğinin dosyada olduğunu söyleyen avukat, ' + q, 'Görüşmelerin protestolarla ilgisi olmadığını vurgulayan avukat, ' + q).changes.some(c => c.type === 'reversed'));
  const m = two('Lider, füze programını ortadan kaldırma iddiasıyla saldırı düzenlediklerini duyurmuştu.', 'Lider, füze programını ortadan kaldırma amacıyla saldırı düzenlediklerini duyurmuştu.').changes[0]; assert.deepEqual([m.type, m.from, m.to], ['certain', 'iddiasıyla', 'amacıyla']);
});
