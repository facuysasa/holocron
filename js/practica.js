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
B.djUltimas = () => { const l = juegos(); return `<div class="p-cab"><h2>Tus partidas del Dojo</h2>${l.length ? `<p class="gris">Son práctica: no cuentan en «Qué tan bueno es».</p>` : ''}</div>${l.length ? `<ul class="dj-u">${l.slice(0, U.todasDj ? 60 : 8).map(([id, g]) => { const r = g.serie ? 'par' : g.yo ? g.gana === g.yo ? 'bien' : 'mal' : 'nada'; return `<li class="${r}"><a href="#${g.serie ? 'batalla' : 'repeticion'}/${esc(id)}"><b>${esc(g.datos.a.n)} contra ${esc(g.datos.b.n)}</b><span>${esc(comoTermino(g))}</span><small>${cuando(g.f)}${conclusion(id) ? `. ${esc(recorta(texto(conclusion(id).resumen, 600), 160))}` : ''}</small></a></li>`; }).join('')}</ul>${l.length > 8 && !U.todasDj ? btn('Ver todas', 'djTodas', '', 'mini') : ''}` : '<p class="gris">Todavía no jugaste ninguna. Cuando termines una, queda acá con su repetición y con lo que se te escapó.</p>'}`; };

/* ---------- lo que queda al terminar ---------- */
function guardarJuego({ id, datos, juega, nivel, deshizo, marcas }, c) {
  const yo = ['a', 'b'].find(l => juega[l] === 'vos') || '', g = { datos, yo, nivel, gana: c.fin.gana, manos: c.fin.manos, bases: c.fin.bases, f: ahora(), dec: c.dec, relato: relatoCorto(c.pasos), repaso: c.repaso, ...(deshizo ? { deshizo } : {}), ...(marcas?.length ? { marcas: marcas.slice(0, 30).map(({ n, m, t }) => ({ n, m, t })) } : {}) };
  poner('juego/' + id, g); if (g.gana) sumarPractica(datos, [{ gana: g.gana, aprendio: c.aprendio }]); return { id, g, aprendio: c.aprendio };
}
/* qué carta subió y qué carta bajó más, para contarlo */
const movidas = (d, n = 2) => { const l = Object.entries(d || {}).map(([k, x]) => [k, x[0] + x[1]]).filter(x => Math.abs(x[1]) > .004 && !esLider(x[0])).sort((a, b) => b[1] - a[1]); return { sube: l.filter(x => x[1] > 0).slice(0, n).map(x => x[0]), baja: l.filter(x => x[1] < 0).slice(-n).reverse().map(x => x[0]) }; };
function resultado({ id, g, aprendio }) {
  const yo = g.yo, r = yo ? otroLado(yo) : '', gano = yo && g.gana === yo, m = movidas(aprendio?.[r || g.gana]), quien = mazo(g.datos[r || g.gana || 'a'].id)?.n || g.datos[r || 'a'].n;
  return `<div class="mm-fin ${yo ? gano ? 'bien' : 'mal' : 'nada'}"><h2>${yo ? gano ? 'Ganaste' : g.gana ? 'Perdiste' : 'Quedó en empate' : g.gana ? `Ganó ${esc(g.datos[g.gana].n)}` : 'Empate'}</h2><p>${esc(comoTermino(g))}</p>
  ${g.repaso?.length ? `<p><b>Donde más se te escapó, según la IA:</b></p><ul>${g.repaso.slice(0, 3).map(x => `<li>Mano ${x.m}: elegiste ${esc(minus(infinitivo(x.hizo)))}. Yo hubiera elegido ${esc(minus(infinitivo(x.mejor)))}.</li>`).join('')}</ul>` : ''}
  <p class="gris">${esc(quien)} ya aprendió de esta partida${m.sube.length ? `: ahora valora más a ${esc(unirY(m.sube.map(nombreCarta)))}` : ''}${m.baja.length ? `${m.sube.length ? ' y' : ': ahora valora'} menos a ${esc(unirY(m.baja.map(nombreCarta)))}` : ''}. Queda guardada para que su agente la estudie en su próxima vuelta. Si viste algo para corregirle, tocá esa jugada y contáselo a Dooku. <a href="#como">Así aprende el Dojo</a>.</p>
  <div class="botones">${irA('Ver la repetición', `repeticion/${id}`, 'lleno')}${btn(yo ? 'Jugar otra' : 'Mirar otra', 'djOtra')}${irA('Volver al Dojo', 'dojo', 'fino')}</div></div>`;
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
  djSerie: d => serie(+d.n), djFrenar: () => DJ.corre?.frenar()
});
alTema('juego practica hoja', 'djJuego', 'djSabe', 'djUltimas');
