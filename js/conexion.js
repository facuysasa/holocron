/* Conexión: une este equipo con tu base y con tus otros equipos.
   La app nunca entra a las tablas: solo llama a las funciones de grok/base.sql, con la llave de este equipo, que se crea acá y no sale de acá. */
const Conexion = (() => {
  let c = null, est = 'sin', falla = '', codigo = '', equipos = null, ultima = '', ocupada = false, otra = false, reloj = 0, alGuardar = 0, tarda = 15, timbre = null;
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const huella = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  const guardar = () => memoria.ajuste.poner('conexion', c || undefined);
  const deBase = u => (String(u || '').trim().match(/^(https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?|http:\/\/(?:localhost|127\.0\.0\.1):\d+)(?:\/|$)/i) || [])[1] || '';

  /* llama a una función de la base */
  async function pedir(f, a) {
    let r; try { r = await fetch(`${c.u}/rest/v1/rpc/holocron_${f}`, { method: 'POST', headers: { apikey: c.k, 'Content-Type': 'application/json' }, body: JSON.stringify(a), signal: AbortSignal.timeout(30000) }); } catch { throw Object.assign(Error('No hay conexión con la base'), { red: true }); }
    const x = await r.json().catch(() => null); if (!r.ok) throw Object.assign(Error(texto(x?.message, 300) || `La base contestó ${r.status}`), { code: x?.code, status: r.status, red: r.status >= 500 }); return x;
  }
  const con = (f, a = {}) => pedir(f, { llave: c.llave, ...a });

  function pasar(e, t = '') { est = e; falla = t; memoria.estado({ sin: 'aca', espera: 'espera', bien: 'bien', corte: 'corte', revocada: 'error', vencida: 'espera', error: 'error' }[e]); pintar('cxEstado', 'cxEquipos', 'cxGrok', 'inicio', 'respaldo'); if (e === 'bien' || e === 'corte') pintar('hilo'); if (location.hash === '#conexion' && (e === 'espera') === !!$('[data-b="cxGrok"]')) ir(true); }

  async function bajar() { for (; ;) { const r = await con('leer', { desde: c.desde || 0, limite: 300 }); await memoria.recibir(lista_(r.docs)); if (r.n !== c.desde) { c.desde = r.n; await guardar(); } if (!r.mas) return; } }
  async function subir() {
    for (; ;) {
      const l = [], p = memoria.pendientes(); let peso = 0; if (!p.length) return; memoria.estado('guardando');
      for (const x of p) { const n = JSON.stringify(x.v ?? null).length; if (l.length && (peso + n > 900000 || l.length >= 200)) break; peso += n; l.push(x); }
      const mandar = async x => { const r = await con('escribir', { docs: x.map(({ k, v }) => ({ k, v })) }); memoria.confirmar(x.map((d, i) => ({ k: d.k, p: d.p, n: r[i].n }))); };
      /* si la base rechaza el paquete, se manda de a uno para saber cuál es y no frenar al resto */
      try { await mandar(l); } catch (e) { if (!['42501', '54000', '22023'].includes(e.code)) throw e; for (const x of l) try { await mandar([x]); } catch (f) { if (f.red || f.code === '28000') throw f; memoria.apartar(x.k, f.message); } }
    }
  }
  async function vuelta() {
    clearTimeout(reloj); if (!c?.llave || DONDE !== 'app') return; if (ocupada) { otra = true; return; } ocupada = true;
    try {
      if (est !== 'bien' && est !== 'corte') {
        const e = await con('estado'); codigo = texto(e.codigo, 8);
        if (e.estado === 'aprobada') { if (!c.lista) { c.lista = true; c.desde = 0; memoria.aSubir(); await guardar(); } est = 'corte'; } else pasar(e.estado === 'nadie' ? 'vencida' : e.estado);
      }
      if (est === 'bien' || est === 'corte') { await bajar(); await subir(); ultima = ahora(); tarda = 15; if (est !== 'bien') { pasar('bien'); mirarEquipos(); mirarTimbre(); } else memoria.estado('bien'); }
    } catch (e) { if (e.code === '28000') { est = 'espera'; otra = true; } else pasar(e.red ? 'corte' : 'error', e.message); tarda = Math.min(120, tarda * 1.6); }
    ocupada = false; if (otra) { otra = false; reloj = setTimeout(vuelta, 400); return; }
    if (!document.hidden && est !== 'revocada' && est !== 'vencida') reloj = setTimeout(vuelta, est === 'espera' ? 3000 : est !== 'bien' ? tarda * 1000 : cadaCuanto());
  }
  /* mientras esperás una respuesta mira seguido; con Dooku mirando tu partida, cada seis segundos; con un chat a la vista, cada quince; si no, una vez por minuto */
  const cadaCuanto = () => { const e = sinRespuesta()[0]?.[1], m = e ? minutos(e[1].f) : 99, v = document.body.dataset.vista; return m < 4 ? 3000 : m < 30 || v === 'mesa' && despierto() ? 6000 : ['chat', 'mesa', 'dojo', 'repeticion'].includes(v) ? 15000 : 60000; };
  async function mirarEquipos() { if (est !== 'bien') return; try { equipos = await con('equipos'); pintar('cxEquipos', 'cxGrok'); } catch { } }

  /* el timbre que despierta a tu Yoda: si está puesto, cuándo sonó y qué contestó Grok. Una base vieja solo dice si está */
  async function mirarTimbre(probar = false) {
    if (est !== 'bien') return timbre; const antes = JSON.stringify(timbre);
    try { timbre = await con('aviso', { probar }); } catch (e) { if (e.red || e.code === '28000') return timbre; try { timbre = { puesto: !!(await con('estado')).timbre }; } catch { } }
    if (JSON.stringify(timbre) !== antes) pintar('cxTimbre', 'chatAviso', 'chatEstado', 'hilo'); return timbre;
  }
  const hayTimbre = () => !!timbre?.puesto, timbreMal = () => !!timbre?.puesto && (timbre.codigo >= 300 || !!timbre.error && timbre.error !== 'tarda');

  /* este equipo pide entrar a una base */
  async function unir({ u, k, nombre }) {
    u = deBase(u); if (!u || !/^[\w.-]{20,400}$/.test(k || '')) throw Error('Ese enlace no trae la dirección completa de tu base.');
    const nueva = c?.u !== u || !c?.llave; c = nueva ? { u, k, llave: hex(crypto.getRandomValues(new Uint8Array(32))), nombre: texto(nombre, 60).trim() || esteEquipo(), desde: 0 } : { ...c, k }; await guardar();
    const r = await pedir('pedir', { huella: await huella(c.llave), nombre: c.nombre, rol: 'app' }); codigo = texto(r.codigo, 8);
    if (r.estado === 'revocada') { c.llave = ''; await guardar(); return unir({ u, k, nombre }); }
    pasar(r.estado === 'aprobada' ? 'espera' : r.estado); await vuelta(); return est;
  }
  async function soltar() { clearTimeout(reloj); c = null; equipos = timbre = null; await guardar(); pasar('sin'); }
  async function arrancar() {
    if (DONDE !== 'app') return; c = await memoria.ajuste.leer('conexion') || null; memoria.alGuardar = () => { if (!c?.llave) return; clearTimeout(alGuardar); alGuardar = setTimeout(vuelta, 800); };
    pasar(c?.llave ? 'corte' : 'sin'); if (c?.llave && !c.lista) est = 'espera'; vuelta();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { vuelta(); if (document.body.dataset.vista === 'conexion') mirarEquipos(); } }); addEventListener('online', vuelta); addEventListener('offline', () => { if (est === 'bien') pasar('corte'); });
    setInterval(() => { if (!document.hidden && document.body.dataset.vista === 'conexion') mirarEquipos(); }, 5000);
  }
  const esteEquipo = () => /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Celular' : 'Computadora';
  /* el enlace para sumar otro equipo lleva la dirección de la base, nunca una llave */
  const enlaceUnir = () => c ? `${CASA}#unirse/${btoa(JSON.stringify({ u: c.u, k: c.k })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}` : '';
  const leerUnir = t => { const m = String(t).trim().match(/(?:#unirse\/)?([\w-]{40,900})$/); try { const x = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))); return deBase(x.u) && x.k ? { u: deBase(x.u), k: String(x.k) } : null; } catch { return null; } };
  return {
    arrancar, vuelta, unir, soltar, con, mirarEquipos, mirarTimbre, hayTimbre, timbreMal, esteEquipo, enlaceUnir, leerUnir, deBase,
    get estado() { return est; }, get falla() { return falla; }, get codigo() { return codigo; }, get equipos() { return equipos; }, get timbre() { return timbre; }, get ultima() { return ultima; }, get datos() { return c; }, get lista() { return est === 'bien'; }
  };
})();
const CASA = DONDE === 'app' && /^https?:$/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, '') : 'https://facuysasa.github.io/holocron/';

