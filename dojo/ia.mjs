/* La IA del Dojo. Prueba cada jugada en una copia de la mesa, mira cómo queda y vuelve atrás. Nunca usa lo que no podría saber: antes de pensar mezcla los mazos y cambia la mano escondida del rival por otra al azar.
   No tiene nada de Node: corre igual en la app y en la computadora del bot. */
import { Partida, LADOS, otro, repetir, digerir } from './arbitro.mjs';

/* ---------- la mesa en números ---------- */
const NUMERICA = { raid: 'raid', restore: 'rest' }, SIMPLE = { sentinel: 'sen', saboteur: 'sab', overwhelm: 'ow', grit: 'grit' };
/* cuánto pesa cada cosa al decir quién va ganando. Las cifras se pusieron a mano y quedaron las que más ganaron en partidas de la IA contra sí misma. pesos.json puede cambiarlas sin tocar este archivo */
export const CUENTA = { ya: 0, hp1: 1.1, hp2: 1.5, v1: 0.33, v2: 0.12, mano: 0.275, mano2: 0, rec: 0.425, lid: 0.4, muerto: 0.3, fza: 0.2, cred: 0.25, ini: 0.35, uso: 0.16, lis: 0.1, gano1: 2.5, gano2: 2, pw: 0.55, hp: 0.4, sen: 0.35, esc: 0.9, pal: 0.25 };
/* qué tanto pesa una unidad: lo que pega, lo que aguanta y sus palabras clave */
const bruto = (u, T) => u.pw * T.pw + Math.min(u.hp, 9) * T.hp + (u.raid * 1.2 + u.rest * 1.4 + u.sab + u.ow + u.vent * 1.2) * T.pal + (u.sen ? T.sen : 0) + u.sh * T.esc;
export class Lector {
  constructor(motor, pesos, saber = {}) { Object.assign(this, { motor, pesos, saber, T: pesos.T || CUENTA, fichas: new Map(), costos: new Map() }); }
  /* lo que vale una carta en la mano (0) o en la mesa (1) de un lado: lo general, más lo propio de ese mazo */
  vale(l, f, i) { return (i ? f.pMesa : f.pMano) + (this.saber[l]?.cartas.get(f.i)?.[i] || 0); }
  ficha(c) {
    let f = this.fichas.get(c.id); if (f) return f; const d = this.motor.por.get(this.motor.G.cardMap.get(c.id)?.internalName) || {}, t = d.types || [];
    f = { i: d.internalName || c.id, costo: d.cost ?? 0, un: t.includes('unit'), ev: t.includes('event'), mej: t.includes('upgrade'), tok: t.includes('token'), lid: t.includes('leader'), pMano: this.pesos.mano?.[d.internalName] || 0, pMesa: this.pesos.mesa?.[d.internalName] || 0 }; this.fichas.set(c.id, f); return f;
  }
  /* lo que cuesta de verdad en este mazo, con la penalidad por aspecto */
  costo(j, c) { const k = j.id + c.id; let n = this.costos.get(k); if (n == null) this.costos.set(k, n = this.ficha(c).costo + 2 * j.getPenaltyAspects(c.aspects).length); return n; }
  unidad(c) {
    const f = this.ficha(c), u = { u: c.uuid, f, pw: c.getPower(), hp: c.remainingHp, ex: !!c.exhausted, es: c.zoneName === 'spaceArena', lid: c.isLeaderUnit(), raid: 0, rest: 0, sen: 0, sab: 0, ow: 0, grit: 0, sh: 0, vent: 0, exp: 0, cosas: 0, esc: 0, val: 0, cap: c.capturedUnits?.length || 0 };
    for (const k of c.keywords) if (SIMPLE[k.name]) u[SIMPLE[k.name]] = 1; else if (NUMERICA[k.name]) u[NUMERICA[k.name]] += k.value || 0;
    for (const m of c.upgrades) if (m.isShield()) u.sh++; else if (m.isAdvantage()) u.vent++; else if (m.isExperience()) u.exp++; else if (!m.isWeakness?.()) { u.cosas++; (u.lleva ||= []).push(this.ficha(m).i); }
    if (!u.sen && c.hasRestriction('beAttacked')) u.esc = 1; u.val = bruto(u, this.T); return u;
  }
  enMano(l, j, c) { const f = this.ficha(c); return { u: c.uuid, f, n: this.costo(j, c), p: this.vale(l, f, 0) }; }
  /* sabe: las cartas de la propia mano que ya se conocían. Las que se robaron probando una jugada valen lo que vale una carta cualquiera */
  lado(p, l, sabe) {
    const j = p.jugador(l), lid = j.getAllDeckLeaders()[0], base = j.base, mano = [], fl = lid && this.ficha(lid); let ocultas = 0; if (sabe) for (const c of j.hand) if (sabe.has(c.uuid)) mano.push(this.enMano(l, j, c)); else ocultas++;
    const un = []; for (const c of j.getArenaUnits()) { const u = this.unidad(c); u.p = this.vale(l, u.f, 1); un.push(u); } const desp = !!lid?.deployed;
    return { hp: Math.max(0, base.remainingHp), max: base.getHp(), rec: j.resources.length, lis: j.readyResourceCount, cred: j.creditTokenCount, fza: j.hasTheForce ? 1 : 0, mano, ocultas, n: j.hand.length, mazo: j.drawDeck.length, desc: j.discard.length, un, fl, desp, usado: desp || !!lid?.deployEpicActionLimit?.isAtMax(j), lag: !desp && !!lid?.exhausted };
  }
  mesa(p, yo, sabe) {
    const g = p.g, el = otro(yo), fin = g.isEnded, act = g.actionPhaseActivePlayer?.id, ini = g.initiativePlayer?.id;
    return { yo, m: g.roundNumber, fin, gana: fin ? p.gana : '', turno: act === yo ? 1 : 0, ini: ini === yo ? 1 : 0, tomada: g.isInitiativeClaimed ? (ini === yo ? 1 : -1) : 0, paso: g.prevActionPhasePlayerPassed ? 1 : 0, a: this.lado(p, yo, sabe), b: this.lado(p, el, null) };
  }
}
/* la mano siguiente: todo se endereza, entra un recurso y arranca quien tiene la iniciativa. Las dos cartas ya se robaron */
export function reagrupada(s) { for (const x of [s.a, s.b]) { for (const u of x.un) { u.ex = false; u.esc = 0; } if (x.n) { x.rec++; x.baja = 1; } x.lis = x.rec; x.lag = false; } s.m++; s.turno = s.ini; s.tomada = 0; s.paso = 0; return s; }

