/* El Dojo: una mesa propia donde se enfrentan dos mazos con las reglas completas. Es del Conde Dooku. Se juega de tres formas: vos contra la IA, IA contra IA, y batallas que propone él y autorizás vos.
   En las tres, cada mazo juega con lo que sabe su agente. Acá está lo que comparten la app y el bot: ese saber, lo que deja cada partida, qué batalla conviene y en qué anda cada una. */

/* un mazo, con lo que necesita la mesa para jugarlo */
const delMazo = id => { const m = mazo(id); return { id, n: m.n, l: m.l, b: m.b, m: m.m, s: m.s || '' }; };

/* ---------- lo que sabe cada mazo cuando se sienta a la mesa ---------- */
/* hoja/<mazo> la escribe su agente (la primera sale de su lista): qué mano buscar, qué bajar en cada mano, qué guardar, qué carta vale más de lo que parece y qué matarle a cada rival.
   practica/<mazo> es lo que aprendió jugando acá: una corrección chica por carta, que se mueve un poco con cada partida */
const hojaDe = id => { const d = doc('hoja/' + id); return objeto(d) ? d : HOJAS_BASE[id] || null; };
const practicaDe = id => { const d = doc('practica/' + id); return objeto(d) ? d : { n: 0, g: 0, contra: {}, d: {} }; };
const saberDojo = (id, conLecciones = true) => ({ hoja: conLecciones ? { ...hojaDe(id), reglas: reglasDojo(id) } : hojaDe(id), practica: { d: practicaDe(id).d }, combos: combosDe(id).map(([, c]) => ({ cartas: lista_(c.cartas), fuerza: nro(c.fuerza, 2) })) });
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

/* ---------- una mesa y una jugada, en palabras ---------- */
/* las fichas no son cartas de la lista: el motor las llama así */
const FICHAS = { 'ficha:battle-droid': 'Battle Droid', 'ficha:clone-trooper': 'Clone Trooper', 'ficha:tie-fighter': 'TIE Fighter', 'ficha:xwing': 'X-Wing', 'ficha:spy': 'Spy', 'ficha:mandalorian': 'Mandalorian', 'ficha:beast': 'Beast', 'ficha:shield': 'Escudo', 'ficha:experience': 'Experiencia', 'ficha:advantage': 'Ventaja', 'ficha:weakness': 'Debilidad' };
const nombreEnMesa = c => FICHAS[c] || nombreCarta(c);
/* la mesa en palabras, como la ve quien mira. Va con cada mensaje, para que Dooku sepa de qué se habla sin tener la partida adelante. En una partida en juego no dice qué tiene la IA en la mano */
function mesaEnPalabras(z, ver) {
  const u = x => `${x.n || nombreEnMesa(x.c)} ${x.p}/${x.v - x.d}${x.ag ? ' agotada' : ''}${x.cen ? ' centinela' : ''}${x.mej?.length ? ` con ${unirY(x.mej.map(y => y.n || nombreEnMesa(y.c)))}` : ''}`;
  return ['a', 'b'].map(l => {
    const x = ver[l], m = [...x.tierra, ...x.espacio].map(u), mano = z.vivo && z.yo && l !== z.yo ? [] : x.mano.filter(Boolean).map(c => c.n || nombreEnMesa(c.c));
    return `${z.yo === l ? 'El jugador, con ' : z.yo ? 'La IA, con ' : ''}${z.datos[l].n}: base en ${Math.max(0, x.base)}, ${x.rec[0]} de ${x.rec[1]} recursos libres, ${mano.length ? `en la mano ${unirY(mano)}` : cant(x.mano.length, 'carta en la mano', 'cartas en la mano')}, ${m.length ? `en la mesa ${m.join(', ')}` : 'nada en la mesa'}${x.lider?.enMesa ? ', líder desplegado' : ''}${x.ini ? ', con la iniciativa' : ''}.`;
  }).join('\n');
}
/* con qué, a quién: «atacar a Baylan Skoll con Yaddle» */
const blancoDicho = a => a === 'base' ? 'la base' : a === 'mibase' ? 'su propia base' : nombreEnMesa(texto(a, 60).split(' ').at(-1));
const hacerDicho = (x, a) => { const n = x.con ? nombreEnMesa(x.con) : '', b = a || x.a?.at(-1) || '', d = b ? blancoDicho(b) : '', al = d && !/^(la|su) /.test(d) ? `a ${d}` : d; return { ataca: `atacar ${al || 'la base'} con ${n}`, juega: `jugar ${n}${d ? `, eligiendo ${al}` : ''}`, usa: `usar a ${n}${d ? `, eligiendo ${al}` : ''}`, despliega: 'desplegar a su líder', pasa: 'pasar', iniciativa: 'tomar la iniciativa' }[x.haz] || ''; };
/* la acción sin su blanco: «Atacar con Yaddle» */
const sinBlanco = x => ({ ataca: `atacar con ${nombreEnMesa(x.con)}`, juega: `jugar ${nombreEnMesa(x.con)}`, usa: `usar a ${nombreEnMesa(x.con)}` })[x.haz] || hacerDicho(x);
/* una jugada de esas con lo que se elige adentro: como la entiende la IA (j) y en palabras (t). op: el blanco, o el texto del botón */
const jugadaElegida = (x, op = '') => { const a = x.op.some(y => y.a === op) ? op : '', b = a || x.a?.at(-1) || ''; return { j: { haz: x.haz, ...(x.con ? { con: x.con } : {}), ...(b ? { a: [b] } : {}) }, t: x.op.length && !op ? sinBlanco(x) : a || !x.op.length ? hacerDicho(x, a) : `${sinBlanco(x)}, eligiendo «${op}»` }; };
const blancosDe = x => { const m = new Map(); for (const y of x.op) { const k = y.a || y.t; if (k && !m.has(k)) m.set(k, y.a ? blancoDicho(y.a) + (/^propia /.test(y.a) && x.op.some(z => z.a === y.a.replace('propia', 'rival')) ? ', la suya' : '') : y.t); } return [...m]; };

