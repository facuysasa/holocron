/* Cuentas: qué tan bueno es cada mazo, cuánto lo conocemos y cómo juega cada rival.
   Son dos medidas distintas a propósito. «Qué tan bueno es» sale de resultados y sirve para elegir qué jugar.
   «Cuánto lo conocemos» sale de lo estudiado y sirve solo para decidir qué estudiar. */

/* ---------- el meta: torneos públicos, de fábrica o los que trajo el bot ---------- */
const tabla = T => Object.fromEntries(Object.entries(objeto(T) ? T : {}).map(([k, v]) => [k, String(v).split(' ').map(c => { const [g, p, e] = c.split('-').map(Number); return [g || 0, p || 0, e || 0]; })]));
/* los mazos del meta: los de fábrica y los que suma tu bot cuando el meta cambia («rival/…») */
let _riv = null, _porClave = null; memoria.alCambiar(t => { if (t.includes('rival') || t.includes('cartas')) _riv = _porClave = _meta = null; });
const DEL_META = () => _riv ||= { ...MAZOS_META, ...Object.fromEntries(docs('rival').filter(([, x]) => objeto(x) && x.n && carta(x.l)).map(([id, x]) => [id, { ...MAZOS_META[id], n: texto(x.n, 60), l: uno(texto(x.l, 12)), c: ['azul', 'verde', 'rojo', 'amarillo'].includes(x.c) ? x.c : 'gris', ...(carta(x.b) ? { b: uno(x.b) } : {}), ...(x.uso == null ? {} : { uso: entre(0, nro(x.uso), 100) }) }])) };
let _meta = null, _de = null;
function meta() {
  const d = doc('meta/actual'), ok = objeto(d) && Array.isArray(d.col) && d.col.length > 4 && objeto(d.larga); if (_meta && _de === d) return _meta; _de = d;
  const b = ok ? d : META_BASE, uso = Object.fromEntries(Object.entries(DEL_META()).map(([k, m]) => [k, m.uso || 0])); if (ok && objeto(d.uso)) for (const k in d.uso) uso[k] = entre(0, nro(d.uso[k]), 100);
  const col = b.col.map(String), suma = col.filter(k => k !== 'resto').reduce((s, k) => s + (uso[k] || 0), 0);
  return _meta = { desde: b.desde, hasta: b.hasta, largo: b.largo, torneos: b.torneos, col, uso, corta: tabla(b.corta), larga: tabla(b.larga), peso: Object.fromEntries(col.map(k => [k, (k === 'resto' ? Math.max(0, 100 - suma) : uso[k] || 0) / 100])), propio: ok };
}
const RIVALES = () => meta().col.filter(k => k !== 'resto');
const masJugados = n => RIVALES().sort((a, b) => meta().uso[b] - meta().uso[a]).slice(0, n);

/* ---------- mazos: los tuyos y los del meta, con la misma forma ---------- */
const claveMazo = (l, b) => `${uno(l)}|${colorBase(b)}`;
const COLORES = { V: 'azul', C: 'verde', A: 'rojo', U: 'amarillo' };
const colorBase = b => COLORES[(carta(b)?.a || '').replace(/[^VCAU]/g, '')[0]] || 'gris';
const misMazos = () => docs('mio').filter(([, m]) => objeto(m) && m.n && !m.fuera).sort((a, b) => nro(a[1].orden, 9) - nro(b[1].orden, 9)).map(([id]) => id);
const esMio = id => objeto(doc('mio/' + id)) && !doc('mio/' + id).fuera;
/* un mazo tuyo comparte los números públicos del que tiene el mismo líder y color de base */
const PUBLICO = clave => (_porClave ||= new Map(Object.entries(DEL_META()).map(([k, x]) => [`${x.l}|${x.c}`, k]))).get(clave);
function mazo(id) {
  const m = doc('mio/' + id);
  if (objeto(m) && !m.fuera) { const l = uno(texto(m.l, 12)), c = ['azul', 'verde', 'rojo', 'amarillo'].includes(m.c) ? m.c : 'gris', z = doc('mazo/' + id), v = objeto(z) ? z : {}; return { id, mio: true, n: texto(m.n, 60), l, c, b: texto(v.b || m.b, 12), swudb: segura(m.swudb), publico: PUBLICO(`${l}|${c}`), m: texto(v.m, 3000), s: texto(v.s, 1000), v: nro(v.v), vf: v.f, hist: lista_(v.hist), leido: v.leido }; }
  const x = DEL_META()[id]; if (!x) return null;
  const z = doc('mazo/' + id), L = objeto(z) && z.m ? z : LISTAS[id] || {}; return { id, n: x.n, l: x.l, c: x.c, b: L.b || x.b || '', publico: id, uso: meta().uso[id] || 0, m: texto(L.m, 3000), s: texto(L.s, 1000) };
}