/* ---------- KaraBuddy: tus partidas entran con un botón de la barra de favoritos ----------
   KaraBuddy no deja que otra página lea tu lista, así que el botón la lee ahí mismo, con tu sesión, y trae solo los códigos de las partidas. */
const BOTON_KARA = 'javascript:' + encodeURIComponent(`(async()=>{if(location.hostname!=='karabuddy.app'){location.href='https://karabuddy.app/replays?tab=mine';return}let s=[];try{const t=await(await fetch('/replays?tab=mine')).text();s=[...new Set([...t.matchAll(/slug\\\\?":\\\\?"(r_[a-z0-9]{4,12})/g)].map(m=>m[1]))]}catch(e){}if(!s.length){alert('No encontré partidas. Fijate que hayas iniciado sesión en KaraBuddy.');return}location.href='${CASA}#traer/'+s.slice(0,300).join('.')})()`);
const T = { l: [], i: 0, ok: [], mal: 0, ya: 0, yo: true, anda: false };
/* baja y lee las que falten, de a cuatro */
async function traerPartidas(slugs, yo) {
  const l = [...new Set(slugs)], faltan_ = l.filter(s => !objeto(doc('partida/' + s))); Object.assign(T, { l: faltan_, i: 0, ok: [], mal: 0, ya: l.length - faltan_.length, yo, anda: true }); pintar('traerEstado');
  const cola = [...faltan_], uno_ = async () => { for (let s; (s = cola.shift());) { try { const g = await Replay.traer(s); if (!carta(g.a.l) || !carta(g.b.l)) throw 0; poner('partida/' + s, paraGuardar(g, yo)); T.ok.push(s); } catch { T.mal++; } T.i++; pintar('traerEstado'); } };
  await Promise.all([1, 2, 3, 4].map(uno_)); T.anda = false; if (T.ok.length) { medirHoy(); poner('ajuste/karabuddy', { f: ahora(), nuevas: T.ok.length }); } pintar('traerEstado'); return T.ok;
}
const horaLocal = f => { const d = new Date(f); if (isNaN(d)) return ''; const m = -d.getTimezoneOffset(), a = Math.abs(m); return `${diaDe(d)}T${z2(d.getHours())}:${z2(d.getMinutes())}:${z2(d.getSeconds())}${m < 0 ? '-' : '+'}${z2(Math.floor(a / 60))}:${z2(a % 60)}`; };
/* la partida lista para guardar: sin el enlace ni el código, y con la hora de acá */
const paraGuardar = ({ id, u, f, h, ...x }, yo) => { const t = h ? horaLocal(h) : ''; return { f: t ? t.slice(0, 10) : f, ...(t ? { h: t } : {}), ...x, ...(yo ? { yo } : {}) }; };
B.traerEstado = () => {
  const n = T.l.length, g = T.ok.map(s => partida(s)).filter(x => x?.yo), gan = g.filter(x => x.gana === x.yo).length, por = new Map(); for (const x of g) { const id = quienEs(x[x.yo]); por.set(id.n, (por.get(id.n) || 0) + 1); }
  if (T.anda) return `<h2>Leyendo tus partidas</h2><p class="mnum"><b>${T.i}</b> de ${n}</p><i class="barra gruesa"><u style="width:${n ? cien(T.i / n) : 100}%"></u></i><p class="gris">Las leo mano por mano. No cierres esta página hasta que termine.</p>`;
  const d = misMazos().find(id => g.some(x => jugue(x, id)));
  return `<h2>${T.ok.length ? `${T.ok.length === 1 ? 'Entró una partida nueva' : `Entraron ${T.ok.length} partidas nuevas`}` : 'No había partidas nuevas'}</h2>${g.length ? `<p class="mnum">Ganaste <b>${gan}</b> de ${g.length}</p><p>${mayus(unirY([...por].sort((a, b) => b[1] - a[1]).map(([k, c]) => `${c} con ${esc(k)}`)))}.</p>` : ''}${T.ya ? `<p class="gris">${T.ya === 1 ? 'Otra ya estaba' : `Otras ${T.ya} ya estaban`} en el Holocrón.</p>` : ''}${T.mal ? `<p class="gris">${T.mal === 1 ? 'Una no se pudo leer' : `${T.mal} no se pudieron leer`}. Probá de nuevo en un rato.</p>` : ''}<div class="botones">${d ? irA('Ver qué muestran', 'mazo/' + d, 'lleno') : irA('Ver mis mazos', 'mazos', 'lleno')}${irA('Ir a Hoy', 'hoy')}</div>${T.ok.length ? `<ul class="resus">${T.ok.slice(0, 12).map(s => [s, partida(s)]).filter(([, x]) => x).map(([s, x]) => { const y = x.yo || 'a'; return `<li><b class="${x.gana === y ? 'mas' : x.gana ? 'men' : ''}">${x.gana === y ? 'Ganó' : x.gana ? 'Perdió' : 'Sin final'}</b><span>${esc(quienEs(x[y]).n)} contra ${esc(quienEs(x[otroLado(y)]).n)}<small>${corta(x.f)}, ${cant(x.r.length, 'mano', 'manos')}</small></span>${irA(ic('ojo') + 'Mano por mano', 'partida/' + s, 'mini fino')}</li>`; }).join('')}</ul>` : ''}`;
};
VISTAS.traer = ([l]) => { const s = String(l || '').split('.').map(Replay.slugDe).filter(Boolean); if (s.length) setTimeout(() => { history.replaceState(null, '', '#traer'); traerPartidas(s, 'a'); }, 0); return `<div class="miga"><a href="#conexion">${ic('volver')}Conexión</a></div><section class="panel b-azul" data-b="traerEstado">${s.length || T.anda || T.ok.length ? B.traerEstado() : vacio('Acá entran tus partidas de KaraBuddy. Usá el botón de tu barra de favoritos.', irA('Ver cómo se pone', 'conexion', 'lleno'))}</section>`; };