/* ---------- lo que le enseñás ---------- */
/* leccion/<id>: una jugada que alguien marcó en el Dojo. { mazo: el que la jugó, rival, l: su lado, juego, n: la decisión, m: la mano, de: 'vos', 'dooku' o el agente que la marcó, v: 'mal' | 'bien', hizo: qué pasó, en palabras,
   fue y mejor: la jugada y la que había que hacer, como { haz, con, a }, dice: esa jugada mejor en palabras, por: el porqué, f, datos y dec: para volver a armar esa mesa }. No se reescribe: si te arrepentís, queda con «fuera».
   examen/<mazo>: { r: { <lección>: { f, ok, bien, de, hace, quien, no } } }. ok: con su hoja de hoy ya juega así. no: por qué su agente no está de acuerdo */
const lecciones = (m = '') => docs('leccion').filter(([, x]) => objeto(x) && x.mazo && objeto(x.fue) && !x.fuera && (!m || x.mazo === m)).map(([id, x]) => ({ id, ...x })).sort((a, b) => fecha(b.f) - fecha(a.f));
const examenDe = x => { const e = doc('examen/' + x.mazo)?.r?.[x.id]; return objeto(e) ? e : null; };
/* en qué anda: anotada (la IA ya la respeta en ese cruce, y falta que su agente la estudie), respeta (volvió a esa mesa y le hizo caso), aprendida (volvió solo con su hoja y jugó bien), falla (su agente la trabajó y todavía no le sale), discute, o propuesta (la marcó Dooku u otro agente: la IA la usa recién cuando el de ese mazo la pasa a la hoja) */
const comoVa = x => { const e = examenDe(x), p = objeto(x.prueba) ? x.prueba : null, h = deLaHoja(x); return e?.ok ? 'aprendida' : e?.no ? 'discute' : e && h ? 'falla' : x.de !== 'vos' && !h ? 'propuesta' : p ? p.ok ? 'respeta' : 'falla' : 'anotada'; };
const COMO_VA = { anotada: 'Anotada', respeta: 'Ya la respeta', aprendida: 'Aprendida', falla: 'Todavía no le sale', discute: 'No está de acuerdo', propuesta: 'Propuesta' };
/* las reglas de la hoja que salieron de esa lección */
const deLaHoja = x => lista_(hojaDe(x.mazo)?.reglas).some(r => objeto(r) && saleDe(r).includes(x.id));
/* de qué lecciones salió una regla. También vale escrito «leccion/…» */
const saleDe = r => [r?.de].flat().filter(Boolean).map(k => texto(k, 90).replace(/^leccion\//, ''));
/* una carta tiene un número por cada versión especial, y el motor solo conoce el principal. Lo mismo, con ese en todos lados */
const conPrincipal = x => typeof x === 'string' ? /^[A-Z0-9]{2,5}:\d{1,4}$/.test(x) ? uno(x) : x : Array.isArray(x) ? x.map(conPrincipal) : objeto(x) ? Object.fromEntries(Object.entries(x).map(([k, y]) => [conPrincipal(k), conPrincipal(y)])) : x;
/* todo lo que lleva un mazo, con su líder y su base */
const llevaMazo = id => { const m = mazo(id); return m?.m ? [m.l, m.b, ...[m.m, m.s].flatMap(l => leerLista(l || '').map(([, c]) => c))].filter(Boolean).map(uno) : []; };
/* qué cartas puede nombrar cada parte de una regla: las del mazo, y en el blanco y enfrente también las de esos rivales. null: falta alguna lista, y no se sabe */
function puedeNombrar(id, r, parte, lleva = llevaMazo) {
  const suyas = ['a', 'enfrente'].includes(parte), yo = parte === 'enfrente' ? [] : lleva(id), ellos = suyas ? [r.contra].flat().filter(Boolean).map(k => lleva(k)) : [];
  return parte !== 'enfrente' && !yo.length || suyas && (!ellos.length || ellos.some(l => !l.length)) ? null : [...yo, ...ellos.flat()];
}
const NOMBRAN = ['con', 'a', 'hay', 'falta', 'enfrente'];
/* Las reglas, con las cartas que de verdad se cruzan en esa mesa. Hay cartas distintas con el mismo nombre, y si la regla nombra la otra la IA no la cumple nunca. Vale la de la lección de donde salió; si no, la única con ese nombre que se puede cruzar */
function reglasSanas(id, l) {
  const listas = new Map(), lleva = k => { if (!listas.has(k)) listas.set(k, llevaMazo(k)); return listas.get(k); }, nom = c => carta(c)?.n, van = (r, p) => [r[p]].flat().filter(Boolean).map(c => uno(texto(c, 20)));
  const pide = (r, p) => p !== 'con' && p !== 'a' ? [] : saleDe(r).map(k => doc('leccion/' + k)).filter(x => objeto(x) && x.mazo === id).flatMap(x => [x.mejor, x.fue]).filter(j => objeto(j) && j.haz === r.haz).flatMap(j => p === 'con' ? j.con || [] : lista_(j.a).map(a => texto(a, 40).split(' ').at(-1))).filter(c => carta(c)).map(uno);
  return l.map(r => {
    if (!objeto(r)) return r; const n = {};
    for (const p of NOMBRAN) {
      const v = van(r, p); if (!v.some(c => carta(c))) continue; const E = pide(r, p), P = puedeNombrar(id, r, p, lleva);
      /* si esa carta ya está en esta regla, o en otra de la misma lección, la distinta es a propósito */
      const ya = v.some(c => E.includes(c)) || l.some(y => objeto(y) && y !== r && y.haz === r.haz && saleDe(y).some(k => saleDe(r).includes(k)) && van(y, p).some(c => E.includes(c)));
      const x = v.map(c => { const e = !ya && carta(c) && E.find(y => nom(y) === nom(c)); if (e || !carta(c) || !P || P.includes(c)) return e || c; const m = [...new Set(P.filter(y => nom(y) === nom(c)))]; return m.length === 1 ? m[0] : c; });
      if (x.some((c, i) => c !== [r[p]].flat().filter(Boolean)[i])) n[p] = Array.isArray(r[p]) ? [...new Set(x)] : x[0];
    }
    return Object.keys(n).length ? { ...r, ...n } : r;
  });
}
/* las cartas de una regla que nunca se van a cruzar ahí: así como está, la IA no la cumple. Dice cada una y en qué mazos tendría que estar */
const noSeCruzan = (id, r) => NOMBRAN.flatMap(p => { const P = puedeNombrar(id, r, p), en = [...(p === 'enfrente' ? [] : [id]), ...(p === 'a' || p === 'enfrente' ? [r.contra].flat().filter(Boolean) : [])]; return P ? [r[p]].flat().filter(c => c && carta(c) && !P.includes(uno(c))).map(c => [c, en]) : []; });
/* cuántas unidades hay de cada lado y cómo están las bases, desde un lado */
const cuentaMesa = (ver, l) => { const o = l === 'a' ? 'b' : 'a', u = x => x.tierra.length + x.espacio.length; return { mias: u(ver[l]), suyas: u(ver[o]), mibase: ver[l].base, subase: ver[o].base }; };
/* una lección dicha como regla: preferir la jugada buena y evitar la otra, contra ese rival y alrededor de esa mano. Vale desde que la escribís, y hasta que su agente la piense y ponga en la hoja una mejor.
   Pasar y tomar la iniciativa no nombran ninguna carta: sin más, la IA lo haría siempre. Por eso esas valen solo en esa mano, con la mesa como estaba y con la otra carta disponible */
function reglasDeLeccion(x) {
  const m = Math.max(1, nro(x.m, 1)), M = objeto(x.mesa) ? x.mesa : null, suelta = j => ['pasa', 'iniciativa'].includes(j.haz), cuando = (j, otra) => !suelta(j) ? { desde: Math.max(1, m - 1), hasta: m + 1 } : { desde: m, hasta: m, ...(M ? { mias: [nro(M.mias), nro(M.mias)], suyas: [nro(M.suyas), nro(M.suyas)] } : {}), ...(otra?.con && otra.haz !== 'despliega' ? { hay: [otra.con] } : {}) };
  const una = (j, v, otra) => objeto(j) && j.haz ? [{ haz: j.haz, ...(j.con ? { con: j.con } : {}), ...(lista_(j.a).length ? { a: texto(j.a[0], 40).split(' ').at(-1) } : {}), v, contra: [x.rival], ...cuando(j, otra), por: texto(x.por, 240) || 'Me lo enseñaste vos.', de: x.id }] : [];
  const f = entre(1, nro(x.fuerza, x.v === 'bien' ? 2 : 3), 6); return x.v === 'bien' ? una(x.fue, f) : [...una(x.mejor, f, x.fue), ...una(x.fue, -f, x.mejor)];
}
/* todo lo que la IA respeta con ese mazo: las reglas de su hoja y tus lecciones que la hoja todavía no recogió. Las que propone un agente esperan a que el de ese mazo las apruebe */
const reglasDojo = id => { const h = reglasSanas(id, lista_(hojaDe(id)?.reglas).filter(objeto)), ya = new Set(h.flatMap(saleDe)); return [...h, ...lecciones(id).filter(x => x.de === 'vos' && !ya.has(x.id)).slice(0, 40).flatMap(reglasDeLeccion)]; };

/* una regla, como la diría una persona: «Contra Mace azul, en la mano 4, prefiere atacar la base con Yaddle» */
const BLANCO = { base: 'la base', mibase: 'su propia base', unidad: 'una unidad', lider: 'al líder', propia: 'una unidad propia', rival: 'una unidad del rival', chica: 'una unidad chica', grande: 'una unidad grande', centinela: 'al Centinela' };
function reglaEnPalabras(r) {
  const v = nro(r.v), c = x => [x].flat().filter(Boolean).map(k => BLANCO[k] || nombreCarta(uno(texto(k, 20)))), con = unirO(c(r.con)), a = unirO(c(r.a)), al = a && !/^(la|su|una|al) /.test(a) ? `a ${a}` : a, tope = ([x, y], n) => x == null || x < -90 ? `en ${y} o menos` : y == null || y > 90 ? `en ${x} o más` : `entre ${x} y ${y}`;
  const hace = { ataca: `atacar${al ? ` ${al}` : ''}${con ? ` con ${con}` : ''}`, juega: `jugar ${con || 'una carta'}${al ? ` eligiendo ${al}` : ''}`, usa: `usar ${con || 'una habilidad'}${al ? ` eligiendo ${al}` : ''}`, despliega: 'desplegar a su líder', pasa: 'pasar', iniciativa: 'tomar la iniciativa' }[r.haz] || r.haz;
  const d = nro(r.desde), h = nro(r.hasta), un = ([x, y]) => x === y ? x === 1 ? 'una unidad' : `${x} unidades` : x == null || x <= 0 ? y === 1 ? 'una unidad o ninguna' : `${y} unidades o menos` : y == null || y > 90 ? x === 1 ? 'al menos una unidad' : `${x} unidades o más` : `${x} a ${y} unidades`, nada = l => l[0] === 0 && l[1] === 0, si = [r.contra && [r.contra].flat().length && `contra ${unirO([r.contra].flat().map(k => mazo(k)?.n || k))}`, d && h && d === h ? `en la mano ${d}` : d > 1 && h ? `entre las manos ${d} y ${h}` : d > 1 ? `desde la mano ${d}` : h ? `hasta la mano ${h}` : '',
    r.mibase && `con su base ${tope(r.mibase)}`, r.subase && `con la base del rival ${tope(r.subase)}`, r.mias && (nada(r.mias) ? 'sin unidades en la mesa' : `con ${un(r.mias)} en la mesa`), r.suyas && (nada(r.suyas) ? 'si el rival no tiene unidades' : `si el rival tiene ${un(r.suyas)}`), r.hay && `si tiene a ${unirY(c(r.hay))}`, r.falta && `si no tiene a ${unirO(c(r.falta))}`, r.enfrente && `si enfrente está ${unirY(c(r.enfrente))}`, r.ini === true && 'cuando tiene la iniciativa', r.ini === false && 'cuando no tiene la iniciativa'].filter(Boolean);
  const q = v >= 2.5 ? ['pasa', 'iniciativa'].includes(r.haz) ? 'busca' : 'siempre que puede, busca' : v >= 1.5 ? 'prefiere' : v > 0 ? 'se inclina por' : v <= -2.5 ? 'no quiere' : v <= -1.5 ? 'evita' : 'trata de no'; return mayus([...si, `${q} ${hace}`].join(', ')) + '.';
}
const unirO = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + (/^h?o/i.test(a.at(-1)) ? ' u ' : ' o ') + a.at(-1);
/* cuántos comentarios dejaste sobre ese mazo contra cada rival: las lecciones y lo que escribiste sobre una partida entre ellos. El mensaje que acompaña a una lección no se cuenta dos veces */
function comentariosDe(a) { const r = new Map(), suma = (x, y) => { const o = x === a ? y : y === a ? x : ''; if (o) r.set(o, (r.get(o) || 0) + 1); }; for (const x of lecciones()) if (x.de === 'vos') suma(x.mazo, x.rival); for (const [, m] of docs('mensaje')) if (m?.de === 'vos' && objeto(m.mesa) && m.mesa.a && !m.mesa.leccion) suma(m.mesa.a, m.mesa.b); return r; }

/* ---------- qué tan seguido hace eso ---------- */
/* Lo que dicen las partidas grabadas de ese mazo sobre una jugada: { n: cuántas partidas son, t: [oraciones], raro: por qué llama la atención, si llama }. Siempre dice de cuántas sale, y con menos de cuatro no saca conclusiones */
function habitual(id, { tipo, c = [], m = 0 } = {}) {
  const M = mazo(id), l = M ? partidasDe(id).filter(([g]) => g.r?.length) : [], n = l.length, N = M?.n || '', k = c[0] && carta(c[0]) ? uno(c[0]) : '', q = k ? nombreCarta(k) : '', de = `${n === 1 ? 'la única partida grabada' : `las ${n} partidas grabadas`} de ${N}`; if (!M) return { n: 0, t: [], raro: '' };
  if (!n) return { n, t: [`Todavía no tenemos partidas grabadas de ${N}.`], raro: '' }; if (['usa', 'pasa'].includes(tipo)) return { n, t: ['Las grabaciones no anotan cuándo se usa una habilidad ni cuándo se pasa, así que eso no lo puedo contar.'], raro: '' };
  const evs = l.map(([g, s]) => ({ gana: g.gana === s, manos: g.r.length, e: g.r.flatMap(y => y.e.filter(e => e[0] === s).map(e => [y.n, e[1], e[2] ? uno(e[2]) : ''])) })), poco = n < 4, medio = v => v.slice().sort((a, b) => a - b)[v.length >> 1], cuantas_ = (x, de_) => `${x} de ${de_}`;
  const cuando_ = v => { const o = v.slice().sort((a, b) => a - b), a = o[Math.floor((o.length - 1) * .25)], b = o[Math.ceil((o.length - 1) * .75)]; return v.length < 3 ? `en la mano ${unirY([...new Set(o)].map(String))}` : a === b ? `casi siempre en la mano ${a}` : `casi siempre entre la mano ${a} y la ${b}`; };
  if (tipo === 'juega' && k) {
    const si = evs.map(x => ({ ...x, m: x.e.find(e => e[1] === 'j' && e[2] === k)?.[0] })), van = si.filter(x => x.m), no = si.filter(x => !x.m), v = van.map(x => x.m); if (!van.length) return { n, t: [`En ${de}, nadie jugó a ${q}.`], raro: n >= 8 ? `En ${de}, nadie jugó a ${q}` : '' };
    const g = van.filter(x => x.gana).length, o = no.filter(x => x.gana).length, raro = van.length >= 5 && m && m <= Math.min(...v) - 2 ? `Jugó a ${q} en la mano ${m}, y en ${de} nunca salió antes de la ${Math.min(...v)}` : '';
    return { n, raro, t: [`En ${de}, ${q} salió en ${van.length === n ? n === 1 ? 'esa' : 'todas' : van.length}, ${cuando_(v)}.`, van.length >= 4 && no.length >= 4 ? `Ganó ${cuantas_(g, van.length)} cuando la jugó y ${cuantas_(o, no.length)} cuando no.` : van.length >= 4 ? `Ganó ${cuantas_(g, van.length)}.` : poco ? 'Son pocas para sacar conclusiones.' : ''].filter(Boolean) };
  }
  if (tipo === 'despliega') { const v = evs.map(x => x.e.find(e => e[1] === 'l')?.[0]).filter(Boolean); if (!v.length) return { n, t: [`En ${de}, no llegó a desplegar a su líder.`], raro: '' }; const x = medio(v), sin = n - v.length; return { n, t: [`En ${de}, desplegó a su líder en ${v.length === n ? 'todas' : v.length}, ${cuando_(v)}.`, sin && !poco ? `En ${sin === 1 ? 'una terminó' : `${sin} terminó`} antes de desplegarlo.` : ''].filter(Boolean), raro: v.length >= 5 && m && Math.abs(m - x) >= 2 ? `Desplegó a su líder en la mano ${m}, y en ${de} lo normal es la ${x}` : '' }; }
  if (tipo === 'ataca' && k) {
    const base = evs.reduce((s, x) => s + x.e.filter(e => e[1] === 'b' && e[2] === k).length, 0), un = evs.reduce((s, x) => s + x.e.filter(e => e[1] === 'a' && e[2] === k).length, 0), t = base + un, aBase = !c[1] || carta(c[1])?.t === 'B'; if (!t) return { n, t: [`En ${de}, ${q} no llegó a atacar.`], raro: '' };
    const p = (aBase ? base : un) / t; return { n, t: [`En ${de}, ${q} atacó ${cant(t, 'vez', 'veces')}: ${base} a la base y ${un} a una unidad.`], raro: t >= 10 && p <= .12 ? `${q} casi nunca ataca ${aBase ? 'la base' : 'a una unidad'}: lo hizo ${aBase ? base : un} de ${t} veces en ${de}` : '' };
  }
  if (tipo === 'iniciativa') { const R = evs.reduce((s, x) => s + x.manos, 0), i = evs.reduce((s, x) => s + new Set(x.e.filter(e => e[1] === 'i').map(e => e[0])).size, 0); return { n, t: [`En ${de}, tomó la iniciativa en ${cuantas_(i, `${R} manos`)}.`], raro: '' }; }
  return { n, t: [], raro: '' };
}
/* lo que dice el plan de tu mazo sobre esa carta del rival */
const avisoDe = (mio, rival, c) => { const x = doc(`cruce/${mio}/${rival}`), k = c && carta(c) ? uno(c) : '', y = k && lista_(objeto(x) ? x.cuidado : []).find(z => Array.isArray(z) && carta(z[0]) && uno(z[0]) === k); return y ? texto(y[1], 400) : ''; };

/* ---------- las partidas de práctica ---------- */
/* juego/<id>: una partida entera. repeticion/<batalla>-<n>: una de las que se guardan de cada batalla */
const juego = (id, k) => { const g = doc(k ? `repeticion/${id}-${k}` : 'juego/' + id); return objeto(g) && objeto(g.datos) && g.datos.a && g.datos.b ? g : null; };
/* de qué partida habla un mensaje o una lección: las de una serie llevan el nombre de la serie y su número */
const partirMesa = c => { c = texto(c, 90); const m = c.match(/^(.+)-(\d+)$/); return m && !doc('juego/' + c) && doc('repeticion/' + c) ? [m[1], m[2]] : [c]; };
const juegos = () => docs('juego').filter(([, g]) => objeto(g) && objeto(g.datos) && g.datos.a && g.datos.b).sort((x, y) => texto(y[1].f).localeCompare(texto(x[1].f)));
const comoTermino = g => { const n = l => g.datos[l].n; if (g.serie) return `${n('a')} ganó ${g.serie.a} de ${g.serie.n}`; if (!g.gana) return 'Quedó sin terminar.'; return `${g.yo ? g.gana === g.yo ? 'Ganaste' : `Ganó ${n(g.gana)}` : `Ganó ${n(g.gana)}`} en la mano ${g.manos}${lista_(g.bases).length ? `, con su base en ${g.bases[g.gana === 'a' ? 0 : 1]}` : ''}.`.replace('Ganaste en', 'Ganaste en').replace(', con su base', g.yo && g.gana === g.yo ? ', con tu base' : ', con su base'); };
/* un partido es la primera partida y sus revanchas con side. En datos.partido: de, el id de la primera; n, qué número es esta; va, cuántas había ganado cada uno antes; side, qué cambió cada uno de la lista con la que empezó.
   Acá suma cómo quedó: va ya cuenta esta partida, y recien dice si alguien llegó justo ahora a dos */
function partidoDe(g) { const p = objeto(g.datos.partido) ? g.datos.partido : {}, l = lista_(p.va), antes = [nro(l[0]), nro(l[1])], va = [antes[0] + (g.gana === 'a' ? 1 : 0), antes[1] + (g.gana === 'b' ? 1 : 0)]; return { de: texto(p.de, 60), n: Math.max(1, nro(p.n, 1)), antes, va, side: objeto(p.side) ? p.side : {}, recien: Math.max(...va) === 2 && Math.max(...antes) < 2 }; }
/* todas las del mismo partido, en orden */
const delPartido = id => { const g = juego(id), de = g && (partidoDe(g).de || id); return g ? juegos().filter(([k, x]) => k === de || partidoDe(x).de === de).sort((x, y) => partidoDe(x[1]).n - partidoDe(y[1]).n || texto(x[1].f).localeCompare(texto(y[1].f))) : []; };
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

/* ---------- si la IA mejora ---------- */
/* Una vez por semana, la IA con lo que sabe hoy juega contra la IA del primer día, y queda en avance/<fecha>. De cada cruce se juegan dos partidas con las mismas cartas, y en la segunda se cambia de lado quién sabe lo de hoy: lo único distinto es lo que aprendieron los agentes.
   El primer día de un mazo público es su HOJAS_BASE, que por eso ya no se toca. El de un mazo tuyo, o el de un rival nuevo, es patron/<mazo>: lo que sabía antes de la primera corrección */
const CADA_MEDIDA = 7, POR_MEDIDA = 200, PRIMER_AVANCE = '2026-12-26';
const CAMPOS_IA = ['inicial', 'curva', 'guardar', 'recurso', 'clave', 'elige', 'estilo', 'combos', 'contra', 'desde', 'reglas'];
/* sin campos vacíos y siempre en el mismo orden: así dos hojas iguales se ven iguales */
const enOrden = x => Array.isArray(x) ? x.map(enOrden) : objeto(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, enOrden(x[k])]).filter(([, y]) => y != null && !(typeof y === 'object' && !Object.keys(y).length))) : x;
/* de una hoja, solo lo que la IA usa al jugar */
const loQueJuega = h => enOrden(Object.fromEntries(CAMPOS_IA.map(c => [c, h?.[c]])));
const fotoDe = id => { const s = saberDojo(id); return { ...s, hoja: loQueJuega(s.hoja) }; };
const primerDia = id => { const p = doc('patron/' + id)?.s; return objeto(p) && objeto(p.hoja) ? p : HOJAS_BASE[id] ? { hoja: loQueJuega(HOJAS_BASE[id]), practica: { d: {} }, combos: [] } : null; };
/* los mazos que hoy se juegan distinto que el primer día. Lo que la IA aprende sola, partida a partida, entra en la medida, pero mueve tan poco que no alcanza para estar acá */
const cambiados = () => [...new Set([...misMazos(), ...RIVALES(), ...docs('hoja').map(([k]) => k)])].filter(id => { const a = mazo(id)?.m && primerDia(id), b = a && fotoDe(id), f = x => JSON.stringify(enOrden({ h: x.hoja, c: x.combos })); return a && f(a) !== f(b); });
/* las medidas terminadas, de la última a la primera, y la que está a medias */
const avances = () => docs('avance').filter(([f, d]) => esDia(f) && objeto(d) && d.v && nro(d.n) > 0).sort((a, b) => b[0].localeCompare(a[0]));
const avanceEnCurso = () => { const u = avances()[0]?.[0] || '', x = docs('avance').filter(([f, d]) => esDia(f) && objeto(d) && !d.v && f > u && diasDesde(f) <= CADA_MEDIDA + 2).sort((a, b) => b[0].localeCompare(a[0]))[0]; return x ? { id: x[0], n: nro(x[1].n), van: nro(x[1].van) } : null; };
/* toca una vez por semana, y solo si alguna hoja cambió desde la última */
function tocaMedir() {
  const u = avances()[0]?.[0] || PRIMER_AVANCE, van = cambiados(), dias = diasDesde(u), nuevas = van.filter(id => elDia(doc('hoja/' + id)?.f || '') >= u || lecciones(id).some(x => x.de === 'vos' && elDia(x.f) >= u));
  return { toca: dias >= CADA_MEDIDA && nuevas.length > 0, dias, ultima: u, van, nuevas };
}
/* qué cruces se juegan: todos contra todos entre los que cambiaron, así cada partida prueba dos hojas a la vez. Si son pocos, completan los rivales más jugados */
function crucesMedida(pares, van = cambiados(), no = []) {
  const si = van.filter(k => !no.includes(k)), l = [...si, ...masJugados(12).filter(k => !van.includes(k) && !no.includes(k) && mazo(k)?.m).slice(0, Math.max(0, 6 - si.length))], R = []; if (!si.length || l.length < 2) return R; if (l.length % 2) l.push('');
  for (let v = 0; R.length < pares; v++) { for (let i = 0; i < l.length / 2 && R.length < pares; i++) { const a = l[i], b = l[l.length - 1 - i]; if (a && b && (si.includes(a) || si.includes(b))) R.push(v % 2 ? [b, a] : [a, b]); } l.splice(1, 0, l.pop()); }
  return R;
}
/* la cuenta. l: [número de partida, quién ganó]. En las pares, el primero del cruce juega con lo de hoy; en las impares, el segundo. Se cuentan solo los pares completos.
   Entre dos IA iguales cada una gana una de las dos: cuánto se apartan los pares de eso da el margen, que es de 95 de cada 100. «mazos»: con lo de hoy ganó, con lo del primer día ganó, de cuántas cada vez.
   «bajan»: los mazos que juegan peor, sin contar lo que cambió el de enfrente. Con tan pocas partidas de cada uno, solo se ve si una hoja rompió algo */
