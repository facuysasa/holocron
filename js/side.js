/* El side: qué cartas cambiar entre una partida y la siguiente contra el mismo rival.
   Manda lo que escribió el agente de ese mazo: en el cruce, si es tuyo, o en su hoja. Si todavía no escribió nada, se miran las dos listas: qué lleva de más el rival y qué cartas sirven contra eso. */

/* ---------- lo que hay que saber de las cartas ---------- */
/* qué unidades son del espacio y qué cartas hacen créditos. Datos de la lista oficial, 28 de diciembre de 2026 */
const EN_ESPACIO = "ASH:37,38,41,43,46,51,52,57,63,65,71,78,81,83,95,99,102,109,113,117,122,124,125,128,130,141,144,146,149,153,157,159,167,171,172,174,177,191,194,196,197,201,203,204,207,215,221,222,223,241,245,253,254;HMW:40,47,53,63,66,69,79,86,91,92,111,120,125,132,137,139,140,143,153,154,158,165,178,186,189,203,204,209,227,231,232,233,244,246,247,249,251,256,270;IBH:6,12,22,58,75,78,79;IC27:15,19,28,29,34,36,43,51,59,63,68,73,75,80,84,92,100,104,110,116,122,130,138,141,149,152,156,158,160,164,169,172,178,181,191,192;JTL:37,38,39,40,41,50,51,52,53,54,59,61,62,63,64,67,70,71,81,82,85,87,89,90,96,101,102,104,105,110,112,114,115,116,118,137,138,140,143,147,149,151,152,153,154,157,158,160,162,165,166,169,182,183,184,185,186,190,191,198,199,200,202,204,212,217,221,222,223,225,226,237,239,240,242,243,247,249,250,251,252,256,257,258;LAW:33,62,68,69,76,83,99,100,101,109,110,114,115,119,122,135,140,144,147,148,155,161,164,175,178,183,184,189,195,211,215,222,224,230,241,252,253,259,263;LOF:34,47,60,69,71,88,89,98,99,106,109,110,119,120,121,131,134,135,144,147,158,166,169,192,197,198,213,228,233,244,251,253;SEC:27,32,37,47,49,50,56,60,62,83,88,89,99,109,115,116,117,119,122,138,141,142,152,153,161,166,171,174,185,189,190,204,207,212,215,217,219,240,254,260;SHD:35,36,44,60,63,64,65,82,92,101,102,111,116,118,122,135,137,151,152,164,165,166,187,189,191,195,204,212,215,237,242,246,256,259;SOR:31,40,44,50,52,60,86,89,90,99,102,110,132,134,141,144,147,163,178,180,184,185,191,193,195,206,208,209,212,231,241;TS26:18,24,27,36,41,42,66;TWI:36,38,39,48,60,63,79,82,95,98,107,111,112,132,136,142,148,151,160,162,179,181,191,209,213,215,228,234,246,253", HACE_CREDITOS = "LAW:2,6,7,8,13,15,18,19,53,71,80,92,116,121,134,140,141,155,161,169,170,215,225,232,235,236,238,244,247,248,252,258,262";
/* contra qué rinde cada una: n, naves y vehículos; e, unidades del espacio; m, mejoras; c, créditos; v, eventos; y, listas que dependen de una carta; p, unidades chicas; g, unidades grandes; t, unidades de tierra; b, llenar la mesa; s, ir rápido; r, pegarle a la base; k, Sentinel; h, la mano llena; l, partidas largas */
const SIRVE_CONTRA = "n|ASH:104;HMW:37,95;JTL:44,78,107,128,193,206,213,230,231,235;LAW:102;LOF:64;SEC:192,244,246;SHD:142;SOR:249;TS26:33,46;TWI:116,191,227\ne|ASH:71,194,221,238;HMW:50;IBH:16;IC27:95,193;JTL:40,55,62,112,127,176,228,259,261;LAW:68,76,183,195;LOF:71,144;SEC:78,144;SHD:230;SOR:132;TWI:38\nm|ASH:42,67,156,165,232;HMW:222,236,249,270;IC27:132,135;JTL:175;LAW:78,195,224;LOF:147;SEC:163,200;SHD:44,77,147,153,166,262;SOR:155,199\nc|LAW:40,106,191,221\nv|ASH:104;HMW:119,240;JTL:207;LOF:142;SEC:131;SHD:182;SOR:139;TS26:47,60,61,71,83\ny|LAW:243;SEC:46,186,260;SOR:62\np|ASH:82,92,98,142,163,183,229,232,233;HMW:45,62,86,110,125,154,156,186,222,249,257;IBH:11,104;IC27:25,28,39,46,86,136,158,159,182;JTL:40,55,89,140,170,172,191,223,233;LAW:75,89,93,124,132,187,201,246;LOF:39,77,79,141,167,185;SEC:34,39,144,155,156,169,178,180,200,236,253,263;SHD:39,49,77,82,147,158,160;SOR:38,58,122,137,178,218;TS26:19,79;TWI:36,76,150,164,173,199,213,215\ng|HMW:78,81;IBH:52;IC27:30;JTL:41,43;LAW:33,41,54,103,127,133,168,170;LOF:37,38,79,91,189,264;SEC:38,53,77,127,131,193,195,247,256;SHD:50,78,79,92,124,232;SOR:77,224;TS26:61;TWI:77,128\nt|ASH:35,78,123,160,176,179,208,230,259;HMW:46,230,251;IBH:11,18;IC27:19,82,95,118,151,182,193;JTL:125,160;LAW:39,45,51,57,64,68,137,155,163,173,179,184,198,201,213,214,216;LOF:134,158,171,176,207,259;SEC:89,125,142,185,241,263;SHD:80,87,139,150,154,170,172,177,201,230,250,254;SOR:88,133,136,137,146,158,204,212;TS26:48;TWI:67,150,154,164,165,166,167,173,177,195,217,256\nb|ASH:112,151,183;HMW:54;IBH:52;IC27:124,148,163,182;LAW:44,96,178,179,201;LOF:177;SEC:144;SHD:170;SOR:43,137,173;TWI:150,164,173,177\ns|ASH:28,29,31,48,49,51,52,57,59,63,65,66,73,76,77,78,79,83,91,95,96,97,99,102,106,109,112,117,120,122,126,127,198,219,239,243,252,256,257,258;HMW:36,39,41,48,56,66,69,73,74,75,76,83,84,88,89,92,96,106,107,120,132,137,142,145,210,221,226,246,251,259,260,262,267,269,272;IBH:3,15,58,70,79;IC27:13,15,18,21,23,24,26,29,32,36,37,41,43,46,47,50,53,63,65,75,79,80,82,83,84,90,105,143,162,170,177,181,192;JTL:38,40,45,47,53,58,64,68,71,72,77,97,104,107,110,114,130,184,224,229,252,258;LAW:36,47,49,50,60,70,88,89,90,92,97,100,104,105,108,109,112,114,118,120,121,153,237,251,254,263;LOF:34,39,44,45,48,53,57,67,69,85,88,96,101,102,107,110,113,116,121,196,242,247,252,253;SEC:27,31,32,36,41,43,45,47,48,49,55,57,60,66,68,79,86,90,94,98,102,103,116,117,120,231,248,255,259,262;SHD:29,31,34,35,41,43,44,49,52,62,63,65,66,80,84,89,95,98,99,103,112,165,237,238,247,250,252,259;SOR:34,35,37,44,45,47,48,49,51,52,56,57,58,63,65,76,82,86,90,97,98,99,102,109,119,196,211,243;TS26:14,16,17,18,19,20,21,22,24,26,30,34,37,40,41,44,50;TWI:33,35,37,39,43,46,51,54,61,62,65,71,74,92,98,109,113,118,129,195,232,245,247,250\nr|HMW:78;SEC:77;SHD:88,106;TS26:75\nk|ASH:2,8,13,30,34,141,158,172,173,192,193,222,255,256;HMW:17,43,157,176,198,222,225,234,245;IC27:7,98,103,119,123,128,132,133,152,155,160,176;JTL:15,77,166;LAW:17,46,49,64,70,193,196,202,218,222,230,231,233,234,250;LOF:11,147,152,166,191,199,215;SEC:18,174,202,208,250;SHD:16,134,147,151,162,165,190,218,230;SOR:13,133,143,158,160,168,194,197,205;TS26:28,74,83;TWI:130,143,148,161,165,182,198,216,228,243,249\nh|ASH:148,220,250;HMW:154,205,232;IBH:82;IC27:168;JTL:201;LAW:193;LOF:159,226;SEC:223,230,233,239;SHD:153,202,244;SOR:200,201,203;TS26:26;TWI:148,223\nl|ASH:33,35,37,38,52,53,65,83,101,102,113,133,148,149,161,178,179,197,226,245;HMW:42,43,49,69,80,93,94,124,125,146,159,187,188,189,204,233,234,251;IBH:79;IC27:25,27,28,29,41,42,43,66,67,68,82,83,84,108,109,110,122,123,149,164,165;JTL:41,80,90,92,104,105,131,143,154,204,226,252;LAW:33,36,47,54,66,80,84,101,109,110,124,140,149,162,163,164,185,199,216,263;LOF:38,39,72,73,89,100,101,106,121,150,169,170,200,237,260,264;SEC:37,50,51,68,88,89,90,103,121,122,141,142,143,145,155,193,209,225;SHD:36,37,50,90,91,92,109,122,132,172,192,220,242,250;SOR:38,40,51,52,87,88,89,90,102,104,118,119,135,149,185,187,198,235;TS26:36;TWI:39,50,66,67,78,86,87,98,117,118,138,151,166,167,178,187,198,217,233,234,235,246,247";
let _side = null; memoria.alTocar(t => { if (t === 'cartas') _side = null; });
const deSide = () => {
  if (_side) return _side; const lee = (t, f) => t.split(';').forEach(x => { const [s, l] = x.split(':'); if (l) l.split(',').forEach(n => f(`${s}:${n}`)); }), contra = new Map(), esp = new Set(), cre = new Set();
  lee(EN_ESPACIO, c => esp.add(c)); lee(HACE_CREDITOS, c => cre.add(c)); for (const x of SIRVE_CONTRA.split('\n')) lee(x.slice(2), c => contra.set(c, (contra.get(c) || '') + x[0])); return _side = { esp, cre, contra };
};