/* la mano ya terminó. Se cuenta sin las dos cartas nuevas y sin enderezar, igual que una mano a medio jugar: si no, pasar parecería mejor que atacar solo por mirar una mano más lejos */
export function cerrada(s) { s.cerro = 1; s.tomada = 0; s.paso = 0; for (const x of [s.a, s.b]) { x.n = Math.max(0, x.n - 2); x.lis = 0; } s.a.ocultas = Math.max(0, s.a.ocultas - 2); return s; }

/* pasar deja que el otro cierre la mano ahí mismo, y se quede con la iniciativa si todavía está libre: lo que iba a atacar después ya no ataca. pasa: quién pasó, 1 si fue quien mira */
const siCierra = (s, pasa) => ({ ...s, cerro: 1, tomada: 0, paso: 0, ini: s.tomada ? s.ini : 1 - pasa, a: { ...s.a, lis: 0 }, b: { ...s.b, lis: 0 } });

/* ---------- cómo seguiría la pelea si nadie jugara más cartas ---------- */
const copiaU = u => ({ pw: u.pw, hp: u.hp, ex: u.ex, es: u.es, sh: u.sh, sen: u.sen, sab: u.sab, ow: u.ow, raid: u.raid, rest: u.rest, grit: u.grit, esc: u.esc, vent: u.vent, v: u.val + (u.p > 0 ? u.p * 1.5 : 0) });
function mejorAtaque(yo, el) {
  let mejor = null, max = 0.05; const cen = [false, false]; for (const u of el.un) if (u.sen && !u.esc) cen[+u.es] = true; const cerca = el.hp < 12 ? 1 + (12 - el.hp) * 0.12 : 1;
  for (const a of yo.un) {
    if (a.ex) continue; const p = a.pw + a.raid; if (p <= 0) continue; const libre = !cen[+a.es] || a.sab, cura = Math.min(a.rest, yo.max - yo.hp) * 0.4;
    if (libre) { const s = p >= el.hp ? 1e6 : p * 0.5 * cerca + cura; if (s > max) { max = s; mejor = [a, null]; } }
    for (const d of el.un) {
      if (d.es !== a.es || d.esc || !libre && !d.sen) continue; const sh = d.sh && !a.sab, mata = !sh && p >= d.hp, rec = a.sh ? 0 : d.pw, muere = rec >= a.hp; let s = cura; if (mata) { s += d.v + 0.4; if (a.ow) { const e = p - d.hp; if (e >= el.hp) s = 1e6; s += e * 0.5 * cerca; } } else s += sh ? 0.8 : d.v * 0.55 * p / d.hp; if (muere) s -= a.v; else if (a.sh && d.pw) s -= 0.8; else s -= a.v * 0.45 * rec / a.hp; if (s > max) { max = s; mejor = [a, d]; }
    }
  }
  return mejor;
}
function pegar(yo, el, [a, d]) {
  a.ex = true; const p = a.pw + a.raid; if (a.rest) yo.hp = Math.min(yo.max, yo.hp + a.rest); if (!d) { el.hp -= p; return; }
  if (a.sab) d.sh = 0; const r = d.pw; if (d.sh) d.sh--; else { d.hp -= p; if (d.grit) d.pw += p; if (d.hp <= 0 && a.ow) el.hp += d.hp; } if (a.sh) a.sh = r ? a.sh - 1 : a.sh; else { a.hp -= r; if (a.grit) a.pw += r; }
  if (a.vent) { a.pw -= a.vent; a.vent = 0; } if (d.hp <= 0) el.un.splice(el.un.indexOf(d), 1); if (a.hp <= 0) yo.un.splice(yo.un.indexOf(a), 1);
}
const suma = l => { let t = 0; for (const u of l) t += u.v; return t; };
export function pelea(s, manos = 2) {
  const x = [{ hp: s.a.hp, max: s.a.max, un: s.a.un.map(copiaU) }, { hp: s.b.hp, max: s.b.max, un: s.b.un.map(copiaU) }], r = []; let t = s.turno ? 0 : 1; const fuera = s.cerro ? [true, true] : [s.tomada > 0, s.tomada < 0];
  for (let k = 0; k < manos; k++) {
    let quietos = 0; for (let i = 0; i < 60 && quietos < 2; i++) { const m = fuera[t] ? null : mejorAtaque(x[t], x[1 - t]); if (m) { pegar(x[t], x[1 - t], m); quietos = 0; if (x[1 - t].hp <= 0) break; } else quietos++; t = 1 - t; }
    r.push([Math.max(0, x[0].hp), Math.max(0, x[1].hp), suma(x[0].un), suma(x[1].un)]); if (x[0].hp <= 0 || x[1].hp <= 0) { while (r.length < manos) r.push(r.at(-1)); break; }
    for (const y of x) for (const u of y.un) { u.ex = false; u.esc = 0; } fuera[0] = fuera[1] = false; t = s.ini ? 0 : 1;
  }
  return r;
}

