/* La sección Dojo: elegir los mazos, ver con qué llega cada uno, y lo que dejó cada partida. */

const DJ = { modo: 'vos', a: '', b: '', nivel: 'normal', n: 20, corre: null }, MODOS_DJ = [['vos', 'Jugar contra la IA'], ['ia', 'IA contra IA'], ['agentes', 'Batallas de agentes']];
const conLista = id => !!mazo(id)?.m, propios = () => misMazos().filter(conLista), delMeta = () => RIVALES().filter(conLista).sort((a, b) => meta().uso[b] - meta().uso[a]), otros = () => Object.keys(LISTAS).filter(id => !delMeta().includes(id) && conLista(id));
const sinMesa = () => `<div class="miga"><a href="#dojo">${ic('volver')}Dojo</a></div><section class="panel b-verde">${vacio('La mesa se juega en la app de tu GitHub: acá no se puede cargar el motor con las reglas.', enlace('https://facuysasa.github.io/holocron/#dojo', 'Abrir el Dojo en tu app'))}</section>`;
/* si nadie eligió, propone lo que más conviene entrenar: tu mazo principal contra el rival más jugado al que menos le gana */
function eligeDj() { const p = propios(), r = delMeta(); if (!mazo(DJ.a)?.m) DJ.a = p.includes(principal()) ? principal() : p[0] || r[0] || ''; if (!mazo(DJ.b)?.m) DJ.b = r.map(k => [k, (meta().uso[k] || 0) * (1.1 - (cruceDe(DJ.a, k)?.p ?? .5))]).sort((x, y) => y[1] - x[1])[0]?.[0] || r[0] || ''; }

