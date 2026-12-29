/* El que juega en el Dojo, en un hilo aparte para que la pantalla no se trabe. Tiene la partida de verdad, y para cada lado que maneja la IA, una cabeza con su propia copia de la mesa.
   Le llegan pedidos { id, que, … } y contesta { id, … }. Mientras juega, va mandando { que: 'paso', … } con cada jugada. */
import { abrirMotor, Partida, Cronista, LADOS, otro, repetir, enNumeros, enFrase, boton, FIN } from './arbitro.mjs';
import { creible, Cabeza, mover, saberDe, repasar, conCodigo, conBase, deSerie, examen, jugadas, suyas, ocultas } from './ia.mjs';

let motor = null, P = {}, J = null, turno = 0;
const espera = ms => new Promise(r => setTimeout(r, ms));
/* lo que tarda una persona en mirar una jugada y leer qué pasó, en milisegundos: es el ritmo de x1 */
const lectura = p => p.tipo === 'pasa' ? 2500 : p.tipo === 'recurso' || p.tipo === 'inicio' ? 4800 : Math.min(12000, Math.max(4000, 2200 + 55 * [p.t, ...(p.r || [])].join('. ').length)), conRitmo = p => ({ ...p, ms: lectura(p) });
/* cuánto piensa cada nivel: qué tan hondo mira, a cuántas jugadas y cuánto tiempo tiene. Se probaron tres formas de pensar más, y entre todas ganaron 99 de 196 partidas contra el normal: por eso no hay uno más alto */
const NIVEL = { rapida: { hondo: 0, tope: 10, ms: 1200 }, normal: { hondo: 2, tope: 14, ancho: 5, ms: 4000 } };

