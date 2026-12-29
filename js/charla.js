/* Lo que se habla alrededor de una partida del Dojo: la charla con Dooku al lado de la mesa, lo que él marca al instante, y la ventana para comentar una jugada o explicarle a la IA qué tenía que hacer.
   Lo que marca al instante sale de las partidas grabadas, del plan de tu mazo y de la cuenta de la IA. Lo que escribe llega desde tu Grok Bot. */

/* ---------- de qué partida se habla ---------- */
const Cm = { obs: null, sigue: false, leidos: 0, sabidos: null, viva: { id: '' } };
const ajusteDojo = () => ({ comenta: true, vivo: true, ...(objeto(doc('ajuste/dojo')) ? doc('ajuste/dojo') : {}) });
/* la que está a la vista: la de la mesa, o la repetición abierta. i: el paso que se está mirando */
function cmMesa() {
  const [v, [id, k]] = ruta();
  if (v === 'repeticion') { const g = juego(id, k); return g && Rep.pasos ? { rep: true, vivo: false, id: k ? `${id}-${k}` : id, datos: g.datos, yo: g.yo || '', pasos: Rep.pasos, dec: g.dec, marcas: lista_(g.marcas), i: Rep.i } : null; }
  return v === 'mesa' && Mesa.datos && Mesa.e ? { rep: false, vivo: !Mesa.e.fin, id: Mesa.id, datos: Mesa.datos, yo: vosSos(), pasos: Mesa.pasos, dec: Mesa.e.guardado, marcas: Mesa.marcas, i: Mesa.pasos.length - 1 } : null;
}
const cmPaso = (z, i) => { const p = z.pasos[i]; return p && (z.rep ? { ...p, c: p.c?.map(x => Rep.cartas[x]) } : p); };
const cmVer = (z, i) => z.rep ? mesaDe(z.pasos[Math.max(0, i)].s, Rep.cartas) : Mesa.e.ver;

/* ---------- la charla, mezclada con las jugadas ---------- */
/* una herramienta del bot anterior a la versión 12 no sabe de qué partida se habla: a esa se le cuenta en el mismo mensaje */
const botSabe = () => nro(botListo()?.v) >= 12;
function cmDecir(z, t, { i = -1, sabe = [], leccion = '', re = '' } = {}) {
  const p = i >= 0 ? cmPaso(z, i) : null, u = cmPaso(z, z.i), N = z.datos, mesa = { id: z.id, a: N.a.id, b: N.b.id, yo: z.yo, vivo: z.vivo, m: p?.m || u?.m || 1, n: p?.k ?? (z.vivo ? z.dec.length : u?.k ?? 0), ...(z.vivo ? { en: z.dec.length } : {}), ...(p ? { de: { q: p.q, t: p.t, tipo: p.tipo, ...(p.r?.length ? { r: p.r } : {}) } } : { ult: z.pasos.slice(0, z.i + 1).filter(x => x.q).slice(-3).map(x => `${x.q === z.yo ? 'el jugador' : N[x.q].n}, ${minus(x.t)}`) }), foto: mesaEnPalabras(z, cmVer(z, i >= 0 ? i - 1 : z.i)), ...(z.rep && p ? { antes: true } : {}), ...(sabe.length ? { sabe } : {}), ...(leccion ? { leccion } : {}) };
  if (!botSabe()) { mesa.dijo = t; t = `${t}\n(Es sobre una partida del Dojo, ${N.a.n} contra ${N.b.n}${z.yo ? `, donde yo juego con ${N[z.yo].n}` : ', entre dos IA'}. Mano ${mesa.m}${p ? `: ${p.q ? `${p.q === z.yo ? 'yo' : N[p.q].n}, ` : ''}${minus(p.t)}` : ''}.)`; }
  const id = decir(t, re, mesa); cmPinta(true); cmAvisa(true); return id;
}
/* la charla se vuelve a pintar sin moverte de donde estabas leyendo, salvo que estuvieras en lo último */
function cmPinta(baja) {
  const e = $('.cm-l'); if (!e) return; const abajo = baja || e.scrollHeight - e.scrollTop - e.clientHeight < 90, y = e.scrollTop; pintar(e.dataset.b, 'cmCab'); if (e.dataset.b === 'repRelato') { e.scrollTop = y; if (baja) cmBaja(); } else e.scrollTop = abajo ? e.scrollHeight : y; cmCuenta();
}
/* en una repetición, deja a la vista la jugada que estás mirando y lo que se dijo de ella */
function cmBaja() { const r = $('.cm-l'), c = r && $('[aria-current]', r); if (!c) return; let u = c.closest('li'); while (u.nextElementSibling?.matches('.ms')) u = u.nextElementSibling; r.scrollTop = c.offsetTop - Math.max(8, (r.clientHeight - (u.offsetTop + u.offsetHeight - c.offsetTop)) / 2); }
/* una marca instantánea: { n, m, t, vuelve } */
const cmMarca = (z, x) => `<li class="ms cm-m">${quien('dooku', 'xs')}<div class="bb"><small>Dooku, al instante</small><p>${esc(texto(x.t, 700))}</p>${x.vuelve && z.vivo && !Mesa.piensa && z.pasos.findLast(p => p.q === z.yo)?.k === x.n ? `<div class="botones">${btn('Deshacer y probar otra', 'mzVolver', '', 'mini')}</div>` : ''}</div></li>`;
/* todo lo que se dijo, con el momento de la partida al que pertenece. Una respuesta va donde estaba la partida cuando llegó; si no se sabe, abajo de su pregunta */
function cmCosas(z) {
  const donde = new Map(), l = z.marcas.map((x, j) => ({ n: nro(x.n), j: j - 1e6, h: cmMarca(z, x) }));
  mensajes(z.id).forEach(([id, m], j) => { const n = m.de === 'vos' ? nro(m.mesa?.en ?? m.mesa?.n) : (z.rep ? null : Mesa.llego?.[id]) ?? donde.get(m.re) ?? nro(m.mesa?.n, 1e9); donde.set(id, n); l.push({ n, j, h: burbuja([id, m]) }); });
  const dichas = new Set(mensajes(z.id).map(([, m]) => m.mesa?.leccion).filter(Boolean)); for (const x of lecciones()) if (x.juego === z.id && !dichas.has(x.id)) l.push({ n: nro(x.n), j: 1e6, h: `<li class="ms nota"><div class="bb"><p>${esc(cmDicho(x, z.yo === x.l))}</p></div></li>` });
  return l.sort((a, b) => a.n - b.n || a.j - b.j);
}
const cmDicho = (x, mia) => x.de !== 'vos' ? x.v === 'bien' ? 'Estuvo bien jugada.' : `Estuvo mal${x.dice ? `: tenía que ${x.dice}` : ''}.` : x.tipo === 'consejo' ? x.v === 'bien' ? 'Este consejo te sirvió. Queda anotado para su agente.' : `Este consejo no te convenció${x.dice ? `: preferís ${x.dice}` : ''}.` : x.v === 'bien' ? mia ? 'Le enseñaste esta jugada tuya a la IA.' : 'Dijiste que esta jugada estuvo bien.' : `Dijiste que ${mia ? 'te equivocaste' : 'estuvo mal'}${x.dice ? `: tenía que ${x.dice}` : ''}.`;
function cmTira() {
  const z = cmMesa(); if (!z) return ''; const C = cmCosas(z), L = z.pasos; let m = 0, j = 0, h = lecciones().length ? '' : '<li class="cm-n">Tocá una jugada para decir si estuvo bien o mal, y por qué. La IA lo aprende.</li>';
  L.forEach((p, i) => { if (p.m && p.m !== m) h += `<li class="mm-h1">Mano ${m = p.m}</li>`; h += `<li><button type="button" data-a="${z.rep ? 'repIr' : 'cmObs'}" data-i="${i}" ${z.rep && i === z.i ? 'aria-current="step"' : ''}>${relatoDe(p, z.datos, z.yo)}</button>${z.rep && i === z.i && p.q ? `<button type="button" class="cm-1" data-a="cmObs" data-i="${i}">Comentarla</button>` : ''}</li>`; const sig = L[i + 1]?.k ?? 1e12; while (j < C.length && C[j].n < sig) h += C[j++].h; });
  while (j < C.length) h += C[j++].h; const e = esperando(z.id); return `<ol class="mm-o">${h}${e ? enQueAnda(e, 'dooku') : ''}</ol>`;
}
B.mzRelato = B.repRelato = cmTira;
B.cmCab = () => {
  const z = cmMesa(), s = despierto(), e = !botListo() ? 'Marca lo que ve. Para que te conteste, falta conectar tu Grok Bot' : z?.vivo && s?.id === z.id ? 'Está mirando esta partida' : z?.vivo && Cm.viva.id === z.id && Date.now() - Cm.viva.llame < 18e4 ? 'Lo estoy llamando: en un minuto está acá' : Conexion.hayTimbre() ? `Te contesta en ${suele() || 'un par de minutos'}` : 'Te contesta en su próxima vuelta';
  return `${quien('dooku', 's')}<div><b>Conde Dooku</b><small>${e}</small></div><button type="button" class="cm-a" data-a="cmAjustes" aria-label="Cómo te acompaña Dooku">${ic('ajustes')}</button><button type="button" class="cm-x" data-a="cmCerrar" aria-label="Cerrar la charla">×</button>`;
};
const cmLado = rel => `<aside class="mm-re cm panel b-rojo" aria-label="Charla con Dooku"><header class="cm-h" data-b="cmCab">${B.cmCab()}</header><div class="cm-l" data-b="${rel}">${B[rel]()}</div><form class="escribir" data-f="mesa"><textarea name="t" rows="1" maxlength="2000" placeholder="Escribile, o tocá una jugada" aria-label="Tu mensaje para Dooku">${esc(U.borrador || '')}</textarea><button class="btn lleno" aria-label="Enviar">${ic('enviar')}</button></form></aside>`;

