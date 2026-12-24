// Mattoni comuni dell'interfaccia: elementi, passi, grafi di automi, alberi
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let uid = 0; const nid = p => p + '-' + (++uid);
const el = (tag, at = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter(k => k != null)); return e;
};
const btn = (t, f, c = '') => el('button', { type: 'button', class: c, onclick: f }, t);
const field = (label, input) => { input.id ||= nid('f'); return el('div', { class: 'field' }, el('label', { for: input.id }, label), input); };
const text = (v, on, at = {}) => { const i = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', ...at }); i.value = v; i.addEventListener('input', () => on(i.value)); return i; };
const area = (v, rows = 6, at = {}) => { const a = el('textarea', { rows, spellcheck: 'false', autocapitalize: 'off', ...at }); a.value = v; return a; };
const select = (opts, on, v) => { const s = el('select', { onchange: () => on(s.value) }, opts.map(([k, t]) => el('option', { value: k, selected: k === v }, t))); return s; };
const range = (min, max, v, on, at = {}) => { const o = el('output', {}, String(v)), r = el('input', { type: 'range', min, max, value: v, ...at }); r.addEventListener('input', () => { o.textContent = r.value; on(+r.value); }); r.out = o; return r; };
const slider = (label, min, max, v, on) => { const r = range(min, max, v, on), f = field(label, r); f.classList.add('rng'); f.append(r.out); f.inp = r; return f; };
const row = (...k) => el('div', { class: 'row' }, ...k);
const msg = (kind = '') => { const m = el('p', { class: 'msg ' + kind, 'aria-live': 'polite' }); m.say = (h, k = '') => { m.className = 'msg ' + k; m.innerHTML = h; }; return m; };
const clean = (w, al) => [...w].filter(c => al.includes(c)).join('');
const eps = w => w === '' ? 'ε' : w;
const chips = (opts, on, cur) => { const b = el('div', { class: 'chips', role: 'group' }); const set = v => { b.replaceChildren(...opts.map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(k === v), onclick: () => { set(k); on(k); } }, t))); }; set(cur); b.set = set; return b; };

// Barra dei passi: indietro, riproduci, avanti e cursore
const stepper = (draw, speed = 850) => {
  let n = 0, i = 0, t = null; const r = el('input', { type: 'range', min: 0, max: 0, value: 0, 'aria-label': 'Passo' }), c = el('output');
  const stop = () => { clearInterval(t); t = null; play.textContent = '▶'; play.setAttribute('aria-label', 'Riproduci'); };
  const go = k => { i = Math.max(0, Math.min(n, k)); r.value = i; c.textContent = `${i}/${n}`; prev.disabled = i === 0; next.disabled = i === n; draw(i); if (i === n) stop(); };
  const prev = btn('◀', () => { stop(); go(i - 1); }), next = btn('▶|', () => { stop(); go(i + 1); });
  const play = btn('▶', () => { if (t) return stop(); if (i === n) go(0); if (!n) return; play.textContent = '❚❚'; play.setAttribute('aria-label', 'Pausa'); t = setInterval(() => box.isConnected ? go(i + 1) : stop(), speed); }, 'pri');
  prev.setAttribute('aria-label', 'Passo indietro'); next.setAttribute('aria-label', 'Passo avanti'); play.setAttribute('aria-label', 'Riproduci');
  r.addEventListener('input', () => { stop(); go(+r.value); });
  const box = el('div', { class: 'stepper' }, prev, play, next, r, c);
  box.set = (k, at = 0) => { stop(); n = k; r.max = k; go(at); }; box.go = go; Object.defineProperty(box, 'i', { get: () => i }); return box;
};