/* ---------- mover cartas entre el mazo y el side ---------- */
/* la base puede cambiar cuántas cartas lleva el mazo como mínimo; el side nunca pasa de diez */
const MAX_SIDE = 10, minimoDe = b => 50 + ({ 'JTL:25': -5, 'JTL:24': 10 }[uno(b)] || 0);
const enTexto = P => [...P].filter(([, n]) => n > 0).map(([c, n]) => `${n} ${c}`).join(',');
const conNumero = l => lista_(l).filter(y => Array.isArray(y) && carta(y[1])).map(([n, c]) => [entre(1, nro(n, 1), 9), uno(c)]);
/* qué cambió entre dos versiones del mismo mazo */
const entraYSale = (antes, ahora) => { const A = pila(antes.m), B_ = pila(ahora.m), d = (x, y) => [...x].map(([c, n]) => [n - (y.get(c) || 0), c]).filter(([n]) => n > 0); return { entra: d(B_, A), sale: d(A, B_) }; };
/* pasa un plan a la lista de hoy: solo lo que de verdad está en el side y en el mazo, y sin quedar debajo del mínimo */
function aplicarSide(z, { entra = [], sale = [] }) {
  const M = pila(z.m), S = pila(z.s), min = Math.min(minimoDe(z.b), cuantas([...M].map(([c, n]) => [n, c]))), mover = (de, a, c, n) => { const k = Math.min(n, de.get(c) || 0); if (k > 0) { de.set(c, de.get(c) - k); a.set(c, (a.get(c) || 0) + k); } return Math.max(0, k); };
  let hay = [...M.values()].reduce((s, n) => s + n, 0); for (const [n, c] of entra) hay += mover(S, M, c, n); for (const [n, c] of sale) hay -= mover(M, S, c, Math.min(n, hay - min)); return { ...z, m: enTexto(M), s: enTexto(S) };
}

