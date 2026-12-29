/* Gustos: qué te divierte y cuánto te gustaría cada mazo. No mira si gana: eso lo dice «bueno», en cuentas.js.
   Son dos medidas distintas a propósito, y en el gráfico va una en cada eje.
   Lo que decís vos vive en «ajuste/gustos», que solo escribe la app. Lo que contaste en Grok o dedujo Ahsoka, en «gusto/…». Si no coinciden, manda lo tuyo. */

/* ---------- qué se puede querer ---------- */
/* cada dinámica: sus letras en rasgos.js, cómo se llama y qué es */
const DINAMICAS = {
  grit: ['G', 'Grit', 'Cuanto más daño tiene encima, más pega'], raid: ['R', 'Raid', 'Pega más cuando ataca'], overwhelm: ['O', 'Overwhelm', 'El daño que sobra le llega a la base'], sentinel: ['S', 'Sentinel', 'Obliga al rival a atacarla primero'],
  ambush: ['A', 'Ambush', 'Puede atacar a otra unidad apenas entra'], saboteur: ['B', 'Saboteur', 'Pasa por al lado de los Sentinel y rompe escudos'], restore: ['T', 'Restore', 'Cura tu base cada vez que ataca'], hidden: ['H', 'Hidden', 'No la pueden atacar en la mano en que entra'],
  escudos: ['D4', 'Escudos', 'Fichas que frenan un golpe entero'], experiencia: ['5', 'Experiencia', 'Fichas que hacen crecer a tus unidades'], fichas: ['6', 'Llenar la mesa', 'Cartas que crean unidades de más'], fuerza: ['7', 'Usar la Fuerza', 'Guardarla y gastarla en el momento justo'],
  doble: ['8', 'Atacar dos veces', 'Volver a preparar a una unidad que ya atacó'], dano: ['3', 'Daño directo', 'Lastimar sin tener que atacar'], robar: ['1', 'Robar cartas', 'Tener siempre más opciones en la mano'], vaciar: ['2', 'Vaciarle la mano', 'Hacer que el rival descarte'],
  eliminar: ['!', 'Eliminar unidades', 'Sacar de la mesa a la que más molesta, sin pelear'], devolver: ['9', 'Devolver a la mano', 'Que el rival tenga que pagar dos veces lo mismo'], descuento: ['0', 'Pagar menos', 'Cartas gratis o con descuento'], recursos: ['$', 'Más recursos', 'Llegar antes a las cartas caras'],
  curar: ['+', 'Curar', 'Recuperar vida de tu base o de tus unidades'], exploit: ['X%', 'Sacrificar', 'Entregar una unidad tuya a cambio de algo mejor'], volver: ['<', 'Volver del descarte', 'Usar de nuevo lo que ya se fue'], capturar: ['~', 'Capturar', 'Guardar prisioneras a las unidades del rival'],
  robarle: ['^', 'Usar sus cartas', 'Quedarte con el control de lo que es del rival'], pilotos: ['I', 'Pilotos', 'Subir pilotos a tus naves'], smuggle: ['U', 'Smuggle', 'Se puede jugar desde tus recursos'], plot: ['L', 'Plot', 'Se juega desde tus recursos cuando despliega tu líder'],
  support: ['P', 'Support', 'Al entrar, otra unidad ataca con sus habilidades'], coordinate: ['C', 'Coordinate', 'Se activa con tres unidades o más en la mesa'], bounty: ['N', 'Bounty', 'Un premio para quien derrota a esa unidad'], fortify: ['F', 'Fortify', 'Mejoras que van en tu base']
};
const ESTILOS = { combo: ['Combo', 'Juntar cartas que solas no hacen gran cosa y juntas ganan la partida'], mid: ['Mid-range', 'Buenas unidades en cada mano y adaptarte a lo que hace el rival'], aggro: ['Aggro', 'Pegar desde la primera mano y ganar rápido'], control: ['Control', 'Frenar al rival y ganar tarde, con cartas grandes'] };
/* el mismo personaje con otro nombre, y cómo lo llamamos cuando hablamos */
const MISMO = { 'Emperor Palpatine': 'Palpatine', 'Chancellor Palpatine': 'Palpatine', 'Darth Sidious': 'Palpatine', 'Count Dooku': 'Dooku', 'Ben Kenobi': 'Obi-Wan Kenobi', Maul: 'Darth Maul', 'Ben Solo': 'Kylo Ren', 'Princess Leia': 'Leia Organa', 'Queen Amidala': 'Padmé Amidala', 'Captain Tarkin': 'Grand Moff Tarkin', Rex: 'Captain Rex', 'Zeb Orellios': 'Zeb Orrelios' };
const APODO = { ...CORTOS, 'Mace Windu': 'Mace Windu', 'Boba Fett': 'Boba Fett', 'Mother Talzin': 'Madre Talzin', 'The Mandalorian': 'el Mandaloriano', 'Anakin Skywalker': 'Anakin', 'Grand Moff Tarkin': 'Tarkin', 'Ahsoka Tano': 'Ahsoka', 'Leia Organa': 'Leia', 'Padmé Amidala': 'Padmé', 'Qui-Gon Jinn': 'Qui-Gon', 'Asajj Ventress': 'Ventress', 'General Grievous': 'Grievous', 'Sabine Wren': 'Sabine', 'Ezra Bridger': 'Ezra', 'Hera Syndulla': 'Hera', 'Kanan Jarrus': 'Kanan', 'Cassian Andor': 'Cassian', 'Jabba the Hutt': 'Jabba', 'Captain Rex': 'Rex' };
const personaje = n => MISMO[n] || n, apodo = n => APODO[n] || n;
/* de qué lado es un personaje: sirve para suponer si te gustaría uno que todavía no nombraste */
const BANDO = { j: 'Jedi', s: 'Sith', i: 'del Imperio', r: 'de la Rebelión', p: 'de la República', e: 'de los separatistas', m: 'de Mandalore', b: 'cazarrecompensas', d: 'droide', c: 'clon', n: 'de la Nueva República', o: 'de la Primera Orden', x: 'de la Resistencia', y: 'de los Espectros', h: 'de las Hermanas de la Noche', q: 'de la Inquisición', u: 'del bajo mundo' };
const VOTO = { 2: 'Me encanta', 1: 'Me gusta', 0: 'Me da igual', '-1': 'No me gusta' };