/* ---------- Grafo di un automa ---------- */
const svgNS = 'http://www.w3.org/2000/svg';
const nodeW = n => Math.max(46, [...n].length * 8.2 + 22);
const autoLayout = (m, W = 680, H = 280) => {
  const L = {}, q = [m.start]; L[m.start] = 0; for (const p of q) for (const e of m.edges) if (e[0] === p && !(e[2] in L)) { L[e[2]] = L[p] + 1; q.push(e[2]); }
  let mx = Math.max(0, ...Object.values(L)); m.states.forEach(s => L[s] ??= mx + 1);
  const col = []; m.states.forEach(s => (col[L[s]] ??= []).push(s)); const cs = col.filter(Boolean);
  const wd = cs.map(c => Math.max(...c.map(nodeW)) + 74), tot = wd.reduce((a, b) => a + b, 0), k = Math.max(1, W / tot), rows = Math.max(...cs.map(c => c.length));
  const h = Math.max(H, rows * 88 + 70), pos = {}; let x = 0;
  cs.forEach((c, i) => { const cx = x + wd[i] * k / 2; x += wd[i] * k; c.forEach((s, j) => pos[s] = [cx, h * (j + 1) / (c.length + 1) + (i % 2 && c.length === 1 && cs.length > 4 ? 34 : 0) + 8]); });
  return { pos, W: Math.max(W, tot), H: h };
};
const edge = (p, q) => { // punto sul bordo del nodo p in direzione di q
  const dx = q[0] - p[0], dy = q[1] - p[1], hw = p[2] / 2 + 3, hh = 26, r = 23, l = Math.hypot(dx, dy) || 1, t = Math.min(hw / Math.abs(dx || 1e-6), hh / Math.abs(dy || 1e-6));
  if (hw <= r + 6) return [p[0] + dx / l * 27, p[1] + dy / l * 27]; return [p[0] + dx * t, p[1] + dy * t];
};
const graph = (m, o = {}) => {
  const lay = o.pos ? { pos: o.pos, W: o.W || 680, H: o.H || 280 } : autoLayout(m, o.W, o.H), P = lay.pos, act = o.active || [], mk = nid('ar');
  const G = new Map(); for (const [p, a, q] of m.edges) { const k = p + '\u0001' + q; if (!G.has(k)) G.set(k, { p, q, l: [] }); G.get(k).l.push(a); }
  const hot = new Set((o.hot || []).map(([p, q]) => p + '\u0001' + q));
  let s = `<defs><marker id="${mk}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1 9 5 0 9z" fill="context-stroke"/></marker></defs>`;
  for (const [k, { p, q, l }] of G) {
    const a = [...P[p], nodeW(p)], b = [...P[q], nodeW(q)], t = esc([...new Set(l)].join(o.sep || ', ')); let d, lx, ly;
    if (p === q) { const [x, y] = a; d = `M${x - 13} ${y - 21}C${x - 32} ${y - 66} ${x + 32} ${y - 66} ${x + 13} ${y - 21}`; lx = x; ly = y - 61; }
    else { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; let c = G.has(q + '\u0001' + p) ? 26 : 0;
      if (!c) for (const z of m.states) if (z !== p && z !== q) { const u = ((P[z][0] - a[0]) * dx + (P[z][1] - a[1]) * dy) / (L * L), v = Math.abs((P[z][0] - a[0]) * dy - (P[z][1] - a[1]) * dx) / L; if (u > 0 && u < 1 && v < 32) c = 70; }
      const mxx = (a[0] + b[0]) / 2 + dy / L * c * 1.5, my = (a[1] + b[1]) / 2 - dx / L * c * 1.5, s1 = edge(a, [mxx, my]), e1 = edge(b, [mxx, my]);
      d = `M${s1[0]} ${s1[1]}Q${mxx} ${my} ${e1[0]} ${e1[1]}`; const sg = c ? 1 : dx < 0 ? -1 : 1; lx = s1[0] / 4 + mxx / 2 + e1[0] / 4 + dy / L * 13 * sg; ly = s1[1] / 4 + my / 2 + e1[1] / 4 - dx / L * 13 * sg; }
    s += `<g class="ed${hot.has(k) ? ' hot' : ''}" data-e="${esc(k)}"><path d="${d}" marker-end="url(#${mk})"/><text x="${lx}" y="${ly + 5}">${t}</text></g>`;
  }
  for (const n of m.states) { const [x, y] = P[n], w = nodeW(n), f = m.fin.includes(n);
    s += `<g class="nd${act.includes(n) ? ' on' : ''}${f ? ' fin' : ''}${o.sel === n ? ' sel' : ''}${o.cls?.[n] ? ' ' + o.cls[n] : ''}" data-n="${esc(n)}">${n === m.start ? `<path class="ini" d="M${x - w / 2 - 34} ${y}H${x - w / 2 - 5}" marker-end="url(#${mk})"/>` : ''}<rect x="${x - w / 2}" y="${y - 23}" width="${w}" height="46" rx="23"/>${f ? `<rect class="in" x="${x - w / 2 + 4}" y="${y - 19}" width="${w - 8}" height="38" rx="19"/>` : ''}<text x="${x}" y="${y + 5}">${esc(o.names?.[n] || n)}</text></g>`; }
  const v = document.createElementNS(svgNS, 'svg'); v.setAttribute('viewBox', `0 0 ${lay.W} ${lay.H}`); v.setAttribute('class', 'graph'); v.setAttribute('role', 'img'); v.setAttribute('aria-label', o.aria || `Grafo di un automa con ${m.states.length} stati`); v.style.minWidth = Math.min(lay.W * .78, 1100) + 'px'; v.style.maxWidth = lay.W * 1.25 + 'px'; v.innerHTML = s; return v;
};
const tape = (w, i, o = {}) => el('div', { class: 'tape scroll' + (o.big ? ' big' : ''), 'aria-label': 'Input ' + eps(w) }, [...w].map((c, k) => el('span', { class: k < i ? 'done' : k === i ? 'cur' : '' }, c)), w === '' ? el('span', { class: 'cur' }, 'ε') : null);
const tableEl = (head, rows, cls = '') => el('div', { class: 'scroll' }, el('table', { class: cls }, el('thead', {}, el('tr', {}, head.map(h => el('th', {}, h)))), el('tbody', {}, rows.map(r => el('tr', { class: r.cls }, (r.c || r).map(c => el('td', {}, c)))))));

