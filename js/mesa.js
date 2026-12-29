/* La mesa del Dojo: acá jugás contra la IA, mirás jugar a dos y volvés a ver una partida paso a paso.
   La partida corre en un hilo aparte (dojo/obrero.mjs) para que la pantalla no se trabe. Esto la dibuja y le pasa lo que elegís. */

/* ---------- el hilo que juega ---------- */
const PIEZAS = { motor: 'dojo/motor/motor.mjs', cartas: 'dojo/motor/cartas.json', pesos: 'dojo/pesos.json' };
class Hilo {
  constructor(oye) { this.n = 0; this.espera = new Map(); this.oye = oye; }
  pide(que, x = {}) {
    if (!this.w) { this.w = new Worker('dojo/obrero.mjs', { type: 'module' }); this.w.onmessage = ({ data: x }) => { const p = this.espera.get(x.id); if (!p) return this.oye?.(x); this.espera.delete(x.id); x.error ? p[1](Error(x.error)) : p[0](x); }; this.w.onerror = e => { e.preventDefault?.(); const m = Error('No pude abrir la mesa en este equipo. Actualizá el navegador y probá de nuevo.'); this.espera.forEach(p => p[1](m)); this.fin(); }; }
    return new Promise((si, no) => { this.espera.set(++this.n, [si, no]); this.w.postMessage({ id: this.n, que, ...x }); });
  }
  /* baja el motor una sola vez; después queda guardado en el equipo */
  listo() { return this.carga ||= this.pide('cargar', { base: location.href.split('#')[0], ...PIEZAS }).catch(e => { this.fin(); throw e; }); }
  fin() { this.w?.terminate(); this.w = this.carga = null; this.espera.clear(); }
}

/* ---------- la partida que está en la mesa ---------- */
const Mesa = { id: '', e: null, pasos: [], juega: {}, nivel: 'normal', vel: 1, marcas: [], llego: {} }, GUARDADA = 'holocron-mesa', TACTIL = matchMedia('(hover: none)');
const hiloMesa = new Hilo(x => { if (x.que === 'carga') { Mesa.carga = x.p; pintar('mzCarga'); } else if (x.que === 'paso' && x.yo === Mesa.e?.yo) llega(x); });
const guardada = () => { try { const x = JSON.parse(localStorage.getItem(GUARDADA) || 'null'); return objeto(x) && x.datos?.a && x.dec?.length ? x : null; } catch { return null; } };
const guardaMesa = () => { try { const { id, datos, juega, nivel, e, deshizo, marcas, llego } = Mesa; e?.fin || !e ? localStorage.removeItem(GUARDADA) : localStorage.setItem(GUARDADA, JSON.stringify({ id, datos, juega, nivel, deshizo, marcas, llego, dec: e.guardado, f: ahora() })); } catch { /* sin lugar: la partida sigue, pero no se guarda a medias */ } };
const nivelDe = k => NIVELES.find(n => n[0] === k) || NIVELES[1], NIVELES = [['rapida', 'Rápida', 'mira cada jugada por separado y contesta enseguida'], ['normal', 'Normal', 'imagina cada jugada hasta el final de la mano, con lo que vos podrías contestarle']];
const vosSos = () => ['a', 'b'].find(l => Mesa.juega[l] === 'vos') || '', nom = l => Mesa.datos?.[l].n || '', nomL = l => l === vosSos() ? 'Vos' : nom(l);

/* arranca una partida nueva, o sigue una que quedó a medias. El id queda desde el principio: de él cuelga lo que se habla de ella */
async function abrirMesa({ id, datos, juega, nivel = 'normal', dec = [], deshizo = 0, marcas = [], llego = {} }) {
  nivel = nivelDe(nivel)[0]; Object.assign(Mesa, { id: id || idNuevo(), marcas, llego, datos, juega, nivel, deshizo, e: null, pasos: [], mal: '', carga: 0, ayuda: null, final: null, cambia: null, marcha: true, piensa: true, reparto: null }); if (ruta()[0] !== 'mesa') location.hash = 'mesa'; else ir(true);
  try {
    if (hiloMesa.w) await hiloMesa.pide('pausar'); await hiloMesa.listo(); for (const l of ['a', 'b']) { const r = await hiloMesa.pide('revisar', { mazo: datos[l] }); if (r.falta.length) throw Error(`El motor todavía no conoce ${cant(r.falta.length, 'carta', 'cartas')} de ${datos[l].n}: ${unirY(r.falta.slice(0, 4).map(nombreCarta))}. Son de una edición más nueva que él.`); }
    const e = await hiloMesa.pide('abrir', { datos, juega, nivel, dec, hojas: { a: saberDojo(datos.a.id), b: saberDojo(datos.b.id) } }); Mesa.piensa = false; llega(e); await sigue();
  } catch (e) { Object.assign(Mesa, { mal: e.message, piensa: false }); pintarMesa(true); }
}
const llega = e => { const v = Mesa.e?.ver; Mesa.cambia = e.pasos.length ? difBases(v, e.ver) : Mesa.cambia; Mesa.e = e; if (e.pasos.length) Mesa.pasos.push(...e.pasos); cmMira(e, e.pasos); guardaMesa(); pintarMesa(); if (!e.fin) cmAvisa(); };
/* juega la IA hasta que te toque */
async function sigue(solo = false) {
  const e = Mesa.e; if (!e || e.fin) return e?.fin && !Mesa.final ? terminar() : null; if (e.q || !Object.values(Mesa.juega).includes('ia')) return;
  if (!vosSos() && !Mesa.marcha && !solo) return; Mesa.piensa = true; pintar('mzPide', 'mzMedio'); const r = await hiloMesa.pide('seguir', { ritmo: vosSos() ? 2 : Mesa.vel, uno: solo }); if (r.viejo) return; Mesa.piensa = false; llega(r); if (r.fin) await terminar();
}
async function elige(k) {
  if (Mesa.piensa || !Mesa.e?.q) return; const l = vosSos(); Object.assign(Mesa, { piensa: true, ayuda: null, reparto: null, nombre: '' }); if (dlg.open) dlg.close(); pintar('mzPide');
  try { const r = await hiloMesa.pide('elegir', { l, k }); Mesa.piensa = false; llega(r); await sigue(); } catch (e) { Mesa.piensa = false; console.warn(e.message); globo('El motor no pudo con esa jugada. La mesa volvió a como estaba: probá otra.'); await rearma(); }
}
/* si el motor no pudo con una jugada, la mesa se arma de nuevo como estaba */
const rearma = () => { const { id, datos, juega, nivel, deshizo, marcas, llego, e } = Mesa; return abrirMesa({ id, datos, juega, nivel, deshizo, marcas, llego, dec: e?.guardado || [] }); };
async function terminar() {
  const c = await hiloMesa.pide('cierre'); Mesa.final = guardarJuego(Mesa, c); guardaMesa(); pintarMesa(true); cmAvisa(true);
}