/* ---------- mirar las dos listas ---------- */
/* cuánto lleva un mazo de cada cosa que se puede castigar con el side */
const _lleva = new Map(); memoria.alTocar(t => { if (/^(cartas|rival|mio|mazo|meta)$/.test(t)) _lleva.clear(); });
function queLleva(z) {
  const k = `${z.l} ${z.b} ${z.m}`; if (_lleva.has(k)) return _lleva.get(k); const D = deSide(), r = { n: 0, e: 0, m: 0, c: 0, v: 0, y: 0, p: 0, g: 0, t: 0, b: 0, s: 0, r: 0, k: 0, h: 0, l: 0 }; let N = 0, costo = 0, cuatro = 0;
  for (const [n, c] of leerLista(z.m)) {
    const x = carta(c), [a, g] = rasgosDe(c), K = nro(x.c); N += n; costo += n * K; if (n > 2) cuatro += n; if (D.cre.has(c)) r.c += n; if (x.t === 'G') r.m += n; else if (/[D45]/.test(a)) r.m += n * .35; if (x.t === 'E') { r.v += n; continue; } if (x.t !== 'U') continue;
    if (g.includes('v')) r.n += n; if (D.esp.has(c)) r.e += n; else r.t += n; if (K <= 3) { r.p += n; r.b += n; } else if (K === 4 || /6/.test(a)) r.b += n * .5; if (K >= 5) r.g += n; if (/S/.test(a)) r.k += n;
  }
  for (const c of [z.l, z.b]) if (D.cre.has(uno(c))) r.c += 6; const f = 50 / Math.max(1, N); for (const q in r) r[q] *= f; const media = costo / Math.max(1, N); r.s = r.r = -media; r.l = r.h = media; r.y = cuatro * f; r.f = f; _lleva.set(k, r); return r;
}
/* lo común: el promedio y cuánto varía entre los mazos que conocemos. Así «lleva muchas naves» quiere decir más que los demás */
let _comun = null; memoria.alTocar(t => { if (/^(cartas|rival|mio|mazo|meta)$/.test(t)) _comun = null; });
const loComun = () => { if (_comun) return _comun; const l = [...new Set([...RIVALES(), ...Object.keys(LISTAS)])].filter(id => mazo(id)?.m).map(id => queLleva(mazo(id))), r = {}; for (const q in l[0] || {}) if (q !== 'f') { const p = l.reduce((s, x) => s + x[q], 0) / l.length; r[q] = [p, Math.max(.01, Math.sqrt(l.reduce((s, x) => s + (x[q] - p) ** 2, 0) / l.length))]; } return _comun = r; };

