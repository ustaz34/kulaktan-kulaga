// Copies the page into the extension, without the web font (the extension loads nothing from outside but news).
const fs = require('fs');
const files = { 'index.html': s => s.replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>\n/, ''), 'app.js': s => s, 'kulaktan.js': s => s, 'collect.js': s => s, 'examples.js': s => s };
for (const f in files) { const want = files[f](fs.readFileSync(__dirname + '/' + f, 'utf8')), to = __dirname + '/extension/' + f; if (process.argv[2] === '--check') { if (fs.readFileSync(to, 'utf8') !== want) { console.error(f + ' is out of date: npm run build'); process.exit(1); } } else fs.writeFileSync(to, want); }