/* ---------- partidas: las de fábrica más las que trajeron vos o el bot ---------- */
let _p = null, _pn = -1, _ver = 0;
memoria.alCambiar(t => { if (t.includes('partida')) _p = null; _ver++; _fichas.clear(); });
const _fichas = new Map();
function partidas() {
  if (_p) return _p; const m = new Map(PARTIDAS_BASE.map(g => [g.id, g]));
  for (const [id, g] of docs('partida')) if (objeto(g) && Array.isArray(g.r) && g.a?.l && g.b?.l) m.set(id, { ...g, id });
  return _p = [...m.values()];
}
const partida = id => partidas().find(g => g.id === id);
const otroLado = s => s === 'a' ? 'b' : 'a';
/* «yo» es el lado que jugaste vos. Tu partida va al mazo tuyo con ese líder y color, salvo que «mia» diga cuál */
const jugue = (g, id) => { if (g.yo !== 'a' && g.yo !== 'b') return false; if (g.mia) return g.mia === id; const m = mazo(id); return !!m?.mio && claveMazo(g[g.yo].l, g[g.yo].b) === `${m.l}|${m.c}`; };
/* de qué lado está un mazo en una partida ('' si no está) */
const ladoDe = (g, id) => { const m = mazo(id); if (!m) return ''; if (jugue(g, id)) return g.yo; const k = `${m.l}|${m.c}`; return claveMazo(g.a.l, g.a.b) === k ? 'a' : claveMazo(g.b.l, g.b.b) === k ? 'b' : ''; };
const partidasDe = id => partidas().map(g => [g, ladoDe(g, id)]).filter(([, s]) => s);
const quienEs = z => { const k = claveMazo(z.l, z.b), id = PUBLICO(k); return { id, k, l: uno(z.l), c: k.split('|')[1], n: id ? DEL_META()[id].n : nombreCorto(z.l) + (k.endsWith('|gris') ? '' : ' ' + k.split('|')[1]) }; };
const nombreCorto = l => { const c = carta(uno(l)); return c ? ({ 'Luke Skywalker': 'Luke', 'Darth Vader': 'Vader', 'Mace Windu': 'Mace', 'Lando Calrissian': 'Lando', 'Doctor Hemlock': 'Hemlock', 'Boba Fett': 'Boba', 'Mother Talzin': 'Talzin', 'Darth Maul': 'Maul', 'Grand Admiral Thrawn': 'Thrawn', 'Obi-Wan Kenobi': 'Obi-Wan', 'Wedge Antilles': 'Wedge', 'The Mandalorian': 'Mandalorian', 'Vel Sartha': 'Vel', 'Dedra Meero': 'Dedra' }[c.n] || c.n) : texto(l, 20); };
/* contra qué columna del meta cuenta un rival */
const columna = id => meta().col.includes(id) ? id : 'resto';