const PEDIDOS = {
  /* el motor, los datos de las cartas y lo que la IA aprendió */
  async cargar({ base, motor: m, cartas, pesos }) {
    if (motor) return { falta: [] }; const de = u => new URL(u, base).href, trae = async (u, nombre) => { const r = await fetch(de(u)); if (!r.ok) throw Error(`No pude bajar ${nombre} (${r.status}).`); return r.json(); };
    postMessage({ que: 'carga', p: 0.1 }); const [M, C, W] = await Promise.all([import(de(m)).then(x => { postMessage({ que: 'carga', p: 0.7 }); return x; }), trae(cartas, 'los datos de las cartas'), trae(pesos, 'lo que aprendió la IA').catch(() => ({}))]); motor = abrirMotor(M, C); P = W; postMessage({ que: 'carga', p: 1 }); return { v: C.v };
  },
  /* qué cartas de un mazo todavía no están en el motor, y cuáles no hacen lo que dicen */
  revisar({ mazo }) { const f = motor.falta(mazo); return { falta: f, sin: f.length ? [] : [...String(mazo.m).split(',')].map(x => x.trim().split(' ').at(-1)).filter(c => motor.sinHacer.has(motor.idDe(c))) }; },
  async abrir({ datos, dec = [], juega, hojas, nivel = 'normal', filas = [], repaso = [] }) {
    const yo = ++turno, S = conBase(P, hojas, datos), cron = new Cronista(datos), acciones = [], p = await Partida.abrir(motor, datos, dec, (p, x) => { if (x && juega[x[0]] === 'vos' && p.pregunta(x[0])?.tipo === 'accion') acciones.push(p.dec.length); cron.antes(p, x); }), cab = {}; p.personas = LADOS.filter(l => juega[l] === 'vos');
    for (const l of LADOS) cab[l] = await Cabeza.abrir(motor, datos, P, p.dec, l === 'a' ? 101 : 202, saberDe(motor, l, datos, S)); if (yo !== turno) return { viejo: true };
    J = { yo, datos, p, cron, cab, juega, nivel: NIVEL[nivel] ? nivel : 'normal', hojas, S, filas, repaso, acciones, pausa: false }; cron.alDia(p); mostrada(cron.pasos); return estado();
  },
  /* lo que eligió la persona: una respuesta del motor */
  async elegir({ l, k }) { const q = J.p.pregunta(l); if (!q) return estado(); anotar(l, q); await uno(l, k); comparar(); J.leer = 1800; J.desde = performance.now(); return estado(); },
  /* juega la IA hasta que le toque a una persona, se termine o la frenen. ritmo: cuántas veces más rápido que una persona; con 0 no espera.
     Mientras se lee una jugada ya piensa la que sigue. Si la frenan, la deja pensada para cuando vuelva */
  async seguir({ ritmo = 0, uno: solo = false }) {
    const yo = J.yo; Object.assign(J, { pausa: false, ritmo }); let n = 0;
    while (J && J.yo === yo && !J.pausa && !J.p.termino) {
      comparar(); const l = LADOS.find(x => J.juega[x] === 'ia' && J.p.pregunta(x)); if (!l) break; const antes = J.cron.pasos.length, n0 = J.p.dec.length, c = J.cab[l]; let r;
      if (J.pensada?.n !== n0 || J.pensada.l !== l) { J.pensada = { n: n0, l }; try { J.pensada.r = c.pensar(l, NIVEL[J.nivel]); } catch { J.pensada.mal = true; } } const { r: idea, mal } = J.pensada; if (!solo && !await leida(yo)) break;
      try { if (mal) throw Error('No pudo pensar esa jugada.'); r = mover(J.p, { pensar: () => idea, rapida: (...x) => c.rapida(...x) }, l, null, J.cron.antes); await juntas(); } catch { r = await otraCosa(l, n0); if (turno !== yo) return { viejo: true }; } fila(l, r);
      J.cron.alDia(J.p); if (J.cron.pasos.length > antes || J.p.termino) { postMessage({ que: 'paso', yo, v: r.v, l, ...estado(antes) }); mostrada(J.cron.pasos.slice(antes)); n++; if (solo) break; } await espera(0);
    }
    return J && J.yo === yo ? { n, ...estado() } : { viejo: true };
  },
  pausar() { if (J) J.pausa = true; return {}; },
  ritmo({ v }) { if (J && v > 0) J.ritmo = v; return {}; },
  /* qué haría la IA en tu lugar, viendo solo lo que ves vos */
  consejo({ l, ms = 1500 }) { return aconseja(l, ms); },
  /* vuelve al principio de tu última acción */
  async volver() {
    const { datos, juega, hojas, nivel, filas, repaso, acciones, p } = J, k = acciones.at(-1); if (k == null) return { nada: true };
    return PEDIDOS.abrir({ datos, dec: p.dec.slice(0, k), juega, hojas, nivel, filas: filas.filter(x => x[3] <= k), repaso: repaso.filter(x => x.n < k) });
  },
  nivel({ nivel }) { if (NIVEL[nivel]) J.nivel = nivel; return {}; },
  /* la partida entera, para guardarla: pasos con la mesa, números y lo que aprendió cada mazo */
  async cierre() { const { p, cron, filas, repaso } = J; cron.cierra(p); comparar(); const r = { cartas: cron.cartas, pasos: cron.pasos.map(conRitmo) }; return { fin: { gana: p.gana, manos: p.mano, bases: LADOS.map(l => Math.max(0, p.jugador(l).base.remainingHp)) }, ...r, numeros: enNumeros(r), aprendio: conCodigo(p, repasar(filas, p.gana, P, J.S)), repaso: repaso.sort((a, b) => b.baja - a.baja).slice(0, 8), dec: p.dec }; },
  /* muchas partidas rápidas entre dos mazos, para saber quién gana más. Manda cada resultado apenas lo tiene */
  async simular({ datos, hojas, n = 10, desde = 0 }) {
    const yo = ++turno; J = null; let hechas = 0;
    for (let i = desde; i < desde + n && yo === turno; i++) {
      let r = null; try { r = await deSerie(motor, P, datos, hojas, i, { sigue: () => yo === turno, respira: () => espera(0) }); } catch { /* una partida que el motor no pudo terminar no corta la serie */ }
      if (yo !== turno) break; hechas++; postMessage({ que: 'simulada', yo, i, ...(r || { gana: '' }) });
    }
    return { hechas };
  },
  frenar() { turno++; return {}; },
  /* qué se hizo en una decisión y qué más se podía hacer. Sin datos ni dec, es la partida que se está jugando */
  jugadas({ datos = J.datos, dec = J.p.dec, ...x }) { return jugadas(motor, P, { ...x, datos, dec }); },
  /* lecciones: vuelve a cada mesa y mira qué haría la IA con la hoja de hoy. Va contando cada una apenas la tiene */
  async examen({ lista }) { const r = {}; for (const { id, hojas, ...x } of lista) { try { r[id] = await examen(motor, P, x, hojas); } catch (e) { r[id] = { mal: String(e?.message || e).split('\n')[0].slice(0, 200) }; } postMessage({ que: 'examen', id, r: r[id] }); await espera(0); } return { r }; },
  /* una partida guardada, para mirarla paso a paso */
  async repetir({ datos, dec }) { const r = await repetir(motor, datos, dec); return { cartas: r.cartas, pasos: r.pasos.map(conRitmo), fin: r.fin, numeros: enNumeros(r) }; }
};