/* ---------- los rasgos de cada carta ---------- */
let _rasgos = null, _gente = null, _perfil = new Map(), _gustos = null, _gustaria = new Map();
memoria.alTocar(t => { if (t === 'cartas') _rasgos = _gente = null; if (/^(cartas|mazo|mio|rival|combo|gusto|partida)$/.test(t)) _perfil.clear(); if (/^(ajuste|gusto|decision)$/.test(t)) _gustos = null; _gustaria.clear(); });
function rasgosDe(id) {
  if (!_rasgos) { _rasgos = new Map(); for (const l of RASGOS.split('\n')) { const i = l.lastIndexOf('|'), [a, g] = l.slice(0, i).split('|'); for (const e of l.slice(i + 1).split(';')) { const [s, ns] = e.split(':'); for (const n of ns.split(',')) _rasgos.set(`${s}:${n}`, [a, g || '']); } } }
  const c = carta(id); return (c && (_rasgos.get(c.id) || c.ras)) || ['', ''];
}
/* una palabra clave en minúscula es una carta que la da: para jugarla vale igual */
const tieneDin = (letras, k) => [...DINAMICAS[k][0]].some(x => letras.includes(x) || /[A-Z]/.test(x) && letras.includes(x.toLowerCase()));
/* todos los personajes con carta: cuál lo muestra mejor, si es líder y de qué lado es */
function gente() {
  if (_gente) return _gente; _gente = new Map();
  for (const c of indice().values()) { const [, g] = rasgosDe(c.id); if (!g.includes('*')) continue; const n = personaje(c.n), x = _gente.get(n) || _gente.set(n, { n, id: c.id, cartas: 0, lider: false, bando: new Set() }).get(n); x.cartas++; if (c.t === 'L') x.lider = true; else if (carta(x.id).t === 'L') x.id = c.id; for (const b of g) if (BANDO[b] || b === 'f') x.bando.add(b); }
  return _gente;
}

/* ---------- lo que sabemos de vos ---------- */
/* lo que marcaste vos. Hasta la versión 20, «Obi-Wan» se guardaba con un carácter de más y quedaba dos veces: vale el último toque */
const tusVotos = t => { const x = doc('ajuste/gustos')?.[t], r = {}, de = k => k.includes('\u2060'); if (objeto(x)) for (const [k, v] of Object.entries(x).sort(([a], [b]) => de(a) - de(b))) r[k.replace(/\u2060/g, '')] = v; return r; };
/* { estilo: { combo: { v: 1, de: 'vos' } }, dinamica: {…}, personaje: {…}, mazo: {…} } */
function gustos() {
  if (_gustos) return _gustos; const r = { estilo: {}, dinamica: {}, personaje: {}, mazo: {} };
  for (const [, x] of docs('gusto').sort((a, b) => fecha(a[1]?.f) - fecha(b[1]?.f))) { if (!objeto(x) || x.v == null) continue; const q = r[x.t]; if (q && x.q) q[x.t === 'personaje' ? personaje(texto(x.q, 60)) : texto(x.q, 60)] = { v: entre(-1, Math.round(nro(x.v)), 2), de: x.dijo ? 'grok' : 'ahsoka', por: texto(x.dijo || x.por, 300) }; }
  for (const t in r) for (const [k, v] of Object.entries(tusVotos(t))) r[t][k] = { v: entre(-1, Math.round(nro(v)), 2), de: 'vos' };
  return _gustos = r;
}
const votoDe = (t, k) => gustos()[t]?.[k]?.v;
const losQue = (t, f) => Object.entries(gustos()[t]).filter(([, x]) => f(x.v)).sort((a, b) => b[1].v - a[1].v).map(([k]) => k);
const nombreGusto = (t, k) => ({ estilo: () => ESTILOS[k]?.[0], dinamica: () => DINAMICAS[k]?.[1], personaje: () => apodo(k), mazo: () => mazo(k)?.n }[t]?.() || k);
/* anota tu respuesta. null la borra */
function decirGusto(t, k, v) { const g = doc('ajuste/gustos'), b = objeto(g) ? g : {}, s = tusVotos(t); v == null ? delete s[k] : s[k] = +v; poner('ajuste/gustos', { ...b, [t]: s, f: ahora() }); }
/* cuánto te conoce Qui-Gon, de 0 a 10: cuántas cosas distintas contestaste de cada clase */
const TOPES = { estilo: [4, .2, 'estilos'], dinamica: [8, .25, 'dinámicas'], personaje: [12, .25, 'personajes'], mazo: [8, .3, 'mazos'] };
function conocerte() {
  const g = gustos(), n = Object.fromEntries(Object.keys(TOPES).map(t => [t, Object.keys(g[t]).length])); n.mazo = new Set([...Object.keys(g.mazo), ...docs('decision').filter(([id, d]) => id.startsWith('nuevo-') && objeto(d) && d.v).map(([id]) => id.slice(6))]).size;
  return { nota: 10 * Object.entries(TOPES).reduce((s, [t, [tope, p]]) => s + p * Math.min(1, n[t] / tope), 0), n };
}
/* mientras te conoce, Grogu pregunta más seguido */
const preguntasPorDia = () => conocerte().nota < 7 ? 8 : 3;

