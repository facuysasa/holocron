/* El Dojo: una mesa propia donde se enfrentan dos mazos con las reglas completas. Se juega de tres formas: vos contra la IA, IA contra IA, y batallas que propone Yoda y autorizás vos.
   En las tres, cada mazo juega con lo que sabe su agente. Acá está lo que comparten la app y el bot: ese saber, lo que deja cada partida, qué batalla conviene y en qué anda cada una. */

/* un mazo, con lo que necesita la mesa para jugarlo */
const delMazo = id => { const m = mazo(id); return { id, n: m.n, l: m.l, b: m.b, m: m.m, s: m.s || '' }; };

/* ---------- lo que sabe cada mazo cuando se sienta a la mesa ---------- */
/* hoja/<mazo> la escribe su agente (la primera sale de su lista): qué mano buscar, qué bajar en cada mano, qué guardar, qué carta vale más de lo que parece y qué matarle a cada rival.
   practica/<mazo> es lo que aprendió jugando acá: una corrección chica por carta, que se mueve un poco con cada partida */
const hojaDe = id => { const d = doc('hoja/' + id); return objeto(d) ? d : HOJAS_BASE[id] || null; };
const practicaDe = id => { const d = doc('practica/' + id); return objeto(d) ? d : { n: 0, g: 0, contra: {}, d: {} }; };
const saberDojo = id => ({ hoja: hojaDe(id), practica: { d: practicaDe(id).d }, combos: combosDe(id).map(([, c]) => ({ cartas: lista_(c.cartas), fuerza: nro(c.fuerza, 2) })) });
/* los combos que conoce: los que aprendió mirando partidas y los que están en su hoja, sin repetir */
function combosDojo(id) { const r = new Map(), pone = x => { const c = lista_(x.cartas).filter(k => /^[A-Z0-9]+:\d+$/.test(k)), k = c.slice().sort().join(); if (c.length > 1 && !r.has(k)) r.set(k, { n: texto(x.n, 90) || c.map(nombreCarta).join(' con '), cartas: c, que: texto(x.que, 400) }); }; combosDe(id).forEach(([, c]) => pone(c)); lista_(hojaDe(id)?.combos).filter(objeto).forEach(pone); return [...r.values()]; }
/* qué tan preparado llega, para contarlo en la pantalla */
function preparado(id) {
  const h = hojaDe(id), p = practicaDe(id), c = combosDojo(id), n = x => objeto(x) ? Object.keys(x).length : lista_(x).length; if (!h) return { hay: false, combos: c.length, n: p.n, g: p.g, f: p.f || '' };
  return { hay: true, base: !objeto(doc('hoja/' + id)) || !!h.primera, inicial: n(h.inicial), manos: n(h.curva), guarda: n(h.guardar) + n(h.desde), clave: n(h.clave), contra: n(h.contra), combos: c.length, n: p.n, g: p.g, f: [texto(h.f, 30), p.f || ''].sort().at(-1), hf: texto(h.f, 30), cambio: texto(h.cambio, 400), plan: texto(h.plan, 600), de: texto(h.de, 40), fuente: texto(h.fuente, 300) };
}
/* qué cambió en la lista después de la última hoja de su agente, sumando todos los cambios. La IA ya juega con la lista nueva, pero la hoja todavía no dice cómo */
function listaNueva(id) {
  const h = doc('hoja/' + id), t = x => Date.parse(x) || 0, d = new Map(); if (!objeto(h) || !t(h.f)) return null;
  for (const x of lista_(doc('mazo/' + id)?.hist)) if (objeto(x) && t(x.f) > t(h.f)) for (const [s, l] of [[1, x.entra], [-1, x.sale]]) for (const [n, c] of leerLista(texto(l, 900))) d.set(c, (d.get(c) || 0) + s * n);
  const de = s => [...d].filter(([, n]) => n * s > 0).map(([c, n]) => `${Math.abs(n)} ${nombreCarta(c)}`), entra = de(1), sale = de(-1); return entra.length || sale.length ? [entra.length && 'entra ' + unirY(entra), sale.length && 'sale ' + unirY(sale)].filter(Boolean).join('; ') : null;
}
/* suma lo que dejaron las partidas: a cada mazo, si ganó, contra quién y cuánto se movió el valor de sus cartas. Lo viejo se va olvidando de a poco, así una racha rara no queda para siempre.
   Con todo lo que haya jugado, a una carta no la mueve más que un punto de la hoja: la hoja la escribe el agente, y manda */