VISTAS.dojo = ([m, a, b] = []) => {
  if (MODOS_DJ.some(x => x[0] === m)) DJ.modo = m; else if (!m) DJ.modo = 'vos'; if (mazo(a)?.m) DJ.a = a; if (mazo(b)?.m) DJ.b = b; eligeDj(); const g = DONDE === 'app' && guardada(), jugar = () => bloque('djJuego', '', 'div');
  return `${heroe({ foto: 'dojo', jefe: 'dooku', color: 'rojo', t: 'Dojo', lema: `Una mesa propia, con las reglas completas. Acá el rival aprende: <a href="#como">mirá cómo</a>.`, dice: 'Una derrota bien estudiada vale más que tres victorias con suerte. Tome asiento.' })}
  ${g ? `<section class="panel b-oro fina dj-g"><p><b>Tenés una partida a medias:</b> ${esc(g.datos.a.n)} contra ${esc(g.datos.b.n)}, de ${cuando(g.f)}.</p><div class="botones">${btn('Seguirla', 'djSeguir', '', 'lleno mini')}${btn('Descartarla', 'djDescartar', '', 'mini fino')}</div></section>` : ''}${partes('dojo', [
    ...MODOS_DJ.map(([k, n]) => [k, n, jugar]),
    ['lecciones', 'Lecciones', () => `${B.djComo ? bloque('djComo', 'panel b-oro fina dj-g dj-c') : ''}${bloque('djLecciones', 'panel b-rojo')}`],
    ['dooku', 'Dooku', () => `<div class="dos cm-dos"><div class="cm-iz">${cmCharlaDojo()}</div>${bloque('djCritica', '', 'div')}</div>`],
    ['partidas', 'Partidas', () => bloque('djUltimas', 'panel b-gris')]
  ], m)}`;
};
LUEGO.dojo = ([m] = []) => { if (m === 'dooku') bajarHilo($('[data-b="djHilo"]')); };
/* los dos mazos frente a frente, cómo juega la IA y el botón. Lo que sabe cada agente queda cerrado, abajo */
B.djJuego = () => {
  if (DJ.modo === 'agentes') return B.djBatallas(); const vos = DJ.modo === 'vos'; if (!mazo(DJ.a) || !mazo(DJ.b)) return `<section class="panel b-gris">${vacio('No hay ningún mazo con lista.', btn('Agregar un mazo', 'agregarMazo'))}</section>`;
  return `<section class="panel b-verde dj-e"><div class="bt-f">${ladoDj('a', vos ? 'Tu mazo' : 'De un lado')}<i>contra</i>${ladoDj('b', vos ? 'La IA' : 'Del otro')}</div><div class="dj-h">${DONDE !== 'app' ? `<p>La mesa se juega en la app de tu GitHub.</p>${enlace('https://facuysasa.github.io/holocron/#dojo', 'Abrir el Dojo en tu app')}` : vos ? empezarVos() : empezarIA()}</div></section>${(vos ? ['b'] : ['a', 'b']).map(l => pliego('djSabe', mazo(DJ[l]).c, `Cómo juega ${esc(mazo(DJ[l]).n)}`, DJ[l])).join('')}`;
};
const empezarVos = () => `<div class="p-cab"><h2>¿Qué tan fuerte juega?</h2><div class="seg">${NIVELES.map(([k, n]) => `<button type="button" data-a="djNivel" data-v="${k}" aria-pressed="${DJ.nivel === k}">${n}</button>`).join('')}</div></div><p class="gris">${mayus(nivelDe(DJ.nivel)[2])}. ${DJ.nivel === 'rapida' ? 'Tarda menos de un segundo por jugada.' : 'Es la que mejor juega, y tarda hasta cuatro segundos por jugada.'} No mira tu mano ni tu mazo: juega con lo mismo que vería en una mesa.</p>${btn(`Jugar con ${esc(mazo(DJ.a).n)} contra ${esc(mazo(DJ.b).n)}`, 'djEmpezar', '', 'lleno grande')}`;
const empezarIA = () => `<h2>Mirarla o medirla</h2><p class="gris">Una partida la mirás jugada por jugada. Una serie se juega sola en unos minutos: te dice quién gana más y por qué, y guarda algunas para ver.</p><div class="botones">${btn('Mirar una partida', 'djMirar', '', 'lleno')}${DJ.corre ? btn('Frenar la serie', 'djFrenar') : [10, 20, 50].map(n => btn(`Serie de ${n}`, 'djSerie', `data-n="${n}"`)).join('')}</div>${bloque('djSerie', '', 'div')}`;
/* de cada lado: el mazo. Se toca para cambiarlo */
const ladoDj = (l, q) => { const id = DJ[l], n = practicaDe(id); return `<button type="button" class="nb" data-a="djElegir" data-l="${l}"><em>${q}</em>${naipeDe(mazo(id).l, '')}<b>${esc(mazo(id).n)}</b><span>${n.n ? `ganó ${n.g} de ${n.n} acá` : 'todavía no jugó acá'}</span><small>Cambiar</small></button>`; };
/* con qué llega la IA: lo que escribió el agente de ese mazo en su hoja */
B.djSabe = id => sabeDj(id, preparado(id)); RESUMEN.djSabe = id => { const p = preparado(id); return p.plan ? esc(recorta(p.plan, 130)) : 'Todavía con la lógica general: su agente escribe la hoja en su próxima vuelta'; };
const sabeDj = (id, p) => {
  const cb = combosDojo(id).map(c => c.n), l = [cb.length && (cb.length < 3 ? `${cb.length > 1 ? 'los combos' : 'el combo'} ${esc(unirY(cb))}` : cant(cb.length, 'combo', 'combos')), p.inicial && 'qué mano inicial buscar', p.manos && `qué bajar en ${cant(p.manos, 'mano', 'manos')}`, p.guarda && `${cant(p.guarda, 'carta que se guarda', 'cartas que se guarda')}`, p.clave && `${cant(p.clave, 'carta clave', 'cartas clave')}`, p.contra && `qué cuidar contra ${cant(p.contra, 'mazo', 'mazos')}`].filter(Boolean);
  return `<div class="dj-s"><p><b>Juega con lo que sabe su agente:</b> ${l.length ? unirY(l) + '.' : 'todavía nada propio, solo la lógica general.'}</p>${p.plan ? `<p>${esc(p.plan)}</p>` : ''}<p class="gris">${p.base ? 'Es su primera hoja, armada con su lista. Su agente la corrige cuando estudia.' : p.hay ? `Su hoja es ${p.hf ? 'de ' + cuando(p.hf) : 'reciente'}${p.cambio ? `. Lo último que cambió: «${esc(p.cambio.replace(/\.$/, ''))}».` : '.'}${listaNueva(id) ? ` Después cambió su lista: ${esc(listaNueva(id))}. Ya juega con ella, y su agente va a corregir la hoja.` : ''}` : 'Su agente la escribe en su próxima vuelta.'} ${p.n ? `Jugó ${cant(p.n, 'partida', 'partidas')} acá y ganó ${p.g}${p.f ? `; la última vez que aprendió fue ${cuando(p.f)}` : ''}.` : 'Todavía no jugó acá.'}</p>${p.hay ? `<p><a href="#hoja/${esc(id)}">Ver su hoja completa</a></p>` : ''}</div>`;
};
/* las partidas que ya se jugaron */
B.djUltimas = () => { const l = juegos(); return `<div class="p-cab"><h2>Tus partidas del Dojo</h2>${l.length ? `<p class="gris">Son práctica: no cuentan en «Qué tan bueno es».</p>` : ''}</div>${l.length ? `<ul class="dj-u">${l.slice(0, U.todasDj ? 60 : 8).map(([id, g]) => { const r = g.serie ? 'par' : g.yo ? g.gana === g.yo ? 'bien' : 'mal' : 'nada'; return `<li class="${r}"><a href="#${g.serie ? 'batalla' : 'repeticion'}/${esc(id)}"><b>${esc(g.datos.a.n)} contra ${esc(g.datos.b.n)}</b><span>${esc(comoTermino(g))}</span><small>${cuando(g.f)}${partidoDe(g).n > 1 ? `. Partida ${partidoDe(g).n} del partido, con side` : ''}${conclusion(id) ? `. ${esc(recorta(texto(conclusion(id).resumen, 600), 160))}` : ''}</small></a></li>`; }).join('')}</ul>${l.length > 8 && !U.todasDj ? btn('Ver todas', 'djTodas', '', 'mini') : ''}` : '<p class="gris">Todavía no jugaste ninguna. Cuando termines una, queda acá con su repetición y con lo que se te escapó.</p>'}`; };

