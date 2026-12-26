/* Chat: escribís acá y te contesta tu Yoda (o Grogu) de Grok Bot. El Holocrón no inventa respuestas: solo lleva y trae los mensajes, y toca el timbre para que los lean en el momento. */
/* en orden por el momento en que se escribieron: la app anota la hora de Londres y tu bot la de acá, así que no se pueden comparar como texto */
const mensajes = () => docs('mensaje').filter(([, m]) => objeto(m) && m.t).sort((a, b) => fecha(a[1].f) - fecha(b[1].f) || a[0].localeCompare(b[0]));
const botListo = () => { const s = doc('sistema/bot'); return objeto(s) && s.f ? s : null; };
/* el último mensaje tuyo que todavía no tuvo respuesta */
const esperando = () => { const l = mensajes(), i = l.findLastIndex(([, m]) => m.de === 'vos'); return i >= 0 && !l.slice(i + 1).some(([, m]) => m.de !== 'vos') ? l[i] : null; };
const minutos = f => Math.max(0, Math.round((Date.now() - fecha(f)) / 6e4));
/* cuánto tardó Yoda en contestarte las últimas veces que el aviso lo despertó, en segundos. Lo que contestó mucho después no cuenta */
const tardanzas = () => { const l = mensajes(); return l.flatMap(([, m], i) => { const r = m.de === 'vos' && l[i + 1]?.[1]; if (!r || r.de === 'vos') return []; const s = (fecha(r.f) - fecha(m.f)) / 1000; return s > 3 && s < 600 ? [s] : []; }).slice(-7); };
const suele = () => { const l = tardanzas().sort((a, b) => a - b), s = l[l.length >> 1]; return !s ? '' : s < 45 ? 'menos de un minuto' : s < 100 ? 'alrededor de un minuto' : `unos ${Math.round(s / 60)} minutos`; };
/* tu bot anota hasta qué mensaje leyó */
const yaLoLeyo = id => { const l = mensajes(), i = l.findIndex(([k]) => k === doc('sistema/leido')?.m); return i >= 0 && l.findIndex(([k]) => k === id) <= i; };
/* en qué anda la respuesta que esperás */
function enQueAnda([id, m]) {
  const n = minutos(m.f), nota = (t, b = '') => `<li class="ms nota"><div class="bb"><p>${t}</p>${b}</div></li>`, piensa = t => `<li class="ms">${quien('yoda')}<div class="bb espera"><i></i><i></i><i></i><small>${t}</small></div></li>`, hace = n < 120 ? `${n} minutos` : `${Math.round(n / 60)} horas`;
  if (!botListo()) return nota('Tu mensaje quedó guardado. Todavía no hay quien conteste: falta conectar tu Grok Bot.', irA('Conectarlo', 'conexion', 'mini lleno'));
  if (memoria.modo !== 'bien') return nota('Tu mensaje sale apenas vuelva la conexión.');
  if (yaLoLeyo(id) && n < 40) return piensa(n < 5 ? 'Yoda ya lo leyó y lo está pensando.' : 'Yoda ya lo leyó. Está buscando en la memoria antes de contestarte.');
  if (Conexion.timbreMal()) return nota(`Tu mensaje quedó guardado, pero Grok no aceptó el aviso. ${esc(porQueNo(Conexion.timbre))}`, btn('Arreglarlo', 'timbre', '', 'mini lleno'));
  if (!Conexion.hayTimbre()) return n < 20 ? nota('Quedó guardado. Yoda lo lee en su próxima vuelta.') : nota(`Hace ${hace} que espera. Yoda contesta en su próxima vuelta: si es urgente, abrí Grok y pedile que lea el Holocrón.`);
  return n < 6 ? piensa(`${n < 1 ? 'Grok lo está despertando' : 'Yoda recibió el aviso y está por leerte'}.${suele() ? ` Suele tardar ${suele()}.` : ''}`) : nota(`Hace ${hace} que espera. Fijate si en Grok te está pidiendo un permiso para seguir.`, btn('Volver a avisarle', 'probarTimbre', '', 'mini'));
}
/* texto con párrafos, listas y negritas: nada de HTML que venga de afuera */
const rico = t => { const l = esc(texto(t, 6000)).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').split(/\n+/); let h = '', ul = false; for (const x of l) { const m = x.match(/^\s*(?:[-•]|\d+[.)])\s+(.*)$/); if (m) { h += (ul ? '' : '<ul>') + `<li>${m[1]}</li>`; ul = true; } else { h += (ul ? '</ul>' : '') + (x.trim() ? `<p>${x}</p>` : ''); ul = false; } } return h + (ul ? '</ul>' : ''); };
const burbuja = ([id, m]) => { const de = texto(m.de, 20) || 'yoda', mio = de === 'vos'; return `<li class="ms ${mio ? 'yo' : ''}">${mio ? '' : quien(de, 's')}<div class="bb"><small>${mio ? 'Vos' : nombreDe(de)}, ${diasDesde(m.f) ? cuando(m.f) : hora(m.f)}</small>${rico(m.t)}${lista_(m.enlaces).length ? `<p class="links">${lista_(m.enlaces).slice(0, 8).map(e => destino(e.u, e.t)).join('')}</p>` : ''}${lista_(m.op).length && !mensajes().some(([, x]) => x.re === id) ? `<div class="botones">${lista_(m.op).slice(0, 5).map(t => btn(esc(texto(t, 60)), 'decir', `data-t="${esc(texto(t, 200))}" data-re="${esc(id)}"`, 'mini')).join('')}</div>` : ''}</div></li>`; };
/* Grogu no se mete en el medio de una charla: mientras hablás con Yoda, su pregunta espera en el botón de abajo */
const groguEnHilo = () => { const l = mensajes(); return !l.length || minutos(l.at(-1)[1].f) >= 10 && !esperando() ? preguntas()[0] : null; };
B.hilo = () => {
  const l = mensajes().slice(-(U.masChat ? 400 : 40)), e = esperando(), q = groguEnHilo(), bot = botListo(), estado = e ? enQueAnda(e) : '';
  return `${mensajes().length > l.length ? `<li class="mas-c">${btn('Ver mensajes anteriores', 'masChat', '', 'mini fino')}</li>` : ''}${l.length ? l.map(burbuja).join('') : `<li class="ms">${quien('yoda')}<div class="bb"><small>Yoda</small><p>${bot ? 'Preguntame lo que quieras de tus mazos, de tus rivales o de lo que aprendió el equipo.' : 'Acá te va a contestar tu Yoda de Grok Bot, con todo lo que ya sabe. Primero hay que conectarlo.'}</p>${bot ? '' : irA('Conectar mi Grok Bot', 'conexion', 'mini lleno')}</div></li>`}${q ? `<li class="ms">${quien('grogu')}<div class="bb"><small>Grogu, de parte de ${nombreDe(q[1].de || 'yoda')}</small><p>${esc(texto(q[1].t, 500))}</p><div class="botones">${lista_(q[1].op).slice(0, 5).map((t, k) => btn(esc(texto(t, 60)), 'responder', `data-id="${esc(q[0])}" data-v="${k}"`, 'mini')).join('')}</div></div></li>` : ''}${estado}`;
};
/* preguntas para arrancar, según lo que pasa hoy */
const sugeridas = () => { const p = principal(), d = p ? dondeTrabajar(p)[0] : null, m = [p && d ? `¿Cómo le gano a ${mazo(d.j).n} con ${mazo(p).n}?` : '', misMazos().length > 1 ? '¿Qué mazo llevo el sábado?' : '', '¿Qué aprendieron hoy?', p ? `¿Qué cambiarías de ${mazo(p).n}?` : '']; return m.filter(Boolean).slice(0, 4); };
B.sugeridas = () => { const n = groguEnHilo() ? 0 : preguntas().length; return (n || !preguntas().length && quiereConocerte() ? `<button type="button" class="oro" data-a="verGrogu">${n > 1 ? `Grogu tiene ${n} preguntas` : n ? 'Grogu te pregunta algo' : 'Grogu quiere conocerte'}</button>` : '') + sugeridas().map(t => `<button type="button" data-a="decir" data-t="${esc(t)}">${esc(t)}</button>`).join(''); };
VISTAS.chat = () => `<section class="panel b-oro charla"><div class="ch"><div class="ch-c">${quien('yoda', 'm')}${quien('grogu', 'm')}<div><h1>Yoda y Grogu</h1><p class="gris" data-b="chatEstado">${B.chatEstado()}</p></div></div></div><div data-b="chatAviso">${B.chatAviso()}</div><ul class="hilo" data-b="hilo" aria-live="polite">${B.hilo()}</ul><div class="sug" data-b="sugeridas">${B.sugeridas()}</div><form class="escribir" data-f="chat"><textarea name="t" rows="1" maxlength="4000" placeholder="Escribile a Yoda" aria-label="Tu mensaje"></textarea><button class="btn lleno" aria-label="Enviar">${ic('enviar')}</button></form></section>`;
B.chatEstado = () => { const b = botListo(); return !b ? 'Todavía no están conectados' : `${Conexion.hayTimbre() ? 'Te contestan en el momento, desde Grok' : 'Contestan desde tu Grok Bot'}. ${ultimaVuelta() ? `Última vuelta, ${cuando(isoDe(ultimaVuelta().fin))}` : `Última conexión, ${cuando(b.f)}`}`; };
B.chatAviso = () => botListo() && (Conexion.timbre && !Conexion.hayTimbre() || Conexion.timbreMal()) ? B.cxTimbre() : '';
/* baja hasta lo último. Si la respuesta es más larga que la pantalla, la muestra desde el principio */
function bajarHilo() { const h = $('.hilo'); if (!h) return; const u = h.lastElementChild; h.scrollTop = h.scrollHeight; if (u && !u.matches('.yo') && u.offsetHeight > h.clientHeight - 30) h.scrollTop += u.getBoundingClientRect().top - h.getBoundingClientRect().top - 8; }
LUEGO.chat = () => { bajarHilo(); Conexion.mirarTimbre(); };
function decir(t, re) { t = texto(t, 4000).trim(); if (!t) return; poner('mensaje/' + idNuevo(), { de: 'vos', t, f: ahora(), ...(re ? { re } : {}) }); setTimeout(bajarHilo, 60); vigilarTimbre(); }
/* mira qué contestó Grok al aviso: si lo rechazó, se ve en el chat */
function vigilarTimbre() { if (Conexion.hayTimbre()) for (const ms of [6500, 13000]) setTimeout(() => Conexion.mirarTimbre(), ms); }
alTema('mensaje pregunta respuesta', 'hilo'); alTema('sistema', 'chatEstado', 'chatAviso', 'cxTimbre', 'hilo'); alTema('mio partida cruce mensaje pregunta respuesta', 'sugeridas');