/* ---------- swudb: releer tus mazos ---------- */
/* lo lee la base, porque swudb no deja que otra página lo haga */
async function leerSwudb(id) { if (!Conexion.lista) throw Error('Para leer swudb hace falta estar conectado a tu base.'); const m = Swudb.pasar(await Conexion.con('swudb', { mazo: id })); if (!m || !carta(m.l)) throw Error('No pude leer ese mazo. Fijate que no esté en privado.'); return m; }
/* guarda la lista nueva y cuenta qué cambió */
function guardarLista(id, m) {
  const a = doc('mazo/' + id), igual = objeto(a) && a.m === m.m && a.s === m.s && a.b === m.b; poner('mazo/' + id, { ...(objeto(a) ? a : {}), b: m.b, m: m.m, s: m.s, v: m.v, f: m.f, hist: m.hist, leido: ahora() });
  if (igual || !objeto(a)) return igual ? 'Sin cambios desde la última lectura.' : `Lista cargada: ${cuantas(leerLista(m.m))} cartas y ${cuantas(leerLista(m.s))} en el side.`;
  const t = l => { const r = new Map(); for (const [n, c] of l) r.set(c, (r.get(c) || 0) + n); return r; }, x = t([...leerLista(a.m), ...leerLista(a.s)]), y = t([...leerLista(m.m), ...leerLista(m.s)]), e = [], s = [];
  for (const c of new Set([...x.keys(), ...y.keys()])) { const d = (y.get(c) || 0) - (x.get(c) || 0); if (d > 0) e.push(`${d} ${nombreCarta(c)}`); if (d < 0) s.push(`${-d} ${nombreCarta(c)}`); }
  return e.length || s.length ? `Versión ${m.v}. ${[e.length ? `Entra${e.length > 1 ? 'n' : ''} ${unirY(e)}` : '', s.length ? `sale${s.length > 1 ? 'n' : ''} ${unirY(s)}` : ''].filter(Boolean).join('; ')}.` : `Versión ${m.v}: cambiaste cartas entre el mazo y el side.`;
}
/* al abrir la app, relee los mazos que no se leyeron en las últimas doce horas */
async function releerSolo() { for (const id of misMazos()) { const m = mazo(id), s = Swudb.idDe(m.swudb), z = doc('mazo/' + id); if (!s || Date.now() - Date.parse(z?.leido || 0) < 432e5) continue; try { const t = guardarLista(id, await leerSwudb(s)); if (!/^Sin cambios/.test(t)) poner(`aprende/${hoy()}-${id}-v${doc('mazo/' + id).v}`, { f: hoy(), de: id, mazo: id, t: `Cambiaste la lista de ${m.n}. ${t}`, fuente: m.swudb }); } catch { return; } } }