/* ---------- qué tan bueno es ---------- */
/* tus resultados contra cada rival: partidas sueltas, sin contar dos veces la que además está grabada */
function mias(id) {
  const r = {}, vistas = new Set(), va = (riv, g, p, f) => { const k = columna(riv); (r[k] ||= { g: 0, p: 0, f: '' }); r[k].g += g; r[k].p += p; if ((f || '') > r[k].f) r[k].f = f; };
  for (const [g, s] of partidasDe(id)) if (jugue(g, id) && g.gana) { vistas.add(g.id); va(quienEs(g[otroLado(s)]).id, g.gana === s ? 1 : 0, g.gana === s ? 0 : 1, g.f); }
  for (const [, x] of docs('resultado')) if (objeto(x) && x.mazo === id && !vistas.has(x.partida)) va(x.rival, entre(0, nro(x.g), 99), entre(0, nro(x.p), 99), texto(x.f, 10));
  return r;
}
const VALE = .5;                         // una partida suelta pesa la mitad que un enfrentamiento de torneo, que es al mejor de tres
const FRENO = 8, ESTIMA_PESA = 10;       // con pocos datos, el cruce se acerca al promedio del mazo y a la estimación del agente
function bueno(id) {
  const m = mazo(id); if (!m) return null; const M = meta(), fila = M.larga[m.publico] || M.larga[`${m.l}|${m.c}`], m1 = m.mio ? mias(id) : {}; let G = 0, N = 0;
  const cr = M.col.map((j, i) => { const pub = fila?.[i] || [0, 0, 0], mia = m1[j] || { g: 0, p: 0 }, g = pub[0] + VALE * mia.g, n = pub[0] + pub[1] + VALE * (mia.g + mia.p); G += g; N += n; const c = m.mio ? doc(`cruce/${id}/${j}`) : null, e = objeto(c) && c.est != null ? entre(.02, nro(c.est) > 1 ? nro(c.est) / 100 : nro(c.est), .98) : null; return { j, w: M.peso[j], pub, mia, g, n, est: e, espejo: j === m.publico }; });
  const r = (G + 5) / (N + 10); let ev = 0, v = 0;
  for (const c of cr) { const pe = c.est == null ? 0 : ESTIMA_PESA; c.p = c.espejo ? .5 : (c.g + FRENO * r + pe * (c.est ?? 0)) / (c.n + FRENO + pe); c.firme = c.n + pe / 2; ev += c.w * c.p; v += c.w ** 2 * c.p * (1 - c.p) / (c.n + FRENO + pe); }
  const e = Math.sqrt(v), est = cr.filter(c => c.est != null).length;
  return { id, ev, error: e, desde: Math.max(0, ev - 1.96 * e), hasta: Math.min(1, ev + 1.96 * e), cruces: cr, publicas: cr.reduce((s, c) => s + c.pub[0] + c.pub[1], 0), propias: cr.reduce((s, c) => s + c.mia.g + c.mia.p, 0), estimados: est, evidencia: N < 12 && !est ? 'nada' : e < .022 ? 'mucha' : e < .04 ? 'media' : 'poca' };
}
const cruceDe = (id, rival) => bueno(id)?.cruces.find(c => c.j === rival);
/* el meta de tu zona: lo que se jugó en un torneo de acá. Sirve para elegir qué llevar y nunca se mezcla con el mundial */
const metaLocal = () => { const d = doc('meta/local'); return objeto(d) && objeto(d.uso) && nro(d.total) > 0 ? d : null; };
const pesoLocal = j => { const L = metaLocal(), n = k => nro(L.uso[k]); return (j === 'resto' ? Math.max(0, nro(L.total) - RIVALES().reduce((s, k) => s + n(k), 0)) : n(j)) / nro(L.total); };
const buenoLocal = id => { const b = bueno(id); return b && metaLocal() ? b.cruces.reduce((s, c) => s + pesoLocal(c.j) * c.p, 0) : null; };
const EVIDENCIA = { nada: 'casi sin datos', poca: 'poca evidencia', media: 'evidencia media', mucha: 'mucha evidencia' };
/* cuánto subiría la chance total si un cruce llegara a la mitad */
const ganancia = c => Math.max(0, .5 - c.p) * c.w;
const comb = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
function top8(p, jugadores) {
  const R = { 32: 5, 64: 6, 128: 7 }[jugadores]; let lugares = 8, s = 0;
  for (let k = R; k >= 0 && lugares > 0; k--) { const esp = jugadores * comb(R, k) / 2 ** R, f = Math.min(1, lugares / esp); lugares -= Math.min(lugares, esp); s += f * comb(R, k) * p ** k * (1 - p) ** (R - k); }
  return s;
}