/* ---------- cómo se ve una carta en la mesa ---------- */
const naipeDe = (c, cls = '', n = '', atras = false) => { const x = carta(c); return x ? naipe(x, cls, atras) : `<span class="naipe gris ${cls} suelta"><b>${esc(n || FICHAS[c] || c)}</b><span class="np-p">Ficha</span></span>`; };
/* las mejoras que se repiten van juntas: «Experiencia x2» */
const mejoras = l => { const m = new Map(); for (const y of l) { const n = y.n || FICHAS[y.c] || nombreCarta(y.c); m.set(n, [(m.get(n)?.[0] || 0) + 1, y.c]); } return [...m].map(([n, [k, c]]) => `<i class="${/shield/.test(c) ? 'esc' : /experience|advantage/.test(c) ? 'exp' : ''}">${esc(n)}${k > 1 ? ` ×${k}` : ''}</i>`).join(''); };
const esLider = c => carta(c)?.t === 'L';
/* lo fijo es el dibujo; lo que cambia (fuerza, vida, mejoras) va aparte, así el dibujo no parpadea */
/* cuánto subió o bajó cada base con la última jugada */
const difBases = (x, y) => x && y ? { a: Math.max(0, y.a.base) - Math.max(0, x.a.base), b: Math.max(0, y.b.base) - Math.max(0, x.b.base) } : null;
const unidad = (u, k, c) => ({ u: u.u || k, cls: `un ${u.ag ? 'ag' : ''} ${c}`, fijo: naipeDe(u.c, '', u.n, esLider(u.c)), attr: `data-a="mzCarta" data-u="${esc(u.u || '')}" data-c="${esc(u.c)}"`, din: `<b class="u-p">${u.p}</b><b class="u-v ${u.d ? 'herida' : ''}">${u.v - u.d}</b>${u.cen ? '<em>Centinela</em>' : ''}${u.mej.length || u.cap?.length ? `<span class="u-m">${mejoras(u.mej)}${u.cap?.length ? `<i class="cap">Captura ${u.cap.length}</i>` : ''}</span>` : ''}`, dice: `${u.n || nombreCarta(u.c)}, ${u.p} de fuerza y ${u.v - u.d} de vida${u.ag ? ', agotada' : ''}` });
const enMano = (x, k, c) => ({ u: x.u || k, cls: `mn-c ${c}`, fijo: naipeDe(x.c, '', x.n), attr: `data-a="mzCarta" data-u="${esc(x.u || '')}" data-c="${esc(x.c)}"`, din: '', dice: x.n || nombreCarta(x.c) });
function fila(el, l) {
  if (!el) return; const ya = new Map([...el.children].map(x => [x.k, x]));
  l.forEach((q, i) => {
    let x = ya.get(q.u); if (x && x.fijo !== q.fijo) { x.remove(); x = null; } if (!x) { x = document.createElement('div'); x.innerHTML = `<button type="button" ${q.attr}>${q.fijo}<span class="din"></span></button>`; x.k = q.u; x.fijo = q.fijo; x.nueva = true; }
    if (x.din !== q.din) { $('.din', x).innerHTML = q.din; if (x.din != null) { x.classList.remove('golpe'); void x.offsetWidth; x.classList.add('golpe'); } x.din = q.din; } if (x.cls !== q.cls) { x.className = q.cls + (x.nueva ? ' entra' : ''); x.cls = q.cls; x.nueva = false; } $('button', x).setAttribute('aria-label', q.dice); ya.delete(q.u); if (el.children[i] !== x) el.insertBefore(x, el.children[i] || null);
  }); ya.forEach(x => x.remove());
}

