{
const main = $('#main'), side = $('#side'), KEY = 'nastro-v1';
/* ---- Progressi: esercizi, definizioni, sfide, risposte scritte, ultime correzioni ---- */
const PARTS = ['ex', 'card', 'solved', 'ans', 'gr'], isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const shape = o => ({ ...Object.fromEntries(PARTS.map(k => [k, isObj(o?.[k]) ? o[k] : {}])), last: typeof o?.last === 'string' ? o.last : null });
const load = () => { try { return shape(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return shape(); } };
let P = load(), saved = true;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); saved = true; } catch { saved = false; } paintSide(); };
addEventListener('storage', e => { if (e.key === KEY || e.key === null) { P = load(); paintSide(); } });
const les = id => COURSE.find(l => l.id === id), quiz = l => l.ex.map((e, i) => [e, l.id + '-' + i]);
const pct = l => { const q = quiz(l), k = l.key.map((_, i) => l.id + '-' + i); return Math.round((q.filter(([, i]) => P.ex[i]).length + k.filter(i => P.card[i] === 1).length) / (q.length + k.length) * 100); };
const go = h => { location.hash = h; };
const labCard = (id, o) => { const L = LABS[id], c = el('section', { class: 'lab', 'aria-label': 'Laboratorio: ' + L.t }, el('header', {}, el('h3', {}, L.t), el('p', {}, L.d))), b = el('div', { class: 'lab-b' }); c.append(b); b.addEventListener('solved', e => { if (!P.solved[e.detail]) { P.solved[e.detail] = 1; store(); } }); try { L.f(b, o); } catch (x) { console.error(id, x); b.append(el('p', { class: 'msg no' }, 'Questo laboratorio non si è avviato: ' + x.message)); } return c; };

/* ---- Correttore AI (Cloudflare Worker in worker/). Vuoto dove non è disponibile ---- */
const AI_URL = location.hostname.endsWith('github.io') ? 'https://nastro-correttore.quiz-pedagogia.workers.dev' : location.hostname === 'localhost' ? 'http://localhost:8787' : '';
const AI_ERR = { rate_limited: 'Hai chiesto molte correzioni in poco tempo. Aspetta un minuto e riprova.', unknown_question: 'Il correttore non conosce ancora questa domanda.' };
const gradeAI = async (id, answer) => {
  const r = await fetch(AI_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, answer }), signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(AI_ERR[j.error] || ''); return j;
};
const VERD = { corretta: ['Corretta', 'ok'], parziale: ['Parziale', 'mid'], da_rivedere: ['Da rivedere', 'no'] };
const openCard = (e, id, c, m, end) => {
  const t = area(P.ans[id] || '', 6, { id: 'r-' + id, 'aria-label': 'La tua risposta', maxlength: 4000 }); t.placeholder = 'Scrivi qui la tua risposta, come allo scritto. Vanno bene anche 0^n, eps, ->, <=.';
  let sv; const keep = () => { clearTimeout(sv); if (t.value) P.ans[id] = t.value; else delete P.ans[id]; store(); }; t.addEventListener('input', () => { clearTimeout(sv); sv = setTimeout(keep, 400); }); t.addEventListener('change', keep);
  const undone = () => { delete P.ex[id]; c.classList.remove('done'); store(); };
  const res = el('div', { class: 'grade', hidden: true, 'aria-live': 'polite' }), s = el('div', { class: 'sol', hidden: true }, el('h4', {}, 'Traccia di soluzione'), el('p', {}, e.r), row(btn('La mia era corretta', () => { end(true); m.say('Segnata come risolta.', 'ok'); }), btn('Da rivedere', () => { undone(); m.say('Resta tra quelle da rifare.'); })));
  const tr = btn('Mostra la traccia', () => { s.hidden = !s.hidden; tr.textContent = s.hidden ? 'Mostra la traccia' : 'Nascondi la traccia'; });
  const paint = (g, old) => { const [n, k] = VERD[g.verdict]; res.className = 'grade ' + k; res.hidden = false;
    res.replaceChildren(el('div', { class: 'mark' }, el('b', {}, String(g.score)), el('small', {}, 'su 100')), el('div', {}, el('h4', {}, (old ? 'Ultima correzione: ' : '') + (old ? n.toLowerCase() : n)), el('p', {}, g.feedback), g.missing.length ? el('ul', {}, g.missing.map(x => el('li', {}, x))) : null, el('p', { class: 'hint' }, 'Valutazione automatica: può sbagliare. In caso di dubbio confrontala con la traccia.'))); };
  const ai = btn('Correggi con l’AI', async () => {
    const v = t.value.trim(); if (!v) { m.say('Scrivi prima la tua risposta.', 'no'); return t.focus(); }
    if (!navigator.onLine) return m.say('Sei offline. La tua risposta è salvata: per la correzione serve la connessione.', 'no');
    ai.disabled = true; ai.textContent = 'Sto correggendo…'; m.say(''); res.hidden = true;
    try { const g = await gradeAI(id, v); paint(g); P.gr[id] = g;
      if (g.verdict === 'corretta') end(true); else undone();
    } catch (x) { m.say(esc(x.message && AI_ERR && Object.values(AI_ERR).includes(x.message) ? x.message : 'Il correttore non risponde. La tua risposta è salvata: riprova tra poco oppure confrontala con la traccia.'), 'no'); }
    ai.disabled = false; ai.textContent = 'Correggi di nuovo';
  }, 'pri');
  c.append(t, row(AI_URL ? ai : null, tr), AI_URL ? el('p', { class: 'hint' }, 'La risposta viene inviata a un servizio AI esterno: non scriverci dati personali.') : '', m, res, s); if (P.gr[id]) paint(P.gr[id], true);
};