/* ---------- cuánto lo conocemos ---------- */
const LLENO = 60, MITAD = 21, TEMAS = 7;
const PESOS = { partidas: .30, rivales: .25, plan: .20, manos: .15, lados: .10 };
function conoce(id) {
  const m = mazo(id); if (!m) return null; const l = partidasDe(id), e = doc('estudio/' + id), x = objeto(e) ? e : {}, top = masJugados(TEMAS), cubre = {};
  let gan = nro(x.ganadas), tot = nro(x.partidas), ult = texto(x.ultima, 10);
  for (const [g, s] of l) { tot++; if (g.gana === s) gan++; if ((g.f || '') > ult) ult = g.f; const o = quienEs(g[otroLado(s)]).id; if (o) cubre[o] = (cubre[o] || 0) + 1; }
  for (const o of lista_(x.rivales)) cubre[o] = (cubre[o] || 0) + 2;
  const vistos = top.filter(k => k !== m.publico), con = vistos.filter(k => (cubre[k] || 0) >= 2), informes = nro(x.informes), per = tot - gan;
  const cr = m.mio ? vistos.map(k => doc(`cruce/${id}/${k}`)).filter(objeto) : [], plan = m.mio ? cr.filter(c => objeto(c.side) || lista_(c.ganar).length).length / vistos.length : (m.m ? .5 : 0) + Math.min(.5, informes / 10);
  const F = m.mio ? null : ficha(id), manos = m.mio ? cr.filter(c => objeto(c.mano) && Object.keys(c.mano).length >= 3 || c.gana || c.pierde).length / vistos.length : F ? Math.min(1, F.mano.slice(0, 6).filter(h => h.n >= 5).length / 6) : 0;
  const p = { partidas: Math.min(1, (tot + 2 * informes) / LLENO), rivales: vistos.length ? con.length / vistos.length : 0, plan, manos, lados: tot ? Math.min(1, Math.min(gan, per) / tot / .35) : 0 };
  const base = Object.keys(PESOS).reduce((s, k) => s + PESOS[k] * p[k], 0), dias = diasDesde(ult), fresco = ult ? .5 ** (dias / MITAD) : 0;
  return { id, nota: 10 * base * fresco, base: 10 * base, fresco, dias, p, partidas: tot, ganadas: gan, informes, ultima: ult, faltan: vistos.filter(k => !con.includes(k)), cubiertos: con.length, deTantos: vistos.length };
}
const NIVEL = t => t < .5 ? 'Todavía nadie lo estudió' : t < 3 ? 'Recién empieza' : t < 5 ? 'Conoce lo básico' : t < 7 ? 'Lo conoce bien' : t < 9 ? 'Lo conoce a fondo' : 'Conoce todo lo que se juega hoy';
const diez = v => v >= 9.95 ? '10' : num(v);