/* ---------- cómo es un mazo ---------- */
/* su estilo sale del costo de sus cartas y de cuánto duran sus partidas. Si Ahsoka o Anakin lo miraron, vale lo que dicen */
function perfil(id) {
  if (_perfil.has(id)) return _perfil.get(id); const m = mazo(id), l = leerLista(m?.m), N = cuantas(l), nada = () => (_perfil.set(id, null), null); if (N < 30) return nada();
  const lider = personaje(carta(m.l)?.n || ''), con = {}, trae = new Map(); let costo = 0;
  for (const [n, c] of l) { const [a, g] = rasgosDe(c), k = carta(c); costo += n * nro(k.c); for (const d in DINAMICAS) if (tieneDin(a, d)) con[d] = (con[d] || 0) + n; if (g.includes('*')) { const p = personaje(k.n); trae.set(p, (trae.get(p) || 0) + n); } }
  costo /= N; const F = ficha(id), dura = F && F.n >= 4 ? F.manos : 0, x = (a, v, b) => entre(0, (v - a) / (b - a), 1), mezcla = (c, d) => dura ? .65 * c + .35 * d : c;
  let ag = mezcla(x(3.2, costo, 2.6), x(7, dura, 5.4)), co = mezcla(x(4, costo, 4.7), x(8, dura, 10.5)), est = { aggro: ag, control: co, mid: Math.max(0, 1 - ag - co), combo: 0 };
  const o = doc('gusto/mazo-' + id), dice = objeto(o) && ESTILOS[o.estilo] ? o.estilo : '', combo = combosDe(id).length; if (dice) est = { aggro: 0, control: 0, mid: 0, combo: 0, [dice]: 1 }; else if (combo) { for (const k in est) est[k] *= .45; est.combo = .55; }
  const r = { id, N, costo, dura, con, trae, lider, dinLider: Object.keys(DINAMICAS).filter(d => tieneDin(rasgosDe(m.l)[0], d)), estilo: est, es: Object.keys(est).sort((a, b) => est[b] - est[a])[0], dice, combo }; _perfil.set(id, r); return r;
}
const porQueEs = p => p.dice ? 'lo miró Ahsoka' : p.es === 'combo' ? 'tiene un combo conocido' : `sus cartas cuestan ${num(p.costo)} en promedio${p.dura ? ` y sus partidas duran ${num(p.dura, 0)} manos` : ''}`;

/* ---------- cuánto te gustaría ---------- */
/* arranca en 36 y suma o resta por cada cosa que te gusta o no. Cada punto lleva su razón, y las razones se muestran */
const suma = (l, tope) => entre(-tope, l.reduce((s, x) => s + x, 0), tope);
function gustaria(id) {
  if (_gustaria.has(id)) return _gustaria.get(id); const p = perfil(id), m = mazo(id), fin = r => (_gustaria.set(id, r), r); if (!p) return fin(null);
  const G = gustos(), por = [], va = (x, t) => { if (Math.abs(x) >= 1 && t) por.push({ x, t }); return x; }, propio = m.mio; let v = 36;
  /* el líder: si no lo nombraste, cuenta cuánto se parece a los que te gustan */
  const L = G.personaje[p.lider]?.v, quiere = losQue('personaje', x => x > 0), g = gente(), n = esc(apodo(p.lider));
  if (L) v += va({ 2: 30, 1: 22, '-1': -28 }[L], L > 0 ? `Lo lidera ${n}, que te ${L > 1 ? 'encanta' : 'gusta'}` : `Lo lidera ${n}, que no te gusta`);
  else if (L == null && quiere.length > 2) {
    const de = b => quiere.filter(k => g.get(k)?.bando.has(b)), b = [...(g.get(p.lider)?.bando || [])].filter(b => BANDO[b]).map(b => [b, de(b)]).sort((x, y) => y[1].length - x[1].length)[0], par = Math.max(b ? b[1].length / quiere.length : 0, g.get(p.lider)?.bando.has('f') ? .5 * de('f').length / quiere.length : 0);
    v += va(12 * par, b && b[1].length > 1 ? `${mayus(n)} es ${BANDO[b[0]]}, como ${esc(unirY(b[1].slice(0, 3).map(apodo)))}` : ''); }
  if (propio) v += va(14, 'Ya lo elegiste para tu Consejo'); else if (L == null && misMazos().some(i => personaje(carta(mazo(i).l)?.n) === p.lider)) v += va(7, `Ya jugás con ${n}`);
  /* los personajes que trae adentro */
  const otros = [...p.trae].filter(([k]) => k !== p.lider), si = otros.filter(([k]) => G.personaje[k]?.v > 0).sort((a, b) => G.personaje[b[0]].v - G.personaje[a[0]].v || b[1] - a[1]), no = otros.filter(([k]) => G.personaje[k]?.v < 0);
  v += va(suma(si.map(([k, c]) => (G.personaje[k].v > 1 ? 5.5 : 4) * entre(.4, c / 3, 1)), 14), si.length ? `Trae a ${esc(unirY(si.slice(0, 4).map(([k]) => apodo(k))))}` : ''); v += va(suma(no.map(([, c]) => -3 * entre(.4, c / 3, 1)), 9), no.length ? `Trae a ${esc(unirY(no.slice(0, 3).map(([k]) => apodo(k))))}, que no te ${no.length > 1 ? 'gustan' : 'gusta'}` : '');
  /* las dinámicas: con seis u ocho copias ya se siente en la partida */
  let D = 0; for (const [d, x] of Object.entries(G.dinamica)) { const c = p.con[d] || 0, li = p.dinLider.includes(d), s = c / p.N + (li ? .08 : 0); if (!DINAMICAS[d] || !x.v || s < .03) continue; const y = (x.v > 1 ? 17 : x.v > 0 ? 12 : -10) * Math.min(1, s / .16); D += y; if (Math.abs(y) >= 1.5) por.push({ x: y, t: `${DINAMICAS[d][1]}: ${c ? `${c} de sus ${p.N} cartas` : ''}${c && li ? ', y su líder' : li ? 'lo hace su líder' : ''}${x.v < 0 ? ', y no te gusta' : ''}` }); }
  v += entre(-14, D, 20);
  /* el estilo */
  const S = Object.entries(p.estilo).reduce((s, [k, w]) => s + w * ({ 2: 15, 1: 9, '-1': -15 }[G.estilo[k]?.v] || 0), 0), E = G.estilo[p.es]?.v; v += va(S, E ? `Es ${ESTILOS[p.es][0].toLowerCase()}${E > 0 ? `, un estilo que te ${E > 1 ? 'encanta' : 'gusta'}` : ', y ese estilo no te gusta'}` : '');
  /* lo que ya hiciste con él, y lo que opina Ahsoka */
  const d = propio ? '' : decision('nuevo-' + id).v; if (d === 'karabast' || d === 'sabado' || d === 'aprobado') v += va(12, 'Lo anotaste para probar'); if (d === 'no') v += va(-45, 'Dijiste que no te interesa');
  const A = doc('gusto/mazo-' + id); let de = 'cuenta'; if (objeto(A) && A.cuanto != null) { const y = .5 * (entre(0, nro(A.cuanto), 100) - v); v += va(y || 1, texto(A.por) ? `${esc(texto(A.por, 300))} (Ahsoka)` : ''); de = 'ahsoka'; }
  const V = G.mazo[id]?.v; if (V != null) { por.unshift({ x: 99, t: `Me dijiste: ${VOTO[V].toLowerCase()}` }); v = { 2: 94, 1: 78, 0: 45, '-1': 9 }[V] + .06 * (v - 50); de = 'vos'; }
  return fin({ v: entre(3, v, 97), de, por: por.sort((a, b) => Math.abs(b.x) - Math.abs(a.x)), p });
}
const TIENTA = v => v >= 78 ? 'Te va a encantar' : v >= 62 ? 'Te va a gustar' : v >= 50 ? 'Te puede gustar' : v >= 38 ? 'Ni fu ni fa' : 'No parece para vos';
/* los mazos que podés probar, con las dos medidas. «para» junta las dos, mitad y mitad: de 40 a 60 ganadas de cada 100 va de nada a todo */
function paraVos() {
  const l = new Set([...docs('nuevo').filter(([, n]) => objeto(n)).map(([id]) => id), ...Object.keys(DEL_META())]);
  return [...l].filter(id => mazo(id)?.m && !esMio(id) && !misMazos().some(i => mazo(i).publico === id)).map(id => { const b = bueno(id), g = gustaria(id); return g && { id, b, g, para: .5 * g.v + .5 * 100 * entre(0, (b.ev - .4) / .2, 1) }; }).filter(Boolean).sort((a, b) => b.para - a.para);
}