/* ---------- lo que queda al terminar ---------- */
function guardarJuego({ id, datos, juega, nivel, deshizo, marcas }, c) {
  const yo = ['a', 'b'].find(l => juega[l] === 'vos') || '', g = { datos, yo, nivel, gana: c.fin.gana, manos: c.fin.manos, bases: c.fin.bases, sale: c.pasos.find(x => x.m === 1 && x.q)?.q || '', f: ahora(), dec: c.dec, relato: relatoCorto(c.pasos), repaso: c.repaso, ...(deshizo ? { deshizo } : {}), ...(marcas?.length ? { marcas: marcas.slice(0, 30).map(({ n, m, t }) => ({ n, m, t })) } : {}) };
  poner('juego/' + id, g); if (g.gana) sumarPractica(datos, [{ gana: g.gana, aprendio: c.aprendio }]); return { id, g, aprendio: c.aprendio };
}
/* qué carta subió y qué carta bajó más, para contarlo */
const movidas = (d, n = 2) => { const l = Object.entries(d || {}).map(([k, x]) => [k, x[0] + x[1]]).filter(x => Math.abs(x[1]) > .004 && !esLider(x[0])).sort((a, b) => b[1] - a[1]); return { sube: l.filter(x => x[1] > 0).slice(0, n).map(x => x[0]), baja: l.filter(x => x[1] < 0).slice(-n).reverse().map(x => x[0]) }; };
/* ---------- la revancha con side ---------- */
/* «entraron 2 Qui-Gon Jinn y salieron 2 Arrest» */
/* cómo va el partido después de esta partida, contado para quien juega */
function marcaPartido(g) {
  const P = partidoDe(g), i = g.yo === 'b' ? 1 : 0, mias = P.va[i], suyas = P.va[1 - i], el = g.datos[otroLado(g.yo)].n; if (P.n < 2) return '';
  return P.recien ? mias > suyas ? `Al mejor de tres, te llevaste el partido ${mias} a ${suyas}.` : `Al mejor de tres, el partido se lo llevó ${el}, ${suyas} a ${mias}.` : mias === suyas ? `En el partido van ${mias} a ${suyas}.` : mias > suyas ? `En el partido ganás ${mias} a ${suyas}.` : `En el partido perdés ${suyas} a ${mias}.`;
}
/* en la página de una partida: qué cambió cada uno, las otras del mismo partido y, si es la última, el botón para seguir */
B.djPartido = id => {
  const g = juego(id); if (!g?.yo) return ''; const l = delPartido(id), P = partidoDe(g), i = l.findIndex(x => x[0] === id), el = otroLado(g.yo), otra = (x, t) => x ? irA(`${t} ${partidoDe(x[1]).n}`, 'repeticion/' + x[0], 'mini') : '';
  return `${P.n > 1 ? `<p><b>Partida ${P.n} del partido.</b> ${esc(marcaPartido(g))} De tu lado ${esc(dichoSide(P.side[g.yo]))}. Del lado de ${esc(g.datos[el].n)} ${esc(dichoSide(P.side[el]))}.</p>` : ''}<div class="botones">${otra(l[i - 1], 'Ver la partida')}${otra(l[i + 1], 'Ver la partida')}${l[i + 1] || DONDE !== 'app' ? '' : btn('Revancha con side deck', 'djRevancha', `data-id="${esc(id)}"`, 'mini lleno')}</div>`;
};
/* la ventana: se arranca de la lista de la partida anterior. A es la lista con la que empezó el partido; M y S, cómo van quedando el mazo y el side */
const Sd = { id: '', g: null, larga: false, abrio: 0 };
function abrirSide(id) {
  const g = juego(id); if (!g?.yo) return; const el = otroLado(g.yo), ini = listaInicial(g.datos[g.yo], partidoDe(g).side[g.yo]); Object.assign(Sd, { id, g, el, ini, A: pila(ini.m), T: pila(ini.s), M: pila(g.datos[g.yo].m), S: pila(g.datos[g.yo].s), plan: sideContra(ini, g.datos[el]), abrio: Date.now() }); dialogo(bloque('side', 'sd', 'div'), 'entera'); sdPinta();
}
const sdLista = () => ({ m: enTexto(Sd.M), s: enTexto(Sd.S) }), sdIgual = l => { const t = m => [...pila(m)].map(String).sort().join(); return t(l.m) === t(enTexto(Sd.M)); };
B.side = () => {
  const { g, el, ini } = Sd, suyo = esc(g.datos[el].n), P = partidoDe(g), todas = porCosto([...new Set([...Sd.A.keys(), ...Sd.T.keys(), ...Sd.M.keys(), ...Sd.S.keys()])].map(c => [1, c]));
  const elige = g.gana ? g.gana === el ? 'Perdiste, así que elegís vos quién arranca.' : `Ganaste, así que elige ${suyo} quién arranca.` : `Fue empate: elige el que había arrancado, que ${g.sale === g.yo ? 'fuiste vos' : `fue ${suyo}`}.`;
  const grilla = (l, a) => `<ul class="abre ch sd-g" data-l="${l}">${todas.map(([, c]) => `<li data-c="${c}"><button type="button" class="nb" data-a="sdMueve" data-l="${l}" data-c="${c}" aria-label="${esc(nombreCarta(c))}: ${a}">${naipe(carta(c), 'ab')}<b class="x"></b><em></em></button></li>`).join('')}</ul>`;
  return `<header><h2>Revancha con side deck</h2><p>${esc(ini.n)} contra ${suyo}, partida ${P.n + 1}. ${esc(marcaPartido(g))} ${elige} Tocá una carta para pasarla de un lado al otro${TACTIL.matches ? '; si la mantenés apretada, se ve grande' : ''}.</p></header>
  <div class="sd-2"><div><section class="sd-p">${sdConsejo()}</section><h3>Tu side <small data-sd="ns"></small></h3>${grilla('s', 'pasar una copia al mazo')}</div><div><h3>Tu mazo <small data-sd="nm"></small></h3>${grilla('m', 'pasar una copia al side')}<p class="gris">${mayus(suyo)} ${leerLista(g.datos[el].s).length ? 'también cambia las suyas: al terminar te cuento cuáles' : 'no tiene un side anotado, así que juega con la misma lista'}.</p></div></div>
  <div class="hp-pie"><p data-sd="dice"></p><div class="botones">${btn('Cerrar', 'cerrar', '', 'fino')}${btn('Lista original', 'sdVuelve', '', 'fino')}${btn('Jugar la revancha', 'sdJugar', '', 'lleno')}</div></div>`;
};
/* lo que recomienda el agente de tu mazo contra ese rival o, si todavía no anotó nada que sirva, lo que sale de mirar las dos listas */
function sdConsejo() {
  const { plan: p, g, el, ini } = Sd, suyo = g.datos[el].n, de = mazo(ini.id)?.mio ? 'tu agente' : 'su agente', hay = p.entra.length || p.sale.length, inicia = g.gana === el && p.inicia ? `${p.t ? ' Y' : ''} ${/^ceder/i.test(p.inicia) ? `le daría la iniciativa a ${suyo}` : 'arrancaría con la iniciativa'}.` : '';
  if (!Sd.T.size) return `<h3>${mazo(ini.id)?.mio ? 'Tu' : 'Esta'} lista no tiene side</h3><p class="gris">${mazo(ini.id)?.mio ? 'Cargalo en swudb y volvé a traer el mazo para poder cambiar cartas.' : 'No hay cartas para cambiar.'} La revancha se juega igual.</p>`;
  const pie = [p.viejo ? `El plan de ${de} es para otra versión de la lista: nombra ${dichoFaltan(ini, p)}.` : p.nota ? `Lo que anotó ${de}: «${p.nota}»` : p.faltan?.length ? `También nombra ${dichoFaltan(ini, p)}.` : '', p.extra?.length ? `No dice qué más sacar. Para no agrandar el mazo sumé ${copiasDe(p.extra)}.` : ''].filter(Boolean).join(' ');
  return `<h3>${p.sitio === 'listas' ? hay ? 'Mirando las dos listas, probaría esto' : `Contra ${esc(suyo)} no cambiaría nada` : hay ? `Lo que recomienda ${de}` : `${mayus(de)} no cambiaría nada contra ${esc(suyo)}`}</h3>${hay ? `<p>${esc(mayus(dichoSide(p, true)))}.</p>` : ''}${p.t || inicia ? `<p class="gris">${esc(mayus(((p.t || '') + inicia).trim()))}</p>` : hay || p.sitio !== 'listas' ? '' : '<p class="gris">Nada de tu side le hace más daño que lo que ya lleva el mazo.</p>'}${pie ? `<p class="gris">${esc(pie)}</p>` : ''}${hay ? `<div class="botones">${btn('Hacer esos cambios', 'sdPlan', '', 'mini')}</div>` : ''}`;
}
/* pone los números al día sin volver a dibujar las cartas, para que no parpadeen */
function sdPinta() {
  const { M, S, A, T, ini } = Sd, n = m => [...m.values()].reduce((a, b) => a + b, 0), nm = n(M), ns = n(S), min = Math.min(minimoDe(ini.b), n(A)), tope = Math.max(MAX_SIDE, n(T)), x = entraYSale(ini, sdLista()), e = cuantas(x.entra), s = cuantas(x.sale), mal = nm < min ? `Al mazo le falta${min - nm > 1 ? `n ${min - nm} cartas` : ' 1 carta'}: lleva ${min} como mínimo.` : ns > tope ? `Al side le sobra${ns - tope > 1 ? `n ${ns - tope} cartas` : ' 1 carta'}: lleva ${tope} como mucho.` : '';
  for (const li of $$('.sd-g li', dlg)) { const l = li.parentNode.dataset.l, c = li.dataset.c, k = (l === 'm' ? M : S).get(c) || 0, mas = k - ((l === 'm' ? A : T).get(c) || 0); li.hidden = !k; $('.x', li).textContent = `×${k}`; li.className = mas > 0 ? 'mas' : ''; $('em', li).textContent = mas > 0 ? `+${mas}` : ''; }
  const pone = (k, t) => { const y = $(`[data-sd=${k}]`, dlg); if (y) y.textContent = t; }; pone('nm', nm); pone('ns', ns); pone('dice', mal || (e || s ? `${e ? `Entra${e > 1 ? 'n' : ''} ${e}` : ''}${e && s ? ' y ' : ''}${s ? `${e ? 'sale' : 'Sale'}${s > 1 ? 'n' : ''} ${s}` : ''}. Quedan ${nm} en el mazo y ${ns} en el side.` : `Sin cambios: ${nm} en el mazo y ${ns} en el side.`)); $('[data-sd=dice]', dlg)?.classList.toggle('t-rojo', !!mal);
  const b = (a, no) => { const y = $(`[data-a=${a}]`, dlg); if (y) y.disabled = no; }; b('sdJugar', !!mal); b('sdVuelve', !e && !s); b('sdPlan', sdIgual(aplicarSide(ini, Sd.plan)));
}
const sdPone = z => { Object.assign(Sd, { M: pila(z.m), S: pila(z.s) }); sdPinta(); };
/* en el celular, una carta apretada un rato se ve grande; un toque corto la cambia de lado */
let sdReloj = 0; document.addEventListener('pointerdown', e => { const b = e.target.closest?.('.sd-g [data-a]'); clearTimeout(sdReloj); Sd.larga = false; if (b && e.pointerType !== 'mouse') sdReloj = setTimeout(() => { Sd.larga = true; verGrande(b.dataset.c, '', true); }, 450); });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => clearTimeout(sdReloj))); document.addEventListener('contextmenu', e => { if (e.target.closest?.('.sd-g')) e.preventDefault(); });