/* ---------- la ficha de un rival, sacada de sus partidas ---------- */
const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
function ficha(id) {
  if (_fichas.has(id)) return _fichas.get(id);
  const l = partidasDe(id), F = { id, n: l.length, g: 0, manos: 0, lider: 0, reloj: [], relojG: [], relojP: [], recG: [], recP: [], mano: [], ojo: [], duele: [] }, C = new Map(), X = new Map(), des = []; if (!l.length) { _fichas.set(id, null); return null; }
  const de = (m, c) => { c = uno(c); return m.get(c) || m.set(c, { c, n: 0, manos: [], d: 0, x: 0, v: 0, g: 0 }).get(c); }, rel = {}, rg = {}, rp = {}, cg = {}, cp = {}, hs = {};
  for (const [g, s] of l) {
    const o = otroLado(s), gana = g.gana === s, vi = new Set(), vo = new Set(); if (gana) F.g++; F.manos += g.r.length; let tope = null;
    g.r.forEach(y => {
      const h = hs[y.n] ||= { n: 0, j: new Map() }; h.n++; (rel[y.n] ||= []).push(y[o]); ((gana ? rg : rp)[y.n] ||= []).push(y[o]); ((gana ? cg : cp)[y.n] ||= []).push(y[s]); const en = new Set();
      for (const [q, que, c, d] of y.e) {
        if (que === 'j' || que === 'l') { const m = q === s ? C : X, v = q === s ? vi : vo, k = uno(c), z = de(m, c); if (!v.has(k)) { v.add(k); z.n++; z.manos.push(y.n); if (gana === (q === s)) z.g++; } if (q === s) { if (que === 'l' && tope === null) des.push(tope = y.n); if (!en.has(k)) { en.add(k); h.j.set(k, (h.j.get(k) || 0) + 1); } } }
        if (que === 'b' && c) de(q === s ? C : X, c).d += nro(d);
        if (que === 'x' && d) de(q === o ? C : X, d).x++;
        if (que === 'v' && d) de(q === o ? C : X, d).v++;
      }
    });
  }
  F.manos /= F.n; F.lider = media(des); F.despliega = des.length;
  for (let i = 1; i <= 10; i++) { F.reloj.push(rel[i] ? media(rel[i]) : null); F.relojG.push(rg[i] ? media(rg[i]) : null); F.relojP.push(rp[i] ? media(rp[i]) : null); F.recG.push(cg[i]?.length > 1 ? media(cg[i]) : null); F.recP.push(cp[i]?.length > 1 ? media(cp[i]) : null); if (hs[i]) F.mano.push({ n: hs[i].n, j: [...hs[i].j].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c, n]) => [c, n / hs[i].n]) }); }
  const pesa = (z, x) => ({ ...z, mano: media(z.manos), pesa: (z.d + 3 * z.x + 2 * z.v) / F.n * (x ? 1 : 1) }), min = Math.max(1, Math.min(3, F.n * .12));
  F.ojo = [...C.values()].filter(z => z.n >= min && carta(z.c)?.t !== 'B').map(pesa).filter(z => z.pesa > .15).sort((a, b) => b.pesa - a.pesa).slice(0, 12);
  F.duele = [...X.values()].filter(z => z.n >= min && carta(z.c) && carta(z.c).t !== 'B' && carta(z.c).t !== 'L').map(pesa).filter(z => z.x + z.v > 0 || z.d > 5).sort((a, b) => (b.x * 3 + b.v * 2 + b.d * .5) - (a.x * 3 + a.v * 2 + a.d * .5)).slice(0, 12);
  _fichas.set(id, F); return F;
}

/* ---------- qué partida mostrar ---------- */
/* la mejor grabación para ver a «rival» ganando o perdiendo: primero las de tu mazo, después las que más se le parecen */
function ejemplo(id, rival, gana) {
  const m = mazo(id), mk = m && `${m.l}|${m.c}`; let mejor = null, mv = -1e9;
  for (const [g, s] of partidasDe(rival)) {
    if (!g.gana || (g.gana === s) !== gana) continue; const o = g[otroLado(s)], k = claveMazo(o.l, o.b), n = g.r.length, mia = m && ladoDe(g, id) && ladoDe(g, id) !== s;
    if (m && k === `${mazo(rival).l}|${mazo(rival).c}`) continue;
    const v = (jugue(g, id) ? 400 : 0) + (mia ? 200 : 0) + (m && uno(o.l) === m.l ? 60 : 0) + (m && k.split('|')[1] === m.c ? 14 : 0) + (n >= 5 && n <= 9 ? 12 : n === 4 || n === 10 || n === 11 ? 5 : -6) - (g.rinde && n < 5 ? 14 : g.rinde ? 3 : 0) + Math.min(6, media(g.r.map(y => y.e.length))) - diasDesde(g.f) / 30;
    if (v > mv) { mv = v; mejor = { g, lado: otroLado(s), propia: jugue(g, id), mismo: !!mia }; }
  }
  return mejor;
}