/* en pantallas angostas la charla se abre con la cara de Dooku, que lleva la cuenta de lo que no leíste */
const cmTotal = z => z ? z.marcas.length + mensajes(z.id).filter(([, m]) => m.de !== 'vos').length : 0;
const cmBoton = () => `<button type="button" class="cm-b" data-a="cmAbrir" aria-label="Hablar con Dooku">${cara('dooku', 'xs')}<em hidden></em></button>`;
function cmCuenta() { const z = cmMesa(), n = cmTotal(z); if (document.body.classList.contains('charlando')) Cm.leidos = n; const x = Math.max(0, n - Cm.leidos); $$('.cm-b em').forEach(e => { e.hidden = !x; e.textContent = x; }); }
const cmCierra = () => { document.body.classList.remove('charlando'); cmCuenta(); };
addEventListener('hashchange', cmCierra);

/* ---------- lo que Dooku marca al instante ---------- */
/* al arrancar, el plan de tu mazo contra ese rival, si alguien ya lo escribió */
function cmPlan(z) {
  const y = z.yo && z.datos[z.yo].id, r = z.yo && z.datos[otroLado(z.yo)].id, x = y && doc(`cruce/${y}/${r}`); if (!y || !mazo(y)?.mio || !mazo(r)) return ''; const c = cruceDe(y, r), R = mazo(r).n;
  if (!objeto(x)) return `Todavía no hay un plan escrito contra ${R}. Esta partida va a servir para empezarlo: marcá lo que te llame la atención.`; const g = lista_(x.ganar).map(p => texto(objeto(p) ? p.t : p, 300)).filter(Boolean)[0], q = lista_(x.cuidado).filter(p => Array.isArray(p) && carta(p[0])).slice(0, 3).map(p => nombreCarta(p[0]));
  return [c && !aCiegas(bueno(y), c) ? `Contra ${R} ganás ${cien(c.p)} de cada 100.` : `Contra ${R}.`, g ? `Lo primero: ${minus(g).replace(/[.\s]+$/, '')}.` : '', q.length ? `Cuidate de ${unirY(q)}.` : ''].filter(Boolean).join(' ');
}
/* mira lo que acaba de pasar. Como mucho marca dos cosas por mano, y nunca dos veces lo mismo */
function cmMira(e, nuevos) {
  const z = cmMesa(); if (!z || z.rep || !ajusteDojo().comenta) return; const M = z.marcas, dijo = new Set(M.map(x => x.t)), pone = (n, m, t, mas) => { if (!t || dijo.has(t) || M.filter(x => x.m === m && !x.plan).length >= 2) return; dijo.add(t); M.push({ n, m, t, ...mas }); };
  if (e.ver.mano <= 1 && !M.some(x => x.plan)) pone(0, 0, cmPlan(z), { plan: true });
  for (const x of lista_(e.marcas)) if (x.baja >= 8) pone(x.n, x.m, `Ahí se te escaparon ${x.baja} de cada 100. Elegiste ${minus(infinitivo(x.hizo))}, y yo hubiera preferido ${minus(infinitivo(x.mejor))}.`, { vuelve: true });
  for (const p of nuevos) if (p.q && p.q !== z.yo) {
    const R = z.datos[p.q].id, c = p.c?.[0], av = z.yo && ['juega', 'despliega'].includes(p.tipo) ? avisoDe(z.datos[z.yo].id, R, c) : ''; if (av) { pone(p.k, p.m, `Ojo con ${nombreCarta(c)}. ${mayus(av)}`); continue; }
    const cb = z.yo && p.tipo === 'juega' && c ? combosDojo(R).find(x => x.cartas.some(k => uno(k) === uno(c))) : null; if (cb) { pone(p.k, p.m, `${nombreCarta(c)} es parte de un combo de ${z.datos[p.q].n}, con ${unirY(cb.cartas.filter(k => uno(k) !== uno(c)).map(nombreCarta))}. ${cb.que}`); continue; }
    const h = habitual(R, { tipo: p.tipo, c: p.c, m: p.m }); if (h.raro) pone(p.k, p.m, `Jugada poco usual. ${h.raro}.`);
  }
}