const OLVIDA = .98, TOPE_CARTA = .15;
function sumarPractica(datos, partidas) {
  for (const l of ['a', 'b']) {
    const id = datos[l].id, r = datos[otroLado(l)].id; if (!mazo(id)) continue; const p = practicaDe(id), d = { ...objeto(p.d) ? p.d : {} }, contra = { ...objeto(p.contra) ? p.contra : {} }, c = contra[r] || [0, 0]; let n = 0, g = 0;
    for (const x of partidas) { n++; if (x.gana === l) g++; const y = x.aprendio?.[l] || {}; for (const k of new Set([...Object.keys(d), ...Object.keys(y)])) d[k] = [0, 1].map(i => Math.round(1e4 * entre(-TOPE_CARTA, nro(d[k]?.[i]) * OLVIDA + nro(y[k]?.[i]), TOPE_CARTA)) / 1e4); }
    contra[r] = [c[0] + n, c[1] + g]; poner('practica/' + id, { n: nro(p.n) + n, g: nro(p.g) + g, contra, d: Object.fromEntries(Object.entries(d).filter(([, z]) => Math.abs(z[0]) > .001 || Math.abs(z[1]) > .001)), f: ahora() });
  }
}
/* entre qué números puede estar de verdad lo que gana, con las partidas que se jugaron (intervalo de Wilson, 95 de cada 100) */
const entreCuanto = (g, n) => { if (!n) return [0, 1]; const p = g / n, z = 1.96, q = 1 + z * z / n, m = (p + z * z / (2 * n)) / q, d = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / q; return [Math.max(0, m - d), Math.min(1, m + d)]; };