/* ---------- semana a semana ---------- */
/* una foto por día de cada mazo tuyo: con eso se mide a Windu */
function medirHoy() { for (const id of misMazos()) { const k = `medida/${id}/${hoy()}`, b = bueno(id), c = conoce(id); if (!b) continue; const v = { ev: +(b.ev * 100).toFixed(2), conoce: +c.nota.toFixed(2), partidas: c.partidas, p: Object.fromEntries(b.cruces.map(x => [x.j, +(x.p * 100).toFixed(1)])), w: Object.fromEntries(b.cruces.map(x => [x.j, +(x.w * 100).toFixed(1)])) }, a = memoria.todo()[k]; if (!a || Math.abs(nro(a.ev) - v.ev) > .04 || Math.abs(nro(a.conoce) - v.conoce) > .04) poner(k, v); } }
function semana(id) {
  const l = docs('medida/' + id).filter(([, v]) => objeto(v) && v.ev != null).sort((a, b) => a[0].localeCompare(b[0])); if (!l.length) return null;
  const b = bueno(id), c = conoce(id), tope = sumarDias(hoy(), -7), antes = [...l].reverse().find(([f]) => f <= tope) || l[0], v = antes[1], W = Object.fromEntries(b.cruces.map(x => [x.j, x]));
  let mazoSube = 0; if (objeto(v.p) && objeto(v.w)) for (const j in v.p) if (W[j]) mazoSube += nro(v.w[j]) / 100 * (W[j].p * 100 - nro(v.p[j]));
  const total = b.ev * 100 - nro(v.ev); return { desde: antes[0], dias: diasDesde(antes[0]), ev: total, porMazo: mazoSube, porMeta: total - mazoSube, conoce: c.nota - nro(v.conoce), partidas: c.partidas - nro(v.partidas), serie: l };
}

/* ---------- qué podés bajar en cada mano ---------- */
/* cada ícono que tu líder y tu base no tienen encarece la carta en 2 */
function cuesta(c, m) { const hay = [...((carta(m.l)?.a || '') + (carta(m.b)?.a || ''))]; let x = nro(c.c); for (const a of c.a) { const i = hay.indexOf(a); i < 0 ? x += 2 : hay.splice(i, 1); } return x; }
/* chance exacta de haber robado al menos una copia: seis cartas al empezar y dos más por mano */
function curva(id, hasta = 7) {
  const m = mazo(id), l = leerLista(m?.m), N = cuantas(l); if (N < 30) return null; const sin = (k, s) => { let r = 1; for (let i = 0; i < s; i++) r *= Math.max(0, N - k - i) / (N - i); return r; };
  return Array.from({ length: hasta }, (_, i) => { const rec = i + 2, vistas = 6 + 2 * i; return { n: i + 1, rec, j: l.map(([k, c]) => [c, 1 - sin(k, vistas), cuesta(carta(c), m)]).filter(([, , x]) => x <= rec && x > rec - 2 - (i > 4)).sort((a, b) => (b[2] - a[2]) * .12 + b[1] - a[1]).slice(0, 4) }; });
}