/* ---- Esercizi ---- */
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const exCard = (e, id, n, done) => {
  const m = msg(), c = el('article', { class: 'ex' + (P.ex[id] ? ' done' : '') }, el('h3', {}, el('span', { class: 'n' }, String(n)), el('span', {}, e.q)));
  const end = ok => { if (ok) { P.ex[id] = 1; c.classList.add('done'); } store(); done?.(ok); };
  if (e.o) { let first = true; const bx = el('div', { class: 'opts' }, shuffle(e.o).map(o => btn(o, ev => { const ok = o === e.o[0]; ev.currentTarget.classList.add(ok ? 'ok' : 'no'); if (ok || done) { $$('button', bx).forEach(b => { b.disabled = true; if (b.textContent === e.o[0]) b.classList.add('ok'); }); } else ev.currentTarget.disabled = true; m.say(ok ? '<b>Giusto.</b> ' + e.w : done ? '<b>No.</b> ' + e.w : 'Non è questa. Rileggi la domanda e riprova.', ok ? 'ok' : 'no'); if (first) { first = false; end(ok); } else if (ok) end(true); }))); c.append(bx, m); }
  else if (e.s) { let out = []; const a = el('ol', { class: 'ord' }), b = el('div', { class: 'opts' }), src = shuffle(e.s); const draw = () => { a.replaceChildren(...out.map(s => el('li', {}, btn(s, () => { out = out.filter(x => x !== s); m.say(''); draw(); })))); b.replaceChildren(...src.filter(s => !out.includes(s)).map(s => btn(s, () => { out.push(s); draw(); if (out.length === src.length) { const i = out.findIndex((x, i) => x !== e.s[i]); m.say(i < 0 ? '<b>Ordine corretto.</b> ' + e.w : `I primi ${i} passi vanno bene. Controlla il numero ${i + 1}: tocca un passo per toglierlo.`, i < 0 ? 'ok' : 'no'); if (i < 0) end(true); } }))); }; draw(); c.append(el('p', { class: 'hint' }, 'Tocca i passi nell’ordine giusto.'), a, b, m); }
  else openCard(e, id, c, m, end);
  return c;
};
const keyCard = (k, id) => { const c = el('article', { class: 'key' }), paint = () => { const s = P.card[id]; c.className = 'key' + (s === 1 ? ' done' : s === 0 ? ' again' : ''); }; c.append(el('h3', {}, k[0]), el('p', { class: 'f' }, k[1]), el('p', {}, k[2])); paint(); return c; };