function cuentaMedida(cruces, l) {
  const P = new Map(), M = {}, D = []; for (const [i, g] of l) if (g === 'a' || g === 'b') { const k = i >> 1; if (!P.has(k)) P.set(k, []); P.get(k)[i & 1] = g; }
  for (const [k, x] of P) { if (!x[0] || !x[1] || !cruces[k]) continue; const par = cruces[k]; par.forEach((id, j) => { const yo = j ? 'b' : 'a', m = M[id] ||= [0, 0, 0]; m[0] += +(x[j] === yo); m[1] += +(x[1 - j] === yo); m[2]++; }); D.push([par[0], par[1], +(x[0] === 'a') - +(x[1] === 'a')]); }
  const m = D.length, gana = D.reduce((s, x) => s + 1 + x[2], 0), n = 2 * m, p = n ? gana / n : .5, varia = m > 1 ? (D.reduce((s, x) => s + (1 + x[2] - 2 * p) ** 2, 0) + .25) / (m - 1) : 1, error = 1.96 * Math.sqrt(varia / Math.max(1, m)) / 2;
  const E = Object.fromEntries(Object.keys(M).map(k => [k, 0])); for (let v = 0; v < 60; v++) for (const id in E) { let s = 0; for (const [a, b, d] of D) if (a === id) s += d - E[b]; else if (b === id) s += d - E[a]; E[id] = s / (M[id][2] + 3); }
  const resto = Math.sqrt(D.reduce((s, [a, b, d]) => s + (d - E[a] - E[b]) ** 2, 0) / Math.max(1, m - Object.keys(E).length)), bajan = Object.keys(E).filter(id => M[id][2] >= 8 && E[id] < -2.5 * Math.max(.2, resto) / Math.sqrt(M[id][2])).sort((a, b) => E[a] - E[b]);
  return { n, gana, margen: Math.round(1000 * error) / 10, v: p - error > .5 ? 'mejor' : p + error < .5 ? 'peor' : 'igual', mazos: M, bajan, efecto: Object.fromEntries(Object.entries(E).map(([k, x]) => [k, Math.round(100 * x)])) };
}
/* los que bajaron en la última medida y todavía nadie corrigió */
const hojasQueBajan = () => { const [f, d] = avances()[0] || []; return d ? lista_(d.bajan).filter(id => mazo(id) && !(fecha(doc('hoja/' + id)?.f || 0) > fecha(d.f || f))) : []; };

