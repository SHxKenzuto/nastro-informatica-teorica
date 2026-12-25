// Aggiorna la versione in sw.js in base al contenuto dei file, così i telefoni scaricano le novità.
//   node build-sw.mjs          aggiorna        node build-sw.mjs --check   controlla soltanto
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const at = f => new URL(f, import.meta.url), sw = readFileSync(at('sw.js'), 'utf8'), h = createHash('sha256');
for (const [, f] of sw.match(/const FILES = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)) h.update(readFileSync(at(f === './' ? 'index.html' : f)));
const out = sw.replace(/const VERSION = '[^']*'/, `const VERSION = '${h.digest('hex').slice(0, 10)}'`);
if (process.argv.includes('--check')) { if (out !== sw) { console.error('sw.js non è aggiornato: esegui node build-sw.mjs'); process.exit(1); } console.log('ok sw.js'); }
else { writeFileSync(at('sw.js'), out); console.log(out.match(/VERSION = '[^']*'/)[0]); }