function resultado({ id, g, aprendio }) {
  const yo = g.yo, r = yo ? otroLado(yo) : '', gano = yo && g.gana === yo, m = movidas(aprendio?.[r || g.gana]), quien = mazo(g.datos[r || g.gana || 'a'].id)?.n || g.datos[r || 'a'].n;
  return `<div class="mm-fin ${yo ? gano ? 'bien' : 'mal' : 'nada'}"><h2>${yo ? gano ? 'Ganaste' : g.gana ? 'Perdiste' : 'Quedó en empate' : g.gana ? `Ganó ${esc(g.datos[g.gana].n)}` : 'Empate'}</h2><p>${esc(comoTermino(g))}${yo ? ` <b>${esc(marcaPartido(g))}</b>` : ''}</p>${yo && partidoDe(g).n > 1 ? `<p><b>Lo que había cambiado ${esc(quien)}:</b> ${esc(dichoSide(partidoDe(g).side[r]))}. ${esc(texto(partidoDe(g).side[r]?.t, 600))}</p>` : ''}
  ${g.repaso?.length ? `<p><b>Donde más se te escapó, según la IA:</b></p><ul>${g.repaso.slice(0, 3).map(x => `<li>Mano ${x.m}: elegiste ${esc(minus(infinitivo(x.hizo)))}. Yo hubiera elegido ${esc(minus(infinitivo(x.mejor)))}.</li>`).join('')}</ul>` : ''}
  <p class="gris">${esc(quien)} ya aprendió de esta partida${m.sube.length ? `: ahora valora más a ${esc(unirY(m.sube.map(nombreCarta)))}` : ''}${m.baja.length ? `${m.sube.length ? ' y' : ': ahora valora'} menos a ${esc(unirY(m.baja.map(nombreCarta)))}` : ''}. Queda guardada para que su agente la estudie en su próxima vuelta. Si viste algo para corregirle, tocá esa jugada y contáselo a Dooku. <a href="#como">Así aprende el Dojo</a>.</p>
  <div class="botones">${yo ? btn('Revancha con side deck', 'djRevancha', `data-id="${esc(id)}"`, 'lleno') : ''}${irA('Ver la repetición', `repeticion/${id}`, yo ? '' : 'lleno')}${btn(yo ? 'Jugar otra de cero' : 'Mirar otra', 'djOtra')}${irA('Volver al Dojo', 'dojo', 'fino')}</div></div>`;
}