/* ---------- qué batalla conviene ---------- */
/* Enseña más la que junta tres cosas: los dos agentes conocen a fondo su mazo, del cruce entre ellos se sabe poco o todavía no le encontramos la vuelta, y ese rival se juega mucho. */
const A_FONDO = 5;
/* cuánto estudió su agente sin contar los duelos, sobre 10: si contaran, el Dojo solo elegiría a los que ya pelearon */
const sinDuelos = id => { const c = conoce(id); return c ? (c.p.propias + c.p.terceros + c.p.charlas) / .3 * c.vivo : 0; };
function delCruce(a, b, partidasA = partidasDe(a)) {
  const d = doc(`cruce/${a}/${b}`), x = objeto(d) ? d : {}, n = partidasA.filter(([g, s]) => quienEs(g[otroLado(s)]).id === b).length, pub = cruceDe(a, b)?.pub || [0, 0], t = pub[0] + pub[1], plan = lista_(x.ganar).length > 0;
  const hechas = batallas().filter(([k, y]) => y.a === a && y.b === b && ['piensa', 'lista'].includes(enQueVa(k))).length;
  return { n, t, plan, hechas, sabe: Math.min(1, .35 * plan + .15 * (objeto(x.mano) && Object.keys(x.mano).length > 2) + .3 * Math.min(1, n / 6) + .1 * Math.min(1, t / 30) + .35 * hechas) };
}
function mejoresBatallas(cuantas = 5) {
  const reciente = (a, b) => batallas().find(([k, y]) => y.a === a && y.b === b && diasDesde(y.f) < 14), l = [], M = Math.max(1, ...RIVALES().map(k => meta().uso[k] || 0));
  const lados = [...misMazos().filter(id => mazo(id).m).map(id => ({ id, de: 'windu', x: 1 })), ...paraVos().filter(x => decision('nuevo-' + x.id).v !== 'no').slice(0, 8).map(x => ({ id: x.id, de: 'quigon', x: entre(.2, x.para / 100, 1) }))];
  for (const { id: a, de, x } of lados) {
    const ca = sinDuelos(a), pa = partidasDe(a);
    for (const b of RIVALES()) {
      if (b === a || !mazo(b).m || mazo(a).publico === b) continue; const c = cruceDe(a, b), p = c?.p ?? bueno(a).ev, s = delCruce(a, b, pa), cb = sinDuelos(b), menos = Math.min(ca, cb), ya = reciente(a, b);
      if (ya && enQueVa(ya[0]) !== 'lista') continue;
      const cuesta = entre(0, (.52 - p) / .17, 1), v = x * entre(.05, (menos - 1.5) / (A_FONDO - 1.5), 1) * Math.sqrt((meta().uso[b] || 0) / M) * (.55 * (1 - s.sabe) + .45 * cuesta) * (ya ? .3 : 1);
      l.push({ a, b, de, v, p, ca, cb, s, afondo: menos >= A_FONDO });
    }
  }
  /* de cada mazo, primero la suya mejor: así no salen cinco del mismo */
  const veces = {}; return l.sort((x, y) => y.v - x.v).map(z => { const k = z.a, n = veces[k] = (veces[k] || 0) + 1; return { ...z, v: z.v / Math.sqrt(n) }; }).sort((x, y) => y.v - x.v).slice(0, cuantas).map(z => ({ ...z, por: porQueBatalla(z), busca: queBusca(z) }));
}
const porQueBatalla = ({ a, b, de, p, s, afondo }) => {
  const poco = [s.n ? `entre ellos vimos ${s.n === 1 ? 'una sola partida' : `${s.n} partidas`}` : 'entre ellos no vimos ninguna partida', s.plan ? '' : 'todavía no hay un plan escrito'].filter(Boolean), N = mazo(a).n, R = mazo(b).n;
  return `${de === 'quigon' ? `${N} es un mazo que te puede gustar. ` : ''}${afondo ? `Los agentes de ${N} y de ${R} ya estudiaron a fondo su mazo.` : `A los agentes de ${N} y de ${R} todavía les falta estudiar su mazo, y una batalla les sirve a los dos.`} ${p < .47 ? `${afondo ? 'Pero todavía' : 'Todavía'} no le encontramos la vuelta: le gana ${cien(p)} de cada 100${s.plan ? '' : ', y no hay un plan escrito'}.` : s.sabe < .5 ? `${afondo ? `Pero ${unirY(poco)}` : mayus(unirY(poco))}.` : `El plan está escrito, y falta verlo probado en una mesa.`} ${R} es ${num(meta().uso[b] || 0)} de cada 100 rivales.`;
};
/* la pregunta que la batalla tiene que contestar */
const queBusca = ({ a, b, p }) => { const F = ficha(b), n = nombreCorto(mazo(b).l), h = F && F.n >= 4 ? Math.round(F.lider) : 0; return h > 1 && h < 9 ? `Cómo llegar a la mano ${h}, que es cuando despliega a ${n}, ${p < .47 ? 'sin quedar atrás' : 'con la partida de tu lado'}` : p < .47 ? `Cómo se le gana a ${mazo(b).n}` : `Si el plan contra ${mazo(b).n} funciona jugada por jugada`; };