/* ---------- Albero di derivazione ---------- */
const treeSvg = (root, onVar) => {
  let lf = 0, md = 0; const N = [], Ed = [];
  const go = (n, d) => { md = Math.max(md, d); const c = (n.c || []).map(k => go(k, d + 1)); const x = c.length ? (c[0].x + c.at(-1).x) / 2 : lf++ * 46 + 30; const o = { x, y: d * 58 + 28, n }; N.push(o); c.forEach(k => Ed.push([o, k])); return o; };
  go(root, 0); const W = lf * 46 + 14, H = md * 58 + 56, v = document.createElementNS(svgNS, 'svg'); v.setAttribute('viewBox', `0 0 ${W} ${H}`); v.setAttribute('class', 'tree'); v.style.width = W + 'px'; v.setAttribute('role', 'img'); v.setAttribute('aria-label', 'Albero di derivazione');
  v.innerHTML = Ed.map(([a, b]) => `<path d="M${a.x} ${a.y + 17}L${b.x} ${b.y - 17}"/>`).join('') + N.map((o, i) => { const V = E.isV(o.n.s); return `<g data-i="${i}" class="${V ? o.n.c ? 'v' : 'v open' : 't'}"><circle cx="${o.x}" cy="${o.y}" r="17"/><text x="${o.x}" y="${o.y + 5}">${esc(o.n.s)}</text></g>`; }).join('');
  if (onVar) $$('g.open', v).forEach(g => g.addEventListener('click', () => onVar(N[g.dataset.i].n))); return v;
};
const frame = (...k) => el('div', { class: 'stage scroll' }, ...k);