/* ---------- series: muchas partidas rápidas entre dos mazos ---------- */
async function correrSerie(a, b, n, avisa, { semilla = 'z' + idNuevo(), desde = 0 } = {}) {
  const datos = { semilla, a: delMazo(a), b: delMazo(b) }, hojas = { a: saberDojo(a), b: saberDojo(b) }, hilos = [], cuantos = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2), n)), r = [], S = { datos, n, r, frenar: () => { S.freno = true; hilos.forEach(h => h.fin()); S.sale?.(); } }; let sig = desde, mal = null; avisa(S);
  const uno = async h => { await h.listo(); for (const l of ['a', 'b']) { const f = (await h.pide('revisar', { mazo: datos[l] })).falta; if (f.length) throw Error(`El motor todavía no conoce ${cant(f.length, 'carta', 'cartas')} de ${datos[l].n}.`); } while (sig < desde + n && !S.freno) await h.pide('simular', { datos, hojas, n: 1, desde: sig++ }); h.fin(); };
  await Promise.race([Promise.all(Array.from({ length: cuantos }, () => { const h = new Hilo(x => { if (x.que === 'simulada') { const { que, yo, ...y } = x; r.push(y); avisa(S); } else if (x.que === 'carga') { S.carga = x.p; avisa(S); } }); hilos.push(h); return uno(h); })).catch(e => { mal = e; }), new Promise(si => S.sale = si)]); hilos.forEach(h => h.fin()); if (mal && !r.length) throw mal; return S;
}
/* lo que se guarda de una serie: los números juntos, algunas partidas enteras para mirar y lo que aprendió cada mazo */
function guardarSerie({ datos, r }) {
  const v = r.filter(x => x.gana); if (!v.length) return null; const id = idNuevo(), res = sumarPartidas(v), ver = paraMirar(v).map((x, i) => [i + 1, x]), f = ahora();
  for (const [k, x] of ver) poner(`repeticion/${id}-${k}`, { datos: { ...datos, semilla: x.semilla }, yo: '', gana: x.gana, manos: x.manos, bases: x.bases, dec: x.dec, relato: x.relato, f, de: id });
  poner('juego/' + id, { datos, yo: '', serie: { n: res.n, a: res.a, b: res.b, manos: res.manos, ver: ver.map(([k, x]) => [k, x.gana, x.manos]), res }, f }); sumarPractica(datos, v); return id;
}
const fraseSerie = (datos, s) => { const [x, y] = entreCuanto(s.a, s.n); return `<p class="dj-r"><b>${esc(datos.a.n)} ganó ${s.a} de ${s.n}</b> y ${esc(datos.b.n)}, ${s.b}. ${s.n >= 10 ? `Con ${s.n} partidas, lo que gana de verdad puede estar entre ${cien(x)} y ${cien(y)} de cada 100, si los dos juegan como juega la IA.` : 'Son pocas para sacar una conclusión.'}</p><p class="gris">Miralas para ver cómo se juega este cruce y qué cartas lo deciden, no para elegir mazo: en los cruces de torneo que comparamos, la IA contra la IA acertó al favorito la mitad de las veces.</p>`; };
B.djSerie = () => { const S = DJ.corre || DJ.hecha; if (!S) return DJ.mal ? `<p class="t-rojo">${esc(DJ.mal)}</p>` : ''; const v = S.r.filter(x => x.gana), s = { n: v.length, a: v.filter(x => x.gana === 'a').length, b: v.filter(x => x.gana === 'b').length }; return `<div class="dj-p"><span class="barra"><u style="width:${cien((S.r.length || (S.carga || .1) * .5) / S.n)}%"></u></span>${DJ.corre ? `<p class="gris">Van ${S.r.length} de ${S.n}. Dejá esta pantalla abierta.</p>` : ''}${s.n ? fraseSerie(S.datos, s) : ''}<div class="dj-b">${S.r.map(x => `<i class="${x.gana === 'a' ? 'bien' : 'mal'}" title="Ganó ${esc(S.datos[x.gana || 'a'].n)} en la mano ${x.manos}"></i>`).join('')}</div>${S.id ? `<div class="botones">${irA('Ver qué mostró la serie', 'batalla/' + S.id, 'lleno')}</div>` : ''}</div>`; };
async function serie(n) {
  DJ.hecha = null; DJ.mal = ''; try { const S = await correrSerie(DJ.a, DJ.b, n, S => { DJ.corre = S; pintar('djSerie'); }); DJ.corre = null; S.id = guardarSerie(S); DJ.hecha = S; } catch (e) { DJ.corre = null; DJ.mal = e.message; } pintar('djJuego');
}