/* ---------- muchas partidas entre los mismos dos mazos ---------- */
/* junta lo que dejó cada una (gana, manos, quién arrancó, cuándo salió cada líder, qué cartas bajó cada uno, cuánto daño hizo cada una y cómo venían las bases) */
function sumarPartidas(lista) {
  const v = lista.filter(x => objeto(x) && /^[ab]$/.test(x.gana)), de = l => v.filter(x => x.gana === l), media = (x, f) => { const y = x.map(f).filter(z => z != null); return y.length ? Math.round(10 * y.reduce((s, z) => s + z, 0) / y.length) / 10 : null; };
  const s = { n: v.length, a: de('a').length, b: de('b').length, manos: media(v, x => x.manos), dura: { a: media(de('a'), x => x.manos), b: media(de('b'), x => x.manos) }, sale: [v.filter(x => x.sale).length, v.filter(x => x.sale && x.sale === x.gana).length], lider: {}, cartas: {}, hecho: {}, define: 0 };
  /* el daño que lleva hecho cada uno al terminar cada mano. Las que ya terminaron siguen contando con su último número, para no comparar partidas distintas */
  const hizo = (x, l, i) => { const h = lista_(x.hp), y = h[Math.min(i, h.length - 1)], o = l === 'a' ? 1 : 0; return y ? nro(x.vida?.[o], 30) - y[o] : null; }, M = Math.min(12, Math.max(0, ...v.map(x => lista_(x.hp).length)));
  for (const l of ['a', 'b']) {
    const o = otroLado(l), m = new Map(), sale = x => nro(x.lider?.[l]) || null; s.lider[l] = [media(de(l), sale), media(de(o), sale), v.filter(sale).length]; s.hecho[l] = Array.from({ length: M }, (_, i) => media(v, x => hizo(x, l, i)));
    for (const x of v) { const b = x.baja?.[l] || {}, d = x.dano?.[l] || {}; for (const c of new Set([...Object.keys(b), ...Object.keys(d)])) { const z = m.get(c) || [0, 0, 0, 0]; if (b[c] != null) { z[0]++; z[3] += b[c]; if (x.gana === l) z[1]++; } z[2] += nro(d[c]); m.set(c, z); } }
    s.cartas[l] = [...m].map(([c, z]) => [c, z[0], z[1], z[2], z[0] ? Math.round(10 * z[3] / z[0]) / 10 : 0]).sort((x, y) => y[2] - x[2] || y[1] - x[1]).slice(0, 26);
  }
  /* desde qué mano el que va arriba casi siempre termina ganando */
  if (s.n >= 8) for (let i = M - 2; i >= 0; i--) { const y = v.map(x => [hizo(x, x.gana, i), hizo(x, otroLado(x.gana), i)]).filter(z => z[0] !== z[1]), g = y.filter(z => z[0] > z[1]).length; if (y.length < s.n * .6 || g < y.length * .8) break; s.define = i + 1; }
  return s;
}
/* lo mismo, en oraciones. Solo dice lo que tiene partidas atrás; con pocas, casi todo puede ser casualidad */
function loQueSeVio(datos, s) {
  const N = l => datos[l].n, r = []; if (!s || !s.n) return r; const [sn, sg] = lista_(s.sale), una = c => nombreCarta(c);
  if (Math.min(s.a, s.b) >= 3 && Math.abs(s.dura.a - s.dura.b) >= 1) { const c = s.dura.a < s.dura.b ? 'a' : 'b'; r.push(`A ${N(c)} le convienen cortas: las que ganó duraron ${num(s.dura[c])} manos y las que perdió, ${num(s.dura[otroLado(c)])}.`); } else if (s.manos) r.push(`Duraron ${num(s.manos)} manos en promedio.`);
  if (sn >= 12) { const p = sg / sn; r.push(p >= .65 ? `Empezar pesó: el que arrancó ganó ${sg} de ${sn}.` : p <= .35 ? `Convino ir segundo: el que arrancó ganó solo ${sg} de ${sn}.` : `Empezar no definió: el que arrancó ganó ${sg} de ${sn}.`); }
  if (s.define > 1) r.push(`Desde la mano ${s.define}, el que iba arriba en daño casi siempre terminó ganando.`);
  for (const l of ['a', 'b']) { const [g, p] = s.lider[l]; if (g && p && Math.min(s.a, s.b) >= 3 && p - g >= .8) r.push(`${N(l)} necesita su líder temprano: lo desplegó en la mano ${num(g)} cuando ganó y en la ${num(p)} cuando perdió.`); }
  const pesa = ['a', 'b'].flatMap(l => s.cartas[l].filter(([, n]) => n >= 5 && s.n - n >= 5).map(([c, n, g]) => ({ l, c, n, g, o: s.n - n, h: s[l] - g })).map(z => ({ ...z, d: z.g / z.n - z.h / z.o }))).filter(z => Math.abs(z.d) >= .3).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 4);
  pesa.forEach(z => r.push(`Cuando ${N(z.l)} jugó ${una(z.c)}, ganó ${z.g} de ${z.n}. Sin jugarla, ${z.h} de ${z.o}.`));
  for (const l of ['a', 'b']) { const x = s.cartas[l].filter(z => z[2] >= 5).slice(0, 2); if (x.length) r.push(`Lo que más le pegó a la base de ${N(otroLado(l))}: ${unirY(x.map(z => `${una(z[0])} (${z[2]} en total)`))}.`); }
  return r;
}
/* de muchas partidas, cuáles vale la pena guardar para mirar: de cada uno, una típica que ganó y la más peleada */
function paraMirar(lista, cuantas = 2) {
  const r = []; for (const l of ['a', 'b']) { const v = lista.filter(x => x.gana === l), o = v.slice().sort((x, y) => x.manos - y.manos), falta = x => nro(x.bases?.[l === 'a' ? 0 : 1], 30); const e = [o[o.length >> 1], v.slice().sort((x, y) => falta(x) - falta(y))[0]].filter((x, i, t) => x && t.indexOf(x) === i); r.push(...e.slice(0, cuantas)); }
  return r;
}

/* ---------- las partidas de práctica ---------- */
/* juego/<id>: una partida entera. repeticion/<batalla>-<n>: una de las que se guardan de cada batalla */
const juego = (id, k) => { const g = doc(k ? `repeticion/${id}-${k}` : 'juego/' + id); return objeto(g) && objeto(g.datos) && g.datos.a && g.datos.b ? g : null; };
const juegos = () => docs('juego').filter(([, g]) => objeto(g) && objeto(g.datos) && g.datos.a && g.datos.b).sort((x, y) => texto(y[1].f).localeCompare(texto(x[1].f)));
const comoTermino = g => { const n = l => g.datos[l].n; if (g.serie) return `${n('a')} ganó ${g.serie.a} de ${g.serie.n}`; if (!g.gana) return 'Quedó sin terminar.'; return `${g.yo ? g.gana === g.yo ? 'Ganaste' : `Ganó ${n(g.gana)}` : `Ganó ${n(g.gana)}`} en la mano ${g.manos}${lista_(g.bases).length ? `, con su base en ${g.bases[g.gana === 'a' ? 0 : 1]}` : ''}.`.replace('Ganaste en', 'Ganaste en').replace(', con su base', g.yo && g.gana === g.yo ? ', con tu base' : ', con su base'); };
const relatoCorto = pasos => pasos.map(({ m, q, t, r }) => r?.length ? [m, q, t, r] : [m, q, t]);