/* ---------- un side de arranque, mirando las dos listas ---------- */
/* cuánto pesa cada razón, y cómo se cuenta. Sin nada para castigar, las cinco primeras no hacen nada */
const PESA_SIDE = { n: 1, e: 1, m: 1, c: 1.1, v: .8, y: .6, p: .4, g: .7, t: .25, b: .8, s: .6, r: .6, k: .3, h: .4, l: .3 }, SIN_NADA = 'nemcv';
const CUENTA_SIDE = { n: n => `lleva ${n} naves y vehículos`, e: n => `lleva ${n} unidades en el espacio`, m: n => `lleva ${cant(n, 'mejora', 'mejoras')}`, c: () => 'junta créditos', v: n => `lleva ${n} eventos`, y: () => 'depende de unas pocas cartas', p: n => `lleva ${n} unidades baratas`, g: n => `lleva ${n} unidades caras`, t: n => `lleva ${n} unidades de tierra`, b: () => 'llena la mesa', s: () => 'arranca rápido', r: () => 'le pega enseguida a la base', k: n => `lleva ${n} Sentinel`, h: () => 'juega lento y con la mano llena', l: () => 'hace partidas largas' };
/* cuánto rinde una carta contra lo que lleva ese rival, y por qué */
function rinde(c, R) {
  const C = loComun(), cuerpo = carta(c).t === 'U' ? .5 : 1; let v = 0, por = '', mas = 0;
  for (const q of deSide().contra.get(c) || '') { const z = entre(-2, (R[q] - C[q][0]) / C[q][1], 2.5), x = SIN_NADA.includes(q) && R[q] < 2 ? -2.2 * cuerpo : PESA_SIDE[q] * z * (z < 0 ? cuerpo : 1); v += x; if (x > mas) { mas = x; por = q; } } return { v, por };
}
/* lo que su agente dice de cada carta: las de un combo no salen nunca y las que van primero de recurso son las que menos se extrañan */
function pesaEnMazo(id) {
  const h = hojaDe(id) || {}, m = new Map(), suma = (l, n) => new Set(lista_(l).map(uno)).forEach(c => m.set(c, (m.get(c) || 0) + n)), P = practicaDe(id).d || {};
  combosDojo(id).forEach(x => suma(x.cartas, 3)); suma(h.inicial, .35); suma(Object.values(objeto(h.curva) ? h.curva : {}).flat(), .2); suma(h.guardar, .25); suma(h.recurso, -.4); for (const [c, n] of Object.entries(objeto(h.clave) ? h.clave : {})) suma([c], .35 * nro(n)); for (const [c, l] of Object.entries(objeto(h.elige) ? h.elige : {})) suma([c, ...lista_(l)], 1);
  for (const [c, x] of Object.entries(P)) if (Array.isArray(x)) suma([c], 1.5 * (nro(x[0]) + nro(x[1]))); return m;
}
/* las copias del mazo, de la que menos hace contra ese rival a la que más, y las del side que sirven de algo, de la mejor a la peor. Lo de una sola copia, lo muy caro y las mejoras son lo primero que saca la gente */
function porValor(z, R) {
  const peso = pesaEnMazo(z.id), copias = (l, base) => l.flatMap(([n, c]) => { const r = rinde(c, R), v = base(c, n) + r.v; return Array.from({ length: n }, (_, i) => ({ c, por: r.por, v: v - .08 * i })); });
  return { M: copias(leerLista(z.m), (c, n) => .3 + (peso.get(c) || 0) - (n < 2 ? .3 : 0) - (nro(carta(c).c) > 6 ? .5 : 0) - (carta(c).t === 'G' ? .1 : 0)).sort((a, b) => a.v - b.v), S: copias(leerLista(z.s), () => 0).filter(x => x.por).sort((a, b) => b.v - a.v) };
}
/* junta copias sueltas en renglones [cuántas, carta] */
const juntas = l => { const m = new Map(); for (const [n, c] of l) m.set(c, (m.get(c) || 0) + n); return [...m].map(([c, n]) => [n, c]); };
/* de a una copia: la que más suma del side por la que menos hace en el mazo, mientras valga la pena */
function sidePorReglas(z, rival) {
  const R = queLleva(rival), { M, S } = porValor(z, R), entra = [], sale = [], por = new Map(), va = new Set(), fuera = new Set();
  for (const { c, por: q, v } of S) { const i = M.findIndex(x => x.c !== c && !va.has(x.c)); if (i < 0 || v - M[i].v <= .15) break; if (fuera.has(c)) continue; const [x] = M.splice(i, 1); va.add(c); fuera.add(x.c); entra.push([1, c]); sale.push([1, x.c]); por.set(q, new Set([...por.get(q) || [], c])); }
  const t = [...por].map(([q, s], i) => `${unirY([...s].map(nombreCarta))}, porque ${i ? '' : rival.n + ' '}${CUENTA_SIDE[q](Math.round(R[q] / R.f))}`); return { entra: juntas(entra), sale: juntas(sale), t: t.length ? t.join('; ') + '.' : '', sitio: 'listas' };
}
/* un cambio, contado: «entraron 2 Grogu y salieron 2 Rey»; con hoy, lo que se propone: «entran 2 Grogu y salen 2 Rey» */
const copiasDe = l => unirY(l.map(([n, c]) => `${n} ${nombreCarta(c)}`));
const dichoSide = (x, hoy) => { const e = conNumero(x?.entra), s = conNumero(x?.sale), [en, e1, sa, s1] = hoy ? ['entran', 'entra', 'salen', 'sale'] : ['entraron', 'entró', 'salieron', 'salió']; return [e.length && `${cuantas(e) > 1 ? en : e1} ${copiasDe(e)}`, s.length && `${cuantas(s) > 1 ? sa : s1} ${copiasDe(s)}`].filter(Boolean).join(e.length > 1 ? ', y ' : ' y ') || (hoy ? 'nada cambia' : 'no cambió nada'); };
/* lo que un plan nombra y hoy no está donde lo esperaba: si pasó al otro lado, si quedan menos copias o si salió de la lista */
function dichoFaltan(z, { faltan = [], entra = [] }) {
  const M = pila(z.m), S = pila(z.s), g = new Map(); for (const [, c] of faltan) { const k = M.has(c) ? 'ya está en el mazo' : entra.some(x => x[1] === c) ? 'hoy tiene menos copias' : S.has(c) ? 'ahora está en el side' : 'ya no está'; g.set(k, new Set([...g.get(k) || [], nombreCarta(c)])); }
  return [...g].map(([k, s]) => `a ${unirY([...s])}, que ${s.size > 1 ? k.replace(/está/, 'están').replace(/tiene/, 'tienen') : k}`).join(', y ');
}
/* el plan de su agente contra ese rival: en el cruce, si el mazo es tuyo, o en su hoja */
function planDeSide(id, r) {
  const lee = (s, d, sitio) => objeto(s) ? { entra: conNumero(s.entra), sale: conNumero(s.sale), inicia: texto(s.inicia, 60), t: texto(s.t, 600).replace(/^side contra [^.;:]{2,30}\.?$/i, ''), f: texto(d.f, 30), sitio } : null, c = doc(`cruce/${id}/${r}`), h = hojaDe(id);
  return (mazo(id)?.mio && lee(c?.side, c || {}, 'cruce')) || lee(h?.side?.[r], h || {}, 'hoja');
}
/* un plan vacío quiere decir «no cambies nada», salvo que diga que todavía no hay ninguno */
const SIN_PROBAR = /no hay (un |ningún )?(side|plan)|sin (side|probar)|todav[ií]a no/i, noCambia = p => !!p && !p.entra.length && !p.sale.length && (p.sitio === 'hoja' || !!p.t) && !SIN_PROBAR.test(p.t);
/* qué conviene cambiar. Manda el plan de su agente, pasado a la lista de hoy: si mete más de lo que saca, también sale lo que menos hace contra ese rival (extra), y se avisa qué nombra que ya no está (faltan).
   Si no hay plan, o ninguna de sus cartas está más en la lista (viejo), se miran las dos listas */
