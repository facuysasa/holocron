/* Navegación, acciones y arranque. */
const SECCIONES = [['hoy', 'Hoy', 'hoy'], ['chat', 'Chat', 'chat'], ['mazos', 'Mis mazos', 'mazos'], ['rivales', 'Rivales', 'rivales'], ['dojo', 'Dojo', 'dojo'], ['hyperspace', 'Hyperspace', 'ojo'], ['nuevos', 'Mazos nuevos', 'tabla'], ['cartas', 'Cartas', 'cartas'], ['agentes', 'Agentes', 'llave'], ['memoria', 'Memoria', 'nota']];
const MADRE = { gustos: 'nuevos', mazo: 'mazos', cruce: 'mazos', partida: 'mazos', combo: 'mazos', rival: 'rivales', informe: 'memoria', mesa: 'dojo', repeticion: 'dojo', batalla: 'dojo', hoja: 'dojo' }, ABAJO = ['hoy', 'chat', 'mazos', 'rivales'];
const app = $('#app'), dlg = document.createElement('dialog'); document.body.append(dlg); dlg.addEventListener('close', cmAlCerrar);

/* ---------- ventanas ---------- */
const debajo = [];
function dialogo(html, cls = '', encima) { if (encima && dlg.open) debajo.push([dlg.innerHTML, dlg.className, dlg.scrollTop, U.cartaDe]); else if (!dlg.open) debajo.length = 0; U.cartaDe = ''; dlg.className = cls; dlg.innerHTML = `<div class="dl">${unir(html)}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
function cerrar() { const a = debajo.pop(); if (!a) return dlg.close(); dlg.innerHTML = a[0]; dlg.className = a[1]; dlg.scrollTop = a[2]; U.cartaDe = a[3]; }
dlg.addEventListener('click', e => { if (e.target === dlg) cerrar(); }); dlg.addEventListener('cancel', e => { if (debajo.length) { e.preventDefault(); cerrar(); } });
const avisar = (t, mal) => { const r = $('[data-r]', dlg); if (r) { r.hidden = false; r.textContent = t; r.classList.toggle('mal', !!mal); } };
/* un cartelito corto para lo que se hizo fuera de una ventana */
let relojAviso = 0; function globo(t, a = '') { let g = $('#globo'); if (!g) { g = document.createElement('p'); g.id = 'globo'; g.setAttribute('role', 'status'); document.body.append(g); } g.textContent = t; if (a) g.dataset.a = a; else delete g.dataset.a; g.classList.add('ver'); clearTimeout(relojAviso); relojAviso = setTimeout(() => g.classList.remove('ver'), 4200); }
async function copiar(t, bien) { try { await navigator.clipboard.writeText(t); return bien; } catch { dialogo(`<h2>Copialo de acá</h2><textarea class="largo" rows="10" readonly>${esc(t)}</textarea><div class="botones">${btn('Cerrar', 'cerrar')}</div>`, '', true); $('textarea', dlg).select(); return ''; } }

/* ---------- navegación: #vista/dato/dato ---------- */
let vista = '', turno = 0; const alturas = {}; history.scrollRestoration = 'manual';
$('#nav').innerHTML = SECCIONES.map(([k, n]) => `<a href="#${k}" data-v="${k}">${n}</a>`).join('');
$('#abajo').innerHTML = ABAJO.map(k => { const s = SECCIONES.find(x => x[0] === k); return `<a href="#${k}" data-v="${k}">${ic(s[2])}<span>${s[1].replace('Mis mazos', 'Mazos')}</span></a>`; }).join('') + `<button type="button" data-a="mas">${ic('mas')}<span>Más</span></button>`;
const ruta = () => { const p = location.hash.slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } }); return VISTAS[p[0]] ? [p[0], p.slice(1)] : ['hoy', []]; };
function ir(igual) {
  const [v, a] = ruta(), otra = vista !== location.hash; if (!igual) { alturas[turno] = scrollY; const s = history.state?.i; turno = s || Date.now(); if (!s) history.replaceState({ i: turno }, ''); }
  if (dlg.open && !igual) { debajo.length = 0; dlg.close(); } if (otra) Object.assign(U, { copiado: '', archivo: '', resp: '', releido: '', dejado: '', cx: '', grok: '', real: false, todasPart: false, todosRaros: false, qr: false, sacar: '', pedido: '', buscaG: '', gOrden: null, gTodos: false }); mapa?.fin(); mapa = null; vista = location.hash; document.body.dataset.vista = v;
  app.innerHTML = unir(VISTAS[v](a)); const m = MADRE[v] || v; document.title = `${{ mazo: mazo(a[0])?.n, rival: mazo(a[0])?.n, hoja: mazo(a[0])?.n && `Cómo juega ${mazo(a[0]).n}`, combo: combo(a[0])?.n, informe: a[0], conexion: 'Conexión', gustos: 'Tus gustos' }[v] || SECCIONES.find(x => x[0] === m)?.[1] || 'Holocrón'} · Holocrón`;
  $$('#nav a, #abajo a').forEach(x => x.dataset.v === m ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')); $('#abajo button').classList.toggle('on', !ABAJO.includes(m)); LUEGO[v]?.(a);
  const sm = $('.subm [aria-current]'); if (sm) sm.parentNode.scrollLeft = sm.offsetLeft - (sm.parentNode.clientWidth - sm.offsetWidth) / 2;
  if (!igual) { scrollTo(0, alturas[turno] || 0); $('#nav a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
}
addEventListener('hashchange', () => ir());
memoria.alCambiar(t => { if (t.some(x => ['foto', 'agente', 'rival', 'cartas'].includes(x))) ir(true); else pintar(...new Set(t.flatMap(x => CAMBIA[x] || []))); });

/* ---------- mazos tuyos ---------- */
const nombreMazo = (l, b) => { const c = colorBase(b); return `${nombreCorto(l)} ${c === 'gris' ? 'sin color' : c}`; };
function crearMazo(m, extra = {}) {
  const igual = misMazos().find(id => extra.swudb && mazo(id).swudb === extra.swudb); if (igual) return igual; const n = nombreMazo(m.l, m.b), base = llano(n).replace(/ /g, '-'); let id = 'mi-' + base, k = 2; while (doc('mio/' + id)) id = `mi-${base}-${k++}`;
  poner('mio/' + id, { n: misMazos().some(x => mazo(x).n === n) ? `${n} ${k}` : n, l: m.l, b: m.b, c: colorBase(m.b), orden: 1 + Math.max(0, ...misMazos().map(x => nro(doc('mio/' + x).orden))), f: hoy(), ...extra }); if (m.m) guardarLista(id, { v: 1, f: ahora(), hist: [{ v: 1, f: ahora(), t: 'Primera lista' }], ...m }); medirHoy(); return id;
}
const formMazo = id => `<h2>${id ? `Vincular la lista de ${esc(mazo(id).n)}` : 'Agregar un mazo tuyo'}</h2><p>Pegá el enlace de swudb. Leo la lista, el side y todas sus versiones.</p><form class="dejar" data-f="mazo" data-id="${id || ''}"><label>Enlace de swudb<input type="text" name="u" maxlength="200" placeholder="https://swudb.com/deck/…" autocomplete="off"></label>${plegable('O pegá la lista', `<p class="gris">Sirve el texto o el JSON que exportan swudb y Karabast.</p><textarea name="t" class="largo" rows="7" maxlength="20000"></textarea>`)}<p class="hecho" data-r hidden></p><div class="botones"><button class="btn lleno">Agregar</button>${btn('Cerrar', 'cerrar', '', 'fino')}</div></form>`;
async function sumarMazo(f) {
  const id = f.dataset.id, u = f.u.value.trim(), t = f.t.value.trim(), s = Swudb.idDe(u); let m;
  if (t) { m = leerMazo(t); if (!m.l || !m.m.length) return avisar(`No encontré ${m.l ? 'cartas' : 'el líder'} en esa lista.${m.no.length ? ` No reconocí: ${m.no.slice(0, 3).join(', ')}.` : ''}`, true); m = { l: m.l, b: m.b, m: escribirLista(m.m), s: escribirLista(m.s) }; }
  else if (s) { avisar('Leyendo swudb.'); try { m = await leerSwudb(s); } catch (e) { return avisar(`${e.message} También podés pegar la lista acá abajo.`, true); } }
  else return avisar('Ese no parece un enlace de swudb.', true);
  const k = id || crearMazo(m, s ? { swudb: Swudb.enlaceDe(s) } : {}); if (id) { if (s) cambiar('mio/' + id, { swudb: Swudb.enlaceDe(s) }); guardarLista(id, { v: 1, f: ahora(), hist: [], ...m }); medirHoy(); } dlg.close(); location.hash = 'mazo/' + k;
}

/* ---------- anotar un resultado ---------- */
const dialogoAnotar = (id, r) => { const l = masJugados(99); dialogo(`<h2>Anotar un resultado</h2><form class="dejar" data-f="anotar" data-id="${esc(id)}"><p>Con ${esc(mazo(id).n)}. Si jugaste al mejor de tres, poné cuántas ganó cada uno.</p><label>Rival<select name="r">${l.map(k => `<option value="${k}" ${k === r ? 'selected' : ''}>${esc(mazo(k).n)}</option>`).join('')}<option value="resto">Otro mazo</option></select></label><div class="linea"><label>Ganaste<input type="number" name="g" min="0" max="20" value="0" inputmode="numeric"></label><label>Perdiste<input type="number" name="p" min="0" max="20" value="0" inputmode="numeric"></label><label>Día<input type="date" name="f" value="${hoy()}" max="${hoy()}"></label></div><label><span>Dónde <small>(opcional)</small></span><input type="text" name="e" maxlength="80" placeholder="Weekly del sábado"></label><p class="hecho" data-r hidden></p><div class="botones"><button class="btn lleno">Guardar</button>${btn('Cerrar', 'cerrar', '', 'fino')}</div></form>`); };

/* ---------- paquete: mazos, partidas y fotos que no van a GitHub ---------- */
async function cargarPaquete(a) {
  if (a.size > 4e7) return 'Ese archivo es demasiado grande.'; let x; try { x = JSON.parse(await a.text()); } catch { return 'Ese archivo no es un paquete del Holocrón.'; } if (!objeto(x) || !x.holocron || !objeto(x.docs)) return 'Ese archivo no es un paquete del Holocrón.';
  let n = 0; for (const [k, v] of Object.entries(x.docs)) if (/^[a-z]+(\/[\w.|:-]{1,90}){1,5}$/i.test(k) && doc(k) == null && v != null) { poner(k, v); n++; } medirHoy(); let c = '';
  if (objeto(x.conexion) && Conexion.estado === 'sin') try { const e = await Conexion.unir({ ...x.conexion, nombre: Conexion.esteEquipo() }); c = e === 'bien' ? ' Y ya está conectado a tu base.' : ' Falta aprobar este equipo desde otro que ya uses.'; } catch (e) { c = ` No pude conectar con tu base: ${e.message}`; }
  return `${n ? `Listo: entraron ${n} documentos.` : 'Ya tenías todo lo de ese paquete.'}${c}`;
}

/* ---------- acciones ---------- */
const cambiaCarta = d => { if (U.cartaDe) { const s = debajo.length; verCarta(U.cartaDe); debajo.length = s; } };
const ACCIONES = {
  cerrar, ficha: d => fichaAgente(d.id),
  pliega: (d, b) => { const s = b.closest('.plg'), si = b.getAttribute('aria-expanded') !== 'true'; U.pliegos[d.k] = si; try { localStorage.setItem('holocron-pliegos', JSON.stringify(U.pliegos)); } catch { } b.setAttribute('aria-expanded', si); if (si) s.insertAdjacentHTML('beforeend', unir(bloque(d.k, '', 'div', d.id))); else $('[data-b]', s)?.remove(); },
  /* cambiar de parte no es irse de la página: «volver» sale de ella, y la pantalla queda donde estaba */
  parte: (d, b, e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (b.getAttribute('aria-current')) return; history.replaceState(history.state, '', b.getAttribute('href')); ir(true); const m = $('.subm'), y = $('.parte').getBoundingClientRect().top + scrollY - m.offsetHeight - $('.tope').offsetHeight - 14; if (scrollY > y) scrollTo(0, y); $('[aria-current]', m)?.focus({ preventScroll: true }); }, mas: () => dialogo(`<h2>Más</h2><ul class="mas-l">${[...SECCIONES.filter(s => !ABAJO.includes(s[0])), ['conexion', 'Conexión', 'llave']].map(([k, n, i]) => `<li><a href="#${k}">${cara({ hyperspace: 'r2d2', nuevos: 'quigon', cartas: 'han', agentes: 'windu', memoria: 'huyang', conexion: 'gnk', dojo: 'dooku' }[k], 'm')}<b>${n}</b></a></li>`).join('')}</ul><div class="botones">${btn('Cerrar', 'cerrar')}<small class="gris">Versión ${VERSION}</small></div>`, 'hoja-baja'), renovar,
  modo: d => { cambiar('ajuste/general', { modo: MODOS[d.v] ? d.v : 'entrenamiento' }); }, yoda: d => { decidir(d.id, d.v); const c = doc('consejo/' + d.id); if (d.v === 'si' && objeto(c?.senal)) globo('Anotado. Lo mido con tus próximas partidas.'); }, otraIdea: () => { U.idea = (U.idea || 0) + 1; pintar('yoda'); }, medir: d => cambiar('decision/' + d.id, { v: 'si', res: d.v === '1' ? 1 : -1, resf: ahora() }), dia: d => { U.dia = d.v; pintar('reporte'); },
  verGrogu: () => dialogo(`<section class="g-dlg" data-b="grogu">${B.grogu()}</section><div class="botones">${btn('Cerrar', 'cerrar', '', 'fino')}</div>`),
  responder: d => { const p = doc('pregunta/' + d.id), t = lista_(p?.op)[+d.v]; if (t) contestar(d.id, texto(t, 200)); },
  /* mazos */
  verMazo: d => verMazo(d.id), agregarMazo: () => dialogo(formMazo('')), vincular: d => dialogo(formMazo(d.id)), torneo: d => { U.torneo = +d.v; pintar('mazoTorneo'); }, aca: d => { U.aca = !!d.v; pintar('mazoTorneo'); }, todasPart: () => { U.todasPart = !U.todasPart; pintar('mazoPartidas', 'rivPartidas', 'rivSabe'); }, anotar: d => dialogoAnotar(d.id, d.r), borrarRes: d => poner(d.k.startsWith('resultado/') ? d.k : 'resultado/' + d.k, null),
  releer: async d => { const l = d.id ? [d.id] : misMazos(), r = []; U.releido = 'Leyendo swudb.'; pintar('mazoHistoria', 'cxSwudb'); for (const id of l) { const m = mazo(id), s = Swudb.idDe(m.swudb); if (!s) continue; try { r.push(`${l.length > 1 ? m.n + ': ' : ''}${guardarLista(id, await leerSwudb(s))}`); } catch (e) { r.push(`${l.length > 1 ? m.n + ': ' : ''}${e.message}`); break; } } medirHoy(); U.releido = r.join(' ') || 'Ningún mazo tiene enlace de swudb.'; pintar('mazoHistoria', 'cxSwudb'); },
  copiarMazo: async d => { const t = await copiar(exportarMazo(mazo(d.id)), 'Copiado. En Karabast o en swudb, elegí importar y pegalo.'); if (t) avisar(t); }, proxyMazo: d => { const l = lista_(faltaDe(mazo(d.id))); l.forEach(([n, c]) => marcar(c, { proxy: Math.max(n, marca(c).proxy) })); avisar(`Listo: ${cant(cuantas(l), 'copia', 'copias')} en la hoja de proxies.`); },
  elegir: d => elegirProxies(d.id), elegirTodo: d => cartasDelMazo(mazo(d.id)).forEach(([n, c]) => marcar(c, { proxy: Math.max(n, marca(c).proxy) })), elegirNada: d => cartasDelMazo(mazo(d.id)).forEach(([, c]) => { if (marca(c).proxy) marcar(c, { proxy: 0 }); }),
  traer: () => dialogo(DONDE === 'app' ? `<h2>Traer partidas de KaraBuddy</h2><form class="dejar" data-f="traer"><label>Pegá uno o varios enlaces<textarea name="t" class="largo" rows="4" maxlength="8000" placeholder="https://karabuddy.app/r/…"></textarea></label><label class="tilde"><input type="checkbox" name="yo" checked> Las jugué y las grabé yo</label><p class="hecho" data-r hidden></p><div class="botones"><button class="btn lleno">Traer</button>${btn('Cerrar', 'cerrar', '', 'fino')}</div></form><p class="gris">Para traer todas las nuevas de una vez, poné el botón en tu barra de favoritos: está en <a href="#conexion">Conexión</a>.</p>` : `<h2>Traer partidas de KaraBuddy</h2><p>Esto anda en la app de tu GitHub. En esta vista previa ya están cargadas las que tenías.</p>${btn('Cerrar', 'cerrar')}`),
  /* un cruce */
  manos: d => { U.manos = d.v; U.real = false; pintar('cruManos'); }, verReal: () => { U.real = !U.real; pintar('cruManos'); }, pedirCruce: d => { poner('pedido/' + idNuevo(), { f: ahora(), tipo: 'cruce', mazo: d.id, rival: d.r, t: `${mazo(d.id).n} contra ${mazo(d.r).n}` }); globo('Pedido hecho. Windu lo pone primero en su próxima vuelta.'); pintar('cruBase', 'cruGanar'); },
  /* combos y lo que nadie explicó */
  comboSi: d => { sobreCombo(d.id, 'si'); globo('Confirmado. Ya cuenta como dato.'); }, comboNo: d => { sobreCombo(d.id, 'no'); globo(`Gracias. ${agente(combo(d.id)?.de || combo(d.id)?.mazo || 'yoda').n} lo revisa en su próxima vuelta.`); }, explicar: d => dialogoExplicar(d.id, d.m, d.q), raroNo: d => { decidir(d.k, 'nada'); dlg.close(); }, masCartas: () => { U.masCartas = U.filtro; pintar('naipes'); }, todosRaros: () => { U.todosRaros = !U.todosRaros; pintar('mazoCombos', 'rivCombos'); }, todosInf: () => { U.todosInf = !U.todosInf; pintar('bibliotecaL'); },
  /* cartas */
  verCarta: d => { const abierta = dlg.open && !U.cartaDe; verCarta(d.id, abierta); U.cartaDe = carta(d.id)?.id || ''; }, filtro: d => { U.filtro = d.v; pintar('naipes'); }, busco: d => marcar(d.id, { busca: !marca(d.id).busca }), hallBusca: d => { marcar(d.id, { busca: !marca(d.id).busca }); cambiaCarta(); }, hallProxy: d => { marcar(d.id, { proxy: marca(d.id).proxy ? 0 : Math.max(1, faltan(d.id)) }); cambiaCarta(); },
  proxy: d => { const m = marca(d.id); marcar(d.id, { proxy: m.proxy ? m.proxy + +d.v : Math.max(1, faltan(d.id)) }); }, todasProxy: () => buscadas().forEach(c => { if (!marca(c.id).proxy) marcar(c.id, { proxy: Math.max(1, faltan(c.id)) }); }), faltanProxy: () => [...piden().keys()].filter(faltan).forEach(id => { if (!marca(id).proxy) marcar(id, { proxy: faltan(id) }); }), vaciar: () => { aProxiar().forEach(c => marcar(c.id, { proxy: 0 })); }, hojaN: d => { U.hoja = +d.v; pintar('hoja'); },
  armar: armarHoja, bajarHoja: async () => avisar(await entregar('cartas-para-imprimir.html', new Blob([hojaHTML(aProxiar())], { type: 'text/html' }))), imprimir: () => imprimirHoja(avisar), cartelPng: async () => { U.copiado = await entregar('se-busca.png', await cartelPNG()); pintar('cartel'); }, copiarTxt: async () => { U.copiado = await copiar(textoCartel(), 'Copiado. Pegalo en el grupo.'); pintar('cartel'); },
  pegar: () => { dialogo(`<h2>Pegar un mazo</h2><p>Pegá la lista que exporta swudb o Karabast. Cada carta se suma a la hoja de proxies.</p><form data-f="pegar"><textarea name="t" class="largo" rows="9" placeholder="3 | The Legacy Run | Doomed Debris"></textarea><p class="hecho" data-r hidden></p><div class="botones"><button class="btn lleno">Sumar a la hoja</button>${btn('Cerrar', 'cerrar')}</div></form>`); $('textarea', dlg).focus(); },
  /* mazos nuevos y rivales */
  ordenR: d => { U.ordenR = d.v; pintar('rivales'); }, quiero: d => decidir('nuevo-' + d.id, decision('nuevo-' + d.id).v === d.v ? '' : d.v), sumarNuevo: d => { const m = mazo(d.id); const k = crearMazo({ l: m.l, b: m.b, m: m.m, s: m.s }, { de: d.id }); decidir('nuevo-' + d.id, 'aprobado'); location.hash = 'mazo/' + k; },
  /* memoria y hyperspace */
  todosApuntes: () => { U.todos = !U.todos; pintar('apuntesL'); }, respaldo: async () => { U.resp = await entregar(`holocron-${hoy()}.json`, new Blob([JSON.stringify({ holocron: 1, guardado: ahora(), docs: memoria.todo() })], { type: 'application/json' })); pintar('respaldo'); }, hyTab: d => { U.hyTab = d.v; U.hyDia = ''; pintar('hyLista', 'hySemana'); }, hyDia: d => { U.hyDia = d.v; U.hyTab = 'semana'; pintar('hyLista', 'hySemana'); }, sacarPedido: d => poner('pedido/' + d.id, null),
  /* agentes */
  vuelta: d => { U.vuelta = d.id; pintar('diaVueltas', 'vuelta'); }, todoPlan: () => { U.todoPlan = !U.todoPlan; pintar('proxima'); }, todaVuelta: () => { U.todaVuelta = !U.todaVuelta; pintar('vuelta'); },
  diaV: d => { U.diaV = sumarDias(U.diaV || hoy(), +d.v); const x = vueltas().find(x => elDia(isoDe(x.ini)) === U.diaV); if (x) U.vuelta = x.id; pintar('diaVueltas', 'vuelta'); },
  historia: d => { U.pausa = false; mapa?.ir(+d.v, 0); }, pausa: () => { U.pausa = !U.pausa; const n = HISTORIAS[U.historia].pasos.length; mapa?.ir(U.historia, U.pausa ? U.paso : U.paso + 1 < n ? U.paso + 1 : 0); }, pasoH: d => { U.pausa = true; const n = HISTORIAS[U.historia].pasos.length, p = U.paso + +d.v; if (p >= n) mapa?.ir((U.historia + 1) % HISTORIAS.length, 0); else mapa?.ir(U.historia, Math.max(0, p)); },
  /* chat */
  decir: d => { const c = d.re ? canal(doc('mensaje/' + d.re)) : ''; if (dlg.open) dlg.close(); if (!c && document.body.dataset.vista !== 'chat') location.hash = 'chat'; decir(d.t, d.re); if (c) cmPinta(true); }, masChat: () => { U.masChat = true; pintar('hilo'); },
  /* conexión */
  soltar: () => Conexion.soltar(), repedir: async () => { const c = Conexion.datos; U.cx = ''; try { await Conexion.unir({ u: c.u, k: c.k, nombre: c.nombre }); } catch (e) { U.cx = e.message; } pintar('cxEstado'); }, sincronizar: async () => { await Conexion.vuelta(); Conexion.mirarEquipos(); pintar('cxEstado'); }, verQR: () => { U.qr = !U.qr; pintar('cxEquipos'); },
  aprobar: async d => { try { const x = await Conexion.con('aprobar', { codigo: d.id, si: d.v === '1' }); U.cx = x.aprobada ? `Listo, ${x.nombre} ya puede entrar.` : `${x.nombre} no entra.`; if (x.aprobada) U.qr = false; } catch (e) { U.cx = e.message; } Conexion.mirarEquipos(); }, sacarEquipo: async d => { if (U.sacar !== d.id) { U.sacar = d.id; return pintar('cxEquipos'); } U.sacar = ''; try { await Conexion.con('revocar', { id: +d.id }); U.cx = 'Listo, ese equipo ya no entra.'; } catch (e) { U.cx = e.message; } Conexion.mirarEquipos(); },
  copiarUnir: async () => { const t = Conexion.enlaceUnir() || (U.unir ? location.href : ''), r = await copiar(t, 'Enlace copiado.'); if (r) globo(r); }, copiarGrok: async d => { const r = await copiar(mensajeGrok(d.v === 'cero'), 'Copiado. Pegalo en el chat con tu Yoda.'); if (r) globo(r); }, copiarTimbre: async () => { const r = await copiar(PEDIDO_TIMBRE, 'Copiado. Pegalo en tu chat con Yoda, en Grok.'); if (r) globo(r); },
  timbre: () => dialogo(`<h2>Que Yoda te conteste en el momento</h2><p>Se hace una sola vez y sirve para la computadora y el celular.</p>${pasosTimbre()}<div class="botones">${btn('Cerrar', 'cerrar', '', 'fino')}</div>`),
  probarTimbre: async () => { globo('Avisándole a Yoda.'); const t = await tocarTimbre(); globo(!t?.puesto ? 'Todavía no está activado.' : Conexion.timbreMal() ? porQueNo(t) : t.codigo ? 'Grok recibió el aviso.' : 'El aviso salió. Grok todavía no confirmó que le llegó.'); }, boton: (d, b, e) => { e.preventDefault(); globo('No lo toques acá: arrastralo hasta la barra de favoritos.'); }
};
Object.assign(ACC, ACCIONES);
function contestar(id, t) { const p = doc('pregunta/' + id), si = /^s[ií](?![a-záéíóú])/i.test(t) ? 'si' : /^no(?![a-záéíóú])/i.test(t) ? 'no' : ''; poner('respuesta/' + id, { t, f: ahora(), q: texto(p?.t, 500), de: texto(p?.de, 20), ...(p?.combo ? { combo: p.combo } : {}) }); if (si && p?.combo && combo(p.combo)) decidir('combo-' + p.combo, si); globo(`Gracias. Se lo paso a ${agente(p?.de || 'yoda').n}.`); }

/* ---------- formularios ---------- */
const FORMS = {
  ...FORMS_MESA, explicar, chat: f => { const t = f.t.value; f.t.value = ''; f.t.style.height = ''; decir(t); }, respuesta: f => { const t = $('input', f).value.trim(); if (t) contestar(f.dataset.id, t.slice(0, 600)); }, mazo: sumarMazo,
  dejar: async f => { const u = f.u.value.trim(), nota = f.nota.value.trim(); if (!u && !nota) return f.u.focus(); if (u && !segura(u)) { U.dejado = 'Ese enlace no sirve: tiene que empezar con https://'; return pintar('hyDejar'); } document.activeElement?.blur(); dejar(u, nota); },
  traer: async f => { const l = f.t.value.split(/[\s,]+/).map(Replay.slugDe).filter(Boolean); if (!l.length) return avisar('No encontré ningún enlace de partida. Son como karabuddy.app/r/r_abc123.', true); const yo = f.yo.checked ? 'a' : ''; dlg.close(); history.pushState(null, '', '#traer'); ir(); traerPartidas(l, yo); },
  anotar: f => { const g = entre(0, nro(f.g.value), 20), p = entre(0, nro(f.p.value), 20); if (!(g + p)) return avisar('Poné cuántas ganaste o cuántas perdiste.', true); poner('resultado/' + idNuevo(), { mazo: f.dataset.id, rival: f.r.value, g, p, f: f.f.value || hoy(), t: f.r.value === 'resto' ? 'Otro mazo' : mazo(f.r.value)?.n, ...(f.e.value.trim() ? { torneo: f.e.value.trim().slice(0, 80) } : {}) }); medirHoy(); dlg.close(); globo('Guardado. La cuenta ya cambió.'); },
  pegar: f => { const x = leerMazo(f.t.value), l = [...x.m, ...x.s, ...(x.l ? [[1, x.l]] : []), ...(x.b ? [[1, x.b]] : [])]; l.forEach(([n, c]) => marcar(c, { proxy: marca(c).proxy + n })); avisar(l.length ? `Sumé ${cant(cuantas(l), 'copia', 'copias')} de ${cant(l.length, 'carta', 'cartas')}.${x.no.length ? ` No encontré: ${x.no.slice(0, 4).join(', ')}.` : ''}` : 'No reconocí ninguna carta en ese texto.', !l.length); },
  unir: async f => { const x = Conexion.leerUnir(f.t.value); if (!x) { U.cx = 'Ese enlace no es de otro equipo. Copialo de nuevo desde Conexión, en «Sumar otro equipo».'; document.activeElement?.blur(); return pintar('cxEstado'); } U.unir = x; location.hash = 'unirse/' + f.t.value.trim().replace(/^.*#unirse\//, ''); },
  base: f => entrar({ u: f.u.value, k: f.k.value.trim(), nombre: Conexion.esteEquipo() }), pedirEntrar: f => entrar({ ...U.unir, nombre: f.n.value }),
  timbre: async f => {
    /* se puede pegar la clave sola o el renglón entero, «Authorization: Bearer …» */
    let u = f.u.value.trim(), k = f.k.value.trim(); if (/^https:/.test(k) && !/^https:/.test(u)) [u, k] = [k, u]; k = k.replace(/^["']?authorization["']?\s*:\s*/i, '').replace(/^["']?bearer\s+/i, '').replace(/["',\s]+$/, '');
    if (!/^https:\/\/[^\s"'<>]+$/.test(u)) return avisar('La dirección tiene que empezar con https://. Copiala de la parte Webhook de esa rutina.', true); if (!k || /\s/.test(k)) return avisar('Falta la clave, o quedó cortada. Copiala con el botón que tiene al lado, en Grok.', true);
    document.activeElement?.blur(); avisar('Guardando y avisándole a Grok.');
    try { await Conexion.con('timbre', { url: u, clave: k }); } catch (e) { return avisar(e.code === '22023' ? 'Esa dirección no sirve. Copiala de nuevo de la parte Webhook.' : e.message, true); }
    f.k.value = ''; const t = await tocarTimbre(); if (Conexion.timbreMal()) return avisar(porQueNo(t), true);
    dialogo(`<h2>Listo</h2><p>${t?.codigo ? 'Grok recibió el aviso de prueba.' : 'Quedó guardado.'} Desde ahora, Yoda se entera apenas le escribís, desde la computadora o el celular. Lo mismo cuando le contestás a Grogu o dejás material.</p><p class="gris">Tarda lo que tarde en leer y pensar: casi siempre, uno o dos minutos.</p><div class="botones">${btn('Mandarle el primer mensaje', 'decir', `data-t="${esc('Hola, Yoda. Ya te escribo desde el Holocrón. ¿Qué es lo más importante para mirar hoy?')}"`, 'lleno')}${btn('Cerrar', 'cerrar', '', 'fino')}</div>`);
  }
};
/* toca el timbre y espera lo que contesta Grok, hasta unos ocho segundos */
async function tocarTimbre() { let t = await Conexion.mirarTimbre(true); for (let i = 0; i < 4 && t?.puesto && 'codigo' in t && t.codigo == null && !t.error; i++) { await new Promise(r => setTimeout(r, 2000)); t = await Conexion.mirarTimbre(); } return t; }
async function entrar(x) { U.cx = ''; document.activeElement?.blur(); try { await Conexion.unir(x); if (location.hash !== '#conexion') location.hash = 'conexion'; } catch (e) { U.cx = e.message; } ir(true); }
/* lo que le dejás a R2-D2 */
async function dejar(u, nota) {
  const id = idNuevo(), k = 'pedido/' + id; poner(k, { f: ahora(), ...(u ? { u } : {}), ...(nota ? { nota: nota.slice(0, 400) } : {}) }); U.dejado = 'Listo. R2-D2 lo mira apenas tenga crédito.'; pintar('hyDejar'); if (DONDE !== 'app') return;
  if (/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(u)) try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(u)), x = r.ok ? await r.json() : null; if (x?.title && doc(k)) cambiar(k, { t: texto(x.title, 160) }); } catch { }
  const s = Replay.slugDe(u); if (s && !doc('partida/' + s)) try { const g = await Replay.traer(s); poner('partida/' + s, paraGuardar(g)); cambiar(k, { t: `${quienEs(g.a).n} contra ${quienEs(g.b).n}` }); } catch { }
}

/* ---------- eventos ---------- */
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACC[b.dataset.a]?.(b.dataset, b, e); });
document.addEventListener('submit', e => { e.preventDefault(); FORMS[e.target.dataset.f]?.(e.target); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.matches?.('.escribir textarea') && matchMedia('(hover:hover)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
document.addEventListener('input', e => { const i = e.target, k = i.dataset?.i; if (k === 'busca') { U.busca = i.value; pintar('hallado'); } if (k === 'buscaM') { U.buscaM = i.value; pintar('apuntesL'); } if (k === 'buscaI') { U.buscaI = i.value; pintar('bibliotecaL'); } if (k === 'buscaG') { U.buscaG = i.value; pintar('gPersonajeL'); } if (i.matches?.('.escribir textarea')) { i.style.height = 'auto'; i.style.height = Math.min(180, i.scrollHeight) + 'px'; } });
document.addEventListener('change', async e => {
  const i = e.target, k = i.dataset?.i; if (k === 'multi') marcar(i.dataset.id, { proxy: i.checked ? nro(i.dataset.n) || Math.max(1, faltan(i.dataset.id)) : 0 }); if (k === 'ajenas') { U.ajenas = i.checked; pintar('mazoPartidas'); } if (k === 'conMios') { U.sinMios = !i.checked; pintar('grafico'); } if (k === 'apuntes') { U.apuntes = i.value; pintar('apuntesL'); } if (k === 'principal') cambiar('ajuste/general', { principal: i.value });
  if (k === 'cruMazo' || k === 'cruRival') { const [id, r, p] = ruta()[1], tecla = i.matches(':focus-visible'); if (tecla) addEventListener('hashchange', () => $(`[data-i="${k}"]`)?.focus({ preventScroll: true }), { once: true }); location.hash = ['cruce', ...(k === 'cruMazo' ? [i.value, r] : [id, i.value]), p].filter(Boolean).join('/'); }
  if (k === 'paquete' && i.files[0]) { const a = i.files[0]; i.value = ''; U.resp = U.cx = 'Cargando.'; pintar('respaldo', 'cxEstado'); U.resp = U.cx = await cargarPaquete(a); pintar('respaldo', 'cxEstado'); globo(U.resp); }
  if (k === 'csv' && i.files[0]) {
    const a = i.files[0]; i.value = ''; if (a.size > 6e6) { U.archivo = 'Ese archivo es demasiado grande para ser una colección.'; return pintar('cole'); } const c = leerColeccion(await a.text()), v = coleccion(); if (!c) { U.archivo = 'No reconocí ese archivo. Tiene que ser el CSV que exporta swudb, con las columnas Set y CardNumber.'; return pintar('cole'); }
    U.archivo = ''; const nuevas = v ? Object.entries(c.tengo).reduce((s, [id, n]) => s + Math.max(0, n - nro(v.tengo[id])), 0) : 0; if (v) poner('coleccion/' + String(v.f).slice(0, 10), v); poner('coleccion/actual', { archivo: a.name.slice(0, 80), f: ahora(), copias: c.copias, cartas: c.cartas, nuevas, tengo: c.tengo }); poner(`aprende/${hoy()}-coleccion`, { f: hoy(), de: 'grievous', t: `Leíste tu colección de swudb: ${c.copias} copias de ${c.cartas} cartas${nuevas ? `, ${nuevas} más que la vez anterior` : ''}.`, fuente: 'Archivo de swudb' });
  }
});
/* dibujos reales: si alguno no carga, queda el naipe propio */
document.addEventListener('error', e => { if (e.target.dataset?.real !== undefined) e.target.remove(); }, true);

/* el mismo número que CAJA en sw.js */
const VERSION = 21, RECARGUE = 'holocron-recargue', Edicion = { nueva: 0, mire: 0, volvi: 0, toco: false };
$('.pie').insertAdjacentHTML('afterbegin', `<b>Versión ${VERSION}.</b> `);

/* ---------- arranque ---------- */
(async () => {
  U.idea = 0; try { const p = JSON.parse(localStorage.getItem('holocron-pliegos')); if (objeto(p)) U.pliegos = p; } catch { } if (window.HOLOCRON_SEMILLA) memoria.semilla(window.HOLOCRON_SEMILLA); await memoria.arrancar();
  /* lo que llega con «Compartir» desde el celular */
  const q = new URLSearchParams(location.search), com = [q.get('u'), q.get('t'), q.get('n')].filter(Boolean).join(' ').match(/https:\/\/\S+/)?.[0]; if (com) { history.replaceState(null, '', location.pathname); const s = Replay.slugDe(com); location.hash = s ? 'traer' : 'hyperspace/dejar'; if (s) setTimeout(() => ACC.traer(), 200); U.compartido = com; }
  ir(); window.HOLOCRON_LISTO?.(); setTimeout(() => { medirHoy(); medirConsejos(); }, 50); await Conexion.arrancar(); if (U.compartido) { const f = $('[data-f="dejar"] [name="u"]') || $('[data-f="traer"] [name="t"]', dlg); if (f) f.value = U.compartido; } setTimeout(releerSolo, 5000);
  if (DONDE === 'app' && 'serviceWorker' in navigator && window.isSecureContext) await navigator.serviceWorker.register('sw.js').catch(() => { });
  if (sessionStorage.getItem(RECARGUE) === String(VERSION)) { sessionStorage.removeItem(RECARGUE); globo(`Listo: ya estás en la versión ${VERSION}.`); } Edicion.volvi = Date.now(); mirarVersion();
})();

/* ---------- versión ---------- */
/* La app instalada queda abierta de fondo y sola no se renueva. Por eso, cada vez que volvés a ella y cada media hora, se fija qué número hay publicado. Si es más nuevo, lo baja entero y se recarga; si estás en el medio de algo, te avisa y elegís cuándo */
const ocupado = () => (document.body.dataset.vista === 'mesa' && !Mesa.e?.fin) || !!DJ.corre || dlg.open || $$('textarea:not([readonly]), input:not([type=range]):not([type=checkbox])').some(x => x.value);
async function mirarVersion() {
  if (DONDE !== 'app' || !navigator.onLine || document.hidden || Edicion.nueva || Date.now() - Edicion.mire < 2e5) return; Edicion.mire = Date.now();
  try {
    const r = await fetch('sw.js', { cache: 'no-store' }), n = r.ok ? +((await r.text()).match(/'holocron-(\d+)'/)?.[1] || 0) : 0; if (n <= VERSION) return;
    const sw = navigator.serviceWorker, reg = await sw?.getRegistration(); if (reg) { const lista = new Promise(si => sw.addEventListener('controllerchange', si, { once: true })); await reg.update(); if (reg.installing || reg.waiting) await Promise.race([lista, new Promise(si => setTimeout(si, 3e4))]); }
    Edicion.nueva = n; if (Date.now() - Edicion.volvi < 12e3 && !Edicion.toco && !ocupado() && sessionStorage.getItem(RECARGUE) !== String(n)) return renovar(); avisarNueva();
  } catch { /* sin red: se fija de nuevo la próxima vez */ }
}
function renovar() { try { sessionStorage.setItem(RECARGUE, Edicion.nueva); } catch { /* igual se recarga */ } location.reload(); }
function avisarNueva() { if ($('#nueva')) return; const d = document.createElement('div'); d.id = 'nueva'; d.setAttribute('role', 'status'); d.innerHTML = `<span>Salió la versión ${Edicion.nueva} del Holocrón.</span>${btn('Actualizar', 'renovar', '', 'mini lleno')}`; document.body.append(d); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { Object.assign(Edicion, { volvi: Date.now(), toco: false }); mirarVersion(); } });
['pointerdown', 'keydown'].forEach(t => addEventListener(t, () => { Edicion.toco = true; }, { passive: true })); setInterval(mirarVersion, 18e5);