/* conclusion/<id>: lo que sacaron los agentes de una batalla o de una partida tuya. { resumen, claves: [{ t, por }], proba, de, f } */
const conclusion = id => { const d = doc('conclusion/' + id); return objeto(d) && texto(d.resumen) ? d : null; };
/* tus partidas del Dojo que ningún agente estudió todavía: cada una enseña cómo jugás vos y cómo jugó él */
const dojoSinVer = () => juegos().filter(([id, g]) => g.yo && g.gana && !conclusion(id) && diasDesde(g.f) <= 21);
/* qué cambió en las hojas por esa batalla o esa partida */
const cambiosPor = (id, ms) => [...new Set(ms)].flatMap(m => { const h = hojaDe(m) || {}; return [h, ...lista_(h.hist)].filter(x => objeto(x) && x.cambio && texto(x.fuente).split('/').at(-1) === id).map(x => ({ m, t: texto(x.cambio, 500), f: x.f })); });

/* ---------- en qué anda cada batalla ---------- */
const dojo = id => { const d = doc('dojo/' + id); return objeto(d) ? d : {}; };
const batallas = () => docs('batalla').filter(([, x]) => objeto(x) && mazo(x.a) && mazo(x.b)).sort(porFecha);
const batalla = id => batallas().find(([k]) => k === id)?.[1];
/* propuesta, no, espera (autorizada, Grok todavía no arrancó), juega, piensa (terminó y faltan las conclusiones), lista o corte */
const enQueVa = id => { const v = decision('batalla-' + id).v, e = dojo(id).estado; return e === 'piensa' && conclusion(id) ? 'lista' : e || (v === 'si' ? 'espera' : v ? 'no' : 'propuesta'); };
const VA = { propuesta: 'Espera tu sí', no: 'No la quisiste', espera: 'Autorizada', juega: 'Se está jugando', piensa: 'Sacando conclusiones', lista: 'Terminada', corte: 'Quedó a medias' };
const idBatalla = (a, b) => { const x = `${a}-${b}-${hoy().slice(5).replace('-', '')}`; let id = x, n = 2; while (doc('batalla/' + id)) id = `${x}-${n++}`; return id; };
/* cuántas partidas lleva una batalla. Con veinte ya se ve quién manda, y se juegan en unos minutos */
const POR_BATALLA = 20;
/* lo que se guarda de una batalla: mientras se juega, el resumen de cada partida; al terminar, los números juntos y algunas partidas enteras para mirar. Devuelve [clave, documento] */
function docsDeBatalla(id, datos, lista, { en = 'app', sigue = false, n = POR_BATALLA } = {}) {
  const d = dojo(id), f = ahora(), corta = ({ dec, aprendio, semilla, relato, ...x }) => x, base = { en, n, f, de: { a: datos.a.n, b: datos.b.n }, arranco: d.arranco || f }; if (sigue) return [['dojo/' + id, { ...d, ...base, estado: 'juega', juegos: lista.map(corta) }]];
  const v = lista.filter(x => x.gana), ver = paraMirar(v.filter(x => x.dec)).map((x, i) => [i + 1, x]);
  return [...ver.map(([k, x]) => [`repeticion/${id}-${k}`, { datos: { ...datos, semilla: x.semilla }, yo: '', gana: x.gana, manos: x.manos, bases: x.bases, dec: x.dec, relato: x.relato, f, de: id }]), ['dojo/' + id, { ...d, ...base, estado: 'piensa', termino: f, juegos: v.map(x => ({ i: x.i, gana: x.gana, manos: x.manos, bases: x.bases })), res: sumarPartidas(v), ver: ver.map(([k, x]) => [k, x.gana, x.manos]) }]];
}
/* cuántas ganó cada uno */
const marcador = id => { const l = lista_(dojo(id).juegos).filter(x => objeto(x) && x.gana), n = q => l.filter(x => x.gana === q).length; return { a: n('a'), b: n('b'), son: l.length }; };