function sideContra(z, rival) {
  const p = planDeSide(z.id, rival.id), hay = p && p.entra.length + p.sale.length > 0; if (noCambia(p)) return p;
  const x = hay ? entraYSale(z, aplicarSide(z, p)) : { entra: [], sale: [] }, no = (l, y) => l.map(([n, c]) => [n - (y.find(q => q[1] === c)?.[0] || 0), c]).filter(([n]) => n > 0), faltan = hay ? [...no(p.entra, x.entra), ...no(p.sale, x.sale).filter(([, c]) => !pila(z.m).has(c))] : [];
  if (!x.entra.length && !x.sale.length) return { ...sidePorReglas(z, rival), nota: p?.t || '', inicia: p?.inicia || '', viejo: !!hay, faltan }; const extra = []; let sobra = cuantas(x.entra) - cuantas(x.sale);
  if (sobra > 0) { const quedan = new Map(x.sale.map(([n, c]) => [c, n])), M = pila(z.m); for (const { c } of porValor(z, queLleva(rival)).M) { if (!sobra) break; if (x.entra.some(y => y[1] === c) || (quedan.get(c) || 0) >= M.get(c)) continue; quedan.set(c, (quedan.get(c) || 0) + 1); extra.push([1, c]); sobra--; } }
  return { ...p, entra: x.entra, sale: juntas([...x.sale, ...extra]), extra: juntas(extra), faltan };
}