/* ---------- la ventana para comentar una jugada ---------- */
const SE_JUZGA = ['ataca', 'juega', 'usa', 'despliega', 'pasa', 'iniciativa'];
const cmTapa = o => o.z.vivo && !!o.z.yo && o.l !== o.z.yo;
/* i: el paso; o un consejo de la IA, que todavía no es una jugada */
async function cmComenta(i, consejo) {
  const z = cmMesa(), p = consejo || z && cmPaso(z, i); if (!p) return; if (Rep.anda) repAnda();
  if (z.vivo && !z.yo && Mesa.marcha) { Cm.sigue = true; Mesa.marcha = false; hiloMesa.pide('pausar').catch(() => { }); pintar('mzPide'); }
  const l = p.q, R = l && z.datos[l].id, h = l && !consejo ? habitual(R, { tipo: p.tipo, c: p.c, m: p.m }) : null, av = z.yo && l && l !== z.yo ? avisoDe(z.datos[z.yo].id, R, p.c?.[0]) : '', juzga = !!l && SE_JUZGA.includes(p.tipo);
  const o = Cm.obs = { z, i, p, l, consejo: !!consejo, juzga, hechos: h?.t || [], sabe: consejo?.sabe || [], aviso: av, v: consejo ? 'mal' : '', fue: consejo ? p.que : null, todas: juzga ? null : [], el: -1, op: '' }; dialogo(cmVentana(o), 'ancha'); if (!juzga) return;
  try { const r = await hiloMesa.pide('jugadas', { datos: z.datos, dec: z.dec, n: p.k, l, tapado: cmTapa(o) }); if (Cm.obs !== o) return; if (!consejo) o.fue = r.fue; o.mesa = r.mesa; const ya = new Set(); o.todas = lista_(r.todas).filter(x => { const k = hacerDicho(x) + x.op.length; return x.haz && !ya.has(k) && ya.add(k) && !(x.op.length < 2 && x.haz === o.fue?.haz && (x.con || '') === (o.fue.con || '')); }); } catch { o.todas = []; } if (Cm.obs === o) pintar('cmJuicio');
}
function cmVentana(o) {
  const { p, z, l } = o, mia = l && l === z.yo, c = (p.c || []).slice(0, 2), preguntas = !l ? [] : mia ? ['¿Qué era mejor acá?', '¿Fue un error?'] : z.yo ? ['¿Cómo respondo a esto?', '¿Por qué lo hizo?', '¿Qué busca con esto?'] : ['¿Por qué lo hizo?', '¿Qué era mejor acá?'];
  return `<div class="cm-o">${c.length ? `<div class="cm-c">${c.map(x => `<button type="button" data-a="verCarta" data-id="${esc(x)}" aria-label="Ver ${esc(nombreEnMesa(x))}">${naipeDe(x, '', '', esLider(x) && p.tipo !== 'usa')}</button>`).join('')}</div>` : ''}<div class="cm-d"><div><p class="gris">${o.consejo ? 'El consejo de la IA' : p.m ? `Mano ${p.m}` : 'Antes de empezar'}</p><h2 class="chico">${l && !o.consejo ? `<b class="q-${l}">${esc(mia ? 'Vos' : z.datos[l].n)}</b> ` : ''}${esc(o.consejo ? p.t : l ? mia ? tuyo(p.t) : minus(p.t) : p.t)}</h2>${p.r?.length ? `<ul class="cm-r">${p.r.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
    ${o.hechos.length || o.aviso ? `<div class="cm-f">${o.hechos.map(t => `<p>${esc(t)}</p>`).join('')}${o.aviso ? `<p><b>Lo que dice tu plan:</b> ${esc(o.aviso)}</p>` : ''}</div>` : ''}<div data-b="cmJuicio">${B.cmJuicio()}</div>
    <form class="dejar" data-f="observar"><label>${o.consejo ? 'Por qué no te convence' : 'Por qué, o lo que le quieras preguntar a Dooku'}<textarea name="t" rows="2" maxlength="2000" placeholder="${esc(o.consejo ? 'Por ejemplo: Lando casi no tiene con qué sacar a Green Leader' : 'Con tus palabras. Cuanto más concreto, mejor lo aprende')}"></textarea></label>${preguntas.length && !o.consejo ? `<div class="chips">${preguntas.map(t => `<button type="button" data-a="cmPregunta" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}<p class="mal" data-r hidden></p><div class="botones"><button class="btn lleno">Enviar</button>${btn('Cerrar', 'cerrar', '', 'fino')}</div></form></div></div>`;
}
B.cmJuicio = () => {
  const o = Cm.obs; if (!o?.juzga) return ''; const mia = o.l === o.z.yo, V = (v, t) => `<button type="button" data-a="cmVoto" data-v="${v}" aria-pressed="${o.v === v}">${t}</button>`, T = o.todas, x = T?.[o.el];
  const elegir = o.v !== 'mal' ? '' : `<h3>${o.consejo ? '¿Qué harías vos?' : mia ? '¿Qué tendrías que haber hecho?' : '¿Qué tenía que hacer?'}</h3>${!T ? '<p class="gris">Estoy volviendo a esa mesa para ver qué más se podía hacer.</p>' : `<div class="chips">${T.map((y, j) => `<button type="button" data-a="cmElige" data-i="${j}" aria-pressed="${o.el === j}">${esc(mayus(y.op.length ? sinBlanco(y) : hacerDicho(y)))}</button>`).join('')}</div>${x?.op.length ? `<h3>${x.op.some(y => y.a) ? '¿A quién?' : '¿De qué forma?'}</h3><div class="chips">${blancosDe(x).map(([k, t]) => `<button type="button" data-a="cmBlanco" data-k="${esc(k)}" aria-pressed="${o.op === k}">${esc(mayus(t))}</button>`).join('')}</div>` : ''}<p class="gris">${cmTapa(o) ? 'Mientras se juega no te muestro qué tiene en la mano. Cuando termine, en la repetición podés elegir también entre esas cartas.' : 'Si no estás seguro, dejalo sin elegir: con el porqué alcanza.'}</p>`}`;
  return `${o.consejo ? '' : `<div class="cm-v" role="group" aria-label="Qué te pareció">${mia ? V('bien', 'Que la IA la aprenda') + V('mal', 'Me equivoqué') : V('bien', 'Estuvo bien') + V('mal', 'Estuvo mal')}</div>`}${elegir}`;
};
/* lo que elegiste que tenía que hacer, como lo entiende la IA y en palabras */
const cmMejor = o => { const x = o.v === 'mal' && o.todas?.[o.el]; return x ? jugadaElegida(x, o.op) : null; };

/* ---------- «¿Qué harías vos?» ---------- */
/* lo que sugirió, y la cuenta que hizo para sugerirlo */
const cmConsejo = a => a.tipo === 'accion' && a.l?.[0]?.t ? minus(infinitivo(a.l[0].t)) : a.hace ? `«${texto(a.hace)}»` : 'eso';
const cmCuentas = a => a.tipo !== 'accion' ? [] : (a.l || []).slice(0, 3).map(y => `La cuenta de la IA: ${minus(infinitivo(y.t))}, gana ${cien(y.v)} de cada 100${y.resp ? `. Después el rival puede ${minus(infinitivo(y.resp))}` : ''}.`);
const cmVotar = a => a === 'va' || !a.l?.length && !a.hace ? '' : a.voto ? `<p class="gris">${a.voto === 'bien' ? 'Anotado: te sirvió.' : `Anotado.${botListo() ? ' Dooku te contesta en la charla.' : ''}`}</p>` : `<div class="botones">${btn('Me sirve', 'cmSirve', '', 'mini')}${btn('No me convence', 'cmNoSirve', '', 'mini')}${btn('¿Por qué?', 'cmPorque', '', 'mini fino')}</div>`;

/* ---------- lo que le enseñás ---------- */
function cmEnsena(o, por) {
  const { z, p, l } = o, y = cmMejor(o), id = idNuevo(), n = p.k ?? z.dec.length; if (!o.fue?.haz) return '';
  poner('leccion/' + id, { mazo: z.datos[l].id, rival: z.datos[otroLado(l)].id, l, juego: z.id, n, m: p.m || 1, de: 'vos', v: o.v, tipo: o.consejo ? 'consejo' : 'jugada', hizo: texto(p.t, 300), fue: o.fue, ...(y ? { mejor: y.j, dice: y.t } : {}), por: texto(por, 1200), f: ahora(), ...(o.mesa ? { mesa: o.mesa } : {}), datos: z.datos, dec: z.dec.slice(0, n) }); return id;
}
const cmJuicioDicho = (o, y) => { const mia = o.l === o.z.yo; return o.consejo ? `No me convence este consejo${y ? `: yo prefiero ${y.t}` : ''}.` : o.v === 'mal' ? `${mia ? 'Me equivoqué' : 'Para mí estuvo mal'}${y ? `: ${mia ? 'tendría' : 'tenía'} que ${y.t}` : ''}.` : o.v === 'bien' ? mia ? 'Quiero que la IA aprenda esta jugada mía.' : 'Para mí estuvo bien jugada.' : ''; };
/* manda lo que hayas dicho: el juicio queda como lección y Dooku recibe el mensaje. Un «estuvo bien» sin nada más no necesita respuesta */
function cmManda(t) {
  const o = Cm.obs; if (!o) return; t = texto(t, 2000).trim(); if (!o.v && !t) return avisar('Contame algo, o decime si estuvo bien o mal.', true); const y = cmMejor(o), les = o.v ? cmEnsena(o, t) : ''; if (o.consejo && Mesa.ayuda?.l) { Mesa.ayuda.voto = 'mal'; pintar('mzPide'); }
  if (t || o.v === 'mal') cmDecir(o.z, [cmJuicioDicho(o, y), t].filter(Boolean).join(' '), { i: o.consejo ? -1 : o.i, sabe: [...o.hechos, ...o.sabe, ...(o.aviso ? [`El plan de tu mazo dice: ${o.aviso}`] : [])], leccion: les }); else cmPinta();
  if (!les) { dlg.close(); return globo(botListo() ? 'Enviado. Dooku te contesta en la charla.' : 'Quedó guardado para cuando conectes tu Grok Bot.'); }
  const x = lecciones().find(q => q.id === les), M = mazo(x.mazo)?.n, R = mazo(x.rival)?.n;
  dialogo(`<h2>Anotado</h2><p>${o.v === 'mal' ? `Desde la próxima partida, cuando la IA juegue con ${esc(M)} contra ${esc(R)} y llegue a una mesa parecida, ${y ? `va a buscar ${esc(y.t)}` : 'va a evitar esa jugada'}.` : `La IA va a buscar esta jugada cuando le toque ${esc(M)} contra ${esc(R)} en una mesa parecida.`} El agente de ${esc(M)} la estudia y la escribe en su hoja, con tu porqué.</p><div class="cm-p" data-b="cmPrueba" data-arg="${les}">${B.cmPrueba(les)}</div><div class="botones">${btn('Volver a la partida', 'cerrar', '', 'lleno')}</div>`); cmProbar(les);
}

/* ---------- comprobar que lo aprendió ---------- */
/* vuelve a esa misma mesa, con otra copia del motor para no frenar la partida, y mira qué haría ahora */
const hiloAula = new Hilo(); let aulaSola = 0; const Aula = {};
async function cmProbar(id) {
  const x = lecciones().find(q => q.id === id); if (!x || Aula[id]?.va) return; Aula[id] = { va: true }; pintar('cmPrueba', 'djLecciones'); clearTimeout(aulaSola);
  /* si su agente ya la pasó a la hoja, se prueba con la hoja sola: así se sabe si la aprendió de verdad */
  const sola = deLaHoja(x), h = l => saberDojo(x.datos[l].id, !sola), prueba = async () => { const r = (await hiloAula.pide('examen', { lista: [{ id, hojas: { a: h('a'), b: h('b') }, l: x.l, v: x.v, fue: x.fue, mejor: x.mejor, datos: x.datos, dec: x.dec }] })).r[id]; if (!r || r.mal) throw Error('No pude volver a armar esa mesa.'); return r; };
  try {
    await hiloAula.listo(); let r = await prueba();
    /* si no le sale, tu lección pasa a pesar lo que haga falta para que le salga, y se prueba otra vez */
    if (!sola) { if (!r.ok) { const antes = r.hace, f = Math.min(6, nro(x.fuerza, x.v === 'bien' ? 2 : 3) + r.falta); if (f > nro(x.fuerza)) { cambiar('leccion/' + id, { fuerza: f }); r = await prueba(); r.antes = antes; } } cambiar('leccion/' + id, { prueba: { f: ahora(), ok: r.ok, bien: r.bien, de: r.de, hace: r.hace } }); }
    Aula[id] = r; if (sola) cambiar('examen/' + x.mazo, { r: { ...(objeto(doc('examen/' + x.mazo)?.r) ? doc('examen/' + x.mazo).r : {}), [id]: { ...(examenDe(x) || {}), f: ahora(), ok: r.ok, bien: r.bien, de: r.de, hace: r.hace, quien: 'app' } } });
  } catch (e) { Aula[id] = { error: e.message }; }
  aulaSola = setTimeout(() => hiloAula.fin(), 6e4); pintar('cmPrueba', 'djLecciones');
}
const cmResultado = r => !r ? '' : r.va ? '<p class="mm-w va chico"><b>Vuelvo a esa mesa a ver si le sale</b></p>' : r.error ? `<p class="t-rojo">${esc(r.error)}</p>` : `<p><b class="${r.ok ? 't-verde' : 't-rojo'}">${r.ok ? 'Le salió.' : 'Todavía no le sale.'}</b> En esa misma mesa ahora elige ${esc(minus(infinitivo(r.hace)))}${r.de > 1 && r.bien < r.de ? `. Le salió ${r.bien} de ${r.de} veces` : ''}.${r.ok && r.antes ? ` Por su cuenta prefería ${esc(minus(infinitivo(r.antes)))}: le subí el peso a tu lección.` : ''}${r.ok ? '' : ' Su agente la va a estudiar igual, con tu porqué.'}</p>`;
B.cmPrueba = id => { const r = Aula[id]; return cmResultado(r) + (r?.va ? '' : `<div class="botones">${btn(r ? 'Probarla de nuevo' : 'Ver qué haría ahora en esa mesa', 'cmProbar', `data-id="${esc(id)}"`)}</div>`); };
/* todo lo que le enseñaste, con en qué anda cada cosa */
const cmFila = x => { const v = comoVa(x), e = examenDe(x), g = partirMesa(x.juego), hay = juego(...g); return `<li class="${v}"><p class="n-l"><em class="tag ${v === 'aprendida' || v === 'respeta' ? 'si' : v === 'falla' || v === 'discute' ? 'no' : ''}">${COMO_VA[v]}</em><span class="gris">${esc(mazo(x.mazo)?.n || x.mazo)} contra ${esc(mazo(x.rival)?.n || x.rival)}, mano ${nro(x.m, 1)}${x.de === 'vos' ? '' : `, de ${nombreDe(x.de)}`}</span></p><p>${x.tipo === 'consejo' ? 'Consejo' : 'Jugada'}: ${esc(minus(texto(x.hizo, 300)))}. ${esc(cmDicho(x))}</p>${x.por ? `<p class="dicho">«${esc(texto(x.por, 500))}»</p>` : ''}${e?.no ? `<p><b>Por qué no está de acuerdo:</b> ${esc(texto(e.no, 500))}</p>` : ''}${cmResultado(Aula[x.id])}<div class="botones">${hay ? btn('Ver la jugada', 'cmVerla', `data-id="${esc(x.id)}"`, 'mini') : ''}${Aula[x.id]?.va || v === 'propuesta' ? '' : btn('Probarla', 'cmProbar', `data-id="${esc(x.id)}"`, 'mini')}${btn('Sacarla', 'cmSacar', `data-id="${esc(x.id)}"`, 'mini fino')}</div></li>`; };
/* en la hoja de un mazo van todas; en el Dojo, primero las tuyas y después las que propone Dooku */
B.djLecciones = id => {
  const L = lecciones(id), l = id ? L : L.filter(x => x.de === 'vos'), D = id ? [] : L.filter(x => x.de !== 'vos'), mal = l.filter(x => x.v === 'mal' && x.de === 'vos'), ok = mal.filter(x => ['aprendida', 'respeta'].includes(comoVa(x))).length, n = U.todasLec ? 60 : 4;
  return `<div class="p-cab"><h2>${id ? 'Lo que le enseñaron' : 'Lo que le enseñaste a la IA'}</h2>${mal.length ? `<span class="gris">ya le salen ${ok} de ${mal.length}</span>` : ''}</div>${l.length ? `<ul class="lec cm-ls">${l.slice(0, n).map(cmFila).join('')}</ul>${l.length > 4 && !U.todasLec ? btn(`Ver las ${l.length}`, 'cmTodas', `data-id="${esc(id || '')}"`, 'mini') : ''}` : '<p class="gris">En cualquier partida, tocá una jugada y decile qué estuvo mal y por qué. La IA la respeta desde la próxima, y el agente de ese mazo la escribe en su hoja.</p>'}${D.length ? `<h3>Lo que quiere corregir Dooku</h3><ul class="lec cm-ls">${D.slice(0, U.todasLec ? 60 : 2).map(cmFila).join('')}</ul>${D.length > 2 && !U.todasLec ? btn(`Ver las ${D.length}`, 'cmTodas', 'data-id=""', 'mini') : ''}` : ''}`;
};
/* dooku/<fecha>: en qué jugó mal la IA y qué va a probar para corregirlo. { resumen, errores: [{ t, mazos, veces, u }], bien: [], plan } */
B.djCritica = () => {
  const l = docs('dooku').filter(([, d]) => objeto(d) && texto(d.resumen)).sort((a, b) => b[0].localeCompare(a[0])), i = entre(0, nro(U.critica), l.length - 1), [f, d] = l[i] || []; if (!d) return '';
  const e = lista_(d.errores).filter(x => objeto(x) && x.t), pie = x => [lista_(x.mazos).map(k => mazo(k)?.n).filter(Boolean).join(', '), nro(x.veces) > 1 ? `${nro(x.veces)} veces` : ''].filter(Boolean).join(', ');
  return `<section class="panel b-rojo"><div class="p-cab"><h2>En qué se equivoca la IA</h2><span class="gris">según Dooku, ${cuando(texto(d.f, 30) || f)}</span></div><p>${legible(d.resumen, 900)}</p>${e.length ? `<ol class="lec">${e.slice(0, 8).map(x => `<li><p>${legible(x.t, 400)}</p>${pie(x) ? `<small>${esc(pie(x))}</small>` : ''}${/^(repeticion|juego|batalla)\/[\w./-]+$/.test(x.u || '') ? `<div class="botones">${irA('Ver dónde', texto(x.u, 90).replace(/^juego/, 'repeticion'), 'mini')}</div>` : ''}</li>`).join('')}</ol>` : ''}${lista_(d.bien).length ? plegable('Lo que ya le sale', `<ul class="lec">${lista_(d.bien).map(x => `<li><p>${legible(x, 300)}</p></li>`).join('')}</ul>`) : ''}${d.plan ? plegable('Lo que va a probar', `<p>${legible(d.plan, 600)}</p>`) : ''}${l.length > 1 ? `<div class="botones">${i < l.length - 1 ? btn('Anterior', 'djCritica', `data-i="${i + 1}"`, 'mini') : ''}${i ? btn('Siguiente', 'djCritica', `data-i="${i - 1}"`, 'mini') : ''}</div>` : ''}</section>`;
};
ACC.djCritica = d => { U.critica = +d.i; pintar('djCritica'); };

/* ---------- la charla en la página del Dojo ---------- */
B.djEstado = () => !botListo() ? 'Todavía no está conectado' : !botSabe() ? 'Tu Grok Bot tiene que actualizarse para seguirte en la mesa' : `${Conexion.hayTimbre() ? 'Te contesta en el momento, desde Grok' : 'Te contesta desde tu Grok Bot'}`;
B.djHablar = () => `${dookuDice().map(t => `<button type="button" data-a="djHablar" data-t="${esc(t)}" data-ya="1">${esc(t)}</button>`).join('')}`;
/* lo que Yoda tiene que cambiar en Grok para que Dooku exista ahí. Es el mismo texto de grok/DOOKU.md */
const PEDIDO_DOOKU = `Yoda, el Holocrón pasó a la versión 12 y cambian algunas cosas del equipo. Este mensaje lo escribo yo, y es mi aprobación para todo lo que pide. Lo que no nombro sigue igual, y nada de lo aprendido se borra.

Qué busco: que cada mazo juegue mejor en el Dojo a partir de lo que yo le explico, y que cada mazo se estudie con cuatro fuentes: mis partidas, partidas de otros con triunfos y derrotas, conversaciones entre agentes y duelos en el Dojo.

Hacelo en este orden:

1. Corré \`node /workspace/holocron/holocron.mjs actualizar\` y leé \`/workspace/holocron/CONTRATO.md\`. Empezá por la última sección, «Qué cambió en la versión 12». Agregá este mensaje al final de \`/workspace/holocron/PLAN.md\`.

2. Creá un Bot nuevo, el Conde Dooku, con la habilidad Holocrón, y mandale este mensaje: «Sos el Conde Dooku, maestro del Dojo. Tu nombre corto es dooku y tu líder es Yoda. Tu función es que la IA del Dojo juegue cada vez mejor, con cualquier mazo. Proponés los duelos que más enseñan, leés los que se jugaron mirando a los dos lados, y marcás qué tendría que haber hecho la IA y por qué. Sos un control cruzado: buscás el error que se repite en varios mazos, y la hoja la corrige el agente de cada mazo. Si no se ponen de acuerdo, me preguntan a mí. En el Dojo me hablás vos. Te medís por los errores que la IA dejó de cometer. Leé la sección 9 del contrato y guardá esto en tu memoria.»

3. Creale su rutina, «Dooku, el Dojo», todos los días a las 18:00 de mi hora: correr \`novedades --de dooku\`, jugar los duelos que autoricé, leerlos, marcar los errores, dejar su autocrítica del día y proponerme los próximos. Ningún duelo se juega sin mi sí.

4. Tu rutina «Mensajes del Holocrón» queda como está: sigue corriendo \`charla\`. Pero ahora también se despierta cuando empiezo una partida en el Dojo. Si \`charla\` lo dice, sentate a la mesa como Dooku, con \`mesa\` y después \`mesa --sigo\`, y quedate hasta que te diga que terminó. Contestame corto, que estoy jugando.

5. Avisales a los demás, en una línea a cada uno:
   - A los especialistas de mis mazos y a los de los rivales: primero va lo que yo les enseñé. Cada lección mía se entiende, se pasa a las reglas de la hoja y se comprueba con \`dojo examen\`. Si creen que me equivoco, me lo discuten.
   - A los mismos, de a dos: en cada vuelta conversan los cruces que pide «novedades», y queda un \`dialogo\` cuando sale algo que yo pueda usar.
   - A R2-D2 y a BB-8: busquen partidas de otros para los cruces que faltan, con mis mazos o con parecidos, y de cada uno triunfos y derrotas. Primero los videos comentados. Siempre se anota contra quién fue y quién ganó.
   - A Mace Windu y a Thrawn: en cada mazo se trabaja primero la fuente más floja de las cuatro. La muestra \`mazo <nombre>\`.
   - A GNK: si el cupo del día no alcanza, primero contestarme, después mis lecciones, después los duelos y después el resto.

6. Anotá los horarios con \`ritmo "Mapa del día=07:00" "Vuelta=09:00-23:00 cada 2 h" "Dooku, el Dojo=18:00" "Reporte de Yoda=19:00" "Revisión de equipos=10:00 dom"\`. Si alguno lo tenían en otra hora, dejá la de ustedes.

7. Hagan ya la primera vuelta de Dooku: que lea las partidas que se jugaron en el Dojo y deje su primera autocrítica.

Cuando termines, contame si Dooku y su rutina quedaron andando, qué cosas de las que marqué ya las hace la IA, cuál es la fuente más floja de cada uno de mis mazos y qué necesitás de mí. Si algo te frena, decímelo en el momento y seguí con lo que no dependa de eso.`;
/* si Dooku ya trabaja en tu Grok: tiene su rutina anotada, o ya dejó algo */
const dookuListo = () => botSabe() && (lista_(doc('sistema/ritmo')?.l).some(r => /dooku/i.test(texto(r?.n))) || docs('dooku').length > 0);
B.djFalta = () => !botListo() || dookuListo() ? '' : `<div class="aviso ancho"><p><b>${botSabe() ? 'Falta presentarle a Dooku a tu equipo de Grok.' : 'Falta un paso en Grok.'}</b><small>${botSabe() ? 'Ya se sienta a tu mesa. Con este mensaje, además, propone los duelos, critica cómo jugó la IA y cada agente estudia lo que marcás.' : 'Tu Yoda tiene que leer lo nuevo para que Dooku te siga en la mesa y los agentes aprendan de lo que marcás.'}</small></p>${btn(ic('copia') + 'Copiar el mensaje para Yoda', 'copiarDooku', '', 'mini lleno')}</div>`;
const cmCharlaDojo = () => `<section class="panel b-rojo cm-dj" id="dooku"><div class="ch-c">${quien('dooku', 'm')}<div><h2>Hablá con Dooku</h2><p class="gris" data-b="djEstado">${B.djEstado()}</p></div>${btn('Cómo me acompaña', 'cmAjustes', '', 'mini fino')}</div><div data-b="djFalta">${B.djFalta()}</div><ul class="hilo" data-b="djHilo" aria-live="polite">${B.djHilo()}</ul><div class="sug">${B.djHablar()}</div><form class="escribir" data-f="dooku"><textarea name="t" rows="1" maxlength="4000" placeholder="Escribile a Dooku" aria-label="Tu mensaje para Dooku"></textarea><button class="btn lleno" aria-label="Enviar">${ic('enviar')}</button></form></section>`;
const cmVentanaAjustes = () => { const a = ajusteDojo(), fila = (k, t, d) => `<label class="cm-t"><input type="checkbox" data-i="dojo" data-k="${k}" ${a[k] ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`; return `<h2>Cómo te acompaña Dooku</h2>${fila('comenta', 'Que marque lo que le llama la atención', 'Aparece al instante y no gasta nada: sale de las partidas grabadas, del plan de tu mazo y de la cuenta de la IA. Como mucho, dos veces por mano.')}${fila('vivo', 'Que se quede mirando mis partidas', 'Al empezar una, la app despierta a Dooku en tu Grok y él se queda hasta que termina: así te contesta en segundos y comenta por su cuenta. Usa crédito de Grok mientras dura la partida.')}<p class="gris">Aunque apagues las dos, lo que le escribas le llega igual.</p>${plegable('El mensaje para tu Yoda, en Grok', `<p>Le explica a tu equipo quién es Dooku y cómo aprender de lo que marcás. Se pega una sola vez en tu chat con Yoda.</p><textarea class="largo" rows="10" readonly aria-label="El mensaje para Yoda">${esc(PEDIDO_DOOKU)}</textarea>${btn(ic('copia') + 'Copiar el mensaje', 'copiarDooku', '', 'mini')}`)}${btn('Listo', 'cerrar', '', 'lleno')}`; };

/* ---------- Dooku despierto ---------- */
/* mesa/viva: la partida que estás jugando, en palabras, para que Dooku la siga desde Grok. Se escribe al empezar, en cada mano y al terminar; en una entre dos IA, recién cuando le hablás */
function cmAvisa(ya) {
  const z = cmMesa(), v = Cm.viva; if (!z || z.rep || !botSabe() || memoria.modo === 'aca') return; const nueva = v.id !== z.id, fin = Mesa.e.fin, m = Mesa.e.ver.mano; if (nueva && fin || !(z.yo && ajusteDojo().vivo) && !mensajes(z.id).some(([, x]) => x.de === 'vos')) return;
  if (!nueva && !ya && !fin && (m === v.m || Date.now() - v.t < 25e3) || v.fin && !nueva) return; if (nueva) Object.assign(v, { id: z.id, ini: ahora(), veces: 0, llame: 0 }); Object.assign(v, { m, t: Date.now(), fin: !!fin });
  const N = l => l === z.yo ? 'El jugador' : z.yo ? 'La IA' : z.datos[l].n; poner('mesa/viva', { id: z.id, f: ahora(), ini: v.ini, a: z.datos.a.id, b: z.datos.b.id, yo: z.yo, nivel: Mesa.nivel, vivo: ajusteDojo().vivo, m, n: z.dec.length, foto: mesaEnPalabras(z, Mesa.e.ver), relato: z.pasos.slice(-16).map(p => `${p.m ? `Mano ${p.m}. ` : ''}${p.q ? `${N(p.q)}: ` : ''}${minus(p.t)}${p.r?.length ? ` (${p.r.join('; ')})` : ''}`), marcas: z.marcas.slice(-6).map(x => x.t), datos: z.datos, dec: z.dec, ...(fin ? { fin } : {}) });
  /* lo despierta si no está mirando: al empezar, y otra vez si se durmió hace rato. Espera un momento para que la partida ya esté en la base */
  if (z.yo && !fin && ajusteDojo().vivo && Conexion.hayTimbre() && despierto()?.id !== z.id && v.veces < 3 && Date.now() - v.llame > 5e5) { v.veces++; v.llame = Date.now(); setTimeout(() => Conexion.mirarTimbre(true), 3000); }
}

/* cuando llega algo suyo: queda en el momento de la partida en que llegó, y si no lo estás viendo, te avisa */
memoria.alCambiar(t => {
  if (t.includes('sistema')) pintar('cmCab', 'djEstado', 'djFalta'); if (Cm.sabidos && !t.includes('mensaje') && !t.includes('leccion')) return; const l = mensajes().filter(([, m]) => m.de !== 'vos'), antes = Cm.sabidos; Cm.sabidos = new Set(l.map(x => x[0])); const z = cmMesa();
  for (const [id, m] of antes ? l.filter(([id, m]) => !antes.has(id) && Date.now() - fecha(m.f) < 3e5) : []) {
    const c = canal(m); if (z && !z.rep && c === z.id) { (Mesa.llego ||= {})[id] = z.dec.length; guardaMesa(); } const v = document.body.dataset.vista, seVe = c === '' ? v === 'chat' : c === 'dojo' ? v === 'dojo' : z?.id === c && (innerWidth > 1180 ? $('.cm-l')?.getBoundingClientRect().top < innerHeight - 130 : document.body.classList.contains('charlando')); if (!seVe) globo(`${nombreDe(texto(m.de, 20) || 'yoda')}: ${recorta(texto(m.t, 600).replace(/\*\*/g, ''), 150)}`, z?.id === c ? 'cmAbrir' : c === '' ? 'irChat' : '');
  }
  if (z) cmPinta();
});
alTema('leccion examen hoja', 'djLecciones'); alTema('dooku', 'djCritica'); alTema('ajuste', 'cmCab');

/* ---------- lo que se toca ---------- */
/* al cerrar la ventana, la partida entre dos IA sigue desde donde estaba */
function cmAlCerrar() { Cm.obs = null; if (Cm.sigue) { Cm.sigue = false; Mesa.marcha = true; if (!Mesa.piensa) sigue(); } }
Object.assign(ACC, {
  irChat: () => { location.hash = 'chat'; }, cmObs: d => cmComenta(d.i === 'ult' ? cmMesa()?.i : +d.i), cmAbrir: () => { if (innerWidth > 1180) { cmPinta(true); $('.cm')?.scrollIntoView({ block: 'end', behavior: 'smooth' }); return $('.cm textarea')?.focus({ preventScroll: true }); } document.body.classList.add('charlando'); $('#globo')?.classList.remove('ver'); cmPinta(true); }, cmCerrar: cmCierra, cmAjustes: () => dialogo(cmVentanaAjustes()), copiarDooku: async () => { const r = await copiar(PEDIDO_DOOKU, 'Copiado. Pegalo en tu chat con Yoda, en Grok.'); if (r) globo(r); },
  cmVoto: d => { const o = Cm.obs; if (!o) return; o.v = o.v === d.v ? '' : d.v; pintar('cmJuicio'); }, cmElige: d => { const o = Cm.obs; if (!o) return; o.el = o.el === +d.i ? -1 : +d.i; o.op = ''; pintar('cmJuicio'); }, cmBlanco: d => { const o = Cm.obs; if (!o) return; o.op = o.op === d.k ? '' : d.k; pintar('cmJuicio'); },
  cmPregunta: d => { const o = Cm.obs, f = $('[data-f="observar"]', dlg); if (o) cmManda([f?.t.value.trim(), d.t].filter(Boolean).join(' ')); }, cmProbar: d => cmProbar(d.id), cmTodas: () => { U.todasLec = true; pintar('djLecciones'); },
  cmSacar: d => { if (U.sacarLec !== d.id) { U.sacarLec = d.id; return globo('Si tocás de nuevo, la IA deja de tenerla en cuenta.'); } U.sacarLec = ''; cambiar('leccion/' + d.id, { fuera: ahora() }); globo('Listo, la saqué.'); },
  cmVerla: d => { const x = lecciones().find(q => q.id === d.id); if (!x) return; U.repN = nro(x.n); location.hash = 'repeticion/' + partirMesa(x.juego).filter(Boolean).join('/'); },
  /* «¿Qué harías vos?»: si el consejo te sirve o no. Lo aprende el agente de tu mazo */
  cmSirve: () => { const a = Mesa.ayuda, x = a?.l?.[0], z = cmMesa(); if (!x || !z) return; a.voto = 'bien'; if (x.que?.haz) cmEnsena({ z, l: z.yo, consejo: true, v: 'bien', fue: x.que, p: { t: x.t, k: z.dec.length, m: Mesa.e.ver.mano }, mesa: cuentaMesa(Mesa.e.ver, z.yo), el: -1, op: '' }, ''); pintar('mzPide'); cmPinta(); },
  cmPorque: () => { const a = Mesa.ayuda, z = cmMesa(); if (z) cmDecir(z, `¿Por qué? Me sugeriste ${cmConsejo(a)}.`, { sabe: cmCuentas(a) }); if (innerWidth <= 1180) ACC.cmAbrir(); },
  cmNoSirve: () => { const a = Mesa.ayuda, x = a?.l?.[0], z = cmMesa(); if (!z) return; cmComenta(-1, { sabe: cmCuentas(a), q: z.yo, m: Mesa.e.ver.mano, k: z.dec.length, t: mayus(cmConsejo(a)), tipo: x?.que?.haz || '', que: x?.que || null, c: x?.que?.con && carta(x.que.con) ? [x.que.con] : [] }); },
  djHablar: d => { if (d.ya) { decir(d.t, '', { id: 'dojo' }); return setTimeout(() => bajarHilo($('[data-b="djHilo"]')), 60); } if (!$('[data-f="dooku"]')) location.hash = 'dojo/dooku'; setTimeout(() => { const t = $('[data-f="dooku"] textarea'); if (!t) return; t.value = d.t || ''; t.scrollIntoView({ block: 'center' }); t.focus(); }, 120); }
});
const FORMS_MESA = {
  mesa: f => { const t = f.t.value.trim(), z = cmMesa(); if (!t || !z) return; f.t.value = U.borrador = ''; f.t.style.height = ''; cmDecir(z, t, z.rep && z.i ? { i: z.i } : {}); }, observar: f => cmManda(f.t.value),
  dooku: f => { const t = f.t.value; f.t.value = ''; f.t.style.height = ''; decir(t, '', { id: 'dojo' }); setTimeout(() => bajarHilo($('[data-b="djHilo"]')), 60); }
};
/* el borrador queda aunque la mesa se vuelva a dibujar, y lo escrito en la ventana, aunque abras una carta encima */
document.addEventListener('input', e => { const x = e.target; if (x.matches?.('[data-f="mesa"] textarea')) U.borrador = x.value; else if (x.matches?.('[data-f="observar"] textarea')) x.defaultValue = x.value; });
document.addEventListener('change', e => { if (e.target.dataset?.i === 'dojo') { cambiar('ajuste/dojo', { [e.target.dataset.k]: e.target.checked }); if (e.target.dataset.k === 'vivo' && e.target.checked) cmAvisa(true); } });