/* ---------- la próxima pregunta rápida ---------- */
/* elige la clase de la que menos sabemos, y dentro de ella la respuesta que más mazos ayuda a ordenar */
function dudas() {
  const G = gustos(), s = doc('ajuste/gustos')?.salto, salto = k => objeto(s) && s[k] && diasDesde(s[k]) < 14, l = paraVos(), pide = { estilo: new Map(), dinamica: new Map(), personaje: new Map(), mazo: new Map() }, va = (t, k, x) => { if (G[t][k] == null && !salto(`${t}:${k}`)) pide[t].set(k, (pide[t].get(k) || 0) + x); };
  for (const k in ESTILOS) va('estilo', k, 1);
  l.forEach(({ id, b, g }) => { const p = g.p, w = .4 + entre(0, (b.ev - .42) / .16, 1); va('personaje', p.lider, 3 * w); for (const [k, c] of p.trae) va('personaje', k, .22 * w * Math.min(3, c)); for (const d in p.con) va('dinamica', d, w * Math.min(.3, p.con[d] / p.N)); if (!decision('nuevo-' + id).v) va('mazo', id, w * (g.v > 45 ? 1.5 : 1)); });
  const c = conocerte().n, orden = Object.keys(pide).filter(t => pide[t].size).sort((a, b) => c[a] / TOPES[a][0] - c[b] / TOPES[b][0]);
  return orden.flatMap(t => [...pide[t]].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => [t, k]));
}
/* las cartas que muestran de qué habla la pregunta */
function muestra(t, k) {
  if (t === 'personaje') return [gente().get(k)?.id].filter(Boolean); if (t !== 'dinamica') return [];
  const n = new Map(); for (const id of [...misMazos(), ...RIVALES()]) for (const [c, x] of leerLista(mazo(id)?.m)) if (rasgosDe(x)[0].includes(DINAMICAS[k][0][0])) n.set(x, (n.get(x) || 0) + c); return [...n].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c);
}
const PREGUNTA = { estilo: k => `¿Te divierte jugar ${ESTILOS[k][0].toLowerCase()}?`, dinamica: k => ({ grit: '¿Te gusta Grit?' }[k] || `¿Te divierte esto: ${DINAMICAS[k][1].toLowerCase()}?`), personaje: k => `¿Te gusta jugar con ${apodo(k)}?`, mazo: k => `¿Jugarías ${mazo(k).n}?` };