/* ---------- quién va ganando ---------- */
/* lo más que se puede gastar con esos costos sin pasarse del tope */
const alcanza = (costos, tope) => { let b = 1; for (const c of costos) if (c <= tope) b |= b << c; b &= (2 << tope) - 1; return 31 - Math.clz32(b); };
/* la mesa sin contar de quién es el turno: para darse cuenta de que una jugada no cambió nada */
const huella = x => [x.hp, x.rec, x.lis, x.cred, x.fza, x.n, x.mazo, x.desc, x.desp, x.usado, x.lag, x.un.map(u => [u.f.i, u.pw, u.hp, u.ex, u.es, u.sen, u.sab, u.ow, u.grit, u.raid, u.rest, u.sh, u.vent, u.exp, u.cosas, u.cap, u.esc])];
const quieta = s => JSON.stringify([s.m, s.ini, s.tomada, huella(s.a), huella(s.b)]);
/* los pesos propios de cada carta: en la mano y en la mesa */
export function pesoCartas(s, prom = 0) {
  let t = 0; const m = s.a.mano.map(c => c.p); for (let i = 0; i < s.a.ocultas; i++) m.push(prom); if (s.a.baja && m.length) m.splice(m.indexOf(Math.min(...m)), 1); for (const x of m) t += x; for (const u of s.a.un) t += u.p; for (const u of s.b.un) t -= u.p; return t;
}
/* lo que el agente del mazo sabe y no se ve en la mesa: sus combos y si conviene apurar */
/* las piezas de un combo que ya están en juego. Una mejora cuenta si la lleva puesta una unidad de ese combo */
const puestas = (un, c) => c.l.filter(n => un.some(u => u.f.i === n || u.lleva?.includes(n) && (!c.mej.includes(n) || !c.un.length || c.un.includes(u.f.i))));
const junta = (x, f) => {
  const mano = new Set((x.mano || []).map(c => c.f.i)); let t = 0;
  for (const c of f) { const a = puestas(x.un, c).length, b = c.l.filter(n => mano.has(n)).length, n = c.l.length; t += c.f * (a === n ? 0.55 : a && a + b >= n ? 0.4 : a ? 0.12 * a / n : b === n ? 0.22 : 0); }
  return t;
};
function saberes(s, S) {
  if (!S) return 0; const y = S[s.yo], e = S[otro(s.yo)]; let t = 0; if (y) { if (y.combos.length) t += junta(s.a, y.combos); if (y.estilo) t += y.estilo * 0.03 * (s.b.max - s.b.hp); } if (e?.combos.length) t -= junta({ un: s.b.un }, e.combos); return t;
}
/* la cuenta de la mesa: las bases y las unidades como quedarían si las dos partes siguieran peleando, más la mano, los recursos, el líder y la iniciativa */
export function aMano(s, r = pelea(s, 2), T = CUENTA) {
  const v = x => Math.sqrt(Math.max(0, x)), lado = x => T.mano * Math.min(x.n, 7) + T.mano2 * Math.min(x.n, 2) + T.rec * Math.min(x.rec, 9) + (x.desp ? T.lid : x.usado ? -T.muerto : 0) + x.fza * T.fza + x.cred * T.cred;
  let t = (T.ya || 0) * (v(s.a.hp) - v(s.b.hp)) + T.hp1 * (v(r[0][0]) - v(r[0][1])) + T.hp2 * (v(r[1][0]) - v(r[1][1])) + T.v1 * (r[0][2] - r[0][3]) + T.v2 * (r[1][2] - r[1][3]) + lado(s.a) - lado(s.b) + (s.ini ? T.ini : -T.ini); if (r[1][1] <= 0 && r[1][0] > 0) t += T.gano2; if (r[1][0] <= 0) t -= T.gano2; if (r[0][1] <= 0 && r[0][0] > 0) t += T.gano1; if (r[0][0] <= 0) t -= T.gano1;
  if (!s.cerro && s.tomada <= 0) t += T.uso * alcanza(s.a.mano.map(c => c.n), Math.min(s.a.lis + s.a.cred, 14)); if (!s.cerro && s.tomada >= 0 && s.b.n) t -= T.lis * Math.min(s.b.lis, 10); return t * 0.55;
}
/* la chance de ganar, de 0 a 1 */
export function valor(s, P, prom = 0, S = null) {
  if (s.fin) return s.gana === s.yo ? 1 : s.gana ? 0 : 0.5; return 1 / (1 + Math.exp(-aMano(s, undefined, P.T) - (S ? pesoCartas(s, prom) : 0) - saberes(s, S)));
}

/* la chance que se le cuenta a una persona. A quien mueve, la mesa siempre le parece mejor de lo que es: cuando la cuenta de arriba da 75, después gana la mitad de las veces.
   Cuánto creerle salió de mirar cómo terminaron 172 partidas de la IA contra sí misma. Lo que ya terminó no se toca */
export const creible = v => v == null || v <= 0 || v >= 1 ? v : 1 / (1 + Math.exp(-0.33 * (Math.log(v / (1 - v)) - 1.1)));

/* mueve una chance de ganar un poco para arriba o para abajo */
const mueve = (v, d) => { if (!d || v <= 0 || v >= 1) return v; return 1 / (1 + Math.exp(-Math.log(v / (1 - v)) - d)); };
/* ---------- lo que sabe el agente de cada mazo ---------- */
/* Junta tres cosas: lo que ese mazo aprendió jugando acá (practica), la hoja que escribe su agente y sus combos. Con eso la IA juega como juega ese mazo, y no como uno cualquiera.
   hoja: { inicial: [cartas que se buscan al empezar], curva: { mano: [qué bajar] }, guardar: [no gastarlas de recurso], recurso: [las primeras en ir de recurso], desde: { carta: mano }, clave: { carta: -2 a 3 }, estilo: -2 (aguantar) a 2 (apurar), contra: { mazo: { matar: [cartas del rival], guardar: [cartas propias], recurso: [cartas propias], estilo } }, combos: [{ n, cartas, que }] } */
export function compilar(motor, { hoja, combos, practica, base } = {}, rival = '') {
  const S = { cartas: new Map(), combos: [], elige: new Map(), estilo: 0, inicial: new Map(), curva: new Map(), desde: new Map(), matar: [] }, h = hoja || {}, li = x => Array.isArray(x) ? x : [], pares = x => x && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x) : [], nom = c => /^[A-Z0-9]+:\d+$/.test(c) ? motor.G.cardMap.get(motor.idDe(c))?.internalName : c, tipo = n => motor.por.get(n)?.types || [], num = (x, a, b) => Math.max(a, Math.min(b, +x || 0));
  const suma = (c, a, b) => { const k = nom(c); if (!k) return; const x = S.cartas.get(k) || [0, 0]; S.cartas.set(k, [x[0] + a, x[1] + b]); };
  for (const d of [base, practica?.d]) for (const [c, x] of pares(d)) suma(c, num(x[0], -1, 1), num(x[1], -1, 1));
  for (const [c, n] of pares(h.clave)) suma(c, 0.08 * num(n, -2, 3), 0.15 * num(n, -2, 3)); for (const c of li(h.guardar)) suma(c, 0.3, 0); for (const c of li(h.recurso)) suma(c, -0.25, 0);
  for (const c of li(h.inicial)) if (nom(c)) S.inicial.set(nom(c), 0.35); for (const [m, l] of pares(h.curva)) for (const c of li(l)) { const k = nom(c); if (k) S.curva.set(k, (S.curva.get(k) || new Set()).add(+m)); } for (const [c, m] of pares(h.desde)) if (nom(c)) S.desde.set(nom(c), num(m, 1, 12));
  const x = h.contra?.[rival] || {}; S.estilo = num(num(h.estilo, -2, 2) + num(x.estilo, -2, 2), -3, 3); S.matar = li(x.matar).map(nom).filter(Boolean);
  for (const c of li(x.guardar)) suma(c, li(h.recurso).includes(c) ? 0.55 : 0.3, 0); for (const c of li(x.recurso)) suma(c, li(h.guardar).includes(c) ? -0.55 : -0.25, 0);
  const ya = new Set(); for (const c of [...li(combos), ...li(h.combos)]) { const l = [...new Set(li(c.cartas).map(nom).filter(Boolean))].sort(); if (l.length < 2 || ya.has(String(l))) continue; ya.add(String(l)); S.combos.push({ l, f: num(c.fuerza || 2, 1, 3) / 2, mej: l.filter(n => tipo(n).includes('upgrade')), un: l.filter(n => tipo(n).includes('unit')) }); }
  for (const [k, v] of pares(h.elige)) { const de = motor.por.get(nom(k))?.title, van = li(typeof v === 'string' ? [v] : v).map(nom).filter(Boolean); if (de && van.length) S.elige.set(de, new Set([...S.elige.get(de) || [], ...van])); } return S;
}
/* los dos lados, como los ve quien va a pensar por uno de ellos */
export function saberDe(motor, l, datos, hojas = {}) { const S = { a: compilar(motor, hojas.a, datos.b.id), b: compilar(motor, hojas.b, datos.a.id) }; for (const k of S[l].matar) { const x = S[otro(l)].cartas.get(k) || [0, 0]; S[otro(l)].cartas.set(k, [x[0], x[1] + 0.35]); } return S; }