/* ---- Viste ---- */
let tab = 'lezione';
const lesson = l => {
  const i = COURSE.indexOf(l); document.title = l.b + ' · Nastro'; main.style.setProperty('--c', l.c); P.last = l.id; store();
  const body = el('div', { class: 'body' }), T = el('div', { class: 'tabs', role: 'tablist' });
  const show = t => { tab = t; T.replaceChildren(...[['lezione', 'Lezione'], ['concetti', 'Concetti chiave'], ['esercizi', 'Esercizi']].map(([k, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === t), onclick: () => { show(k); } }, n)));
    if (t === 'lezione') { body.replaceChildren(...l.sec.map(([h, x], n) => { const s = el('section', { class: 'sec' }, el('h2', {}, el('span', { class: 'n' }, String(n + 1)), h), el('div', { class: 'prose', html: x })); $$('lab-x', s).forEach(e => e.replaceWith(labCard(e.getAttribute('n')))); return s; }), el('div', { class: 'row' }, btn('Passa agli esercizi', () => { show('esercizi'); T.scrollIntoView({ block: 'center' }); }, 'pri'), el('p', { class: 'ref' }, 'Per approfondire: ' + l.ref))); }
    if (t === 'concetti') body.replaceChildren(el('div', { class: 'keys' }, l.key.map((k, n) => keyCard(k, l.id + '-' + n))), btn('Ripassali come all’orale', () => { deck = l.id; go('ripasso'); }, 'pri'));
    if (t === 'esercizi') body.replaceChildren(...quiz(l).map(([e, id], n) => exCard(e, id, n + 1))); };
  show(tab);
  main.replaceChildren(el('div', { class: 'lesson' }, el('p', { class: 'eyebrow' }, `Lezione ${i + 1} di ${COURSE.length}`), el('h1', {}, l.t.replace(/-/g, '\u2011')), el('p', { class: 'lead' }, l.d), T, body, el('nav', { class: 'pn', 'aria-label': 'Lezioni vicine' }, i ? el('a', { href: '#' + COURSE[i - 1].id }, el('small', {}, 'Precedente'), COURSE[i - 1].t) : el('span'), COURSE[i + 1] ? el('a', { href: '#' + COURSE[i + 1].id }, el('small', {}, 'Successiva'), COURSE[i + 1].t) : el('a', { href: '#ripasso' }, el('small', {}, 'Poi'), 'Ripasso e simulazione'))));
};
const home = () => {
  document.title = 'Nastro informatica teorica'; main.style.removeProperty('--c'); let w = '1101', sel = P.last || 'automi'; const m = FAS.suff[1](); m.pos = { A: [120, 112], B: [335, 112], C: [560, 112] }; const st = el('div', { class: 'stage' }), tp = el('div'), i1 = msg();
  const sp = stepper(i => { const t = E.run(m, w), c = t[i]; st.replaceChildren(graph(m, { pos: m.pos, active: c, hot: i ? [[t[i - 1][0], c[0]]] : [], H: 215, W: 640 })); $('svg', st).style.minWidth = 0; tp.replaceChildren(tape(w, i, { big: true })); const e = i === w.length; i1.say(e ? E.hasFin(m, c) ? `<b>${esc(eps(w))}</b> termina con 01: accettata.` : `<b>${esc(eps(w))}</b> non termina con 01: rifiutata.` : `Sono in ${c[0]}, leggo ${w[i]}.`, e ? E.hasFin(m, c) ? 'ok' : 'no' : ''); }, 700);
  sp.set(w.length); const shelf = el('div', { class: 'shelf', role: 'group', 'aria-label': 'Scaffale delle lezioni' }), info = el('div', { class: 'pick' });
  const paint = () => { shelf.replaceChildren(...COURSE.map((l, i) => el('button', { type: 'button', style: `--c:${l.c}`, 'aria-pressed': String(l.id === sel), 'aria-label': l.t, onclick: () => { sel = l.id; paint(); $('[aria-pressed=true]', shelf).focus(); } }, el('span', {}, l.b), el('small', {}, String(i + 1))))); const l = les(sel); info.replaceChildren(el('div', {}, el('h2', {}, l.t), el('p', {}, l.d)), el('a', { class: 'cta', href: '#' + l.id }, pct(l) ? `Continua (${pct(l)}%)` : 'Apri la lezione')); }; paint();
  main.replaceChildren(el('div', { class: 'home' },
    el('section', { class: 'hero' }, el('div', {}, el('h1', {}, 'Elementi di informatica teorica'), el('p', { class: 'lead' }, 'Il programma della Federico II da provare con le mani: automi, grammatiche, macchine di Turing e riduzioni che girano davvero mentre studi.'), el('div', { class: 'stats' }, [[COURSE.length, 'lezioni'], [Object.keys(LABS).length, 'laboratori'], [COURSE.reduce((s, l) => s + l.ex.length, 0), 'esercizi']].map(([n, t]) => el('div', {}, el('b', {}, String(n)), t))), row(el('a', { class: 'cta', href: '#' + (P.last || 'linguaggi') }, P.last ? 'Riprendi a studiare' : 'Inizia dalla prima lezione'), el('a', { class: 'cta ghost', href: '#laboratori' }, 'Vai ai laboratori'), installBtn())),
      el('div', { class: 'live' }, field('Scrivi una parola di 0 e 1', text(w, v => { w = clean(v, '01').slice(0, 14); sp.set(w.length); }, { inputmode: 'numeric', class: 'mono' })), tp, st, sp, i1)),
    el('section', {}, shelf, info),
    el('section', {}, el('h2', {}, 'Come è fatto l’esame, come usare l’app'), el('div', { class: 'plan' }, [['Capire', 'Ogni lezione alterna spiegazione e laboratorio. Cambia i dati finché non sai prevedere il risultato.', '#linguaggi', 'Lezioni'], ['Scrivere', 'Lo scritto ha quesiti a risposta libera ed esercizi. Nelle schede Esercizi rispondi per esteso, ricevi la correzione dell’AI e confronti con la traccia.', '#simulazione', 'Simulazione'], ['Dire', 'Per l’orale ripassa definizioni e dimostrazioni ad alta voce, poi segna quelle da rivedere.', '#ripasso', 'Ripasso']].map(([t, d, h, a]) => el('div', {}, el('h3', {}, t), el('p', {}, d), el('a', { href: h }, a))))),
    el('footer', {}, 'Programma: Guida dello Studente 2026/27, p. 40. Testi: Sipser, 2ª ed.; Davis, Sigal, Weyuker, 2ª ed.; dispensa di studio 2026/27. App di studio non ufficiale. I progressi restano su questo dispositivo: ', el('a', { href: '#impostazioni' }, 'backup e azzeramento'), '.')));
};
const labs = () => { document.title = 'Laboratori · Nastro'; main.style.removeProperty('--c'); main.replaceChildren(el('div', { class: 'home' }, el('h1', {}, 'Laboratori'), el('p', { class: 'lead' }, 'Tutti gli strumenti, senza la lezione attorno.'), ...COURSE.map(l => { const L = Object.values(LABS).filter(x => x.les === l.id); return L.length ? el('section', { class: 'lg', style: `--c:${l.c}` }, el('h2', {}, l.b), el('div', { class: 'grid' }, L.map(x => el('a', { href: '#lab-' + x.id }, el('b', {}, x.t), el('span', {}, x.d))))) : null; }))); };
const oneLab = id => { const l = les(LABS[id].les); document.title = LABS[id].t + ' · Nastro'; main.style.setProperty('--c', l.c); main.replaceChildren(el('div', { class: 'lesson' }, el('p', { class: 'eyebrow' }, el('a', { href: '#laboratori' }, 'Laboratori'), ' / ', el('a', { href: '#' + l.id }, l.b)), labCard(id))); };
let deck = '';
const review = () => {
  document.title = 'Ripasso · Nastro'; main.style.removeProperty('--c'); const all = COURSE.flatMap(l => l.key.map((k, i) => ({ l, k, id: l.id + '-' + i }))); let q = [], c; const box = el('div', { class: 'flash' }), info = el('p', { class: 'hint' });
  const fill = () => { const s = all.filter(x => !deck || (deck === '!' ? P.card[x.id] === 0 : x.l.id === deck)); q = shuffle(s).sort((a, b) => (P.card[a.id] ?? .5) - (P.card[b.id] ?? .5)); next(); };
  const next = () => { c = q.shift(); info.textContent = `Sai già ${all.filter(x => P.card[x.id] === 1).length} definizioni su ${all.length}. Da rivedere: ${all.filter(x => P.card[x.id] === 0).length}.`; if (!c) return box.replaceChildren(el('h2', {}, 'Mazzo finito'), btn('Ricomincia', fill, 'pri')); box.style.setProperty('--c', c.l.c); const back = el('div', { hidden: true }, el('p', { class: 'f' }, c.k[1]), el('p', {}, c.k[2]), row(btn('La sapevo', () => mark(1), 'pri'), btn('Da rivedere', () => mark(0)), el('a', { href: '#' + c.l.id }, 'Torna alla lezione'))), sh = btn('Mostra la risposta', () => { back.hidden = false; sh.hidden = true; }, 'pri'); box.replaceChildren(el('small', {}, c.l.b), el('h2', {}, c.k[0]), el('p', { class: 'hint' }, 'Dilla ad alta voce: che cosa fa, componenti, che cosa restituisce δ, un esempio.'), sh, back); };
  const mark = v => { P.card[c.id] = v; store(); next(); };
  main.replaceChildren(el('div', { class: 'lesson' }, el('h1', {}, 'Ripasso per l’orale'), row(field('Mazzo', select([['', 'Tutto il programma'], ['!', 'Solo da rivedere'], ...COURSE.map(l => [l.id, l.b])], v => { deck = v; fill(); }, deck)), el('a', { class: 'cta ghost', href: '#simulazione' }, 'Passa alla simulazione')), info, box, el('h2', { class: 'mt' }, 'La stessa domanda a livelli diversi'), labCard('gerarchia'))); fill();
};
const exam = () => {
  document.title = 'Simulazione · Nastro'; main.style.removeProperty('--c'); const all = COURSE.flatMap(quiz), ch = shuffle(all.filter(([e]) => e.o)).slice(0, 8), op = shuffle(all.filter(([e]) => e.r)).slice(0, 2), sc = el('p', { class: 'score', 'aria-live': 'polite' }, '0 risposte su 8'); let n = 0, ok = 0;
  main.replaceChildren(el('div', { class: 'lesson' }, el('h1', {}, 'Simulazione'), el('p', { class: 'lead' }, 'Otto domande a scelta con un solo tentativo e due quesiti a risposta libera, da tutto il programma. Lo scritto vero ha solo risposte libere ed esercizi.'), sc, ...ch.map(([e, id], i) => exCard(e, id, i + 1, r => { n++; ok += r; sc.textContent = `${ok} corrette, ${n} risposte su 8`; })), ...op.map(([e, id], i) => exCard(e, id, 9 + i)), btn('Nuova simulazione', () => { exam(); scrollTo(0, 0); }, 'pri')));
};