/* ---------- lo que se puede tocar ---------- */
const opDe = u => u && Mesa.e?.q?.ops.find(o => o.k[0] === 'c' && (o.uu || [o.k[1]]).includes(u)), marcada = u => Mesa.e?.q?.ya?.includes(u);
const luz = u => Mesa.piensa ? '' : marcada(u) ? 'ya' : opDe(u) ? 'si' : '';
const aLaVista = () => { const e = Mesa.e, s = new Set(), v = vosSos(); for (const l of ['a', 'b']) { const x = e.ver[l]; [...x.tierra, ...x.espacio].forEach(u => s.add(u.u)); if (x.baseU) s.add(x.baseU); if (x.lider && !x.lider.enMesa) s.add(x.lider.u); if (l === v) x.mano.forEach(c => c && s.add(c.u)); } return s; };
function tocar(u, c) {
  const q = Mesa.e?.q, o = !Mesa.piensa && opDe(u); if (q?.tipo === 'reparto' && o) return suma_(u, 1); if (!o && !marcada(u)) return c && verGrande(c);
  /* en el celular, una carta de la mano primero se ve grande: así no se juega sin querer */
  if (o && q.tipo === 'accion' && TACTIL.matches && Mesa.e.ver[vosSos()].mano.some(x => x?.u === u)) return verGrande(c, btn(o.t.replace(/ \(tenés \d+\)/, ''), 'mzElige', `data-k='${esc(JSON.stringify(['c', u]))}'`, 'lleno')); elige(['c', u]);
}
const verGrande = (c, extra = '', encima) => dialogo(`<div class="mm-g">${naipeDe(c, 'gr')}${esLider(c) ? naipeDe(c, 'gr', '', true) : ''}<div class="botones">${extra}${btn('Cerrar', 'cerrar', '', extra ? 'fino' : '')}</div></div>`, esLider(c) ? 'ancha' : '', encima);
const suma_ = (u, n) => { const r = Mesa.e.q.reparto, m = Mesa.reparto ||= {}, t = Object.values(m).reduce((a, b) => a + b, 0), tope = Mesa.e.q.ops.find(o => o.k[1] === u)?.hasta ?? r.n, x = Math.max(0, Math.min(tope, (m[u] || 0) + (n > 0 ? Math.min(n, r.n - t) : n))); if (x && !m[u] && r.max && Object.keys(m).length >= r.max) return globo(`Se puede repartir entre ${r.max} como mucho.`); if (x) m[u] = x; else delete m[u]; pintar('mzPide'); };