/* ---------- la cabeza ---------- */
const igual = (a, b) => a[0] === b[0] && (a[0] === 'b' || a[0] === 'p' ? a[2] === b[2] : a[0] === 'r' ? true : String(a.slice(1)) === String(b.slice(1)));
/* si una respuesta ya pensada sigue sirviendo para lo que se pregunta ahora, cómo se dice acá */
const cabe = (q, a) => { const r = q.reparto, t = a.reduce((s, x) => s + x[1], 0); return (a.length ? t === r.amount || r.canDistributeLess && t < r.amount : r.canChooseNoTargets) && (!r.maxTargets || a.length <= r.maxTargets) && a.every(x => q.ops.some(o => o.k[1] === x[0])); };
const vale = (q, k) => q.tipo === 'reparto' ? k[0] === 'r' && cabe(q, k[1]) ? k : null : k[0] === 't' ? q.lista?.includes(k[1]) ? k : null : k[0] === 'b' && q.tipo === 'recurso' ? q.ops.find(o => o.fin)?.k : q.ops.find(o => igual(o.k, k) || k[0] === 'c' && o.uu?.includes(k[1]))?.k;
/* cuatro maneras razonables de repartir daño o fichas: matar lo más caro que alcance, juntar todo en uno, o a la base */
function repartos(q, dame, y) {
  const r = q.reparto, ob = q.ops.map(o => ({ u: o.k[1], c: dame(o.k[1]) })).filter(x => x.c).map(x => ({ u: x.u, base: x.c.isBase?.(), mio: x.c.controller?.id === y, hp: x.c.remainingHp ?? 1, v: x.c.isBase?.() ? 0 : x.c.getPower() + x.c.remainingHp })), malo = /damage/i.test(r.type || '') && !/heal/i.test(r.type || ''), n = r.amount, tope = o => r.isIndirectDamage ? Math.min(n, o.hp) : n, l = [], pone = m => { const a = [...m].filter(x => x[1] > 0); if (a.length && (!r.maxTargets || a.length <= r.maxTargets)) { const t = a.reduce((s, x) => s + x[1], 0); if (t === n || r.canDistributeLess && t < n) { const k = JSON.stringify(a.sort()); if (!l.some(z => z.k === k)) l.push({ k, a }); } } };
  const orden = f => { const m = new Map(); let q = n; for (const o of ob.slice().sort(f)) { if (q <= 0) break; const x = Math.min(q, o.base ? tope(o) : Math.min(o.hp, tope(o))); m.set(o.u, x); q -= x; } if (q > 0 && !r.canDistributeLess) for (const o of ob) { if (q <= 0) break; const e = tope(o) - (m.get(o.u) || 0), x = Math.min(q, e); if (x > 0) { m.set(o.u, (m.get(o.u) || 0) + x); q -= x; } } pone(m); }, enemigo = o => o.mio === !malo ? 0 : 1;
  orden((a, b) => enemigo(a) - enemigo(b) || (a.base ? 1 : 0) - (b.base ? 1 : 0) || b.v / b.hp - a.v / a.hp); orden((a, b) => enemigo(a) - enemigo(b) || a.hp - b.hp); orden((a, b) => (b.base ? 1 : 0) - (a.base ? 1 : 0) || enemigo(a) - enemigo(b)); orden((a, b) => enemigo(a) - enemigo(b) || b.v - a.v);
  for (const o of ob.filter(o => !enemigo(o)).sort((a, b) => b.v - a.v).slice(0, 5)) if (tope(o) >= n) pone(new Map([[o.u, n]])); if (r.canChooseNoTargets) l.push({ k: 'nada', a: [] }); return l.slice(0, 9).map(x => ['r', x.a]);
}
export class Cabeza {
  constructor(p, pesos = {}, semilla = 1, saber = null) { Object.assign(this, { p, P: pesos, S: saber, lec: new Lector(p.motor, pesos, saber || {}), base: null, pref: [], s: semilla >>> 0 || 1, nodos: 0, prom: 0 }); }
  /* la cabeza tiene su propia copia de la mesa, que recibe las mismas decisiones que la de verdad */
  static async abrir(motor, datos, pesos, dec = [], semilla, saber) { const c = new Cabeza(await Partida.abrir(motor, datos), pesos, semilla, saber); c.seguir(dec); return c; }
  azar() { let t = this.s = this.s + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  get enAccion() { const g = this.p.g; return !g.isEnded && g.currentActionWindow != null && g.getCurrentOpenPrompt() === g.currentActionWindow; }
  seguir(dec) { this.p.g.tomar(); try { for (const x of dec.slice(this.p.dec.length)) this.una(x); } finally { this.p.g.dejar(); } }
  una(x) { if (this.enAccion) { this.base = this.p.g.marcar(); this.base.previo = null; this.pref = []; } this.p.aplicar(x[0], x[1]); this.p.dec.push(x); this.pref.push(x); }
  /* cómo está una mesa, en una línea */
  vista(p) { const s = this.lec.mesa(p, 'a', null); for (const x of [s.a, s.b]) x.un.sort((a, b) => a.u < b.u ? -1 : 1); return quieta(s) + JSON.stringify([s.turno, s.paso, s.a.un.map(u => u.u), s.b.un.map(u => u.u), ...LADOS.map(l => [p.jugador(l).hand.map(c => c.uuid).sort(), p.pregunta(l)?.tipo])]); }
  /* la copia tiene que estar siempre igual que la mesa de verdad. Si algo la corrió, se arma otra con las mismas decisiones: así la IA nunca piensa sobre una mesa que no existe */
  async alDia(mesa) {
    try { this.seguir(mesa.dec); if (this.vista(this.p) === this.vista(mesa)) return this; } catch { /* si no pudo seguirla, también se arma otra */ }
    const c = await Cabeza.abrir(mesa.motor, { semilla: mesa.semilla, ...mesa.mazos }, this.P, mesa.dec, this.s, this.S); c.arreglos = (this.arreglos || 0) + 1; return c;
  }
  pregunta(l) { this.p.g.currentActionWindow?.mostrar(); return this.p.pregunta(l); }
  carta(u) { return this.p.g.findAnyCardInAnyList(u); }
  /* lo que vale en promedio una carta de las que quedan en el propio mazo */
  promedio(l) { const d = this.p.jugador(l).drawDeck; this.prom = d.length ? d.reduce((s, c) => s + this.lec.vale(l, this.lec.ficha(c), 0), 0) / d.length : 0; }

  /* ---- probar ---- */
  /* lo que no se puede saber se cambia por algo igual de posible */
  esconder(l) {
    const p = this.p, yo = p.jugador(l), el = p.jugador(otro(l)), mano = [...el.hand], bolsa = mano.concat(el.drawDeck), n = mano.length; for (let i = 0; i < n; i++) { const j = i + Math.floor(this.azar() * (bolsa.length - i)); [bolsa[i], bolsa[j]] = [bolsa[j], bolsa[i]]; }
    const van = new Set(bolsa.slice(0, n)); for (const c of mano) if (!van.has(c)) c.moveTo('deckTop'); for (const c of van) if (c.zoneName !== 'hand') c.moveTo('hand'); el.shuffleDeck(); yo.shuffleDeck(); p.g.resolveGameState(true);
  }
  /* algo sensato, sin pensarlo mucho: para lo que elige el otro en el medio de una jugada y para el primer intento propio */
  rapida(y, q) {
    const van = q.de && this.S?.[y]?.elige.get(q.de);
    if (q.tipo === 'reparto') return repartos(q, u => this.carta(u), y)[0] || ['r', []]; if (q.tipo === 'nombre') return ['t', this.nombre(y, q)]; if (q.tipo === 'numero') return q.ops.at(-1).k; let m = null, v = -1e9;
    for (const o of q.ops) {
      let x = 0.5; if (o.atras) x = -99; else if (o.fin) x = 0; else if (o.k[0] === 'b' || o.k[0] === 'p') x = /no haría nada/.test(o.t) ? -1 : 1; else if (o.k[0] === 'c') { const c = this.carta(o.k[1]), mio = (c?.controller || c?.owner)?.id === y; if (c?.isBase?.()) x = mio ? -3 : 2; else if (c?.isUnit?.() && /Arena/.test(c.zoneName || '')) x = (mio ? -1 : 1) * (c.getPower() + c.remainingHp) / 3; else if (c) x = 0.4 - this.lec.ficha(c).costo * 0.05; 
        /* lo que dice la hoja: cuando esta carta pregunta, elegir aquella. En la mesa, solo unidades que aguanten */
        if (van && mio && van.has(this.lec.ficha(c).i) && (!/Arena/.test(c.zoneName || '') || c.isUnit?.() && c.remainingHp > 2)) x += 5; }
      if (x > v) { v = x; m = o; }
    } return m.k;
  }
  /* nombrar una carta: la más cara de la lista del rival que todavía no se vio. Si piden un rasgo, el que más pesa entre sus unidades */
  nombre(y, q) { const r = this.p.jugador(otro(y)), v = new Map(); for (const c of [...r.drawDeck, ...r.hand]) v.set(c.title, (v.get(c.title) || 0) + 1 + this.lec.ficha(c).costo * 0.4 + Math.max(0, this.lec.ficha(c).pMano)); for (const c of r.getArenaUnits()) for (const x of this.p.dato(c).traits || []) { const n = q.lista.find(z => z.toLowerCase() === x); if (n) v.set(n, (v.get(n) || 0) + 1 + c.getPower()); } return [...v].filter(x => q.lista.includes(x[0])).sort((a, b) => b[1] - a[1])[0]?.[0] || q.lista[0]; }
  opciones(q, y) { if (q.tipo === 'reparto') { const l = repartos(q, u => this.carta(u), y); return l.length ? l : [['r', []]]; } if (q.tipo === 'nombre') return [['t', this.nombre(y, q)]]; if (q.tipo === 'numero' && q.ops.length > 4) return [q.ops.at(-1).k, q.ops[0].k, q.ops[q.ops.length >> 1].k]; const l = q.ops.filter(o => !o.atras).map(o => o.k); return l.length ? l : q.ops.map(o => o.k); }
  /* cuánto vale para l la mesa como quedó */
  hoja(l, sabe, mano) { const s = this.lec.mesa(this.p, l, sabe); this.nodos++; if (!s.fin && (s.m !== mano || !this.enAccion)) cerrada(s); s.v = valor(s, this.P, this.prom, this.S); return s; }
  /* y juega: aplica sus respuestas una tras otra y sigue hasta la próxima acción. Donde no había nada decidido toma lo primero que parece bien, y anota las otras opciones. Al final dice cuánto vale para l */
  bajar(y, ks, l, sabe) {
    const p = this.p, hechas = [], puntos = [null], mano = p.mano; let i = 1, nuevas = null; p.aplicar(y, ks[0]); hechas.push([y, ks[0], '']); if (ks[0][0] === 'm') nuevas = [ks[0].at(-1)];
    for (let n = 0; n < 90 && !p.termino && !this.enAccion; n++) {
      const z = LADOS.find(x => p.pregunta(x)); if (!z) break; const a = p.obligada(z); if (a) { p.aplicar(z, a); hechas.push([z, a, '', 1]); continue; } const q = p.pregunta(z); if (q.tipo === 'recurso') break; let k = null;
      if (z === y) { const op = this.opciones(q, y); k = ks[i] && vale(q, ks[i]) || this.rapida(y, q); puntos.push({ op, k }); i++; if (y === l && (k[0] === 'c' || k[0] === 'm' || k[0] === 'x')) (nuevas ||= []).push(k.at(-1)); } else k = this.rapida(z, q); p.aplicar(z, k); hechas.push([z, k, '']);
    }
    const s = this.hoja(l, nuevas ? new Set([...sabe, ...nuevas]) : sabe, mano); const sigue = !s.fin && this.enAccion && p.mano === mano ? p.g.actionPhaseActivePlayer.id : '';
    if (sigue && ks[0][2] === 'Pass') { const c = valor(siCierra(s, +(y === l)), this.P, this.prom, this.S); s.v = y === l ? Math.min(s.v, c) : Math.max(s.v, c); } return { v: s.v, fin: s.fin, q: sigue && ks[0][0] === 'c' ? quieta(s) : '', sigue, hechas, puntos, ks: puntos.map((x, j) => j ? x.k : ks[0]) };
  }
  /* la mejor forma de hacer una jugada: prueba las otras opciones de cada elección, de a una. vuelve: cómo volver al punto de partida */
  mejor(y, k0, l, sabe, vuelve, tope) {
    const prueba = ks => { try { return this.bajar(y, ks, l, sabe); } catch (e) { this.fallo = e; this.fallos = (this.fallos || 0) + 1; return null; } finally { vuelve(); this.p.roto = null; } }, signo = y === l ? 1 : -1; let b = prueba([k0]), usa = 0; if (!b) return null;
    for (let i = 1; i < b.puntos.length && usa < tope; i++) { const pto = b.puntos[i], antes = b.ks.slice(0, i); if (pto.op.length < 2) continue; for (const k of pto.op.slice(0, 14)) { if (String(k) === String(pto.k)) continue; if (usa++ >= tope) break; const r = prueba([...antes, k]); if (r && r.v * signo > b.v * signo) b = r; } } return b;
  }
  /* todas las jugadas de una acción, cada una en su mejor versión. Las que no cambian nada no se cuentan (podría repetirlas para siempre): para eso está pasar */
  jugadas(y, l, sabe, vuelve, tope, filtro) { const r = [], ya = quieta(this.lec.mesa(this.p, l, sabe)); for (const o of this.pregunta(y).ops) { if (filtro && !filtro(o)) continue; const x = this.mejor(y, o.k, l, sabe, vuelve, tope); if (x && (o.k[0] !== 'c' || x.q !== ya)) { x.t = o.t; r.push(x); } } const s = y === l ? 1 : -1; return r.sort((a, b) => (b.v - a.v) * s); }
  /* con lo que está a la vista, el rival puede atacar, usar su líder o su base, pasar o tomar la iniciativa. Su mano no se mira */
  aLaVista = o => o.k[0] !== 'c' || /Arena|base/i.test(this.carta(o.k[1])?.zoneName || '');
  contesta(l, sabe, tope) { const y = otro(l), g = this.p.g, m = g.marcar(); try { return this.jugadas(y, l, sabe, () => g.volver(m), tope, this.aLaVista)[0]; } finally { g.volver(m); g.soltar(m); } }

  /* juega lo que queda de la mano a las apuradas: cada lado hace lo que en ese momento parece mejor, y el rival solo con lo que tiene a la vista. Devuelve cuánto vale la mesa cuando la mano termina */
  hastaElFin(l, sabe, mano, tope, hasta, conMano) {
    const p = this.p, g = p.g; let v = null; for (let n = 0; n < 30 && !p.termino && this.enAccion && p.mano === mano; n++) { if (hasta && performance.now() > hasta) break; const y = g.actionPhaseActivePlayer.id, m = g.marcar(); let z; try { z = this.jugadas(y, l, sabe, () => g.volver(m), tope, y === l || conMano ? null : this.aLaVista)[0]; } finally { g.volver(m); g.soltar(m); } if (!z) break; if (!n && y !== l) this.primera = z; for (const [a, k] of z.hechas) p.aplicar(a, k); v = z.v; }
    return p.termino ? (p.gana === l ? 1 : p.gana ? 0 : 0.5) : v ?? this.hoja(l, sabe, mano).v;
  }

  /* lo que el agente del mazo recomienda para esta mano: qué bajar ahora y qué guardarse para más adelante */
  conPlan(l, r) {
    const S = this.S?.[l], m = this.p.mano; if (!S || !S.curva.size && !S.desde.size && !S.combos.length) return r; const un = S.combos.length ? this.p.jugador(l).getArenaUnits().map(c => this.lec.unidad(c)) : [];
    for (const x of r) {
      const k = x.ks[0], c = k[0] === 'c' && this.carta(k[1]); if (!c || c.zoneName !== 'hand') continue; const i = this.lec.ficha(c).i; let d = 0; if (S.curva.get(i)?.has(m)) d += 0.22; if (S.desde.get(i) > m) d -= 0.45; if (d) x.v = mueve(x.v, d);
      /* con esta carta queda completo un combo: se mira a fondo aunque a primera vista parezca poco */
      x.arma = S.combos.some(c => { if (!c.l.includes(i)) return false; const y = puestas(un, c); return !y.includes(i) && y.length === c.l.length - 1; });
    } return r.sort((a, b) => b.v - a.v);
  }
  inicio(l, mano) { const S = this.S?.[l]; if (!S?.inicial.size) return 0; let t = 0; for (const i of new Set(mano.map(c => c.f.i))) t += S.inicial.get(i) || 0; return t; }

  /* repite una jugada ya pensada, y lo que contestaría el rival, para que el motor escriba qué pasó en cada una */
  relata(x, vuelve) { const p = this.p, g = p.g, M = g.gameChat.messages, m0 = M.length, hace = z => { const m = M.length; for (const [y, k] of z.hechas) p.aplicar(y, k); z.msg = M.slice(m); }; g.contando = true; try { hace(x); if (x.resp) hace(x.resp); } catch { p.roto = null; } finally { g.contando = false; M.length = m0; vuelve(); } }

  /* ---- decidir ---- */
  /* qué hacer con lo que hay que elegir ahora. hondo: mira también qué contestaría el rival; ancho: a cuántas jugadas; ms: el tiempo que tiene */
  pensar(l, op) { const g = this.p.g; g.tomar(); try { return this.decidir(l, op); } finally { g.dejar(); } }
  decidir(l, op = {}) { const q = this.pregunta(l); if (!q) return null; if (q.tipo === 'accion') return this.accion(l, op); if (q.tipo === 'recurso') return this.recursos(l, q, op.azar); if (q.tipo === 'mulligan') return this.mulligan(l, q, op.azar); if (q.tipo === 'initiative') return { l, tipo: q.tipo, dec: [[l, (q.ops.find(o => /Yourself|You/.test(o.k[2])) || q.ops[0]).k, '']] }; return this.suelta(l, q); }
  accion(l, { hondo = 0, tope = 26, ancho = 5, mezcla = 0.6, ms = 0, azar = 0, cuenta = false, muestras = 1, conMano = false } = {}) {
    const p = this.p, g = p.g, fuera = g.marcar(), sabe = new Set(p.jugador(l).hand.map(c => c.uuid)), hasta = ms ? performance.now() + ms : 0; this.nodos = 0; let m = null;
    try {
      this.esconder(l); this.promedio(l); m = g.marcar(); const vuelve = () => g.volver(m), r = this.conPlan(l, this.jugadas(l, l, sabe, vuelve, tope));
      if (hondo > 1 && r.length > 1 && !(r[0].fin && r[0].v === 1)) {
        const van = r.filter((x, i) => i < ancho || x.arma), mano = p.mano; let baja = 0, n = 0; for (const x of van) { x.v0 = x.v; x.vs = []; }
        /* cada muestra le inventa al rival otra mano posible */
        for (let k = 0; k < muestras; k++) {
          if (k) { if (hasta && performance.now() > hasta) break; g.volver(m); g.soltar(m); g.volver(fuera); this.esconder(l); m = g.marcar(); }
          for (const x of van) { if (!x.sigue || hasta && (k || x !== van[0] && x !== van[1]) && performance.now() > hasta) continue; const m2 = g.marcar(); try { for (const [y, z] of x.hechas) p.aplicar(y, z); this.primera = null; x.vs.push(this.hastaElFin(l, sabe, mano, 3, hasta && hasta + ms / 2, conMano)); if (!conMano && this.primera) x.resp ||= this.primera; } catch (e) { this.fallo = e; this.fallos = (this.fallos || 0) + 1; p.roto = null; } finally { g.volver(m2); g.soltar(m2); } }
        }
        const todas = Math.max(...van.map(x => x.vs.length)); for (const x of van) if (x.vs.length && x.vs.length === todas) { x.fondo = x.vs.reduce((a, b) => a + b, 0) / x.vs.length; x.v = x.v0 * (1 - mezcla) + x.fondo * mezcla; baja += x.v0 - x.v; n++; }
        if (n) for (const x of r) if (x.fondo == null && !x.fin) x.v -= Math.max(0, baja / n); r.sort((a, b) => b.v - a.v);
      } else if (hondo && r.length > 1 && !(r[0].fin && r[0].v === 1)) {
        const van = r.slice(0, ancho); let baja = 0, n = 0; for (const x of van) { x.v0 = x.v; if (x.sigue !== otro(l) || hasta && performance.now() > hasta) continue; for (const [y, k] of x.hechas) p.aplicar(y, k); const z = this.contesta(l, sabe, 5); vuelve(); if (z) { x.resp = z; x.v = x.v0 * (1 - mezcla) + z.v * mezcla; baja += x.v0 - x.v; n++; } }
        if (n) for (const x of r) if (!x.resp && !x.fin) x.v -= Math.max(0, baja / n); r.sort((a, b) => b.v - a.v);
      }
      /* para aprender hace falta probar también lo que no parece lo mejor */
      let e = r[0]; if (azar && r.length > 1) { const z = x => { const v = Math.min(0.995, Math.max(0.005, x)); return Math.log(v / (1 - v)); }, w = r.map(x => Math.exp((z(x.v) - z(r[0].v)) / azar)); let t = this.azar() * w.reduce((a, b) => a + b, 0); e = r[Math.max(0, w.findIndex(x => (t -= x) <= 0))]; }
      if (cuenta) for (const x of r) this.relata(x, vuelve); return { l, tipo: 'accion', v: r[0]?.v ?? 0.5, dec: e?.hechas || null, r };
    } finally { if (m) { g.volver(m); g.soltar(m); } g.volver(fuera); g.soltar(fuera); }
  }
  /* una elección que aparece en el medio de una jugada: se vuelve al principio de la acción y se prueba cada opción desde ahí */
  suelta(l, q) {
    const op = this.opciones(q, l); if (op.length < 2 || !this.base) return { l, tipo: q.tipo, dec: [[l, op[0], '']] }; const p = this.p, sabe = new Set(p.jugador(l).hand.map(c => c.uuid)), vuelve = () => { p.g.volver(this.base); for (const x of this.pref) p.aplicar(x[0], x[1]); }; this.promedio(l); this.nodos = 0; vuelve(); let b = null; const r = [];
    for (const k of op.slice(0, 16)) { const x = this.mejor(l, k, l, sabe, vuelve, 8); if (x) { r.push(x); if (!b || x.v > b.v) b = x; } } return { l, tipo: q.tipo, v: b?.v, dec: b?.hechas || [[l, this.rapida(l, q), '']], r };
  }
  /* la mesa como quedaría al arrancar la mano que viene, para elegir recursos sin mover nada */
  porVenir(l) { const p = this.p, s = this.lec.mesa(p, l, new Set(p.jugador(l).hand.map(c => c.uuid))); if (s.m === 0) { s.m = 1; s.turno = s.ini; for (const x of [s.a, s.b]) { x.rec = x.lis = 2; } s.b.n = Math.min(s.b.n, 4); return [s, 2]; } reagrupada(s); s.a.baja = 0; return [s, 1]; }
  recursos(l, q, azar = 0) {
    this.promedio(l); const [s, n] = this.porVenir(l), cartas = this.p.jugador(l).hand.filter(c => q.ops.some(o => (o.uu || []).includes(c.uuid))), todas = this.p.jugador(l).hand.map(c => this.lec.enMano(l, this.p.jugador(l), c)), van = this.dejar(s, todas, Math.min(n, cartas.length), n === 1); if (azar && todas.length && this.azar() < 0.14) { const z = todas.slice().sort(() => this.azar() - 0.5); van.u = n === 1 && this.azar() < 0.35 ? [] : z.slice(0, n).map(c => c.u); }
    return { l, tipo: 'recurso', v: van.v, dec: [...van.u.map(u => [l, ['c', u], '']), [l, ['b', 0, 'Confirm Resources'], '']] };
  }
  /* qué cartas conviene dejar como recurso: las que menos se extrañan */
  dejar(s, todas, n, puedeNada) {
    const prueba = saca => { const x = { ...s, a: { ...s.a, mano: todas.filter(c => !saca.includes(c)), ocultas: 0, n: todas.length - saca.length, ...(n === 1 ? saca.length ? {} : { rec: s.a.rec - 1, lis: s.a.lis - 1 } : {}) } }; return valor(x, this.P, this.prom, this.S); }; let b = null; const mira = saca => { const v = prueba(saca); if (!b || v > b.v) b = { v, u: saca.map(c => c.u) }; };
    if (n === 2) for (let i = 0; i < todas.length; i++) for (let j = i + 1; j < todas.length; j++) mira([todas[i], todas[j]]); else { for (const c of todas) mira([c]); if (puedeNada || !todas.length) mira([]); } return b;
  }
  mulligan(l, q, azar = 0) {
    this.promedio(l); const j = this.p.jugador(l), hace = c => this.lec.enMano(l, j, c), mano = j.hand.map(hace), bolsa = mano.concat(j.drawDeck.map(hace)), [s] = this.porVenir(l), vale = m => mueve(this.dejar(s, m, 2).v, this.inicio(l, m)), v = vale(mano); let t = 0; const N = 30; for (let k = 0; k < N; k++) { for (let i = 0; i < 6; i++) { const z = i + Math.floor(this.azar() * (bolsa.length - i)); [bolsa[i], bolsa[z]] = [bolsa[z], bolsa[i]]; } t += vale(bolsa.slice(0, 6)); }
    const cambia = v < t / N !== (azar > 0 && this.azar() < 0.15), o = q.ops.find(o => cambia ? /^Mulligan/.test(o.k[2]) : /^Keep/.test(o.k[2])) || q.ops[0]; return { l, tipo: 'mulligan', v: cambia ? t / N : v, cambia, dec: [[l, o.k, '']] };
  }
}
/* lleva a la mesa de verdad lo que decidió la cabeza. Si en el medio aparece algo que no se podía saber, corta ahí y se vuelve a pensar. Después hay que poner al día las cabezas */
export function mover(mesa, cabeza, l, op, mira) {
  const r = cabeza.pensar(l, op) || {}, pone = (k, por = '') => { const x = [l, k, por]; mira?.(mesa, x); mesa.aplicar(l, k); mesa.dec.push(x); mesa.solas(mira); }; let n = 0;
  for (const [y, k, , sola] of r.dec || []) { if (sola || y !== l) continue; const q = mesa.pregunta(l); if (!q || n && q.tipo === 'accion') break; const z = vale(q, k); if (!z) break; pone(z, n ? '' : r.por); n++; }
  if (!n) { const q = mesa.pregunta(l); pone(q.tipo === 'accion' ? q.ops.find(o => o.k[2] === 'Pass')?.k || q.ops[0].k : cabeza.rapida(l, q)); r.emergencia = true; } return r;
}

/* ---------- lo que deja una partida ---------- */
/* Después de jugar, cada mazo corrige un poco cuánto vale cada una de sus cartas: es la misma cuenta con la que aprendió antes, con una sola partida más. Por eso cada partida mueve poco, y muchas mueven bastante.
   filas: [quién mira, la mesa como la veía, qué chance se daba]. Devuelve { a: { carta: [mano, mesa] }, b: … } */
export function repasar(filas, gana, P, S, paso = 0.006, tope = 0.02) {
  const D = { a: {}, b: {} }, n = filas.length; if (!n || !gana) return D; const suma = (l, i, j, d) => { const x = D[l][i] ||= [0, 0]; x[j] += d; };
  for (const [y, s, v] of filas) { const mal = (gana === y ? 1 : 0) - creible(v), d = paso * mal * Math.min(1, 40 / n); for (const c of s.a.mano) suma(y, c.f.i, 0, d); for (const u of s.a.un) if (!u.f.tok) suma(y, u.f.i, 1, d); for (const u of s.b.un) if (!u.f.tok) suma(otro(y), u.f.i, 1, -d); }
  /* si todas las cartas de un mazo suben o bajan juntas, eso habla del cruce y no de las cartas. Se saca ese promedio, y queda cuáles rindieron más o menos que las demás */
  for (const l of LADOS) for (const j of [0, 1]) { const x = Object.values(D[l]).filter(x => x[j]), m = x.reduce((s, x) => s + x[j], 0) / (x.length || 1); for (const y of x) y[j] -= m; }
  for (const l of LADOS) for (const [i, x] of Object.entries(D[l])) { x[0] = Math.max(-tope, Math.min(tope, x[0])); x[1] = Math.max(-tope, Math.min(tope, x[1])); if (Math.abs(x[0]) < 0.001 && Math.abs(x[1]) < 0.001) delete D[l][i]; else D[l][i] = x.map(z => Math.round(z * 1e4) / 1e4); } return D;
}
/* lo aprendido se guarda con el código de cada carta, que es como la nombra todo el Holocrón */
export const conCodigo = (p, x) => Object.fromEntries(LADOS.map(l => [l, Object.fromEntries(Object.entries(x[l]).map(([n, v]) => [p.codInterno(n), v]).filter(([c]) => c))]));
/* a lo que sabe cada mazo le suma lo que ya aprendió antes de salir de fábrica */
export const conBase = (P, hojas, datos) => Object.fromEntries(LADOS.map(l => [l, { ...hojas?.[l], base: P.mazos?.[datos[l].id] }]));

/* ---------- una partida entera entre dos IA ---------- */
/* op: cuánto piensa cada una. sigue: para poder frenarla. respira: para no trabar el hilo donde corre */
export async function jugarSola(motor, P, datos, hojas, { op = {}, semilla = 7, sigue = () => true, respira } = {}) {
  const S = conBase(P, hojas, datos), p = await Partida.abrir(motor, datos), cab = {}, filas = []; for (const l of LADOS) cab[l] = await Cabeza.abrir(motor, datos, P, p.dec, semilla * 31 + (l === 'a' ? 1 : 2), saberDe(motor, l, datos, S));
  for (let k = 0; k < 1500 && !p.termino && sigue(); k++) {
    const l = LADOS.find(x => p.pregunta(x)); if (!l) break; cab[l] = await cab[l].alDia(p); const mira = p.pregunta(l).tipo === 'accion' && cab[l].lec.mesa(p, l, new Set(p.jugador(l).hand.map(x => x.uuid)));
    const r = mover(p, cab[l], l, op.a ? op[l] : op); if (mira && r.v > 0 && r.v < 1) filas.push([l, mira, r.v]); if (respira && k % 6 === 5) await respira();
  }
  if (!p.termino) return null; return { semilla: datos.semilla, gana: p.gana, manos: p.mano, aprendio: conCodigo(p, repasar(filas, p.gana, P, S)), dec: p.dec };
}
/* una partida de una serie, ya resumida: el resultado, lo que hizo cada carta, el relato y lo que aprendió cada mazo. `i` es su número dentro de la serie: con la misma semilla sale siempre igual */
export const SERIE = { hondo: 2, tope: 8, ancho: 3 };
export async function deSerie(motor, P, datos, hojas, i, { sigue, respira } = {}) {
  const d = { ...datos, semilla: `${datos.semilla}-${i}` }, r = await jugarSola(motor, P, d, hojas, { op: SERIE, semilla: 7 + i, sigue, respira }); return r && { i, ...r, ...digerir(await repetir(motor, d, r.dec)) };
}
