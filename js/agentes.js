/* Agentes: el mapa de quién habla con quién, los modos y la ficha de cada uno. */
const nodo = (id, tam, t = '') => `<button type="button" class="nodo ${colorDe(id)}" data-n="${id}" data-a="ficha" data-id="${id}">${cara(id, tam)}<span><b>${nombreDe(id)}</b>${t ? `<small>${esc(t)}</small>` : ''}</span></button>`;
const equipo = k => { const e = EQUIPOS[k], j = JEFES[k]; return `<div class="eq b-${e.color} eq-${k}"><div class="eq-j">${nodo(j, 'l', e.n)}<p>${e.hace}</p></div><div class="eq-s">${plantel(k).map(i => nodo(i, 'm', agente(i).mazo ? '' : agente(i).rol)).join('')}${k === 'consejo' ? nodo('vacante', 'm') : ''}</div></div>`; };
B.relato = () => { const h = HISTORIAS[U.historia], p = h.pasos[U.paso]; return `<div class="rl-q">${actores(p[0]).map(i => cara(i, 's')).join('')}${ic('ir')}${actores(p[1]).map(i => cara(i, 's')).join('')}</div><p class="rl-t">${esc(p[2])}</p><div class="rl-b"><span class="gris">${U.paso + 1} de ${h.pasos.length}</span>${btn('Anterior', 'pasoH', `data-v="-1" ${U.paso ? '' : 'disabled'}`, 'mini')}${btn(U.pausa ? 'Seguir solo' : 'Pausa', 'pausa', '', 'mini')}${btn('Siguiente', 'pasoH', 'data-v="1"', 'mini lleno')}</div>`; };
B.historias = () => HISTORIAS.map((h, i) => `<button type="button" data-a="historia" data-v="${i}" aria-pressed="${i === U.historia}">${h.n}</button>`).join('');
B.plano = () => `<svg class="hilos" aria-hidden="true"></svg>${equipo('hyperspace')}<div class="nucleo">${nodo('yoda', 'l', 'Te propone')}${nodo('vos', 'l', 'Decidís')}${nodo('grogu', 'l', 'Te pregunta')}${nodo('dooku', 'l', 'Te entrena')}</div>${equipo('consejo')}${equipo('sense')}${equipo('mando')}`;
B.modos = () => `<h2>En qué modo estamos</h2><p class="gris">Cambia quién va primero en cada vuelta. El crédito se usa entero en los tres.</p>${Object.entries(MODOS).map(([k, m]) => `<button type="button" class="md" data-a="modo" data-v="${k}" aria-pressed="${modo() === k}"><b>${m.n}</b><small>${m.d}</small></button>`).join('')}<div class="desp"><p class="gris">Van primero en cada vuelta</p><p class="duo">${losPrimeros().map(i => cara(i, 'm')).join('')}</p><p>${MODOS[modo()].t}</p></div>${misMazos().length > 1 ? `<label class="campo">Mazo principal<select data-i="principal">${misMazos().map(i => `<option value="${i}" ${i === principal() ? 'selected' : ''}>${esc(mazo(i).n)}</option>`).join('')}</select></label>` : ''}`;
/* cuánto conocemos cada mazo, y con cuánto material lo estudió su agente. Primero, el pronóstico menos firme */
B.saben = () => `<h2>Cuánto conocemos cada mazo</h2><ul class="filas dosm">${[...misMazos(), ...plantel('mando')].map(id => [id, conoce(id)]).filter(x => x[1]).sort((a, b) => a[1].nota - b[1].nota).map(([id, c]) => `<li><a href="#${esMio(id) ? 'mazo' : 'rival'}/${id}">${cara(id, 's')}<span class="f-n"><b>${esc(mazo(id).n)}</b><small>${c.partidas ? `Su agente vio ${cant(c.partidas, 'partida', 'partidas')}` : 'Su agente todavía no vio partidas'}${c.informes ? ` y dejó ${cant(c.informes, 'informe', 'informes')}` : ''}</small></span>${pips(c.nota, 'marfil')}<b class="nn">${diez(c.nota)}</b></a></li>`).join('')}</ul>`;
VISTAS.agentes = ([parte] = []) => `${heroe({ foto: 'h-luna', jefe: null, color: 'azul', t: 'Agentes', lema: `Son ${cuantosSomos()}, en cuatro equipos. Mirá cuándo trabajaron, a qué le dieron prioridad y qué les toca ahora.` })}${partes('agentes', [
  ['hicieron', 'Qué hicieron', () => bloque('diaVueltas', 'panel b-oro') + bloque('vuelta', 'panel b-azul')],
  ['sigue', 'Qué sigue', () => `<div class="dos vts">${bloque('proxima', 'panel b-verde')}${bloque('modos', 'panel b-verde')}</div>`],
  ['mapa', 'Quién habla con quién', () => `<section class="panel b-oro"><div class="chips hist-t" role="group" aria-label="Historias" data-b="historias">${B.historias()}</div><div class="mapa" id="mapa">${B.plano()}</div><div class="relato" data-b="relato" aria-live="polite">${B.relato()}</div></section>`],
  ['uno', 'Cada agente', () => bloque('cadaUno', 'panel b-azul')],
  ['mazos', 'Qué mazos conocen', () => bloque('saben', 'panel b-rojo')]
], parte)}`;
LUEGO.agentes = () => montarMapa();
alTema('ajuste mio', 'modos'); alTema('estudio partida mio cruce', 'saben');