/* ---------- el gráfico: cuánto gana contra cuánto te gustaría ---------- */
const enCelu = () => innerWidth <= 860;
/* el alto y el ancho del dibujo, en puntos: las caras se acomodan para no taparse y para eso hay que saber cuánto lugar hay */
const medidaPlano = () => { const w = Math.min(document.documentElement.clientWidth || 1376, 1376), c = enCelu(); return { W: (c ? w - 54 : w <= 1180 ? w - 76 : (w - 122) * .615) - 42, H: c ? 340 : 424, S: c ? 37 : 46 }; };
/* separa las caras que se tapan, lo menos posible */
function acomodar(l, { W, H, S }) {
  const p = l.map(o => ({ ...o, a: o.x, b: o.y })), D = S + 3;
  for (let k = 0, m = 1; k < 160 && m; k++) {
    m = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { let x = p[j].a - p[i].a, y = p[j].b - p[i].b, d = Math.hypot(x, y); if (d >= D) continue; if (d < .5) { x = 1; y = i % 2 ? .6 : -.6; d = 1.17; } const f = (D - Math.min(d, D)) / 2 / d + .001; p[i].a -= x * f; p[i].b -= y * f; p[j].a += x * f; p[j].b += y * f; m = 1; }
    for (const o of p) { if (k < 110) { o.a += (o.x - o.a) * .06; o.b += (o.y - o.b) * .06; } o.a = entre(S / 2, o.a, W - S / 2); o.b = entre(S / 2, o.b, Math.max(o.y, H - S / 2 - 26)); }
  }
  return p;
}
/* el nombre va al lado de la cara solo si entra sin tapar a nadie; el resto se lee al pasar o al tocar */
function rotular(p, { W, H, S }) {
  const cajas = [...p.map(o => [o.a - S / 2, o.b - S / 2, o.a + S / 2, o.b + S / 2]), [0, H - 28, 190, H], [W - 100, H - 28, W, H], [0, 0, 110, 28], [W - 120, 0, W, 28]], libre = q => q[0] >= 0 && q[2] <= W && q[1] >= 0 && q[3] <= H && !cajas.some(c => q[0] < c[2] && q[2] > c[0] && q[1] < c[3] && q[3] > c[1]), al = 17;
  return p.map((o, i) => { const an = o.t.length * 6.5 + 6, s = S / 2 + (i ? 2 : 6); for (const [x, y, k] of [[o.a - an / 2, o.b - s - al, 'c'], [o.a + s, o.b - al / 2, 'i'], [o.a - s - an, o.b - al / 2, 'd'], [o.a - an / 2, o.b + s, 'c']]) { const q = [x, y, x + an, y + al]; if (libre(q)) { cajas.push(q); return { t: o.t, x: k === 'c' ? x + an / 2 : k === 'i' ? x : x + an, y: y + al / 2, k }; } } return null; }).filter(Boolean);
}
const nombreCara = m => m.n.replace(/, de (.+)$/, ' ($1)');
function dibujar(l, sel) {
  const M = medidaPlano(), { W, H } = M, xs = l.map(o => o.g.v), ys = l.map(o => o.b.ev * 100), rango = (v, a, b, m) => [Math.max(0, Math.min(a, Math.floor(Math.min(...v)) - m)), Math.min(100, Math.max(b, Math.ceil(Math.max(...v)) + m))], [x0, x1] = rango(xs, 35, 75, 5), [y0, y1] = rango(ys, 44, 58, 4), X = v => (v - x0) / (x1 - x0) * W, Y = v => (v - y0) / (y1 - y0) * H, r = v => v.toFixed(1), marcas = (a, b, p) => Array.from({ length: Math.floor(b / p) - Math.ceil(a / p) + 1 }, (_, i) => (Math.ceil(a / p) + i) * p), px = v => `${(v / W * 100).toFixed(2)}%`, py = v => `${(v / H * 100).toFixed(2)}%`;
  const p = acomodar(l.map(o => ({ id: o.id, o, t: nombreCara(mazo(o.id)) + (esMio(o.id) ? ', tuyo' : ''), x: X(o.g.v), y: Y(o.b.ev * 100) })), M), orden = [...p].sort((a, b) => (b.id === sel) - (a.id === sel) || esMio(b.id) - esMio(a.id) || (b.o.para || 0) - (a.o.para || 0));
  return `<div class="plano" role="group" aria-label="Cada cara es un mazo: más arriba, gana más; más a la derecha, te gustaría más"><span class="eje-y">Cuánto gana, de cada 100</span><div class="pl" style="height:${H}px"><i class="zona" style="left:${px(X(50))};bottom:${py(Y(50))}"></i>${marcas(y0, y1, 5).map(v => `<i class="ln h ${v === 50 ? 'medio' : ''}" style="bottom:${py(Y(v))}"><small>${v}</small></i>`).join('')}${marcas(x0, x1, 10).map(v => `<i class="ln v ${v === 50 ? 'medio' : ''}" style="left:${px(X(v))}"><small>${v}</small></i>`).join('')}
    <svg viewBox="0 0 ${r(W)} ${H}" preserveAspectRatio="none" aria-hidden="true">${p.filter(o => Math.hypot(o.a - o.x, o.b - o.y) > M.S * .32).map(o => `<path d="M${r(o.a)} ${r(H - o.b)}L${r(o.x)} ${r(H - o.y)}"/><circle cx="${r(o.x)}" cy="${r(H - o.y)}" r="3"/>`).join('')}</svg>
    <span class="q q1">${enCelu() ? 'Gana, no es tu estilo' : 'Gana, pero no es tu estilo'}</span><span class="q q2">Probalo ya</span><span class="q q3">Por ahora, no</span><span class="q q4">Para divertirte</span>
    ${p.map(o => `<button type="button" class="pt ${o.id === sel ? 'on' : ''} ${esMio(o.id) ? 'mio' : ''} ${o.a > W * .62 ? 'der' : ''} ${o.b > H * .8 ? 'aba' : ''}" style="left:${px(o.a)};bottom:${py(o.b)}" data-a="nuevoSel" data-id="${o.id}" aria-pressed="${o.id === sel}" aria-label="${esc(o.t)}: gana ${cien(o.o.b.ev)} de cada 100, te gustaría ${Math.round(o.o.g.v)} de 100">${cara(o.id, 's')}${/nada|poca/.test(o.o.b.evidencia) ? '<u>?</u>' : ''}<em><b>${esc(o.t)}</b>Gana ${cien(o.o.b.ev)}. Te gustaría ${Math.round(o.o.g.v)}</em></button>`).join('')}${rotular(orden, M).map(o => `<span class="pn ${o.k}" style="left:${px(o.x)};bottom:${py(o.y)}">${esc(o.t)}</span>`).join('')}</div><span class="eje-x">Cuánto te gustaría</span></div>`;
}
/* un mazo para probar, con sus dos medidas y por qué. En la lista va breve: el porqué se abre */
function fichaNuevo(id, breve) {
  const m = mazo(id), b = bueno(id), g = gustaria(id), mio = !!m.mio, o = objeto(doc('nuevo/' + id)) ? doc('nuevo/' + id) : {}, q = loQueTengo(m), d = mio ? '' : decision('nuevo-' + id).v, f = mio ? { videos: [] } : fuentesDe(id), v = f.videos[0];
  const por = `${g?.por.length ? `<ul class="porq">${g.por.slice(0, 4).map(x => `<li class="${x.x < 0 ? 'men' : 'mas'}">${ic(x.x < 0 ? 'no' : 'si')}<span>${x.t}</span></li>`).join('')}</ul>` : g ? '<p class="gris">No toca nada de lo que contaste. Si lo jugarías igual, decímelo y aprendo.</p>' : ''}${o.por ? `<p>${legible(o.por, 500)}</p>` : ''}`;
  const tenes = q ? `<p><b>Tenés ${q.hay} de ${q.son} cartas.</b>${q.no.length ? ` Te falta${q.no.length > 1 ? 'n' : ''} ${cant(q.no.reduce((s, [k]) => s + k, 0), 'copia', 'copias')}.` : ' Lo podés armar ya.'}</p>` : '', enlaces = f.lista || v ? `<p class="links">${f.lista ? enlace(f.lista[0], `Lista en ${f.lista[1]}`) : ''}${v ? enlace(v[0], 'Video: ' + texto(v[1], 160), 'video') : ''}</p>` : '', hecho = d ? `<p class="hecho">${ic(d === 'no' ? 'no' : 'si')} ${QUIERO[d]?.[1] || 'Sumado a tus mazos'}.</p>` : '';
  const quiero = Object.entries(QUIERO).map(([k, [n]]) => btn(n, 'quiero', `data-id="${id}" data-v="${k}" aria-pressed="${d === k}"`, 'mini fino')).join('');
  return `<button type="button" class="nu-t" data-a="verMazo" data-id="${id}">${cara(id, 'l')}<span><b>${esc(m.n)}</b><small>${esc(carta(m.l)?.sub || '')}</small></span></button>
    <div class="dosn"><div><small>Gana</small><p><b>${cien(b.ev)}</b> de cada 100</p><small>${mayus(EVIDENCIA[b.evidencia])}: entre ${cien(b.desde)} y ${cien(b.hasta)}</small></div><div class="gu"><small>Te gustaría</small><p><b>${g ? Math.round(g.v) : '?'}</b> de 100</p><small>${g ? TIENTA(g.v) : 'Falta su lista'}</small></div></div>
    ${breve ? enlaces + hecho + plegable('Por qué te lo sugerimos', por + tenes + (d ? '' : `<div class="botones">${quiero}</div>`)) : por + tenes + enlaces + hecho}
    <div class="botones">${btn(ic('cartas') + 'Ver sus cartas', 'verMazo', `data-id="${id}"`, 'lleno mini')}${mio ? irA('Ver su página', 'mazo/' + id, 'mini') : btn('Sumarlo a mis mazos', 'sumarNuevo', `data-id="${id}"`, 'mini') + (breve && !d ? '' : quiero)}</div>`;
}
/* en el celular entran las mejores doce; las demás, con «Ver todos» */
B.grafico = () => {
  const l = paraVos().filter(x => decision('nuevo-' + x.id).v !== 'no'), corto = enCelu() && !U.todosP && l.length > 14, v = corto ? l.slice(0, 12) : l, mios = U.sinMios ? [] : misMazos().filter(id => mazo(id).m && gustaria(id)).map(id => ({ id, b: bueno(id), g: gustaria(id) })), t = [...v, ...mios]; if (!t.length) return `<h2>Cuánto gana y cuánto te gustaría</h2>${vacio('Todavía no hay mazos con lista para comparar.')}`;
  const sel = t.some(x => x.id === U.nuevo) ? U.nuevo : t[0].id;
  return `<div class="p-cab"><h2>Cuánto gana y cuánto te gustaría</h2><div class="botones">${corto ? btn(`Ver los ${l.length}`, 'todosP', '', 'mini fino') : ''}${misMazos().length ? `<label class="tilde"><input type="checkbox" data-i="conMios" ${U.sinMios ? '' : 'checked'}>Con mis mazos</label>` : ''}</div></div><div class="planos"><div>${dibujar(t, sel)}<p class="gris">Tocá una cara para ver por qué está ahí. El borde es el color de su base, el rombo marca los tuyos y el «?» avisa que hay pocas partidas.${conocerte().nota < 2 ? ' Todavía sé poco de vos: contestale a Grogu y los mazos se van a acomodar solos.' : ''}</p></div><article class="sel b-${mazo(sel).c}">${fichaNuevo(sel)}</article></div>`;
};
const ORDEN_N = { para: ['Las dos cosas', (a, b) => b.para - a.para], gana: ['Lo que más gana', (a, b) => b.b.ev - a.b.ev], gusta: ['Lo que más te gustaría', (a, b) => b.g.v - a.g.v] };
B.nuevos = () => {
  const o = ORDEN_N[U.ordenN] ? U.ordenN : 'para', no = x => decision('nuevo-' + x.id).v === 'no', l = paraVos().sort((a, b) => no(a) - no(b) || ORDEN_N[o][1](a, b)), tope = enCelu() ? 4 : 6, v = U.todosN ? l : l.slice(0, tope); if (!l.length) return '';
  return `<div class="p-cab"><h2>Para probar</h2><div class="seg" role="group" aria-label="Orden">${Object.entries(ORDEN_N).map(([k, [t]]) => `<button type="button" data-a="ordenN" data-v="${k}" aria-pressed="${k === o}">${t}</button>`).join('')}</div></div><div class="nus">${v.map(x => `<article class="panel b-${mazo(x.id).c} nu ${no(x) ? 'apagado' : ''}">${fichaNuevo(x.id, true)}</article>`).join('')}</div>${l.length > tope ? `<div class="botones">${btn(U.todosN ? 'Ver menos' : `Ver los ${l.length}`, 'todosN')}</div>` : ''}`;
};