/* ---------- qué batalla conviene ---------- */
/* Enseña más la que junta tres cosas: los dos agentes conocen a fondo su mazo, del cruce entre ellos se sabe poco o todavía no le encontramos la vuelta, y ese rival se juega mucho. */
const A_FONDO = 6;
function delCruce(a, b, partidasA = partidasDe(a)) {
  const d = doc(`cruce/${a}/${b}`), x = objeto(d) ? d : {}, n = partidasA.filter(([g, s]) => quienEs(g[otroLado(s)]).id === b).length, pub = cruceDe(a, b)?.pub || [0, 0], t = pub[0] + pub[1], plan = lista_(x.ganar).length > 0;
  const hechas = batallas().filter(([k, y]) => y.a === a && y.b === b && ['piensa', 'lista'].includes(enQueVa(k))).length;
  return { n, t, plan, hechas, sabe: Math.min(1, .35 * plan + .15 * (objeto(x.mano) && Object.keys(x.mano).length > 2) + .3 * Math.min(1, n / 6) + .1 * Math.min(1, t / 30) + .35 * hechas) };
}
function mejoresBatallas(cuantas = 5) {
  const reciente = (a, b) => batallas().find(([k, y]) => y.a === a && y.b === b && diasDesde(y.f) < 14), l = [], M = Math.max(1, ...RIVALES().map(k => meta().uso[k] || 0));
  const lados = [...misMazos().filter(id => mazo(id).m).map(id => ({ id, de: 'windu', x: 1 })), ...paraVos().filter(x => decision('nuevo-' + x.id).v !== 'no').slice(0, 8).map(x => ({ id: x.id, de: 'quigon', x: entre(.2, x.para / 100, 1) }))];
  for (const { id: a, de, x } of lados) {
    const ca = conoce(a).nota, pa = partidasDe(a);
    for (const b of RIVALES()) {
      if (b === a || !mazo(b).m || mazo(a).publico === b) continue; const c = cruceDe(a, b), p = c?.p ?? bueno(a).ev, s = delCruce(a, b, pa), cb = conoce(b).nota, menos = Math.min(ca, cb), ya = reciente(a, b);
      if (ya && enQueVa(ya[0]) !== 'lista') continue;
      const cuesta = entre(0, (.52 - p) / .17, 1), v = x * entre(.05, (menos - 1.5) / (A_FONDO - 1.5), 1) * Math.sqrt((meta().uso[b] || 0) / M) * (.55 * (1 - s.sabe) + .45 * cuesta) * (ya ? .3 : 1);
      l.push({ a, b, de, v, p, ca, cb, s, afondo: menos >= A_FONDO });
    }
  }
  /* de cada mazo, primero la suya mejor: así no salen cinco del mismo */
  const veces = {}; return l.sort((x, y) => y.v - x.v).map(z => { const k = z.a, n = veces[k] = (veces[k] || 0) + 1; return { ...z, v: z.v / Math.sqrt(n) }; }).sort((x, y) => y.v - x.v).slice(0, cuantas).map(z => ({ ...z, por: porQueBatalla(z), busca: queBusca(z) }));
}
const porQueBatalla = ({ a, b, de, p, ca, cb, s, afondo }) => {
  const poco = [s.n ? `entre ellos vimos ${s.n === 1 ? 'una sola partida' : `${s.n} partidas`}` : 'entre ellos no vimos ninguna partida', s.plan ? '' : 'todavía no hay un plan escrito'].filter(Boolean), N = mazo(a).n, R = mazo(b).n;
  return `${de === 'quigon' ? `${N} es un mazo que te puede gustar. ` : ''}${afondo ? `A los dos los conocemos bien: ${N} ${num(ca)} de 10 y ${R} ${num(cb)}.` : `Conocemos a ${N} ${num(ca)} de 10 y a ${R} ${num(cb)}.`} ${p < .47 ? `Pero todavía no le encontramos la vuelta: le gana ${cien(p)} de cada 100${s.plan ? '' : ', y no hay un plan escrito'}.` : s.sabe < .5 ? `Pero ${unirY(poco)}.` : `El plan está escrito, y falta verlo probado en una mesa.`} ${R} es ${num(meta().uso[b] || 0)} de cada 100 rivales.`;
};
/* la pregunta que la batalla tiene que contestar */
const queBusca = ({ a, b, p }) => { const F = ficha(b), n = nombreCorto(mazo(b).l), h = F && F.n >= 4 ? Math.round(F.lider) : 0; return h > 1 && h < 9 ? `Cómo llegar a la mano ${h}, que es cuando despliega a ${n}, ${p < .47 ? 'sin quedar atrás' : 'con la partida de tu lado'}` : p < .47 ? `Cómo se le gana a ${mazo(b).n}` : `Si el plan contra ${mazo(b).n} funciona jugada por jugada`; };