/* si se jugaron las que entraron, y en qué mano: lo primero que mira su agente para saber si el cambio sirvió */
const lasQueEntraron = (g, l) => conNumero(partidoDe(g).side[l]?.entra).map(([, c]) => { const n = nombreCarta(c), m = [...new Set(lista_(g.relato).filter(x => x[1] === l && texto(x[2]).startsWith('Juega ' + n)).map(x => x[0]))]; return `${n}: ${m.length ? `la jugó en la mano ${unirY(m.map(String))}` : 'no la jugó'}`; });
/* los cruces que se jugaron en el Dojo y no tienen un plan de side que sirva: quién tiene que escribirlo, contra quién, cuántas veces se jugó y si el que hay es de una lista vieja */
function sinPlanDeSide(dias = 30) {
  const m = new Map(); for (const [, g] of juegos()) if (g.yo && diasDesde(g.f) <= dias) for (const l of ['a', 'b']) { const k = [g.datos[l].id, g.datos[otroLado(l)].id].join(' '); m.set(k, (m.get(k) || 0) + 1); }
  return [...m].map(([k, n]) => { const [id, r] = k.split(' '), z = mazo(id), v = mazo(r), p = z?.s && v?.m ? planDeSide(id, r) : 0; return p === 0 || noCambia(p) ? null : { id, r, n, viejo: !!p && p.entra.length + p.sale.length > 0 }; }).filter(x => x && (!x.viejo || sideContra(mazo(x.id), mazo(x.r)).viejo)).sort((a, b) => b.n - a.n);
}

