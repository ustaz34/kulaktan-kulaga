// Loads the extension in Chrome with a pretend news search and pretend news sites, and runs the whole thing.
import { chromium } from 'playwright-core';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url), K = require('../kulaktan.js'), E = require('../examples.js');
const dir = join(mkdtempSync(join(tmpdir(), 'kk-')), 'ext'); cpSync(fileURLToPath(new URL('../extension', import.meta.url)), dir, { recursive: true });
const mf = JSON.parse(readFileSync(join(dir, 'manifest.json'))); mf.host_permissions = mf.optional_host_permissions; delete mf.optional_host_permissions; writeFileSync(join(dir, 'manifest.json'), JSON.stringify(mf)); // a test cannot press "Allow"
const docs = K.parse(E.tr).map((d, i) => ({ ...d, url: `https://site${i}.example/haber`, iso: d.time.replace(' ', 'T') + ':00Z' })), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const html = (d, i) => { const ps = d.text.split('\n'), pad = ps.length < 4 ? ['Olayla ilgili ayrıntılar bekleniyor ve ekiplerin bölgedeki çalışması sürüyor, yeni bilgiler geldikçe burada paylaşılacak.'] : []; const all = [...ps, ...pad];
  return i % 3 === 0 ? `<html><head><meta charset="utf-8"><title>${esc(ps[0])}</title><script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'NewsArticle', headline: ps[0], datePublished: d.iso, articleBody: all.join('\n') + ' '.repeat(260) }] })}</script></head><body><p>Kısa özet metni burada duruyor.</p></body></html>`
    : `<html><head><meta charset="${i % 3 === 1 ? 'windows-1254' : 'utf-8'}"><title>${esc(ps[0])}</title><meta property="article:published_time" content="${d.iso}"></head><body><nav><p>Anasayfa menüsü ve bütün kategorilerin uzun listesi burada</p></nav><article>${all.map(p => `<p>${esc(p)}</p>`).join('')}<p>İlginizi çekebilir: bambaşka bir haber başlığı</p></article><footer><p>Tüm hakları saklıdır, izinsiz kullanılamaz, 2026</p></footer></body></html>`; };
const cp1254 = s => Buffer.from([...s].map(c => ({ ğ: 0xf0, Ğ: 0xd0, ı: 0xfd, İ: 0xdd, ş: 0xfe, Ş: 0xde }[c] ?? (c.codePointAt(0) < 256 ? c.codePointAt(0) : 63))));
const other = { name: 'Spor Sayfası', url: 'https://spor.example/x', text: 'Voleybol takımı deplasmanda üç set üst üste kazanarak liderliğini sürdürdü.\nTeknik direktör oyuncularının savunmadaki dikkatinden çok memnun olduğunu söyledi.\nTakım gelecek hafta kendi sahasında son sıradaki rakibini ağırlayacak ve kadroda değişiklik yapacak.' };
const item = d => `<item><title>${esc(d.text.split('\n')[0])}</title><link>http://www.bing.com/news/apiclick.aspx?ref=x&amp;url=${encodeURIComponent(d.url)}</link><description>Mavikoy</description><pubDate>${new Date(d.iso || Date.now()).toUTCString()}</pubDate><News:Source>${esc(d.name)}</News:Source></item>`;
const feed = `<?xml version="1.0"?><rss xmlns:News="https://www.bing.com/news/search"><channel>${docs.map(item).join('')}${item(other)}${item({ ...other, name: 'Kapalı', url: 'https://closed.example/x' })}</channel></rss>`;
const ctx = await chromium.launchPersistentContext('', { headless: true, locale: 'tr-TR', timezoneId: 'UTC', channel: 'chrome', ignoreDefaultArgs: ['--disable-extensions'], args: ['--enable-unsafe-extension-debugging', '--no-sandbox'] });
try {
  await ctx.route(/^https?:\/\//, r => { const u = r.request().url(), i = docs.findIndex(d => d.url === u);
    if (u.includes('bing.com')) return r.fulfill({ contentType: 'text/xml; charset=utf-8', body: feed }); if (i >= 0) return r.fulfill({ contentType: 'text/html', body: i % 3 === 1 ? cp1254(html(docs[i], i)) : html(docs[i], i) }); if (u === other.url) return r.fulfill({ contentType: 'text/html', body: `<meta charset=utf-8><article>${other.text.split('\n').map(p => `<p>${p}</p>`).join('')}</article>` }); return r.abort(); });
  const cdp = await ctx.browser().newBrowserCDPSession(), { id } = await cdp.send('Extensions.loadUnpacked', { path: dir }), p = await ctx.newPage(); p.on('pageerror', e => { throw e; });
  await p.goto(`chrome-extension://${id}/index.html`); await p.fill('#topic', 'Mavikoy metre canlı'); await p.click('#get'); await p.waitForFunction(() => /okundu\.|bulamadım|yanıt/.test(document.querySelector('#state').textContent), null, { timeout: 30000 });
  const got = { state: await p.textContent('#state'), head: await p.textContent('h1'), names: await p.$$eval('#src option', o => o.map(x => x.textContent.split('  ·')[0])), link: await p.getAttribute('#from a', 'href') }; console.log(got);
  assert.equal(got.head, '3 metre yolda 13 metre oldu'); assert.ok(!got.names.includes('Spor Sayfası')); assert.ok(got.names.length >= 9); assert.match(got.link, /^https:\/\/site\d/);
  if (process.argv[2]) { await p.setViewportSize({ width: 1280, height: 900 }); await p.waitForTimeout(400); await p.screenshot({ path: process.argv[2] }); };
  const n = await ctx.newPage(); await n.goto(docs[1].url); await n.bringToFront(); // press the button on an article
  const opened = ctx.waitForEvent('page'), { targetInfos } = await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] }); await new Promise(r => setTimeout(r, 1500)); await cdp.send('Extensions.triggerAction', { id, targetId: targetInfos.find(t => t.url === docs[1].url).targetId });
  const m = await opened; await m.waitForFunction(() => /okundu\.|bulamadım|yanıt/.test(document.querySelector('#state')?.textContent), null, { timeout: 30000 }); console.log('from an article:', await m.textContent('h1'), '|', await m.textContent('#state')); assert.equal(await m.textContent('h1'), '3 metre yolda 13 metre oldu');
  console.log('ok');
} finally { await ctx.close(); }