Object.assign(ACC, {
  djNivel: d => { DJ.nivel = d.v; pintar('djJuego'); }, djTodas: () => { U.todasDj = true; pintar('djUltimas'); },
  djElegir: d => { const g = (t, l) => l.length ? `<h3>${t}</h3><div class="dj-x">${l.map(id => { const m = mazo(id); return `<button type="button" class="b-${m.c}" data-a="djEste" data-l="${d.l}" data-id="${id}" ${DJ[d.l] === id ? 'aria-current="true"' : ''}>${naipeDe(m.l, 'mn')}<span><b>${esc(m.n)}</b><small>${m.mio ? `gana ${cien(bueno(id).ev)} de 100` : meta().uso[id] ? `${num(meta().uso[id])} de cada 100 rivales` : 'poco jugado'}</small></span></button>`; }).join('')}</div>` : ''; dialogo(`<h2>${d.l === 'a' ? DJ.modo === 'vos' ? 'Con qué mazo jugás' : 'Un mazo' : DJ.modo === 'vos' ? 'Contra qué mazo' : 'El otro mazo'}</h2>${d.l === 'a' ? g('Tus mazos', propios()) + g('Los rivales que más vas a cruzarte', delMeta()) : g('Los rivales que más vas a cruzarte', delMeta()) + g('Tus mazos', propios())}${g('Otros', otros())}${btn('Cerrar', 'cerrar')}`, 'ancha'); },
  djEste: d => { DJ[d.l] = d.id; DJ.hecha = null; cerrar(); pintar('djJuego'); }, djSeguir: () => { const g = guardada(); if (g) abrirMesa(g); }, djDescartar: () => { localStorage.removeItem(GUARDADA); Object.assign(Mesa, { datos: null, e: null }); ir(true); },
  djEmpezar: () => { if (guardada() && !U.pisar) { U.pisar = true; return globo('Tenés una partida a medias. Si tocás de nuevo, la descarto y arranco esta.'); } U.pisar = false; abrirMesa({ datos: { semilla: idNuevo(), a: delMazo(DJ.a), b: delMazo(DJ.b) }, juega: { a: 'vos', b: 'ia' }, nivel: DJ.nivel }); },
  djMirar: () => abrirMesa({ datos: { semilla: idNuevo(), a: delMazo(DJ.a), b: delMazo(DJ.b) }, juega: { a: 'ia', b: 'ia' }, nivel: 'normal' }), djOtra: () => { const { datos, juega, nivel } = Mesa; abrirMesa({ datos: { semilla: idNuevo(), a: delMazo(datos.a.id), b: delMazo(datos.b.id) }, juega, nivel }); },
  djSerie: d => serie(+d.n), djFrenar: () => DJ.corre?.frenar(), djRevancha: d => abrirSide(d.id),
  sdMueve: d => { if (Sd.larga) { Sd.larga = false; return; } const [de, a] = d.l === 'm' ? [Sd.M, Sd.S] : [Sd.S, Sd.M], n = de.get(d.c) || 0; if (!n) return; de.set(d.c, n - 1); a.set(d.c, (a.get(d.c) || 0) + 1); $('#lupa')?.remove(); sdPinta(); },
  sdPlan: () => sdPone(aplicarSide(Sd.ini, Sd.plan)), sdVuelve: () => sdPone(Sd.ini),
  sdJugar: () => { const { id, g, el } = Sd, datos = revancha(id, g, sdLista()); if (guardada() && !U.pisar) { U.pisar = true; $('[data-sd=dice]', dlg).textContent = 'Tenés otra partida a medias. Si tocás de nuevo, la descarto y arranco esta.'; return; } U.pisar = false; cerrar(); abrirMesa({ datos, juega: { [g.yo]: 'vos', [el]: 'ia' }, nivel: g.nivel }); }
});
alTema('juego practica hoja', 'djJuego', 'djSabe', 'djUltimas');