/* ---------- la revancha ---------- */
/* la partida que sigue, con lo que cambió cada uno. m y s: cómo quedó la lista de quien juega. La IA cambia lo suyo contra la lista que acaba de enfrentar, y elige quién arranca el que perdió; después de un empate, el que había arrancado */
const listaInicial = (z, x) => aplicarSide(z, { entra: x?.sale, sale: x?.entra });
function revancha(id, g, { m, s }) {
  const yo = g.yo, el = otroLado(yo), P = partidoDe(g), mia = listaInicial(g.datos[yo], P.side[yo]), suya = listaInicial(g.datos[el], P.side[el]), plan = sideContra(suya, g.datos[yo]), queda = { [yo]: { ...mia, m, s }, [el]: aplicarSide(suya, plan) };
  const cede = ['a', 'b'].filter(l => /^ceder/i.test(planDeSide(g.datos[l].id, g.datos[otroLado(l)].id)?.inicia || '')).join('');
  return { semilla: idNuevo(), a: queda.a, b: queda.b, elige: g.gana ? otroLado(g.gana) : g.sale || '', cede, partido: { de: P.de || id, n: P.n + 1, va: P.va, side: { [yo]: entraYSale(mia, queda[yo]), [el]: { ...entraYSale(suya, queda[el]), t: plan.t || '', sitio: plan.sitio } } } };
}