/* cada equipo manda sus mensajes en su nave (rumbo de la foto, en grados); Hyperspace y el puente, con un destello */
const NAVES = { consejo: ['nave-x', 161], mando: ['nave-tie', null], sense: ['nave-halcon', 118] };
let mapa = null;
function montarMapa() {
  const el = $('#mapa'); if (!el) return; mapa?.fin(); const svg = $('.hilos', el), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches; let raf = 0, rel = 0, tiros = [], t0 = 0, lado = 72;
  const centro = id => { const n = $(`[data-n="${id}"] .cara`, el), r = n.getBoundingClientRect(), b = el.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2, r.width / 2]; };
  function trazar() {
    const [de, a] = HISTORIAS[U.historia].pasos[U.paso].slice(0, 2).map(l => actores(l).filter(i => $(`[data-n="${i}"]`, el))), b = el.getBoundingClientRect(); lado = b.width < 700 ? 46 : 72; svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`); tiros = [];
    $$('.nodo', el).forEach(n => n.classList.toggle('on', de.includes(n.dataset.n) || a.includes(n.dataset.n))); el.classList.add('con');
    let s = ''; for (const x of de) for (const y of a) { if (x === y) continue; const [x1, y1, r1] = centro(x), [x2, y2, r2] = centro(y), d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d, k = Math.min(46, d * .13), mx = (x1 + x2) / 2 - uy * k, my = (y1 + y2) / 2 + ux * k;
      const ax = x1 + ux * (r1 + 3), ay = y1 + uy * (r1 + 3), bx = x2 - ux * (r2 + 9), by = y2 - uy * (r2 + 9), an = Math.atan2(by - my, bx - mx) * 180 / Math.PI; s += `<g class="${colorDe(x)}"><path class="h1" d="M${ax} ${ay}Q${mx} ${my} ${bx} ${by}"/><path class="h2" d="M${ax} ${ay}Q${mx} ${my} ${bx} ${by}"/><path class="pn" d="M-9 -6L3 0L-9 6Z" transform="translate(${bx} ${by}) rotate(${an})"/>${NAVES[agente(x).eq] && foto(NAVES[agente(x).eq][0]) && !quieto ? `<image class="nave" data-e="${agente(x).eq}" href="${esc(foto(NAVES[agente(x).eq][0]))}" x="${-lado / 2}" y="${-lado / 2}" width="${lado}" height="${lado}"/>` : '<line class="tiro"/>'}</g>`; }
    svg.innerHTML = s; tiros = $$('g', svg).map(g => ({ p: $('.h1', g), t: $('.tiro', g), n: $('.nave', g) })).map(o => ({ ...o, l: o.p.getTotalLength() })); t0 = performance.now(); cancelAnimationFrame(raf); if (!quieto) raf = requestAnimationFrame(volar);
  }
  function volar(t) {
    if (!el.isConnected) return;
    for (const o of tiros) {
      const c = ((t - t0) % (o.n ? 2900 : 1500)) / (o.n ? 2300 : 1050), u = c < 0 ? 0 : c > 1 ? 1 : c < .5 ? 2 * c * c : 1 - (2 - 2 * c) ** 2 / 2;
      if (o.n) {
        const a = o.p.getPointAtLength(o.l * u - 3), b = o.p.getPointAtLength(o.l * u + 3), th = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, r = NAVES[o.n.dataset.e][1], k = .5 + .5 * Math.sqrt(Math.max(0, Math.sin(Math.PI * u)));
        const giro = r === null ? '' : b.x <= a.x ? `rotate(${th - r})` : `rotate(${th - 180 + r}) scale(-1 1)`;
        o.n.setAttribute('transform', `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) scale(${k}) ${giro}`); o.n.style.opacity = c > 1 ? 0 : 1; continue;
      }
      const a = o.p.getPointAtLength(o.l * Math.max(0, u - 26 / o.l)), b = o.p.getPointAtLength(o.l * u); o.t.setAttribute('x1', a.x); o.t.setAttribute('y1', a.y); o.t.setAttribute('x2', b.x + .01); o.t.setAttribute('y2', b.y); o.t.style.opacity = c > 1 ? 0 : 1; }
    raf = requestAnimationFrame(volar);
  }
  function ir(h, p, solo) { U.historia = h; U.paso = p; pintar('relato', 'historias'); trazar(); clearTimeout(rel); if (!U.pausa && !quieto) rel = setTimeout(() => { if (!el.isConnected || document.hidden) return; const n = HISTORIAS[U.historia].pasos.length; if (U.paso < n - 1) ir(U.historia, U.paso + 1); else { U.pausa = true; pintar('relato'); } }, 5200); }
  const ro = new ResizeObserver(() => trazar()); ro.observe(el);
  mapa = { ir, fin() { cancelAnimationFrame(raf); clearTimeout(rel); ro.disconnect(); } }; U.pausa = false; ir(U.historia, U.paso);
}

function fichaAgente(id) {
  const a = agente(id), c = a.color, m = mazo(id), j = a.jefe && foto('j-' + id); if (!AGENTES[id] && !m) return;
  dialogo(`<div class="fi-c ${c}">${j ? `<span class="cara xl ${c}"><img src="${esc(j)}" alt="${esc(a.n)}"></span>` : cara(id, 'xl')}<div><h2>${esc(a.n)}</h2><p class="t-${c}">${esc(a.rol)}</p><p>${esc(a.hace)}</p></div></div>${m ? dosMedidas(id) : ''}
    <dl><dt>Equipo</dt><dd>${id === 'vos' ? 'Todos trabajan para vos' : EQUIPOS[a.eq].n}</dd>${a.porque ? `<dt>Por qué ese nombre</dt><dd>${esc(a.porque)}</dd>` : ''}<dt>Cuándo trabaja</dt><dd>${esc(a.cuando)}</dd>${a.mide ? `<dt>Se mide por</dt><dd>${esc(a.mide)}</dd>` : ''}</dl>${/^(vos|vacante|dojo)$/.test(id) ? '' : trabajoDe(id)}
    <h3>Habla con</h3><div class="habla">${hablaCon(id).slice(0, 14).map(h => `<button type="button" data-a="ficha" data-id="${esc(h)}">${cara(h, 'm')}<small>${nombreDe(h)}</small></button>`).join('')}</div>
    <div class="botones">${m ? irA(m.mio ? 'Ver mi mazo' : 'Ver a este rival', (m.mio ? 'mazo/' : 'rival/') + id, 'lleno') : id === 'yoda' || id === 'grogu' ? irA('Escribirle', 'chat', 'lleno') : id === 'dooku' ? irA('Ir al Dojo', 'dojo', 'lleno') : a.eq === 'hyperspace' ? irA('Ver qué miró', 'hyperspace', 'lleno') : ''}${btn('Cerrar', 'cerrar')}</div>`);
}