/* ---------- por dentro ---------- */
/* desde cuándo está a la vista la última jugada, y cuánto lleva leerla */
function mostrada(l) { J.desde = performance.now(); J.leer = l.reduce((s, p) => s + lectura(p), 0); }
/* espera a que se termine de leer. Devuelve si hay que seguir */
async function leida(yo) { await espera(0); while (J?.yo === yo && !J.pausa && J.ritmo) { const f = J.desde + J.leer / J.ritmo - performance.now(); if (f <= 0) break; await espera(Math.min(f, 60)); } return J?.yo === yo && !J.pausa; }
/* las dos cabezas siguen a la mesa de verdad */
async function juntas() { const { p, cab } = J; for (const l of LADOS) cab[l] = await cab[l].alDia(p); }
async function uno(l, k) {
  const { p, cron } = J, x = [l, k, '', ...(p.pregunta(l)?.ops.length === 1 ? [1] : [])]; if (J.juega[l] === 'vos' && p.pregunta(l)?.tipo === 'accion') J.acciones.push(p.dec.length); cron.antes(p, x); p.aplicar(l, k); p.dec.push(x); const q = p.pregunta(l); if (!q?.varias || !q.ya?.length) p.solas(cron.antes); cron.alDia(p); await juntas();
}
/* con unas pocas combinaciones de cartas el motor se traba. La mesa se arma como estaba antes de esa jugada, y la IA hace otra cosa */
async function otraCosa(l, n) {
  const { yo, datos, juega, hojas, nivel, filas, repaso, p } = J, arma = async () => { await PEDIDOS.abrir({ datos, dec: p.dec.slice(0, n), juega, hojas, nivel, filas: filas.filter(x => x[3] <= n), repaso }); J.yo = turno = yo; };
  await arma(); const q = J.p.pregunta(l), ks = q.tipo === 'accion' ? q.ops.filter(o => o.k[2] === 'Pass').map(o => o.k) : q.varias ? [null] : [J.cab[l].rapida(l, q), ...q.ops.map(o => o.k)];
  for (const k of ks) try { if (k) await uno(l, k); else { mover(J.p, J.cab[l], l, NIVEL.rapida, J.cron.antes); await juntas(); } return {}; } catch { await arma(); }
  throw Error('El motor no pudo seguir con esta partida.');
}
/* mientras la persona piensa, la IA ya va mirando esa jugada: el consejo sale al instante y el repaso del final no la hace esperar */
let reloj = 0;
function rumia() { clearTimeout(reloj); const j = J, n = j?.p.dec.length, l = j && LADOS.find(x => j.juega[x] === 'vos' && j.p.pregunta(x)?.tipo === 'accion'); if (l) reloj = setTimeout(() => { if (J === j && j.p.dec.length === n && j.idea?.n !== n) aconseja(l, 1200); }, 350); }
/* la mesa para la pantalla. Quien juega ve solo lo suyo; si juegan dos IA, se ven las dos manos */
function estado(desde = J.vistos || 0) {
  const { p, juega, cron } = J, vos = LADOS.filter(l => juega[l] === 'vos'), ver = vos.length === 1 ? p.ver(vos[0]) : p.foto(), q = vos.length === 1 ? p.pregunta(vos[0]) : null, pasos = cron.pasos.slice(desde).map(({ m, q, t, c, r, tipo, k }) => ({ m, q, t, c: c?.map(i => cron.cartas[i]), r, tipo, k })); J.vistos = cron.pasos.length; rumia();
  return { yo: J.yo, ver, q: q && { ...q, reparto: q.reparto && { n: q.reparto.amount, max: q.reparto.maxTargets || 0, menos: !!q.reparto.canDistributeLess, nada: !!q.reparto.canChooseNoTargets, indirecto: !!q.reparto.isIndirectDamage, que: q.reparto.type } }, toca: p.termino ? '' : p.toca()[0] || '', fin: p.termino ? { gana: p.gana, manos: p.mano } : null, pasos, dec: p.dec.length, datos: { semilla: J.datos.semilla }, guardado: p.dec, ...(J.marcas?.length ? { marcas: J.marcas.splice(0) } : {}) };
}
/* guarda cómo veía la mesa quien acaba de actuar, para aprender al final */
function fila(l, r) { if (r.tipo === 'accion' && r.v > 0 && r.v < 1) { const c = J.cab[l]; J.filas.push([l, c.lec.mesa(J.p, l, new Set(J.p.jugador(l).hand.map(x => x.uuid))), r.v, J.p.dec.length]); } }
function aconseja(l, ms = 1500) {
  const q = J.p.pregunta(l); if (!q) return { l: [] }; const r = J.cab[l].pensar(l, { hondo: 2, tope: 14, ancho: 4, ms, cuenta: true }); if (!r) return { l: [] }; J.idea = { n: J.p.dec.length, l, r, t: q.tipo };
  const m = J.p.mano, tapa = tapadas(l, q); return { tipo: q.tipo, v: creible(r.v, m), l: (r.r || []).slice(0, 4).map(x => ({ o: x.t || '', t: (q.tipo === 'accion' ? contada(l, x, tapa) : '') || decir(l, x.hechas, q, tapa) || x.t, v: creible(x.v, m), que: q.tipo === 'accion' ? J.cab[l].enClaro(l, suyas(l, x.hechas)) : null, pide: x.pide?.por || '', resp: x.resp ? enFrase(x.resp.msg || [], J.datos, otro(l), tapa) : '' })), hace: r.dec ? HACE[q.tipo]?.(r, decir(l, r.dec, q, tapa)) || (decir(l, r.dec, q, tapa) && `Yo elegiría ${decir(l, r.dec, q, tapa)}.`) : '' };
}
const NADA = 'no repartir nada', HACE = { reparto: (r, t) => !t ? '' : t === NADA ? 'Yo no repartiría nada.' : `Yo repartiría ${t}.`, mulligan: r => r.cambia ? 'Yo cambiaría la mano entera.' : 'Yo me quedaría con esta mano.', initiative: r => r.cede ? 'Yo se la daría al rival: es lo que anotó tu agente para este cruce.' : 'Yo arrancaría con la iniciativa.', recurso: (r, t) => t ? `Yo pondría de recurso: ${t}.` : 'Yo no pondría ningún recurso en esta mano.' };
const contada = (l, x, tapa) => enFrase(x.msg || [], J.datos, l, tapa) || x.t || '';
/* las cartas que esa persona no ve cuando elige: su mazo, y la mano y el mazo del rival. Las que la pregunta le muestra sí las ve */
const tapadas = (l, q) => ocultas(J.p, l, q);
/* las elecciones de una jugada, en palabras */
function decir(l, dec, q, tapa) { const n = u => { const c = !tapa?.has(u) && J.p.g.findAnyCardInAnyList(u); return c ? c.isBase?.() ? c.controller?.id === l ? 'tu base' : 'la base' : c.title : ''; }; return dec.filter(x => x[0] === l && !x[3]).map(([, k]) => k[0] === 'c' || k[0] === 'm' ? n(k.at(-1)) : k[0] === 'r' ? k[1].map(([u, x]) => `${x} a ${n(u)}`).join(' y ') || NADA : k[0] === 't' || k[0] === 'n' ? String(k[1]) : q?.ops.find(o => String(o.k) === String(k) && !o.fin)?.t || '').filter(Boolean).join(', '); }
/* lo que se eligió adentro de una jugada, de a uno. Los botones van como se leen en la pantalla. El «Listo» que cierra una lista de cartas no cuenta */
const partes = (l, dec, tapa) => { const d = dec.slice(1).filter(x => x[0] === l && !x[3]).map(x => x[1]); return d.map((k, i) => { if (k[0] !== 'b' && k[0] !== 'p') { const t = decir(l, [[l, k]], null, tapa); return t && [k[0] === 'r' && t !== NADA ? 'repartiendo' : 'eligiendo', t]; } if (/^Cancel|anyway$/.test(k[2]) || k[2] === 'Done' && 'cmx'.includes(d[i - 1]?.[0] || '-')) return null; return k[2] === 'Trigger' ? ['', 'usando su efecto'] : FIN.test(k[2]) ? ['', k[2] === 'Pass' ? 'sin usar su efecto' : 'sin elegir nada'] : ['eligiendo', `«${boton(k[2])}»`]; }).filter(Boolean); };
/* para el repaso del final. Acá se guarda qué haría la IA en ese momento. Lo que hizo la persona se sabe entero recién cuando contestó todo lo que la carta le preguntó */
function anotar(l, q) {
  if (q.tipo !== 'accion') return; J.anota = null; let i = J.idea; if (!i || i.n !== J.p.dec.length || i.l !== l) { aconseja(l, 500); i = J.idea; } if (i?.n !== J.p.dec.length) return; const r = i.r, sabe = new Set(J.p.jugador(l).hand.map(x => x.uuid)); if (r.v > 0 && r.v < 1) J.filas.push([l, J.cab[l].lec.mesa(J.p, l, sabe), r.v, J.p.dec.length]); J.anota = { l, n: J.p.dec.length, m: J.p.mano, r, sabe, tapa: tapadas(l, q), dicho: J.p.g.gameChat.messages.length };
}
/* y acá se compara: si hizo una de las jugadas que miró la IA, ya se sabe cuánto valía. Si eligió otra cosa en el camino, como otro blanco, se mira cómo quedó la mesa */
function comparar() {
  const a = J?.anota, p = J?.p; if (!a || LADOS.some(l => ![undefined, 'accion', 'recurso'].includes(p.pregunta(l)?.tipo))) return; J.anota = null; const { l, n, m, r, sabe, tapa, dicho } = a, y = r.r?.[0]; if (!y) return;
  const real = p.dec.slice(n), x = r.r.find(x => x.hechas.length === real.length && x.hechas.every(([z, k], i) => z === real[i][0] && String(k) === String(real[i][1]))); if (x === y) return;
  /* si lo único distinto son las cartas que salieron del mazo, no hay nada para marcar: eso fue suerte */
  const mejor0 = contada(l, y, tapa); if (enFrase(p.g.gameChat.messages.slice(dicho), J.datos, l, tapa) === mejor0 && String(partes(l, real, tapa)) === String(partes(l, y.hechas, tapa))) return;
  const de = creible(r.v, m), baja = de - creible(x ? x.v : J.cab[l].comoQuedo(l, sabe, m), m); if (!(baja > 0.015)) return; let hizo = J.cron.pasos.find(x => x.k === n && x.q === l)?.t || (x ? contada(l, x, tapa) : ''), mejor = mejor0;
  /* misma jugada con otras elecciones: se nombra lo que eligió distinto, desde la primera diferencia */
  if (hizo === mejor) {
    const a = partes(l, real), b = partes(l, y.hechas, tapa); while (a.length && b.length && String(a[0]) === String(b[0])) { a.shift(); b.shift(); }
    const con = (t, e) => [t, ...e.map(([v, x], i) => v && e[i - 1]?.[0] !== v ? `${v} ${x}` : x)].join(', '); hizo = con(hizo, a); mejor = con(mejor, b);
  }
  if (hizo && hizo !== mejor) { const z = { n, m, hizo, mejor, baja: Math.round(baja * 100), de: Math.round(de * 100) }; J.repaso.push(z); (J.marcas ||= []).push(z); }
}

/* los pedidos van de a uno, salvo los que frenan */
let fila_ = Promise.resolve();
globalThis.onmessage = ({ data: { id, que, ...x } }) => { const hace = async () => { try { postMessage({ id, ...await PEDIDOS[que](x) }); } catch (e) { postMessage({ id, error: String(e?.message || e).split('\n')[0].slice(0, 300) }); } }; if (['pausar', 'frenar', 'ritmo'].includes(que)) hace(); else fila_ = fila_.then(hace); };