/* ---------- los bloques ---------- */
const chapa = (v, t, cls = '', extra = '') => `<span class="ch ${cls}" ${extra} title="${esc(t)}"><b>${v}</b><small>${t}</small></span>`;
/* un lado: líder, base y lo que se sabe de su mesa */
function barra(l, x, q = {}, quien = nomL(l), yo = vosSos()) {
  const li = x.lider, B_ = q.base || '', c = `${l === 'a' ? 'yo' : 'el'}`, rec = x.rec, b = Math.max(0, x.base);
  return `<div class="mm-q ${c}">${li ? `<button type="button" class="mm-l ${li.ag ? 'ag' : ''} ${li.enMesa ? 'fuera' : ''} ${li.u && !li.enMesa ? luz(li.u) : ''}" data-a="mzCarta" data-u="${esc(li.enMesa ? '' : li.u || '')}" data-c="${esc(li.c)}" aria-label="${esc(li.n || nombreCarta(li.c))}${li.enMesa ? ', desplegado' : li.ag ? ', agotado' : ''}">${naipeDe(li.c, 'mn', li.n)}</button>` : ''}<button type="button" class="mm-v ${B_ ? luz(B_) : ''} ${b <= 8 ? 'poca' : ''}" data-a="mzCarta" data-u="${esc(B_)}" data-c="${esc(x.bases || '')}" aria-label="Base: le quedan ${b}"><b>${b}</b><small>base</small>${x.cambia ? `<em class="${x.cambia < 0 ? 'baja' : 'sube'}">${x.cambia < 0 ? '−' : '+'}${Math.abs(x.cambia)}</em>` : ''}</button>
  <div class="mm-n"><strong>${esc(quien)}</strong>${x.ini ? '<em class="ini">Iniciativa</em>' : ''}</div><div class="mm-c">${chapa(`${rec[0]}<i>/${rec[1]}</i>`, 'recursos', 'rec')}${l === 'a' && yo ? '' : chapa(x.mano.length, 'mano')}${chapa(x.mazo, 'mazo', 'c-mz')}<button type="button" class="ch" data-a="mzDescarte" data-l="${l}" ${objeto(x.descarte?.[0]) ? '' : 'disabled'}><b>${Array.isArray(x.descarte) ? x.descarte.length : x.descarte}</b><small>descarte</small></button>${x.fuerza ? '<span class="ch fza"><b>★</b><small>Fuerza</small></span>' : ''}${x.creditos ? chapa(x.creditos, 'créditos', 'cre') : ''}</div></div>`;
}
B.mzCarga = () => Mesa.mal ? vacio(esc(Mesa.mal), `<div class="botones">${irA('Volver al Dojo', 'dojo')}</div>`) : `<p class="mm-w"><b>${Mesa.carga < 1 ? 'Preparando la mesa' : 'Repartiendo'}</b></p><span class="barra"><u style="width:${cien(Mesa.carga || .05)}%"></u></span><p class="gris">La primera vez baja el motor con las reglas, un mega. Después queda guardado en este equipo.</p>`;
B.mzMedio = () => { const e = Mesa.e, p = Mesa.pasos.at(-1); return `<b>Mano ${Math.max(1, e.ver.mano)}</b><span class="mm-u">${p ? relatoDe(p, Mesa.datos, vosSos()) : arrancaDice(Mesa.datos)}</span>`; };
/* al empezar una revancha: cuánto van y cuántas cartas cambió la IA. Cuáles, recién al terminar */
const arrancaDice = d => { const p = d.partido, el = vosSos() && otroLado(vosSos()), n = el && p ? cuantas(conNumero(p.side?.[el]?.entra)) : 0; return p ? `Arranca la partida ${p.n}. Van ${lista_(p.va).join(' a ')}${el ? ` y ${esc(nom(el))} ${n ? `cambió ${cant(n, 'carta', 'cartas')}` : 'no cambió ninguna carta'}` : ''}.` : 'Arranca la partida'; };
const mzBarra = l => { const x = Mesa.e.ver[l]; return barra(l, { ...x, cambia: Mesa.cambia?.[l] }, { base: x.baseU }); }; B.mzBarraA = () => mzBarra('a'); B.mzBarraB = () => mzBarra('b');
/* la jugada de ahora, en grande, para seguir una partida entre dos IA: con qué carta, contra quién y qué pasó */
const jugada = (p, d, yo = '') => { if (!p) return ''; const c = (p.c || []).slice(0, 2); return `<div class="mm-j ${c.length > 1 ? 'dos' : ''}">${c.length ? `<div class="mm-jc">${c.map(x => `<button type="button" data-a="mzCarta" data-u="" data-c="${esc(x)}" aria-label="Ver ${esc(nombreCarta(x))}">${naipeDe(x, '', '', esLider(x) && p.tipo !== 'usa')}</button>`).join('')}</div>` : ''}<div class="mm-jt"><p>${p.q ? `<b class="q-${p.q}">${esc(p.q === yo ? 'Vos' : d[p.q].n)}</b> ` : ''}<strong>${esc(p.q ? p.q === yo ? tuyo(p.t) : minus(p.t) : p.t)}</strong></p>${p.r?.length ? `<ul>${p.r.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div></div>`; };
const VELS = (v, a) => `<span class="seg mini" title="x1 va al ritmo de una persona">${[1, 2, 4].map(x => `<button type="button" data-a="${a}" data-v="${x}" aria-pressed="${v === x}">x${x}</button>`).join('')}</span>`;
/* un paso contado: «Mace azul juega Yaddle» */
const relatoDe = (p, d, yo = '') => `${p.q ? `<b class="${p.q === 'a' ? 'q-a' : 'q-b'}">${esc(p.q === yo ? 'Vos' : d[p.q].n)}</b> ` : ''}${esc(p.q ? p.q === yo ? tuyo(p.t) : minus(p.t) : p.t)}${p.r?.length ? `. <small>${p.r.map(esc).join('. ')}</small>` : ''}`;
const tuyo = t => minus(t).replace(/^(juega|ataca|usa|despliega|pasa|toma)(?= |$)/, x => ({ juega: 'jugás', ataca: 'atacás', usa: 'usás', despliega: 'desplegás', pasa: 'pasás', toma: 'tomás' })[x]);
const relato = (l, d, yo) => { let m = 0; return `<ol class="mm-o">${l.map(p => `${p.m && p.m !== m ? `<li class="mm-h1">Mano ${m = p.m}</li>` : ''}<li>${relatoDe(p, d, yo)}</li>`).join('')}</ol>`; };

/* lo que te preguntan, con los botones de lo que no está dibujado en la mesa */
B.mzPide = () => {
  const { e, piensa, final: f, ayuda } = Mesa; if (!e) return ''; if (e.fin) return f ? resultado(f) : '<p class="mm-w"><b>Terminó. Guardando la partida</b></p>'; const yo = vosSos(), controles = yo ? '' : `<div class="botones">${Mesa.marcha ? btn('Pausa', 'mzPausa', '', 'mini') : btn('Seguir', 'mzMarcha', '', 'mini lleno') + btn('Un paso', 'mzPaso', piensa ? 'disabled' : '', 'mini')}${VELS(Mesa.vel, 'mzVel')}${btn('Salir', 'mzSalir', '', 'fino')}</div>`;
  if (!yo) return `${jugada(Mesa.pasos.at(-1), Mesa.datos)}${Mesa.pasos.at(-1)?.q ? btn('Comentar esta jugada', 'cmObs', 'data-i="ult"', 'mini') : ''}<p class="mm-w chico ${piensa ? 'va' : ''}"><b>${piensa ? `Ahora le toca a ${esc(nom(e.toca || 'a'))}` : 'En pausa'}</b></p>${controles}`; const q = e.q; if (piensa || !q) return `<p class="mm-w va"><b>${e.toca && e.toca !== yo ? `${esc(nom(e.toca))} está pensando` : 'Un momento'}</b></p>`;
  const K = o => `data-k='${esc(JSON.stringify(o.k))}'`, vis = aLaVista(), sueltas = q.ops.filter(o => o.k[0] === 'c' && !(o.uu || [o.k[1]]).some(u => vis.has(u))), cartas = q.ops.filter(o => o.k[0] === 'm' || o.k[0] === 'x'), bot = q.ops.filter(o => 'bpn'.includes(o.k[0])); let cuerpo = '';
  if (q.tipo === 'reparto') { const m = Mesa.reparto || {}, t = Object.values(m).reduce((a, b) => a + b, 0), r = q.reparto, bien = t === r.n || r.menos && t > 0 && t < r.n || !t && r.nada; cuerpo = `<ul class="mm-d">${q.ops.map(o => `<li><span>${esc(o.t)}</span><span class="paso">${btn('−', 'mzResta', `data-u="${o.k[1]}" ${m[o.k[1]] ? '' : 'disabled'}`)}<b>${m[o.k[1]] || 0}</b>${btn('+', 'mzSuma', `data-u="${o.k[1]}" ${t < r.n && (m[o.k[1]] || 0) < (o.hasta ?? r.n) ? '' : 'disabled'}`)}</span></li>`).join('')}</ul><div class="botones">${btn(t ? `Listo, ${t} de ${r.n}` : 'Nada', 'mzReparte', bien ? '' : 'disabled', 'lleno')}</div>`; }
  else if (q.tipo === 'nombre') { const b = llano(Mesa.nombre || ''), l = b ? q.lista.filter(n => llano(n).includes(b)).sort((a, z) => llano(a).indexOf(b) - llano(z).indexOf(b)).slice(0, 8) : [...new Set([...(Mesa.e.ver[yo === 'a' ? 'b' : 'a'].descarte || []).map(c => c.n), ...leerLista(Mesa.datos[yo === 'a' ? 'b' : 'a'].m).map(([, c]) => nombreCarta(c))])].filter(n => q.lista.includes(n)).slice(0, 8), van = l.length || b ? l : q.lista.slice(0, 40); cuerpo = `<input type="search" data-i="mzNombre" value="${esc(Mesa.nombre || '')}" placeholder="Escribilo en inglés, como en la carta" aria-label="Buscar en la lista"><div class="botones">${van.map(n => btn(esc(n), 'mzElige', `data-k='${esc(JSON.stringify(['t', n]))}'`, 'mini')).join('')}</div>`; }
  else {
    const muestra = cartas.length || q.ve.length ? `<div class="mm-ve${cartas.length ? '' : ' mira'}">${[...cartas.map(o => `<button type="button" class="nb" data-a="mzElige" ${K(o)}>${naipeDe(o.c, '')}<span>${esc(o.t.includes(': ') ? mayus(o.t.split(': ').slice(1).join(': ')) : 'Elegir')}</span></button>`), ...q.ve.map(x => `<button type="button" class="nb no" data-a="mzCarta" data-c="${esc(x.c)}">${naipeDe(x.c, '')}<span>${x.si ? 'Elegida' : ''}</span></button>`)].join('')}</div>` : '';
    const n = q.varias && q.ya?.length || 0; cuerpo = `${muestra}<div class="botones">${sueltas.map(o => btn(esc(o.t), 'mzElige', K(o), 'mini')).join('')}${bot.map(o => btn(esc(o.fin && n ? `Listo, ${n === 1 ? 'esa' : `esas ${n}`}` : o.t), 'mzElige', K(o), `mini ${o.fin && n || q.tipo === 'mulligan' || q.tipo === 'initiative' || q.ops.length === 1 || !o.atras && !o.fin && q.tipo !== 'accion' ? 'lleno' : o.atras ? 'fino' : ''}`)).join('')}</div>`;
  }
  const hay = q.ops.some(o => o.k[0] === 'c' && (o.uu || [o.k[1]]).some(u => vis.has(u)));
  return `<div class="mm-t"><p><b>${esc(q.texto)}</b>${hay && q.tipo !== 'reparto' ? ` <small>Tocá una carta con borde dorado.</small>` : ''}</p>${cuerpo}</div>${ayuda ? `<div class="mm-ay">${consejoHTML(ayuda)}${cmVotar(ayuda)}</div>` : ''}<div class="mm-x">${ayuda || q.ops.length === 1 && q.tipo !== 'reparto' ? '' : btn('¿Qué harías vos?', 'mzConsejo', '', 'fino')}${Mesa.puedeVolver || e.dec > 6 ? btn('Deshacer mi jugada', 'mzVolver', '', 'fino') : ''}${btn('Salir', 'mzSalir', '', 'fino')}</div>`;
};
const consejoHTML = c => c === 'va' ? '<p class="gris">Lo estoy pensando.</p>' : c.l?.length > 1 ? `<p>Yo haría esto. El número es cuánto gana, sobre 100:</p><ol>${c.l.slice(0, 3).map((x, i) => `<li><b>${cien(x.v)}</b> <span>${esc(infinitivo(x.t))}${x.resp && !i ? ` <small>Después el rival puede ${esc(minus(infinitivo(x.resp)))}.</small>` : ''}</span></li>`).join('')}</ol>` : `<p>${c.hace ? esc(c.hace) : 'Acá no hay mucho para elegir.'}</p>`;

/* «Ataca la base con Yaddle» pasa a «Atacar la base con Yaddle» */
const infinitivo = t => texto(t).replace(/^(Juega|Ataca|Usa|Despliega|Pasa|Toma)(?= |$)/, x => ({ Juega: 'Jugar', Ataca: 'Atacar', Usa: 'Usar', Despliega: 'Desplegar', Pasa: 'Pasar', Toma: 'Tomar' })[x]);

/* ---------- la pantalla ---------- */
const MARCO = (r = 'mz') => `<div class="mm-a"><div class="mm-arr" data-b="${r}BarraB"></div><div class="mm-man el" data-z="bm"></div><div class="mm-z el"><div data-z="be" data-n="Espacio"></div><div data-z="bt" data-n="Tierra"></div></div><div class="mm-med"><div class="mm-mt" data-b="${r}Medio"></div>${cmBoton()}</div><div class="mm-z yo"><div data-z="ae" data-n="Espacio"></div><div data-z="at" data-n="Tierra"></div></div><div class="mm-aba" data-b="${r}BarraA"></div></div>`;
VISTAS.mesa = () => {
  if (DONDE !== 'app') return sinMesa(); if (!Mesa.datos) { const g = guardada(); if (g) { abrirMesa(g); return ''; } return `<section class="panel b-verde">${vacio('No hay ninguna partida en la mesa.', irA('Ir al Dojo', 'dojo', 'lleno'))}</section>`; }
  if (!Mesa.e) return `<section class="panel b-verde mm-car" data-b="mzCarga">${B.mzCarga()}</section>`;
  return `<div class="mm ${vosSos() ? 'con' : 'sin'}"><div class="mm-iz">${MARCO()}<div class="mm-man yo" data-z="am"></div></div><div class="mm-la"><div class="mm-pi" data-b="mzPide" aria-live="polite"></div>${cmLado('mzRelato')}</div></div>`;
};
LUEGO.mesa = () => { if (Mesa.e) pintarMesa(); retoma(); };
/* si juegan dos IA y nadie las mira, esperan */
const retoma = () => { if (Mesa.e && !vosSos() && Mesa.marcha && !Mesa.piensa) sigue(); }, seMira = () => ruta()[0] === 'mesa' && !document.hidden, siNadieMira = () => { if (seMira()) retoma(); else if (Mesa.piensa && Mesa.e && !vosSos()) hiloMesa.pide('pausar').catch(() => { }); };
addEventListener('hashchange', siNadieMira); document.addEventListener('visibilitychange', siNadieMira);
/* pinta la mesa entera. todo: vuelve a armar el marco, para cuando recién llega o termina */
function pintarMesa(todo) {
  if (ruta()[0] !== 'mesa') return; if (todo || !Mesa.e || !$('.mm')) { if (!Mesa.e) return pintar('mzCarga'); app.innerHTML = unir(VISTAS.mesa()); } const e = Mesa.e, yo = vosSos(), v = e.ver; zonas(v, yo ? (v.b.mano.some(Boolean) ? v.b.mano : []) : v.b.mano, Mesa.pasos.at(-1));
  pintar('mzBarraA', 'mzBarraB', 'mzMedio', 'mzPide'); cmPinta(todo);
}
function zonas(v, manoB, p) {
  /* quién actuó y contra quién, en la última jugada */
  const hace = (l, u) => !p?.q || !p.c ? '' : l === p.q && u.c === p.c[0] ? ' hace' : l !== p.q && p.c[1] && u.c === p.c[1] ? ' recibe' : '';
  const z = k => $(`[data-z="${k}"]`), pone = (l, k) => fila(z(l + k[0]), v[l][k].map((u, i) => unidad(u, `${u.c}-${i}`, (u.u ? luz(u.u) : '') + hace(l, u)))); for (const l of ['a', 'b']) { pone(l, 'espacio'); pone(l, 'tierra'); }
  fila(z('am'), v.a.mano.filter(Boolean).map((c, i) => enMano(c, `${c.c}-${i}`, c.u ? luz(c.u) : ''))); fila(z('bm'), manoB.filter(Boolean).map((c, i) => enMano(c, `${c.c}-${i}`, '')));
}

/* al pasar el mouse por una carta de la mesa, se ve grande al costado */
let lupa = 0; document.addEventListener('mouseover', e => { const b = e.target.closest?.('.mm [data-c], .rp [data-c], .mm-ve [data-a], .sd-g [data-a]'); clearTimeout(lupa); if (!b || TACTIL.matches || b.closest('.sd-g') && Date.now() - Sd.abrio < 700) return $('#lupa')?.remove(); const c = b.dataset.c; if (!c || !carta(c)) return; lupa = setTimeout(() => { $('#lupa')?.remove(); const r = b.getBoundingClientRect(), d = document.createElement('div'); d.id = 'lupa'; d.className = r.left > innerWidth / 2 ? 'izq' : 'der'; d.innerHTML = naipeDe(c, 'gr'); (b.closest('dialog') || document.body).append(d); }, 220); });

/* ---------- la repetición ---------- */
const Rep = { id: '', i: 0, vel: 1 }, repPaso = () => { const p = Rep.pasos?.[Rep.i]; return p && { ...p, c: p.c?.map(i => Rep.cartas[i]) }; };
const mesaDe = (s, C) => { const u = x => ({ c: C[x[0]], p: x[1], v: x[2], d: x[3], ag: !!(x[4] & 1), cen: !!(x[4] & 2), mej: (x[5] || []).map(i => ({ c: C[i] })) }), l = (x, d) => ({ base: x[0], bases: d.b, rec: [x[1], x[2]], mazo: x[3], descarte: x[4], fuerza: x[5] & 1, ini: x[5] & 2, lider: { c: d.l, enMesa: !!(x[5] & 4), ag: !!(x[5] & 8) }, creditos: x[6], mano: x[7].map(i => ({ c: C[i] })), tierra: x[8].map(u), espacio: x[9].map(u) }); return { a: l(s[0], Rep.datos.a), b: l(s[1], Rep.datos.b) }; };
VISTAS.repeticion = ([id, k]) => {
  const g = juego(id, k); if (!g) return `<div class="miga"><a href="#dojo">${ic('volver')}Dojo</a></div><section class="panel b-gris">${vacio('Esa partida no está en la memoria.')}</section>`;
  const yo = g.yo || '', t = `${esc(g.datos.a.n)} contra ${esc(g.datos.b.n)}`; if (Rep.id !== id + '/' + (k || '')) Object.assign(Rep, { id: id + '/' + (k || ''), datos: g.datos, yo, i: 0, pasos: null, mal: '', anda: false });
  return `<div class="miga"><a href="#dojo">${ic('volver')}Dojo</a>${k ? `<a href="#batalla/${esc(id)}">Todas las partidas de ${batalla(id) ? 'esta batalla' : 'esta serie'}</a>` : ''}</div><section class="panel b-verde rp-c"><div class="p-cab"><h1 class="chico">${t}</h1><p class="gris">${cuando(g.f)}. ${esc(comoTermino(g))}</p></div>${yo ? bloque('djPartido', 'rp-p', 'div', id) + bloque('djDice', '', 'div', id) : ''}${g.repaso?.length ? `<div data-b="repRepaso" data-arg="${esc(id)}">${B.repRepaso(id)}</div>` : ''}</section><div class="rp" data-b="repMesa">${B.repMesa()}</div>`;
};
B.repRepaso = id => { const g = juego(id); return `<h2>Donde más se te escapó</h2><p class="gris">Es la opinión de la IA, no una verdad: compara lo que hiciste con lo que hubiera hecho en tu lugar, viendo solo lo que veías vos.</p><ul class="rp-l">${g.repaso.slice(0, 5).map(x => `<li><b>−${x.baja}</b><span>Mano ${x.m}: elegiste ${esc(minus(infinitivo(x.hizo)))}. Yo hubiera elegido ${esc(minus(infinitivo(x.mejor)))}.</span>${btn('Ver', 'repDec', `data-n="${x.n}"`, 'mini')}</li>`).join('')}</ul>`; };
B.repMesa = () => Rep.mal ? `<section class="panel b-gris"><p>${esc(Rep.mal)}</p>${lista_(Rep.relato).length ? relato(Rep.relato, Rep.datos, Rep.yo) : ''}</section>` : !Rep.pasos ? `<section class="panel b-verde mm-car" data-b="mzCarga">${B.mzCarga()}</section>` : `<div class="mm sin"><div class="mm-iz">${MARCO('rep')}<div class="mm-man yo" data-z="am"></div></div><div class="mm-la"><div class="mm-pi" data-b="repPide"></div>${cmLado('repRelato')}</div></div>`;
const repBarra = l => Rep.pasos ? barra(l, { ...Rep.v[l], cambia: Rep.cambia?.[l] }, {}, l === Rep.yo ? 'Vos' : Rep.datos[l].n, '') : ''; B.repBarraA = () => repBarra('a'); B.repBarraB = () => repBarra('b'); B.repMedio = () => { const p = Rep.pasos?.[Rep.i]; return p ? `<b>${p.m ? `Mano ${p.m}` : 'Inicio'}</b><span class="mm-u">${relatoDe(p, Rep.datos, Rep.yo)}${p.por ? ` <q>${esc(p.por)}</q>` : ''}</span>` : ''; };
B.repPide = () => `${jugada(repPaso(), Rep.datos, Rep.yo)}${repPaso()?.q ? btn('Comentar esta jugada', 'cmObs', `data-i="${Rep.i}"`, 'mini') : ''}<div class="rp-b">${btn(ic('volver'), 'repIr', `data-i="${Rep.i - 1}" aria-label="Paso anterior" ${Rep.i ? '' : 'disabled'}`)}${btn(Rep.anda ? 'Pausa' : 'Ver sola', 'repAnda', '', 'lleno')}${btn(ic('ir'), 'repIr', `data-i="${Rep.i + 1}" aria-label="Paso siguiente" ${Rep.i < (Rep.pasos?.length || 1) - 1 ? '' : 'disabled'}`)}${VELS(Rep.vel, 'repVel')}<input type="range" min="0" max="${(Rep.pasos?.length || 1) - 1}" value="${Rep.i}" data-i="repRango" aria-label="Momento de la partida"><b>${Rep.i + 1} de ${Rep.pasos?.length || 0}</b></div>`;
LUEGO.repeticion = async ([id, k]) => {
  const g = juego(id, k), este = Rep.id; if (!g) return; if (Rep.pasos) { repPinta(true); if (U.repN != null) { repEn(U.repN); U.repN = null; } return; } if (DONDE !== 'app') { Object.assign(Rep, { mal: 'La mesa se ve en la app de tu GitHub. Acá queda el relato de la partida.', relato: g.relato?.map(([m, q, t, r]) => ({ m, q, t, r })) }); return pintar('repMesa'); }
  try { await hiloMesa.listo(); const r = await hiloMesa.pide('repetir', { datos: g.datos, dec: g.dec }); if (Rep.id !== este) return; if (r.fin.gana !== g.gana || r.fin.manos !== g.manos) throw Error('El motor cambió desde que se jugó y ya no la repite igual. Queda el relato.'); Object.assign(Rep, { pasos: r.pasos, cartas: r.cartas, i: 0 }); pintar('repMesa'); repPinta(true); if (U.repN != null) { repEn(U.repN); U.repN = null; } } catch (e) { if (Rep.id !== este) return; Object.assign(Rep, { mal: e.message, relato: g.relato?.map(([m, q, t, r]) => ({ m, q, t, r })) }); pintar('repMesa'); }
};
function repPinta(todo) { if (!Rep.pasos || ruta()[0] !== 'repeticion') return; Rep.v = mesaDe(Rep.pasos[Rep.i].s, Rep.cartas); Rep.cambia = Rep.i ? difBases(mesaDe(Rep.pasos[Rep.i - 1].s, Rep.cartas), Rep.v) : null; if (todo && !$('.rp .mm')) pintar('repMesa'); zonas(Rep.v, Rep.v.b.mano, repPaso()); pintar('repBarraA', 'repBarraB', 'repMedio', 'repPide', 'repRelato', 'cmCab'); cmBaja(); cmCuenta(); }
/* va a la jugada que empezó en la decisión n, o a la mesa de justo antes */
const repEn = (n, antes = 0) => { if (!Rep.pasos) return; const i = Rep.pasos.findIndex(p => p.k >= n); repIr(i < 0 ? Rep.pasos.length - 1 : Math.max(0, i - antes)); $('.rp')?.scrollIntoView({ block: 'start' }); };
const repIr = i => { if (!Rep.pasos) return; Rep.i = entre(0, i, Rep.pasos.length - 1); repPinta(); };
let anda = 0; const repAnda = () => { Rep.anda = !Rep.anda; if (Rep.anda && Rep.i >= Rep.pasos.length - 1) Rep.i = 0; repPinta(); repSola(); };
/* pasa sola al paso que sigue, después de lo que se tarda en leer este */
const repSola = () => { clearTimeout(anda); if (Rep.anda) anda = setTimeout(() => { if (!Rep.anda) return; if (ruta()[0] !== 'repeticion' || Rep.i >= Rep.pasos.length - 1) { Rep.anda = false; return repPinta(); } repIr(Rep.i + 1); repSola(); }, nro(Rep.pasos[Rep.i].ms, 4000) / Rep.vel); };

/* ---------- lo que se toca ---------- */
Object.assign(ACC, {
  mzCarta: d => tocar(d.u, d.c), mzElige: d => { try { elige(JSON.parse(d.k.replace(/\u2060/g, ''))); } catch { /* un botón sin elección */ } }, mzSuma: d => suma_(d.u, 1), mzResta: d => suma_(d.u, -1), mzReparte: () => elige(['r', Object.entries(Mesa.reparto || {})]),
  mzConsejo: async () => { Mesa.ayuda = 'va'; pintar('mzPide'); try { Mesa.ayuda = await hiloMesa.pide('consejo', { l: vosSos(), ms: 2500 }); } catch (e) { Mesa.ayuda = null; globo(e.message); } pintar('mzPide'); },
  mzVolver: async () => { if (Mesa.piensa) return; Mesa.piensa = true; pintar('mzPide'); try { const r = await hiloMesa.pide('volver', { l: vosSos() }); Mesa.piensa = false; if (r.nada) return globo('No hay nada para deshacer.'), pintar('mzPide'); Mesa.deshizo = (Mesa.deshizo || 0) + 1; Mesa.pasos = []; Mesa.ayuda = null; llega(r); await sigue(); } catch (e) { Mesa.piensa = false; globo(e.message); } },
  mzPausa: () => { Mesa.marcha = false; hiloMesa.pide('pausar'); pintar('mzPide'); }, mzMarcha: () => { Mesa.marcha = true; sigue(); }, mzPaso: () => { if (!Mesa.piensa) sigue(true); }, mzVel: d => { Mesa.vel = +d.v; hiloMesa.pide('ritmo', { v: Mesa.vel }); pintar('mzPide'); }, repVel: d => { Rep.vel = +d.v; pintar('repPide'); repSola(); },
  mzDescarte: d => { const x = Mesa.e?.ver[d.l]?.descarte; if (!Array.isArray(x)) return; dialogo(`<h2>El descarte de ${esc(d.l === vosSos() ? 'tu lado' : nom(d.l))}</h2>${x.length ? `<div class="mm-ve">${x.map(c => `<span class="nb">${naipeDe(c.c, '', c.n)}</span>`).join('')}</div>` : '<p class="gris">Está vacío.</p>'}${btn('Cerrar', 'cerrar')}`, 'ancha'); },
  mzSalir: () => { hiloMesa.pide('pausar').catch(() => { }); Mesa.marcha = false; location.hash = 'dojo'; }, repIr: d => { if (Rep.anda) repAnda(); repIr(+d.i); }, repAnda, repDec: d => repEn(+d.n, 1)
});
document.addEventListener('input', e => { const i = e.target.dataset?.i; if (i === 'repRango') repIr(+e.target.value); else if (i === 'mzNombre') { Mesa.nombre = e.target.value; const p = e.target.selectionStart; $('[data-b="mzPide"]').innerHTML = unir(B.mzPide()); const x = $('[data-i="mzNombre"]'); x.focus(); x.setSelectionRange(p, p); } });
document.addEventListener('keydown', e => { if (ruta()[0] !== 'repeticion' || !Rep.pasos || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || dlg.open) return; if (e.key === 'ArrowRight') repIr(Rep.i + 1); else if (e.key === 'ArrowLeft') repIr(Rep.i - 1); else return; e.preventDefault(); });
