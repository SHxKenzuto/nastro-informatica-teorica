// Estrae da content.js le domande aperte e le tracce, nella forma usata dal Worker.
// Da rieseguire (con un nuovo deploy) quando cambiano gli esercizi:  node worker/sync.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const COURSE = new Function(readFileSync(new URL('../content.js', here), 'utf8') + ';return COURSE')();
const out = {};
for (const l of COURSE) l.ex.forEach((e, i) => { if (e.r) out[`${l.id}-${i}`] = { t: l.t, q: e.q, r: e.r }; });
writeFileSync(new URL('src/questions.json', here), JSON.stringify(out, null, 1) + '\n');
console.log(Object.keys(out).length, 'domande aperte');