/* ---------- la página ---------- */
const celu = () => /Android|iPhone|iPad/.test(navigator.userAgent);
B.cxEstado = () => {
  const c = Conexion.datos, e = Conexion.estado;
  if (DONDE !== 'app') return `<h2>La conexión vive en la app de tu GitHub</h2><p>Esta es la vista previa: guarda lo que hacés, pero no llega a tu base ni a tu Grok Bot. Cuando la app esté publicada, desde acá vas a sumar el celular con un código, conectar Grok Bot y traer tus partidas.</p>`;
  if (e === 'sin') return `<h2>Conectar mi memoria</h2><p>Con esto, lo que hacés acá aparece en tus otros equipos, y tu Grok Bot lee y escribe en el mismo lugar.</p><div class="tres"><div><h3>Ya la uso en otro equipo</h3><p>Abrí el Holocrón ahí, entrá a Conexión y tocá «Sumar otro equipo». Escaneá el código, o pegá el enlace acá.</p><form class="linea" data-f="unir"><input type="text" name="t" maxlength="1200" placeholder="Pegá el enlace" aria-label="Enlace del otro equipo" autocomplete="off"><button class="btn lleno">Seguir</button></form></div><div><h3>Tengo un paquete</h3><p>Es el archivo con tus mazos, tus partidas y las fotos. Se carga una sola vez.</p><label class="btn lleno arch">${ic('subir')}Cargar un paquete<input type="file" data-i="paquete" accept=".json,application/json"></label></div><div><h3>Empezar una base nueva</h3><p>Creá un proyecto gratis en Supabase, corré <a href="grok/base.sql" target="_blank" rel="noopener">este archivo</a> en su editor de SQL y pegá la dirección y la clave pública.</p><form class="dejar" data-f="base"><label>Dirección<input type="url" name="u" maxlength="200" placeholder="https://tu-proyecto.supabase.co"></label><label>Clave pública<input type="text" name="k" maxlength="400" placeholder="sb_publishable_" autocomplete="off"></label><button class="btn">Conectar</button></form></div></div>${U.cx ? `<p class="hecho mal">${esc(U.cx)}</p>` : ''}`;
  if (e === 'espera') return `<h2>Falta que me apruebes</h2><p>En el equipo que ya usás, abrí el Holocrón, entrá a Conexión y aprobá este código:</p><p class="codigo">${esc(Conexion.codigo || '······')}</p><p class="gris">Este equipo se llama ${esc(c?.nombre || '')}. El código vence a los 15 minutos. Apenas lo apruebes, tus datos aparecen solos.</p>${btn('Dejarlo para después', 'soltar', '', 'fino')}`;
  if (e === 'vencida' || e === 'revocada') return `<h2>${e === 'vencida' ? 'El código venció' : 'Este equipo ya no tiene permiso'}</h2><p>${e === 'vencida' ? 'Pasaron más de 15 minutos sin que nadie lo aprobara.' : 'Alguien lo sacó desde otro equipo. Lo que ya estaba guardado acá sigue acá.'}</p>${btn('Pedir entrar de nuevo', 'repedir', '', 'lleno')}`;
  const n = memoria.pendientes().length; return `<div class="p-cab"><h2>${e === 'bien' ? 'Todo conectado' : e === 'corte' ? 'Sin conexión por ahora' : 'Algo falló'}</h2>${btn(ic('leer') + 'Actualizar', 'sincronizar', '', 'mini')}</div><p>${e === 'bien' ? `Este equipo, <b>${esc(c.nombre)}</b>, está al día con tu base${Conexion.ultima ? `, ${cuando(Conexion.ultima)}` : ''}.` : e === 'corte' ? `Seguí usándolo tranquilo: ${n ? `${cant(n, 'cambio queda guardado', 'cambios quedan guardados')} acá y sale${n > 1 ? 'n' : ''}` : 'lo que hagas queda acá y sale'} solo cuando vuelva internet.` : esc(Conexion.falla)}</p>`;
};
B.cxEquipos = () => {
  if (DONDE !== 'app' || !Conexion.datos?.lista) return ''; const l = Conexion.equipos, piden_ = lista_(l).filter(x => !x.aprobada), son = lista_(l).filter(x => x.aprobada), en = Conexion.enlaceUnir();
  return `<div class="p-cab"><h2>Tus equipos</h2>${btn(ic('celu') + (U.qr ? 'Ocultar' : 'Sumar otro equipo'), 'verQR', '', U.qr ? 'mini' : 'mini lleno')}</div>${piden_.map(x => `<div class="pedido entra"><div><b>${x.rol === 'bot' ? 'Grok Bot quiere entrar' : 'Un equipo quiere entrar'}: ${esc(texto(x.nombre, 60))}</b><p class="codigo chico">${esc(texto(x.codigo, 8))}</p><p class="n-p">Aprobalo solo si ese mismo código aparece en ${x.rol === 'bot' ? 'tu chat de Grok' : 'el equipo que estás sumando'}.</p><div class="botones">${btn('Aprobar', 'aprobar', `data-id="${esc(x.codigo)}" data-v="1"`, 'lleno mini')}${btn('No soy yo', 'aprobar', `data-id="${esc(x.codigo)}" data-v="0"`, 'mini')}</div></div></div>`).join('')}
  ${U.qr && en ? `<div class="qr"><div>${qrSVG(en)}</div><div><ol><li>Con la cámara del celular, escaneá este dibujo.</li><li>En Android, tocá el menú del navegador y «Instalar app». En iPhone, tocá Compartir y «Agregar a inicio», y abrilo desde ese ícono.</li><li>Pedí entrar. Te muestra un código de seis letras, y acá aparece el botón para aprobarlo.</li></ol><p class="gris">El dibujo solo lleva la dirección de tu base. Sin tu aprobación, no abre nada.</p>${btn(ic('copia') + 'Copiar el enlace', 'copiarUnir', '', 'mini')}</div></div>` : ''}${U.cx ? `<p class="hecho">${esc(U.cx)}</p>` : ''}
  ${l ? `<ul class="resus eq">${son.map(x => `<li><b>${ic(x.rol === 'bot' ? 'chat' : 'celu')}</b><span>${esc(texto(x.nombre, 60))}${x.este ? ' (este)' : ''}<small>${x.vista ? `Se conectó ${cuando(x.vista)}` : 'Todavía no se conectó'}</small></span>${x.este ? '' : btn(U.sacar === String(x.id) ? 'Sí, sacarlo' : 'Sacar', 'sacarEquipo', `data-id="${+x.id}"`, U.sacar === String(x.id) ? 'mini mal' : 'mini fino')}</li>`).join('')}</ul>` : '<p class="gris">Buscando tus equipos.</p>'}`;
};
/* el mensaje para tu Grok Bot. El de tu paquete reordena el equipo que ya tenés sin perder lo que sabe; el general arma todo de cero */
async function traerGuia() { if (U.guia || DONDE !== 'app') return; try { const r = await fetch('grok/PROMPT.md'); U.guia = r.ok ? await r.text() : ''; } catch { U.guia = ''; } pintar('cxGrok'); }
const miGuia = () => { const g = doc('guia/grok'); return objeto(g) ? texto(g.x, 40000) : ''; };
const mensajeGrok = cero => { const c = Conexion.datos, t = !cero && miGuia() || U.guia || ''; return t && c ? Object.entries({ SITIO: CASA, BASE: c.u, CLAVE: c.k, ZONA: Intl.DateTimeFormat().resolvedOptions().timeZone }).reduce((x, [k, v]) => x.replaceAll(`{{${k}}}`, v), t).trim() : ''; };
const REGLA_GROK = 'node /workspace/holocron/holocron.mjs', PEDIDO_TIMBRE = `Primero corré \`${REGLA_GROK} actualizar\`, porque la herramienta tiene órdenes nuevas, y releé el contrato. Después creá una rutina tuya con webhook que se llame «Mensajes del Holocrón». Cada vez que se dispare, corré \`${REGLA_GROK} charla\` y hacé lo que te pida, empezando por contestarme ahí, en el Holocrón. No arranques una vuelta entera. Avisame cuando la rutina esté creada.`;
/* los tres pasos para que Yoda se entere en el momento. Se ven en el chat y en Conexión */
const pasosTimbre = () => `<ol class="pasos"><li><b>Copiá este pedido y pegalo en tu chat con Yoda, en Grok.</b><textarea class="largo" rows="8" readonly aria-label="El pedido para Yoda">${esc(PEDIDO_TIMBRE)}</textarea>${btn(ic('copia') + 'Copiar el pedido', 'copiarTimbre', '', 'mini lleno')}</li><li><b>Cuando te avise que la rutina está creada, abrila.</b> En la computadora, tocá el nombre de Yoda arriba del chat, entrá a Details y, en Routines, tocá «Mensajes del Holocrón». En el celular está en el perfil de Yoda.</li><li><b>Buscá la parte Webhook y copiá de ahí las dos cosas.</b> Cada una tiene su botón para copiar.<form class="dejar" data-f="timbre"><label>Dirección (dice «POST to», o «URL» en el celular)<input type="text" name="u" maxlength="500" placeholder="https://" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Clave<input type="password" name="k" maxlength="600" autocomplete="off"></label><p class="hecho" data-r hidden></p><div class="botones"><button class="btn lleno">Guardar y probar</button></div></form></li></ol>`;
B.cxTimbre = () => {
  if (DONDE !== 'app' || !Conexion.datos?.lista) return ''; const t = Conexion.timbre; if (!t) return '';
  if (!t.puesto) return `<div class="aviso ancho"><p><b>Yoda todavía lee tus mensajes en su próxima vuelta</b><small>Con tres pasos, una sola vez, te contesta en el momento.</small></p>${btn('Activarlo', 'timbre', '', 'lleno mini')}</div>`;
  return `<div class="aviso ancho ${Conexion.timbreMal() ? 'mal' : 'bien'}"><p><b>${Conexion.timbreMal() ? 'Grok no está aceptando el aviso' : 'Yoda se entera apenas le escribís'}</b><small>${Conexion.timbreMal() ? esc(porQueNo(t)) : t.ultimo ? `Último aviso, ${cuando(t.ultimo)}${desperto(t) || (t.codigo ? ': Grok lo recibió bien' : '')}.` : 'Todavía no hubo ningún aviso.'}</small></p>${Conexion.timbreMal() ? '' : btn('Probarlo', 'probarTimbre', '', 'mini')}${btn('Cambiarlo', 'timbre', '', Conexion.timbreMal() ? 'mini lleno' : 'mini fino')}</div>`;
};
/* si después del aviso tu bot dio señales, cuánto tardó */
const desperto = t => { const b = botListo(), s = b ? Math.round((fecha(b.f) - fecha(t.ultimo)) / 1000) : -1; return s >= 0 && s < 900 ? `, y Yoda se despertó ${s < 90 ? cant(Math.max(1, s), 'segundo', 'segundos') : `${Math.round(s / 60)} minutos`} después` : ''; };
const porQueNo = t => t.codigo === 401 || t.codigo === 403 ? 'Contestó que la clave no es de esa rutina. Copiala de nuevo.' : t.codigo === 404 ? 'Contestó que esa dirección no existe. Copiala de nuevo.' : t.codigo === 429 ? 'Contestó que hubo demasiados avisos en la última hora. Se arregla solo.' : t.codigo ? `Contestó ${t.codigo}. Fijate que la rutina no esté en pausa.` : 'No pude llegar a esa dirección. Copiala de nuevo.';
B.cxGrok = () => {
  const b = botListo(), bot = lista_(Conexion.equipos).find(x => x.rol === 'bot' && x.aprobada), listo = DONDE === 'app' && Conexion.datos?.lista, mio = miGuia(), t = listo ? mensajeGrok() : '';
  const pasos = `<ol class="pasos"><li><b>Dejá que use la herramienta sin preguntarte cada vez.</b> En Grok, entrá a Settings, General, Auto-review, y agregá una regla «Allow automatically» para <code>${REGLA_GROK}</code></li><li><b>Copiá este mensaje y pegalo en el chat con tu Yoda.</b> ${mio ? 'Reordena los equipos como los definiste y no borra nada de lo que ya saben.' : 'Arma los equipos y las rutinas.'}<div class="botones">${btn(ic('copia') + 'Copiar el mensaje', 'copiarGrok', '', 'lleno mini')}${mio && U.guia ? btn('Copiar la versión para empezar de cero', 'copiarGrok', 'data-v="cero"', 'mini fino') : ''}</div></li><li><b>Aprobá su código acá arriba,</b> cuando te lo muestre.</li><li><b>Cambiales el nombre a los Bots que te diga.</b> Grok solo deja que lo hagas vos: clic derecho en el Bot, «Rename Bot».</li></ol>${plegable('Leer el mensaje antes de pegarlo', `<textarea class="largo" rows="14" readonly>${esc(t)}</textarea>`)}`;
  return `<div class="p-cab"><h2>Grok Bot</h2>${b ? `<span class="gris">última conexión, ${cuando(b.f)}</span>` : ''}</div><p>${b || bot ? 'Está conectado. Lee tus mensajes, tus partidas y tu material de esta memoria, y deja acá lo que descubre.' : 'Tu equipo sigue trabajando en Grok Bot. Al conectarlo, copia acá todo lo que ya aprendió, y después lee y escribe en esta misma memoria.'}</p>${!listo ? '' : `${!t ? '<p class="gris">Abrí esta página con internet para ver el mensaje.</p>' : b || bot ? plegable('Volver a ver cómo se conecta', pasos) : pasos}${b || bot ? `<div data-b="cxTimbre">${B.cxTimbre()}</div>` : ''}`}${U.grok ? `<p class="hecho">${esc(U.grok)}</p>` : ''}`;
};
B.cxKara = () => { const k = doc('ajuste/karabuddy'), n = partidas().filter(g => g.yo).length; return `<div class="p-cab"><h2>Tus partidas de KaraBuddy</h2>${n ? `<span class="gris">${cant(n, 'partida tuya', 'partidas tuyas')}</span>` : ''}</div>${celu() ? `<p>Las nuevas entran todas juntas desde la computadora, con un botón que está en esta misma página abierta ahí. Tu Grok Bot las lee de acá, así que no necesita entrar a KaraBuddy.</p><p>Desde el celular entran de a una. ${/iPhone|iPad/.test(navigator.userAgent) ? 'Copiá el enlace de la partida en KaraBuddy y pegalo acá.' : 'Abrí la partida en KaraBuddy, tocá Compartir y elegí Holocrón. También podés pegar su enlace acá.'}</p>` : `<p>Un solo botón en tu barra de favoritos trae todas las nuevas de una vez. Tu Grok Bot las lee de acá, así que no necesita entrar a KaraBuddy.</p><ol><li>Mostrá la barra de favoritos de Chrome con Ctrl, Mayús y B.</li><li>Arrastrá este botón hasta la barra: <a class="btn lleno mini" data-a="boton" href="${esc(BOTON_KARA)}" draggable="true">Mandar al Holocrón</a></li><li>Después de jugar, abrí <a href="https://karabuddy.app/replays?tab=mine" target="_blank" rel="noopener noreferrer">tus partidas en KaraBuddy</a> y tocalo.</li></ol>`}${objeto(k) ? `<p class="gris">La última vez, ${cuando(k.f)}, entraron ${+k.nuevas}.</p>` : ''}<div class="botones">${btn('Pegar un enlace suelto', 'traer', '', 'mini')}</div>`; };
B.cxSwudb = () => { const l = misMazos(); return `<div class="p-cab"><h2>swudb</h2>${l.length ? btn(ic('leer') + 'Volver a leer mis mazos', 'releer', '', 'mini lleno') : ''}</div>${U.releido ? `<p class="hecho">${esc(U.releido)}</p>` : ''}${l.length ? `<ul class="resus">${l.map(id => { const m = mazo(id), z = doc('mazo/' + id); return `<li><b>${cara(id, 'xs')}</b><span>${esc(m.n)}<small>${m.swudb ? `Versión ${m.v || 1}, leída ${z?.leido ? cuando(z.leido) : 'del paquete'}` : 'Sin enlace de swudb'}</small></span>${m.swudb ? enlace(m.swudb, 'Abrir') : btn('Vincular', 'vincular', `data-id="${id}"`, 'mini')}</li>`; }).join('')}</ul>` : '<p class="gris">Todavía no agregaste mazos.</p>'}<p class="gris">Se releen solos al abrir la app, y cada cambio queda en el historial. Tu colección se actualiza en <a href="#cartas">Cartas</a>, con el archivo que exporta swudb.</p>`; };
VISTAS.conexion = () => `<div class="miga"><a href="#hoy">${ic('volver')}Hoy</a></div><section class="panel b-oro" data-b="cxEstado">${B.cxEstado()}</section>${DONDE === 'app' ? `<section class="panel b-azul" data-b="cxEquipos">${B.cxEquipos()}</section>` : ''}${Conexion.estado === 'espera' ? '' : `${pliego('cxGrok', 'rojo', 'Grok Bot', '', !botListo())}${pliego('cxKara', 'azul', 'Tus partidas de KaraBuddy')}${pliego('cxSwudb', 'verde', 'Tus mazos de swudb')}`}`;
RESUMEN.cxGrok = () => { const b = botListo(); return !b ? 'Todavía no está conectado' : Conexion.timbreMal() ? 'Está conectado, pero Grok no está aceptando el aviso' : `Conectado. Última conexión, ${cuando(b.f)}`; };
RESUMEN.cxKara = () => { const n = partidas().filter(g => g.yo).length; return n ? `${cant(n, 'partida tuya', 'partidas tuyas')}. Acá está el botón que trae las nuevas` : 'El botón que las trae todas de una vez'; };
RESUMEN.cxSwudb = () => { const l = misMazos(); return l.length ? unirY(l.map(id => esc(mazo(id).n))) : 'Todavía no agregaste mazos'; };
LUEGO.conexion = () => { Conexion.mirarEquipos(); Conexion.mirarTimbre(); traerGuia(); };
VISTAS.unirse = ([t]) => { const x = Conexion.leerUnir(t || ''), ios = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone; if (!x) return VISTAS.conexion(); U.unir = x; return `<section class="panel b-oro bienv"><h1>Sumar este equipo</h1><p>Vas a ver acá los mismos mazos, partidas y mensajes que en tu otro equipo.</p>${ios ? `<div class="aviso ancho"><p><b>En iPhone, primero agregalo a la pantalla de inicio</b><small>Copiá el enlace, tocá Compartir y «Agregar a inicio». Abrí el Holocrón desde ese ícono, entrá a Conexión y pegalo ahí.</small></p>${btn(ic('copia') + 'Copiar el enlace', 'copiarUnir', '', 'mini lleno')}</div>` : ''}<form class="linea" data-f="pedirEntrar"><input type="text" name="n" maxlength="60" value="${Conexion.esteEquipo()}" aria-label="Nombre de este equipo"><button class="btn lleno">Pedir entrar</button></form>${U.cx ? `<p class="hecho mal">${esc(U.cx)}</p>` : ''}</section>`; };
/* el dibujo para la cámara */
const qrSVG = t => { const q = qrcode(0, 'M'); q.addData(t); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`; return `<svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="Código para el celular"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${d}"/></svg>`; };
alTema('sistema', 'cxGrok'); alTema('partida ajuste', 'cxKara'); alTema('mio mazo', 'cxSwudb');