/* ---- Installazione e uso offline ---- */
let ask = null; const alone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const installBtn = () => { const b = btn('Installa l’app', async () => { if (!ask) return; const p = ask; ask = null; p.prompt(); await p.userChoice; dispatchEvent(new Event('nastro-install')); }, 'inst'); b.hidden = !ask; return b; };
const canInstall = () => { $$('.inst').forEach(b => { b.hidden = !ask; }); if (route.h === 'impostazioni') $('#inst-how')?.replaceChildren(how()); };
const how = () => alone() ? 'Stai usando l’app installata.' : ask ? 'Nastro si apre dalla schermata Home, a tutto schermo e anche senza connessione.' : 'Su Android apri questa pagina in Chrome, tocca il menu ⋮ e scegli «Aggiungi a schermata Home» o «Installa app». Se l’hai già installata, aprila dalla sua icona.';
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; canInstall(); });
addEventListener('nastro-install', canInstall); addEventListener('appinstalled', () => { ask = null; canInstall(); });
const PWA = 'serviceWorker' in navigator && (location.hostname.endsWith('github.io') || location.hostname === 'localhost');
if (PWA) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(x => console.warn('offline non disponibile', x));
// Chiede al browser di non cancellare i progressi quando manca spazio
const persist = async () => { try { return await navigator.storage.persisted() || await navigator.storage.persist(); } catch { return false; } }; persist();
// Chiudendo l'app mentre si scrive, salva subito la risposta
document.addEventListener('visibilitychange', () => { const t = document.activeElement; if (document.hidden && t?.id?.startsWith('r-')) t.dispatchEvent(new Event('change')); });

