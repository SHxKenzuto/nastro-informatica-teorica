// Motore: logica pura (nessun DOM). Usato dalla pagina e dai test in Node.
const E = (() => {
  const EPS = 'ε', BL = '□';

  /* ---------- Automi finiti ----------
     {alpha:[..], states:[id..], start, fin:[id..], edges:[[p,a,q]..]}  con a = 'ε' per le mosse vuote */
  const closure = (m, set) => {
    const out = new Set(set), st = [...set];
    while (st.length) { const p = st.pop(); for (const [a, s, b] of m.edges) if (a === p && s === EPS && !out.has(b)) { out.add(b); st.push(b); } }
    return m.states.filter(s => out.has(s));
  };
  const move = (m, set, a) => { const r = new Set(); for (const [p, s, q] of m.edges) if (s === a && set.includes(p)) r.add(q); return m.states.filter(s => r.has(s)); };
  const step = (m, set, a) => closure(m, move(m, set, a));
  const run = (m, w) => { let s = closure(m, m.start == null ? [] : [m.start]); const t = [s]; for (const a of w) t.push(s = step(m, s, a)); return t; };
  const hasFin = (m, set) => set.some(s => m.fin.includes(s));
  const accepts = (m, w) => hasFin(m, run(m, w).at(-1));
  const setName = s => s.length ? '{' + s.join(',') + '}' : '∅';

  // Problemi che impediscono a m di essere un DFA completo
  const dfaProblems = m => {
    const r = [];
    if (m.start == null) r.push('manca lo stato iniziale');
    if (m.edges.some(e => e[1] === EPS)) r.push('ci sono mosse ε');
    for (const s of m.states) for (const a of m.alpha) {
      const n = m.edges.filter(e => e[0] === s && e[1] === a).length;
      if (n !== 1) r.push(n ? `δ(${s}, ${a}) ha ${n} destinazioni` : `manca δ(${s}, ${a})`);
    }
    return r;
  };
  const subset = m => {
    const s0 = closure(m, [m.start]), names = [setName(s0)], sets = [s0], edges = [], steps = [];
    for (let i = 0; i < sets.length; i++) for (const a of m.alpha) {
      const mv = move(m, sets[i], a), t = closure(m, mv), n = setName(t), isNew = !names.includes(n);
      if (isNew) { names.push(n); sets.push(t); }
      edges.push([names[i], a, n]); steps.push({ from: names[i], fromSet: sets[i], a, moved: mv, to: n, isNew, states: names.length, edges: edges.length });
    }
    return { alpha: m.alpha, states: names, start: names[0], fin: names.filter((_, i) => hasFin(m, sets[i])), edges, steps, sets };
  };
  const target = (m, p, a) => m.edges.find(e => e[0] === p && e[1] === a)?.[2];
  const reachable = m => { const r = [m.start]; for (const p of r) for (const e of m.edges) if (e[0] === p && !r.includes(e[2])) r.push(e[2]); return r; };
  // Raffinamento di partizioni; m è un DFA completo
  const minimize = m => {
    const R = m.states.filter(s => reachable(m).includes(s));
    let cls = Object.fromEntries(R.map(s => [s, m.fin.includes(s) ? 'F' : 'N']));
    const group = c => { const g = new Map(); for (const s of R) { if (!g.has(c[s])) g.set(c[s], []); g.get(c[s]).push(s); } return [...g.values()]; };
    const rounds = [group(cls)];
    for (;;) {
      const nx = Object.fromEntries(R.map(s => [s, cls[s] + '|' + m.alpha.map(a => rounds.at(-1).findIndex(g => g.includes(target(m, s, a)))).join(',')]));
      const g = group(nx); if (g.length === rounds.at(-1).length) break;
      rounds.push(g); cls = Object.fromEntries(R.map(s => [s, String(g.findIndex(x => x.includes(s)))]));
    }
    const G = rounds.at(-1), nm = g => g.length > 1 ? g.join('·') : g[0], of = s => nm(G.find(g => g.includes(s)));
    return { rounds, removed: m.states.filter(s => !R.includes(s)),
      dfa: { alpha: m.alpha, states: G.map(nm), start: of(m.start), fin: G.filter(g => m.fin.includes(g[0])).map(nm), edges: G.flatMap(g => m.alpha.map(a => [nm(g), a, of(target(m, g[0], a))])) } };
  };
  // Parola più corta su cui due automi differiscono, oppure null se sono equivalenti
  const diff = (A, B) => {
    const al = [...new Set([...A.alpha, ...B.alpha])], s = [closure(A, [A.start]), closure(B, [B.start])];
    const q = [[...s, '']], seen = new Set([s.map(setName).join('#')]);
    for (const [a, b, w] of q) {
      if (hasFin(A, a) !== hasFin(B, b)) return w;
      for (const c of al) { const x = step(A, a, c), y = step(B, b, c), k = setName(x) + '#' + setName(y); if (!seen.has(k)) { seen.add(k); q.push([x, y, w + c]); } }
    }
    return null;
  };
  const witness = (m, p, q) => diff({ ...m, start: p }, { ...m, start: q });
  const product = (A, B, op) => {
    const nm = (p, q) => `(${p},${q})`, f = { and: (a, b) => a && b, or: (a, b) => a || b, diff: (a, b) => a && !b }[op];
    const L = [[A.start, B.start]], states = [nm(...L[0])], edges = [], fin = [];
    for (const [p, q] of L) {
      if (f(A.fin.includes(p), B.fin.includes(q))) fin.push(nm(p, q));
      for (const a of A.alpha) { const t = [target(A, p, a), target(B, q, a)], n = nm(...t); if (!states.includes(n)) { states.push(n); L.push(t); } edges.push([nm(p, q), a, n]); }
    }
    return { alpha: A.alpha, states, start: states[0], fin, edges };
  };

  /* ---------- Espressioni regolari ---------- */
  const parseRegex = src => {
    const s = [...src.replace(/\s/g, '').replace(/[∪+]/g, '|')]; let i = 0;
    const uni = () => { let a = cat(); while (s[i] === '|') { i++; a = { t: '|', a, b: cat() }; } return a; };
    const cat = () => { let a = null; while (i < s.length && s[i] !== '|' && s[i] !== ')') { const b = star(); a = a ? { t: '.', a, b } : b; } if (!a) throw Error('Manca un’espressione: per la parola vuota scrivi ε.'); return a; };
    const star = () => { let a = atom(); while (s[i] === '*') { i++; a = { t: '*', a }; } return a; };
    const atom = () => { const c = s[i++]; if (c === '(') { const r = uni(); if (s[i++] !== ')') throw Error('Manca una parentesi chiusa.'); return r; } if (c === '*') throw Error('La stella deve seguire un’espressione.'); return { t: 'a', c }; };
    const r = uni(); if (i < s.length) throw Error('C’è una parentesi chiusa di troppo.'); return r;
  };
  const regexToNfa = (src, alpha) => {
    const ast = typeof src === 'string' ? parseRegex(src) : src; let n = 0; const states = [], edges = [], al = new Set(alpha || []);
    const nw = () => { const s = 'q' + n++; states.push(s); return s; };
    const go = t => {
      if (t.t === 'a') { const p = nw(), q = nw(); if (t.c !== '∅') { edges.push([p, t.c, q]); if (t.c !== EPS) al.add(t.c); } return [p, q]; }
      if (t.t === '.') { const [a, b] = go(t.a), [c, d] = go(t.b); edges.push([b, EPS, c]); return [a, d]; }
      if (t.t === '*') { const s = nw(), [a, b] = go(t.a), f = nw(); edges.push([s, EPS, a], [b, EPS, a], [b, EPS, f], [s, EPS, f]); return [s, f]; }
      const s = nw(), [a, b] = go(t.a), [c, d] = go(t.b), f = nw(); edges.push([s, EPS, a], [s, EPS, c], [b, EPS, f], [d, EPS, f]); return [s, f];
    };
    const [s, f] = go(ast); return { alpha: [...al].sort(), states, start: s, fin: [f], edges };
  };
  // Eliminazione degli stati (GNFA). Un'espressione è [testo, livello]; null è ∅
  const rU = (a, b) => !a ? b : !b ? a : a[0] === b[0] ? a : a[0] === EPS && b[0].endsWith('*') && b[1] === 2 ? b : b[0] === EPS && a[0].endsWith('*') && a[1] === 2 ? a : [a[0] + '|' + b[0], 0];
  const rP = (a, l) => a[1] < l ? '(' + a[0] + ')' : a[0];
  const rC = (a, b) => !a || !b ? null : a[0] === EPS ? b : b[0] === EPS ? a : [rP(a, 1) + rP(b, 1), 1];
  const rS = a => !a || a[0] === EPS ? [EPS, 2] : a[1] === 2 && a[0].endsWith('*') ? a : [rP(a, 2) + '*', 2];
  const eliminate = (m, order) => {
    const S = 'ini', F = 'fin'; let st = [S, ...m.states, F]; let R = {}; const k = (i, j) => i + '→' + j;
    const add = (i, j, r) => R[k(i, j)] = rU(R[k(i, j)], r);
    add(S, m.start, [EPS, 2]); m.fin.forEach(f => add(f, F, [EPS, 2])); m.edges.forEach(([p, a, q]) => add(p, q, [a, 2]));
    const snap = (x, ch) => ({ removed: x, changes: ch, states: [...st], edges: st.flatMap(i => st.flatMap(j => R[k(i, j)] ? [[i, R[k(i, j)][0], j]] : [])) });
    const steps = [snap(null, [])];
    for (const x of order || m.states) {
      const ch = []; st = st.filter(s => s !== x);
      for (const i of st) for (const j of st) { const via = rC(rC(R[k(i, x)], rS(R[k(x, x)])), R[k(x, j)]); if (via) { const d = R[k(i, j)]; R[k(i, j)] = rU(d, via); ch.push({ i, j, d: d ? d[0] : '∅', a: R[k(i, x)][0], c: R[k(x, x)]?.[0] || '∅', b: R[k(x, j)][0], r: R[k(i, j)][0] }); } }
      steps.push(snap(x, ch));
    }
    return { steps, regex: R[k(S, F)]?.[0] ?? '∅' };
  };

  /* ---------- Mealy e Moore ---------- */
  // {alpha, states, start, d:{'q a':q}, out:{'q a':b}}  →  Moore {.., lab:{q:b}}
  const mealyToMoore = m => {
    const L = [[m.start, '–']], nm = ([q, b]) => q + '/' + b, states = [nm(L[0])], edges = [], lab = { [nm(L[0])]: '–' };
    for (const x of L) for (const a of m.alpha) { const k = x[0] + ' ' + a, t = [m.d[k], m.out[k]], n = nm(t); if (!states.includes(n)) { states.push(n); L.push(t); lab[n] = t[1]; } edges.push([nm(x), a, n]); }
    return { alpha: m.alpha, states, start: states[0], fin: [], edges, lab };
  };

  /* ---------- Grammatiche context-free ---------- */
  // {start, rules:{A:[[sym..]..]}}
  const tok = s => s.match(/[A-Z][₀-₉']*|\S/g) || [];
  const parseCfg = src => {
    const rules = {}; let start = null;
    src.split(/\n|;/).map(l => l.trim()).filter(Boolean).forEach((l, i) => {
      const m = l.match(/^([A-Z][₀-₉']*)\s*(?:->|→|=>|::=)\s*(.*)$/); if (!m) throw Error(`Riga ${i + 1}: scrivi per esempio  S -> 0S1 | ε`);
      start ??= m[1]; (rules[m[1]] ??= []).push(...m[2].split('|').map(a => tok(a).filter(x => x !== EPS)));
    });
    if (!start) throw Error('Scrivi almeno una produzione.');
    for (const r of Object.values(rules)) for (const a of r) for (const x of a) if (/^[A-Z]/.test(x) && !rules[x]) rules[x] = [];
    return { start, rules: dedup(rules) };
  };
  const dedup = r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.filter((a, i) => v.findIndex(b => b.join(' ') === a.join(' ')) === i)]));
  const isV = x => /^[A-Z]/.test(x);
  const showCfg = g => Object.entries(g.rules).filter(([, v]) => v.length).map(([k, v]) => k + ' → ' + v.map(a => a.join('') || EPS).join(' | '));
  const nullable = g => { const N = new Set(); for (let ch = true; ch;) { ch = false; for (const [A, v] of Object.entries(g.rules)) if (!N.has(A) && v.some(a => a.every(x => N.has(x)))) { N.add(A); ch = true; } } return N; };
  const cnf = g0 => {
    const steps = [], cl = r => dedup(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map(a => [...a])])));
    const used = new Set(Object.keys(g0.rules)), fresh = base => { for (const b of base) if (!used.has(b)) { used.add(b); return b; } for (let i = 1; ; i++) { const b = 'X' + String(i).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]); if (!used.has(b)) { used.add(b); return b; } } };
    const push = (t, n) => steps.push({ t, n, g: { start: S0, rules: cl(R) } });
    const S0 = used.has('S₀') ? fresh(['I']) : 'S₀'; used.add(S0);
    let R = { [S0]: [[g0.start]], ...cl(g0.rules) };
    push('Nuovo iniziale', `Aggiungo ${S0} → ${g0.start}. Così ${S0} non compare mai a destra.`);
    const N = nullable({ rules: R });
    for (const A in R) R[A] = R[A].flatMap(a => { let o = [[]]; for (const x of a) o = N.has(x) ? o.flatMap(p => [[...p, x], p]) : o.map(p => [...p, x]); return o; }).filter(a => a.length);
    if (N.has(S0)) R[S0].push([]); R = dedup(R);
    push('Via le produzioni vuote', N.size ? `Annullabili: ${[...N].join(', ')}. Aggiungo le varianti che li omettono${N.has(S0) ? ` e conservo solo ${S0} → ε` : ''}.` : 'Nessun simbolo è annullabile: non cambia nulla.');
    const U = {}; for (const A in R) { U[A] = [A]; for (const B of U[A]) for (const a of R[B]) if (a.length === 1 && isV(a[0]) && !U[A].includes(a[0])) U[A].push(a[0]); }
    const R2 = {}; for (const A in R) R2[A] = U[A].flatMap(B => R[B].filter(a => !(a.length === 1 && isV(a[0])) && (a.length || A === S0)));
    const un = Object.keys(R).flatMap(A => U[A].slice(1).map(B => A + ' ⇒* ' + B)); R = dedup(R2);
    push('Via le unitarie', un.length ? `Catene di sole variabili: ${un.join('; ')}. Copio le produzioni non unitarie.` : 'Non ci sono produzioni unitarie.');
    const P = new Set(); for (let ch = true; ch;) { ch = false; for (const A in R) if (!P.has(A) && R[A].some(a => a.every(x => !isV(x) || P.has(x)))) { P.add(A); ch = true; } }
    const all = Object.keys(R); for (const A in R) if (!P.has(A) && A !== S0) delete R[A]; for (const A in R) R[A] = R[A].filter(a => a.every(x => !isV(x) || P.has(x)));
    const T = [S0]; for (const A of T) for (const a of R[A] || []) for (const x of a) if (isV(x) && !T.includes(x)) T.push(x);
    for (const A in R) if (!T.includes(A)) delete R[A];
    const np = all.filter(A => !P.has(A)), nr = all.filter(A => P.has(A) && !T.includes(A));
    push('Via i simboli inutili', np.length + nr.length ? [np.length && `Non produttivi: ${np.join(', ')}.`, nr.length && `Poi irraggiungibili: ${nr.join(', ')}.`].filter(Boolean).join(' ') : 'Tutti i simboli sono produttivi e raggiungibili.');
    const TT = {}; for (const A of Object.keys(R)) R[A] = R[A].map(a => a.length < 2 ? a : a.map(x => isV(x) ? x : TT[x] ??= fresh(['T', 'U', 'W', 'Z', 'K', 'J'])));
    for (const x in TT) R[TT[x]] = [[x]];
    push('Separo i terminali', Object.keys(TT).length ? Object.entries(TT).map(([a, t]) => `${t} → ${a}`).join(', ') + ': li uso nei lati destri lunghi almeno due.' : 'Nessun terminale è mescolato in un lato destro lungo.');
    let nb = 0; for (const A of Object.keys(R)) R[A] = R[A].map(a => { let head = a, cur = null; while (head.length > 2) { const X = fresh(['X']); nb++; const pair = [head[0], X]; if (cur) R[cur] = [pair]; else a = pair; cur = X; head = head.slice(1); } if (cur) R[cur] = [head]; return a; });
    push('Riduco a coppie', nb ? `Spezzo i lati destri lunghi con ${nb} variabil${nb > 1 ? 'i nuove' : 'e nuova'}. Ora è in forma normale di Chomsky.` : 'Ogni lato destro ha già al più due simboli: la grammatica è in forma normale di Chomsky.');
    return { steps, g: { start: S0, rules: R } };
  };
  const cyk = (g, w) => {
    const n = w.length, T = Array.from({ length: n }, () => Array.from({ length: n }, () => [])); if (!n) return { T, ok: (g.rules[g.start] || []).some(a => !a.length) };
    for (let i = 0; i < n; i++) for (const A in g.rules) if (g.rules[A].some(a => a.length === 1 && a[0] === w[i])) T[i][i].push(A);
    for (let l = 2; l <= n; l++) for (let i = 0; i + l <= n; i++) { const j = i + l - 1; for (const A in g.rules) if (g.rules[A].some(a => { if (a.length !== 2) return false; for (let k = i; k < j; k++) if (T[i][k].includes(a[0]) && T[k + 1][j].includes(a[1])) return true; return false; })) T[i][j].push(A); }
    return { T, ok: T[0][n - 1].includes(g.start) };
  };
  // Fino a due alberi distinti per w nella grammatica originale. Restituisce {trees, cut}
  const trees = (g, w, budget = 150000) => {
    let b = budget; const on = {};
    const V = (A, i, j) => { const k = A + i + ',' + j; if ((on[k] || 0) > 1 || b-- < 0) return []; on[k] = (on[k] || 0) + 1; const o = [];
      for (const r of g.rules[A] || []) { for (const c of Q(r, 0, i, j)) { o.push({ s: A, c: r.length ? c : [{ s: EPS }] }); if (o.length > 1) break; } if (o.length > 1) break; } on[k]--; return o; };
    const Q = (r, p, i, j) => { if (b-- < 0) return []; if (p === r.length) return i === j ? [[]] : []; const x = r[p];
      if (!isV(x)) return w[i] === x && i < j ? Q(r, p + 1, i + 1, j).map(t => [{ s: x }, ...t]).slice(0, 2) : [];
      const o = []; const min = r.slice(p + 1).filter(y => !isV(y)).length;
      for (let k = p === r.length - 1 ? j : i; k <= j - min; k++) { const L = V(x, i, k); if (!L.length) continue; const S = Q(r, p + 1, k, j); for (const l of L) for (const s of S) { o.push([l, ...s]); if (o.length > 1) return o; } } return o; };
    const t = V(g.start, 0, w.length); return { trees: t, cut: b < 0 };
  };
  const words = (alpha, n) => { const o = ['']; for (let i = 0; i < o.length; i++) if (o[i].length < n) for (const a of alpha) o.push(o[i] + a); return o; };

  /* ---------- Automi a pila ---------- */
  // Righe:  p, 0, Z -> p, XZ     (cima a sinistra, ε ammessa)
  const parsePda = src => src.split('\n').map(l => l.trim()).filter(Boolean).map((l, i) => {
    const m = l.match(/^(\S+?)\s*,\s*(\S)\s*,\s*(\S)\s*(?:->|→)\s*(\S+?)\s*,\s*(\S+)$/); if (!m) throw Error(`Riga ${i + 1}: scrivi  stato, lettura, cima -> stato, sostituzione`);
    return { p: m[1], a: m[2], t: m[3], q: m[4], s: m[5] === EPS ? '' : m[5], line: i };
  });
  const runPda = (m, w, max = 20000) => {
    const q = [{ s: m.start, i: 0, k: m.bottom || 'Z', prev: null }], seen = new Set(); let best = q[0], cut = false;
    const path = c => { const o = []; for (; c; c = c.prev) o.unshift(c); return o; };
    for (let n = 0; n < q.length; n++) {
      const c = q[n]; if (c.i === w.length && m.fin.includes(c.s)) return { ok: true, path: path(c), explored: n + 1 };
      if (c.i > best.i) best = c; if (n > max) { cut = true; break; }
      for (const r of m.rules) if (r.p === c.s && c.k[0] === r.t && (r.a === EPS || r.a === w[c.i])) {
        const d = { s: r.q, i: c.i + (r.a === EPS ? 0 : 1), k: r.s + c.k.slice(1), prev: c, r }; if (d.k.length > 3 * w.length + 12) { cut = true; continue; }
        const key = d.s + '|' + d.i + '|' + d.k; if (!seen.has(key)) { seen.add(key); q.push(d); } }
    }
    let l = best; for (const c of q) if (c.i === best.i) l = c; return { ok: false, cut, path: path(l), explored: q.length };
  };
  const cfgToPda = g => { const T = new Set(), r = [{ p: 's', a: EPS, t: 'Z', q: 'c', s: g.start + 'Z' }]; for (const A in g.rules) for (const a of g.rules[A]) { r.push({ p: 'c', a: EPS, t: A, q: 'c', s: a.join('') }); a.forEach(x => isV(x) || T.add(x)); } for (const t of T) r.push({ p: 'c', a: t, t, q: 'c', s: '' }); r.push({ p: 'c', a: EPS, t: 'Z', q: 'f', s: 'Z' }); return { start: 's', fin: ['f'], rules: r }; };

  /* ---------- Macchine di Turing ---------- */
  // Righe:  p, 0 -> r, X, R     (_ oppure □ per il bianco; acc e rif sono gli arresti)
  const parseTm = src => { const d = {}; let start = null; src.split('\n').map(l => l.replace(/\/\/.*/, '').trim()).forEach((l, i) => { if (!l) return;
    const m = l.match(/^(\S+?)\s*,\s*(\S)\s*(?:->|→)\s*(\S+?)\s*,\s*(\S)\s*,\s*([LR])$/i); if (!m) throw Error(`Riga ${i + 1}: scrivi  stato, simbolo -> stato, scrivi, L oppure R`);
    const b = x => x === '_' ? BL : x, k = m[1] + ' ' + b(m[2]); if (d[k]) throw Error(`Riga ${i + 1}: δ(${m[1]}, ${b(m[2])}) è già definita. Questa macchina è deterministica.`);
    start ??= m[1]; d[k] = { q: m[3], w: b(m[4]), d: m[5].toUpperCase(), line: i }; }); if (!start) throw Error('Scrivi almeno una transizione.'); return { d, start }; };
  const runTm = (m, w, max = 2000, keep = true) => {
    const t = [...w]; let q = m.start, h = 0, n = 0; const H = []; const snap = r => keep && H.push({ q, h, t: t.join(''), r });
    for (;;) { while (t.length <= h) t.push(BL); if (q === 'acc' || q === 'rif') { snap(); return { end: q, H, n }; }
      const r = m.d[q + ' ' + t[h]]; if (!r) { snap(); return { end: 'rif', miss: `${q}, ${t[h]}`, H, n }; }
      if (n >= max) { snap(); return { end: null, H, n }; } snap(r.line); t[h] = r.w; h = r.d === 'R' ? h + 1 : Math.max(0, h - 1); q = r.q; n++; }
  };

  /* ---------- Linguaggio S (Davis) ---------- */
  const lab = s => s && (s.length > 1 ? s : s + '1'), vr = s => s === 'Y' ? 'Y' : s.length > 1 ? s : s + '1';
  const parseS = src => { const P = []; src.split('\n').map(l => l.replace(/\/\/.*/, '').trim()).forEach((l, i) => { if (!l) return; l = l.toUpperCase().replace(/[₀-₉]/g, d => '₀₁₂₃₄₅₆₇₈₉'.indexOf(d));
      const m = l.match(/^(?:\[\s*([A-E]\d*)\s*\]\s*)?(?:([YXZ]\d*)\s*(?:<-|←|:=)\s*([YXZ]\d*)\s*(?:([+\-−])\s*1)?|IF\s+([YXZ]\d*)\s*(?:!=|≠|<>)\s*0\s*GOTO\s+([A-E]\d*))$/);
      if (!m || (m[2] && vr(m[2]) !== vr(m[3])) || [m[2], m[5]].some(v => /^Y\d/.test(v || ''))) throw Error(`Riga ${i + 1}: usa  V <- V + 1,  V <- V - 1,  V <- V  oppure  IF V != 0 GOTO A`);
      P.push(m[2] ? { l: lab(m[1]), v: vr(m[2]), o: m[4] ? (m[4] === '+' ? 1 : 2) : 0 } : { l: lab(m[1]), v: vr(m[5]), o: 3, g: lab(m[6]) }); }); return P; };
  const nice = s => s === 'Y' ? s : s[0] + (s.slice(1) === '1' ? '' : [...s.slice(1)].map(d => '₀₁₂₃₄₅₆₇₈₉'[d]).join(''));
  const vname = s => s === 'Y' ? s : s[0] + [...s.slice(1)].map(d => '₀₁₂₃₄₅₆₇₈₉'[d]).join('');
  const showI = I => (I.l ? `[${nice(I.l)}] ` : '') + (I.o === 3 ? `IF ${vname(I.v)} ≠ 0 GOTO ${nice(I.g)}` : `${vname(I.v)} ← ${vname(I.v)}` + ['', ' + 1', ' − 1'][I.o]);
  const runS = (P, xs, max = 5000, keep = true) => { const r = { Y: 0 }; P.forEach(I => r[I.v] ??= 0); xs.forEach((x, i) => r['X' + (i + 1)] = x); let i = 0, n = 0; const H = [];
    for (;;) { if (keep) H.push({ i, r: { ...r } }); if (i >= P.length) return { halt: true, y: r.Y, n, H }; if (n >= max) return { halt: false, n, H }; const I = P[i]; n++;
      if (I.o === 3 && r[I.v]) { i = P.findIndex(J => J.l === I.g); if (i < 0) i = P.length; } else { if (I.o === 1) r[I.v]++; if (I.o === 2) r[I.v] = Math.max(0, r[I.v] - 1); i++; } } };
  // Codifiche (BigInt)
  const pair = (a, b) => (1n << BigInt(a)) * (2n * BigInt(b) + 1n) - 1n;
  const unpair = c => { let n = BigInt(c) + 1n, a = 0n; while (n % 2n === 0n) { n /= 2n; a++; } return [a, (n - 1n) / 2n]; };
  const primes = n => { const p = []; for (let i = 2; p.length < n; i++) if (p.every(q => i % q)) p.push(i); return p; };
  const godel = l => { const p = primes(l.length); return l.reduce((s, e, i) => s * BigInt(p[i]) ** BigInt(e), 1n); };
  const ungodel = (n, max = 60) => { n = BigInt(n); const o = []; for (const p of primes(max)) { if (n === 1n) break; let e = 0n; while (n % BigInt(p) === 0n) { n /= BigInt(p); e++; } o.push(e); } return n === 1n ? o : null; };
  const nVar = v => v === 'Y' ? 1 : 2 * +v.slice(1) + (v[0] === 'Z' ? 1 : 0), nLab = l => 'ABCDE'.indexOf(l[0]) + 1 + 5 * (+l.slice(1) - 1);
  const varN = n => n === 1 ? 'Y' : (n % 2 ? 'Z' : 'X') + (n >> 1), labN = n => 'ABCDE'[(n - 1) % 5] + (Math.floor((n - 1) / 5) + 1);
  const codeI = I => pair(I.l ? nLab(I.l) : 0, pair(I.o === 3 ? 2 + nLab(I.g) : I.o, nVar(I.v) - 1));
  const decodeI = c => { const [a, r] = unpair(c), [b, v] = unpair(r); const B = Number(b); return { l: a ? labN(Number(a)) : undefined, v: varN(Number(v) + 1), o: B > 2 ? 3 : B, g: B > 2 ? labN(B - 2) : undefined }; };
  const codeP = P => godel(P.map(codeI)) - 1n;
  const decodeP = n => ungodel(BigInt(n) + 1n)?.map(decodeI) ?? null;

  return { EPS, BL, closure, move, step, run, hasFin, accepts, setName, dfaProblems, subset, target, minimize, diff, witness, product, regexToNfa, eliminate, mealyToMoore, parseCfg, showCfg, isV, cnf, cyk, trees, words, parsePda, runPda, cfgToPda, parseTm, runTm, parseS, showI, vname, runS, pair, unpair, godel, ungodel, codeI, codeP, decodeP };
})();
if (typeof module !== 'undefined') module.exports = E;