/* ---------- en tus manos ---------- */
/* las listas que tuvo un mazo tuyo, reconstruidas desde la vigente hacia atrás */
const _vers = new Map(); memoria.alCambiar(t => { if (t.includes('mazo') || t.includes('mio')) _vers.clear(); });
const pila = l => { const m = new Map(); for (const [n, c] of leerLista(l)) m.set(c, (m.get(c) || 0) + n); return m; };
const distintas = (a, b) => { let d = 0; for (const [c, n] of a) d += Math.max(0, n - (b.get(c) || 0)); return d; };
function versiones(id) {
  if (_vers.has(id)) return _vers.get(id); const m = mazo(id), r = [], M = pila(m?.m), mover = (l, k) => { for (const [n, c] of leerLista(texto(l, 900))) M.set(c, (M.get(c) || 0) + k * n); };
  for (const h of m?.hist || []) { r.push({ v: h.v, f: h.f, m: new Map([...M].filter(([, n]) => n > 0)) }); mover(h.entra, -1); mover(h.sale, 1); }
  _vers.set(id, r); return r;
}
/* con qué versión se jugó: la que menos cartas cambia, y a igual cambio la más nueva */
const versionDe = (g, id) => { let v = null, d = 99; const L = pila(g[g.yo]?.m); for (const x of versiones(id)) { const k = distintas(L, x.m); if (k < d) { d = k; v = x.v; } } return { v, d }; };
/* lo que dicen tus propias partidas con un mazo: contra quién, cuánto duran, a qué ritmo y con qué versión */
function enTusManos(id) {
  const l = partidas().filter(g => g.gana && jugue(g, id)).sort((a, b) => String(a.h || a.f).localeCompare(String(b.h || b.f))); if (!l.length) return null;
  const nada = () => ({ g: 0, p: 0 }), va = (o, g) => { g.gana === g.yo ? o.g++ : o.p++; return o; }, R = { n: l.length, g: 0, desde: l[0].f, hasta: l.at(-1).f, meta: nada(), resto: nada(), corta: nada(), larga: nada(), hechoG: [], hechoP: [], recG: [], recP: [], dias: new Map(), v: new Map(), riv: new Map() }, S = [{}, {}];
  for (const g of l) {
    const o = otroLado(g.yo), gano = g.gana === g.yo, q = quienEs(g[o]); if (gano) R.g++; va(columna(q.id) === 'resto' ? R.resto : R.meta, g); va(g.r.length <= CORTA ? R.corta : R.larga, g);
    g.r.forEach(y => { const z = S[gano ? 0 : 1][y.n] ||= [[], []]; z[0].push(y[o]); z[1].push(y[g.yo]); });
    const d = elDia(g.h || g.f); va(R.dias.get(d) || R.dias.set(d, nada()).get(d), g); const { v, d: dif } = versionDe(g, id), k = v && dif <= 5 ? v : 0; va(R.v.get(k) || R.v.set(k, nada()).get(k), g); va(R.riv.get(q.k) || R.riv.set(q.k, { ...nada(), q }).get(q.k), g);
  }
  for (let i = 1; i <= 10; i++) { const f = (w, k) => S[w][i]?.[k].length >= 3 ? media(S[w][i][k]) : null; R.hechoG.push(f(0, 0)); R.recG.push(f(0, 1)); R.hechoP.push(f(1, 0)); R.recP.push(f(1, 1)); }
  return R;
}
const CORTA = 7;                         // hasta la mano 7 es una partida corta
/* el margen de una racha: dónde puede estar el porcentaje real (intervalo de Wilson, 95 %) */
const margen = (g, n) => { if (!n) return [0, 1]; const z = 1.96, p = g / n, d = 1 + z * z / n, c = p + z * z / (2 * n), e = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - e) / d, (c + e) / d]; };
/* ¿la diferencia entre dos rachas es real o puede ser suerte? */
const distinto = (a, b) => { const n = a.g + a.p, m = b.g + b.p; if (n < 6 || m < 6) return false; const p = (a.g + b.g) / (n + m), e = Math.sqrt(p * (1 - p) * (1 / n + 1 / m)); return e > 0 && Math.abs(a.g / n - b.g / m) / e > 1.96; };