/* ---- Impostazioni ---- */
const IDS = { ex: new Set(COURSE.flatMap(quiz).map(x => x[1])), card: new Set(COURSE.flatMap(l => l.key.map((_, i) => l.id + '-' + i))) };
const okGrade = g => isObj(g) && Object.hasOwn(VERD, g.verdict) && Number.isFinite(g.score) && typeof g.feedback === 'string' && Array.isArray(g.missing) && g.missing.every(x => typeof x === 'string');
const VALID = { ex: (k, v) => IDS.ex.has(k) && v === 1, card: (k, v) => IDS.card.has(k) && (v === 0 || v === 1), solved: (k, v) => k.length < 80 && v === 1, ans: (k, v) => IDS.ex.has(k) && typeof v === 'string' && v.length <= 4000, gr: (k, v) => IDS.ex.has(k) && okGrade(v) };
// Un backup aggiunge ciò che manca: non sostituisce quello che c'è già
const merge = d => { const p = shape(d); for (const k of PARTS) P[k] = { ...Object.fromEntries(Object.entries(p[k]).filter(([i, v]) => VALID[k](i, v))), ...P[k] }; if (!P.last && les(p.last)) P.last = p.last; store(); };
const wipe = id => { if (!id) P = shape(); else { for (const k of ['ex', 'card', 'ans', 'gr']) for (const i of Object.keys(P[k])) if (i.startsWith(id + '-')) delete P[k][i]; if (P.last === id) P.last = null; } store(); };
const settings = () => {
  document.title = 'Impostazioni · Nastro'; main.style.removeProperty('--c'); let what = '';
  const sum = el('p'), keepMsg = el('p', { class: 'hint' }), bm = msg(), rm = msg();
  const paint = () => { const n = k => Object.keys(P[k]).length, c = Object.values(P.card).filter(v => v === 1).length; sum.textContent = `Esercizi risolti: ${n('ex')} su ${IDS.ex.size}. Definizioni che sai: ${c} su ${IDS.card.size}. Risposte scritte: ${n('ans')}.`; };
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'File di backup' });
  file.addEventListener('change', async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { if (f.size > 2e6) throw 0; const d = JSON.parse(await f.text()); if (d?.app !== 'nastro' || !isObj(d.dati)) throw 0; merge(d.dati); paint(); bm.say('Backup ripristinato. I progressi già presenti sono rimasti.', 'ok'); } catch { bm.say('Questo file non è un backup di Nastro.', 'no'); } });
  const save = () => { const u = URL.createObjectURL(new Blob([JSON.stringify({ app: 'nastro', versione: 1, data: new Date().toISOString(), dati: P })], { type: 'application/json' })), a = el('a', { href: u, download: `nastro-progressi-${new Date().toISOString().slice(0, 10)}.json` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); bm.say('Backup creato: lo trovi nei download.', 'ok'); };
  const name = () => what ? `la lezione «${les(what).b}»` : 'tutti i progressi';
  const q = el('p'), sure = el('div', { class: 'sure', hidden: true, role: 'group', 'aria-label': 'Conferma azzeramento' }, q, row(btn('Sì, azzera', () => { wipe(what); sure.hidden = true; start.hidden = false; paint(); rm.say(what ? `Azzerata ${name()}.` : 'Tutti i progressi sono stati azzerati.', 'ok'); start.focus(); }, 'danger'), btn('Annulla', () => { sure.hidden = true; start.hidden = false; start.focus(); })));
  const start = btn('Azzera…', () => { q.textContent = `Vuoi azzerare ${name()}? Si cancellano esercizi risolti, definizioni segnate, risposte scritte e correzioni. Non si può annullare, se non da un backup.`; rm.say(''); sure.hidden = false; start.hidden = true; $('button:last-child', sure).focus(); });
  paint(); persist().then(ok => { keepMsg.textContent = !saved ? 'Attenzione: il browser non riesce a salvare. Controlla lo spazio libero o esci dalla navigazione in incognito.' : ok ? 'Salvataggio automatico attivo e protetto dalla pulizia automatica dello spazio.' : 'Salvataggio automatico attivo. Installando l’app è più difficile che il telefono cancelli i dati; un backup resta la scelta più sicura.'; });
  main.replaceChildren(el('div', { class: 'lesson set' }, el('h1', {}, 'Impostazioni'),
    el('section', {}, el('h2', {}, 'App sul telefono'), el('p', { id: 'inst-how' }, how()), installBtn()),
    el('section', {}, el('h2', {}, 'Progressi'), sum, keepMsg, el('p', {}, 'Per passare a un altro dispositivo, salva un backup e ripristinalo lì.'), row(btn('Salva un backup', save), btn('Ripristina un backup', () => file.click())), file, bm),
    el('section', {}, el('h2', {}, 'Azzera'), field('Che cosa azzerare', select([['', 'Tutti i progressi'], ...COURSE.map(l => [l.id, 'Solo ' + l.b])], v => { what = v; sure.hidden = true; start.hidden = false; rm.say(''); }, '')), row(start), sure, rm)));
};