/* ---------- las preguntas rápidas de Grogu ---------- */
const OPINA = [[2, 'Me encanta'], [1, 'Me gusta'], [0, 'Me da igual'], [-1, 'No me gusta']];
const votar = (t, k, cls = '') => { const v = votoDe(t, k); return `<div class="voto ${cls}" role="group" aria-label="${esc(nombreGusto(t, k))}">${OPINA.map(([x, n]) => `<button type="button" data-a="gusto" data-t="${t}" data-id="${esc(k)}" data-v="${x}" aria-pressed="${v === x}">${n}</button>`).join('')}</div>`; };
const teConoce = () => { const c = conocerte(); return `<p class="conoce">${pips(c.nota, 'oro')}<span>Qui-Gon te conoce <b>${diez(c.nota)}</b> de 10</span></p>`; };
B.duda = () => {
  const [t, k] = dudas()[0] || []; if (!t) return `${quien('grogu', 'm')}<div><h2 class="t-oro">Grogu no tiene más preguntas rápidas</h2>${teConoce()}<div class="botones">${irA('Ver mis gustos', 'gustos', 'mini')}</div></div>`;
  const m = t === 'mazo' ? mazo(k) : null, b = m && bueno(k), que = { estilo: () => ESTILOS[k][1] + '.', dinamica: () => DINAMICAS[k][2] + '.', personaje: () => '', mazo: () => `Lo lidera ${apodo(personaje(carta(m.l)?.n || ''))}, es ${ESTILOS[perfil(k).es][0].toLowerCase()} y gana ${cien(b.ev)} de cada 100.` }[t](), l = muestra(t, k);
  return `${quien('grogu', 'm')}<div><div class="g-cab"><h2 class="t-oro">Grogu quiere conocerte</h2><span class="gris">de parte de ${nombreDe(t === 'mazo' ? 'anakin' : 'ahsoka')}</span></div><p class="g-q">${esc(PREGUNTA[t](k))}</p>${que ? `<p class="gris">${esc(que)}</p>` : ''}${l.length ? `<ul class="mc">${l.map(c => `<li><button type="button" class="nb" data-a="verCarta" data-id="${c}" aria-label="Ver ${esc(nombreCarta(c))}">${naipe(carta(c), 'mn')}</button></li>`).join('')}</ul>` : ''}<div class="botones">${OPINA.map(([x, n]) => btn(n, 'gusto', `data-t="${t}" data-id="${esc(k)}" data-v="${x}"`)).join('')}${m ? btn('Ver sus cartas', 'verMazo', `data-id="${k}"`, 'mini fino') : ''}${btn('Saltar', 'saltarDuda', `data-t="${t}" data-id="${esc(k)}"`, 'mini fino')}</div>${teConoce()}</div>`;
};
/* cuándo se mete en «Hoy» y en el chat: mientras te está conociendo */
const quiereConocerte = () => conocerte().nota < 7 && dudas().length > 0;

/* ---------- tus gustos ---------- */
B.gustosRes = () => {
  const si = t => losQue(t, v => v > 0).map(k => nombreGusto(t, k)), no = ['estilo', 'dinamica', 'personaje', 'mazo'].flatMap(t => losQue(t, v => v < 0).map(k => nombreGusto(t, k))), f = (t, l) => l.length ? `<dt>${t}</dt><dd>${esc(unirY(l.slice(0, 14)))}${l.length > 14 ? ` y ${l.length - 14} más` : ''}</dd>` : '', h = f('Estilo', si('estilo')) + f('Dinámicas', si('dinamica')) + f('Personajes', si('personaje')) + f('Mazos', si('mazo')) + f('No te gusta', no);
  return `<div class="p-cab"><h2>Lo que sabemos de vos</h2>${irA('Corregir', 'gustos', 'mini')}</div>${h ? `<dl>${h}</dl>` : '<p class="gris">Todavía nada. Contestale a Grogu o marcá tus gustos: tardás un minuto y los mazos se ordenan solos.</p>'}`;
};
B.gustosCab = () => { const c = conocerte(), l = Object.entries(TOPES).map(([t, [tope, , n]]) => `${Math.min(c.n[t], tope)} de ${tope} ${n}`); return `<div class="p-cab"><h2>Cuánto te conoce Qui-Gon</h2></div>${teConoce()}<p class="gris">Sale de cuántas cosas distintas contestaste: ${unirY(l)}. ${c.nota < 7 ? 'Hasta llegar a 7, Grogu te pregunta más seguido.' : 'Ya te conoce bien: Grogu pregunta menos.'}</p>`; };
/* si no lo dijiste acá, de dónde salió */
const deDonde = (t, k) => { const x = gustos()[t]?.[k]; return !x || x.de === 'vos' ? '' : `<em>${x.de === 'grok' ? 'Lo dijiste en Grok' : 'Lo supone Ahsoka'}${x.por ? `: ${esc(x.por)}` : ''}</em>`; };
const filaGusto = (t, k, que, img = '') => `<li>${img}<span class="fg"><b>${esc(mayus(nombreGusto(t, k)))}</b>${que ? `<small>${esc(que)}</small>` : ''}${deDonde(t, k)}</span>${votar(t, k)}</li>`;
/* la cara de un personaje sale de su carta: el líder está acostado y la unidad, parada */
const retrato = n => { const c = carta(gente().get(n)?.id); return REALES && c ? `<span class="cara carta s ${colorCarta(c)} ${c.t === 'L' ? '' : 'unidad'}"><svg viewBox="0 0 48 48" aria-hidden="true">${EMBLEMA.vos}</svg><i><img src="${dibujo(c)}" alt="" loading="lazy" decoding="async" data-real></i></span>` : `<span class="cara letra s gris" aria-hidden="true"><b>${esc(apodo(n).replace(/^el /, '').slice(0, 2))}</b></span>`; };
/* primero lo que ya contestaste. El orden queda quieto mientras mirás la página, para que nada salte al tocarlo */
const quietos = (t, l) => { const o = U.gOrden ||= {}, si = k => votoDe(t, k) != null; o[t] ||= [...l.filter(si), ...l.filter(k => !si(k))]; return [...o[t].filter(k => l.includes(k)), ...l.filter(k => !o[t].includes(k))]; };
const listaG = (t, l, fila, art) => { const tope = enCelu() ? 8 : 16; return `<ul class="fgs par2">${(U.gTodos ? l : l.slice(0, tope)).map(fila).join('')}</ul>${l.length > tope ? btn(U.gTodos ? 'Ver menos' : `Ver ${art} ${l.length}`, 'gTodos', '', 'mini fino') : ''}`; };
const porNombre = t => (a, b) => nombreGusto(t, a).localeCompare(nombreGusto(t, b), 'es');
B.gEstilo = () => `<h2>Estilos</h2><ul class="fgs">${Object.entries(ESTILOS).map(([k, [, d]]) => filaGusto('estilo', k, d)).join('')}</ul>`;
B.gDinamica = () => `<h2>Dinámicas</h2>${listaG('dinamica', quietos('dinamica', Object.keys(DINAMICAS)), k => filaGusto('dinamica', k, DINAMICAS[k][2]), 'las')}`;
B.gPersonaje = () => `<h2>Personajes</h2><input type="search" class="buscar" data-i="buscaG" value="${esc(U.buscaG || '')}" placeholder="Buscar: Grogu, Dooku, Tarkin" aria-label="Buscar un personaje"><div data-b="gPersonajeL">${B.gPersonajeL()}</div>`;
B.gPersonajeL = () => { const q = llano(U.buscaG || ''), g = gente(), l = q ? [...g.keys()].filter(n => q.split(' ').every(p => llano(n + ' ' + apodo(n)).includes(p))).sort((a, b) => g.get(b).cartas - g.get(a).cartas).slice(0, 14) : quietos('personaje', [...new Set([...Object.keys(gustos().personaje), ...paraVos().map(x => x.g.p.lider)])].filter(n => n).sort(porNombre('personaje'))); return l.length ? listaG('personaje', l, n => filaGusto('personaje', n, q ? cant(g.get(n)?.cartas || 0, 'carta', 'cartas') : '', retrato(n)), 'los') : '<p class="gris">No encontré a nadie con ese nombre.</p>'; };
B.gMazo = () => `<h2>¿Cuáles jugarías?</h2>${listaG('mazo', quietos('mazo', [...new Set([...paraVos().map(x => x.id), ...Object.keys(gustos().mazo).filter(k => mazo(k)?.m && !esMio(k))])].sort(porNombre('mazo'))), id => filaGusto('mazo', id, `${mayus(ESTILOS[perfil(id)?.es]?.[0] || '')}. Gana ${cien(bueno(id).ev)} de cada 100`, cara(id, 's')), 'los')}`;
VISTAS.gustos = ([parte] = []) => `<div class="miga"><a href="#nuevos">${ic('volver')}Mazos nuevos</a></div>${heroe({ foto: 'h-desierto', jefe: 'ahsoka', color: 'amarillo', t: 'Tus gustos', lema: 'Marcá lo que te divierte y lo que no. Con esto Qui-Gon calcula cuánto te gustaría cada mazo.', dice: 'Si te conozco bien, te encuentro el mazo antes de que lo busques.' })}${partes('gustos', [
  ['preguntas', 'Preguntas', () => bloque('duda', 'panel b-oro pregunta') + bloque('gustosCab', 'panel b-oro')],
  ['estilos', 'Estilos', () => bloque('gEstilo', 'panel b-amarillo')],
  ['dinamicas', 'Dinámicas', () => bloque('gDinamica', 'panel b-amarillo')],
  ['personajes', 'Personajes', () => bloque('gPersonaje', 'panel b-amarillo')],
  ['mazos', 'Mazos', () => bloque('gMazo', 'panel b-amarillo')]
], parte)}`;
VISTAS.nuevos = ([parte] = []) => `${heroe({ foto: 'h-desierto', jefe: 'quigon', color: 'amarillo', t: 'Mazos nuevos', lema: 'Los que más ganan y los que más te van a gustar, para encontrar el próximo.', dice: 'Un mazo que gana y te aburre no lo vas a jugar. Buscá arriba, a la derecha.' })}${partes('nuevos', [
  ['mapa', 'El mapa', () => bloque('grafico', 'panel b-amarillo')],
  ['probar', 'Para probar', () => `${coleccion() ? '' : `<div class="aviso ancho">${cara('grievous', 's', 'amarillo')}<p><b>Todavía no sé qué cartas tenés</b><small>Con el archivo de tu colección de swudb te digo cuántas te faltan para cada mazo.</small></p>${irA('Subir mi colección', 'cartas/coleccion', 'mini')}</div>`}${bloque('nuevos', 'nuevos', 'div')}`],
  ['gustos', 'Tus gustos', () => `<div class="dos">${bloque('duda', 'panel b-oro pregunta')}${bloque('gustosRes', 'panel b-verde')}</div>`]
], parte)}`;
alTema('ajuste gusto nuevo decision coleccion marca meta mio mazo combo partida cruce foto', 'grafico', 'nuevos'); alTema('ajuste gusto decision nuevo mio mazo', 'duda', 'gustosRes', 'gustosCab', 'gEstilo', 'gDinamica', 'gPersonajeL', 'gMazo', 'grogu', 'sugeridas');
/* si cambia el ancho, las caras se acomodan de nuevo */
let relojPlano = 0, anchoVisto = window.innerWidth; addEventListener('resize', () => { clearTimeout(relojPlano); relojPlano = setTimeout(() => { if (innerWidth !== anchoVisto) { anchoVisto = innerWidth; pintar('grafico'); } }, 180); });
Object.assign(ACC, {
  gTodos: () => { U.gTodos = !U.gTodos; pintar('gDinamica', 'gPersonajeL', 'gMazo'); },
  gusto: d => { const v = +d.v, m = tusVotos(d.t)[d.id]; decirGusto(d.t, d.id, m === v ? null : v); },
  saltarDuda: d => { const g = doc('ajuste/gustos'), b = objeto(g) ? g : {}; poner('ajuste/gustos', { ...b, salto: { ...(objeto(b.salto) ? b.salto : {}), [`${d.t}:${d.id}`]: hoy() }, f: ahora() }); },
  nuevoSel: d => { U.nuevo = d.id; pintar('grafico'); $('.planos .sel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, todosP: () => { U.todosP = true; pintar('grafico'); }, ordenN: d => { U.ordenN = d.v; pintar('nuevos'); }, todosN: () => { U.todosN = !U.todosN; pintar('nuevos'); }
});