/* ---- Navigazione, ricerca ---- */
const route = () => { const h = decodeURIComponent(location.hash.slice(1)); if (h !== route.h) { tab = 'lezione'; scrollTo(0, 0); } route.h = h; document.body.classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false');
  if (les(h)) lesson(les(h)); else if (h === 'laboratori') labs(); else if (h.startsWith('lab-') && LABS[h.slice(4)]) oneLab(h.slice(4)); else if (h === 'ripasso') review(); else if (h === 'simulazione') exam(); else if (h === 'impostazioni') settings(); else home(); document.body.classList.toggle('is-home', !h || main.firstElementChild.classList.contains('home')); paintSide(); };
function paintSide() { const h = route.h; side.replaceChildren(...COURSE.map((l, i) => { const p = pct(l); return el('a', { href: '#' + l.id, style: `--c:${l.c};--p:${p}`, 'aria-current': h === l.id ? 'page' : null }, el('span', { class: 'dot' }, String(i + 1)), el('span', {}, l.b, p ? el('small', {}, p + '%') : '')); }), el('hr'), ...[['laboratori', 'Laboratori'], ['ripasso', 'Ripasso orale'], ['simulazione', 'Simulazione'], ['impostazioni', 'Impostazioni']].map(([k, t]) => el('a', { href: '#' + k, class: 'x', 'aria-current': h === k ? 'page' : null }, t))); }
const dlg = $('#search'), si = $('#q'), sr = $('#res');
const IDX = [...COURSE.flatMap(l => [[l.t, 'Lezione', l.id, l.d], ...l.sec.map(s => [s[0], l.b, l.id, s[1].replace(/<[^>]+>/g, ' ')]), ...l.key.map(k => [k[0], 'Definizione · ' + l.b, l.id, k[1] + ' ' + k[2], 'concetti'])]), ...Object.values(LABS).map(x => [x.t, 'Laboratorio', 'lab-' + x.id, x.d]), ['Ripasso orale', 'Pagina', 'ripasso', ''], ['Simulazione', 'Pagina', 'simulazione', 'esame'], ['Impostazioni', 'Pagina', 'impostazioni', 'installa app offline backup progressi azzera reset']];
const nrm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const find = () => { const q = nrm(si.value).split(/\s+/).filter(Boolean); const r = IDX.map(x => [x, q.reduce((s, t) => s + (nrm(x[0]).includes(t) ? 3 : nrm(x[1] + ' ' + x[3]).includes(t) ? 1 : -99), 0)]).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).slice(0, 9); sr.replaceChildren(...(r.length ? r.map(([x]) => el('a', { href: '#' + x[2], onclick: () => { dlg.close(); if (x[4] || location.hash === '#' + x[2]) { const t = x[4] || 'lezione'; setTimeout(() => { tab = t; route(); scrollTo(0, 0); }, 30); } } }, el('b', {}, x[0]), el('small', {}, x[1]))) : [el('p', { class: 'hint' }, 'Nessun risultato. Prova con una parola del programma, per esempio «pumping».')])); };
const openS = () => { si.value = ''; find(); dlg.showModal(); si.focus(); };
$('#sbtn').addEventListener('click', openS); si.addEventListener('input', find); si.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('a', sr)?.click(); } }); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.open ? dlg.close() : openS(); } });
$('#menu').addEventListener('click', e => { const o = document.body.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); });
addEventListener('hashchange', route); route();
}
