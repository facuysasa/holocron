/* Vueltas: cuándo trabajó el equipo, a qué le dio prioridad y por qué, y qué le toca a la próxima. */

/* ---------- a qué hora trabajan ---------- */
/* las rutinas de tu Grok Bot, tal como se le piden. Si alguna cambia de hora, él lo anota en «sistema/ritmo» */
const RITMO = [{ n: 'Mapa del día', h: '07:00' }, { n: 'Vuelta', h: '09:00', hasta: '23:00', cada: 120 }, { n: 'Dooku, el Dojo', h: '18:00' }, { n: 'Reporte de Yoda', h: '19:00' }, { n: 'Revisión de equipos', h: '10:00', dias: [0] }];
const enMinutos = h => { const m = /^(\d{1,2}):(\d{2})$/.exec(texto(h, 5)); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
const ritmo = () => { const l = lista_(doc('sistema/ritmo')?.l).filter(r => objeto(r) && texto(r.n) && enMinutos(r.h) != null); return l.length ? l : RITMO; };
/* lo que toca ese día, en orden. Dos rutinas a la misma hora salen juntas */
function agenda(dia) {
  const H = new Map(), d = fecha(dia);
  for (const r of ritmo()) { if (lista_(r.dias).length && !r.dias.includes(d.getDay())) continue; const paso = nro(r.cada) >= 15 ? nro(r.cada) : 1440, fin = paso < 1440 ? enMinutos(r.hasta) ?? 1439 : 1439; for (let m = enMinutos(r.h); m <= fin; m += paso) H.set(m, [...(H.get(m) || []), texto(r.n, 40)]); }
  return [...H].sort((a, b) => a[0] - b[0]).map(([m, n]) => ({ n, f: +new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m) }));
}
const proximas = (n = 1) => { const l = []; for (let i = 0; i < 8 && l.length < n; i++) l.push(...agenda(sumarDias(hoy(), i)).filter(x => x.f > Date.now())); return l.slice(0, n); };
/* hoy ya se usó todo el crédito: la próxima que trabaje de verdad es la primera de mañana */
const sinCupoHoy = () => { const c = doc('sistema/estado')?.cupo; return objeto(c) && c.dia === hoy() && nro(c.hoy) >= 95; };

/* ---------- qué dejó cada uno ---------- */
const DEJA = { visto: ['cosa mirada', 'cosas miradas'], aprende: ['aprendizaje', 'aprendizajes'], cruce: ['plan corregido', 'planes corregidos'], combo: ['combo', 'combos'], informe: ['informe', 'informes'], gusto: ['gusto tuyo', 'gustos tuyos'], consejo: ['consejo para vos', 'consejos para vos'], pregunta: ['pregunta para vos', 'preguntas para vos'], propuesta: ['cambio propuesto', 'cambios propuestos'], batalla: ['batalla propuesta', 'batallas propuestas'], conclusion: ['conclusión del Dojo', 'conclusiones del Dojo'], hoja: ['hoja de juego corregida', 'hojas de juego corregidas'], dialogo: ['charla entre agentes', 'charlas entre agentes'], leccion: ['jugada corregida', 'jugadas corregidas'], dooku: ['autocrítica de Dooku', 'autocríticas de Dooku'] };
let _trabajos = null, _vueltas = null; memoria.alTocar(t => { if (DEJA[t] || /^(vuelta|mio|mazo|rival|agente|mensaje|juego)$/.test(t)) _trabajos = _vueltas = null; });
/* los dos mazos de una batalla o de una partida del Dojo */
const deQuienes = id => { const b = doc('batalla/' + id), g = doc('juego/' + id); return objeto(b) ? [b.a, b.b] : [g?.datos?.a?.id, g?.datos?.b?.id]; };
/* de qué mazos trata */
const trata = (t, id, v) => [...new Set((t === 'visto' ? lista_(v.para) : t === 'cruce' || t === 'dialogo' ? id.split('/') : t === 'hoja' ? [id] : t === 'batalla' ? [v.a, v.b] : t === 'conclusion' ? deQuienes(id) : [v.mazo, v.rival]).map(x => texto(x, 20)).filter(x => x && mazo(x)))];
/* quién lo dejó. Un consejo es siempre de Yoda, y ahí «por» es en qué se basa */
const autor = (t, v) => { const a = t === 'consejo' ? 'yoda' : texto(v.de || v.por, 20); return a !== 'vos' && (AGENTES[a] || mazo(a) || objeto(doc('agente/' + a))) ? a : ''; };
/* todo lo que tiene autor y fecha. De acá salen las vueltas (con lo que además tiene hora) y la última vez que trabajó cada uno */
const trabajos = () => _trabajos ||= Object.keys(DEJA).flatMap(t => docs(t).filter(([, v]) => objeto(v) && esDia(v.f) && autor(t, v)).map(([id, v]) => ({ t, id, v, de: autor(t, v), f: +fecha(v.f), conHora: v.f.length > 10, sobre: trata(t, id, v) }))).filter(x => x.f > 0 && x.f < Date.now() + 6e5).sort((a, b) => a.f - b.f);
const resumen = l => { const r = { por: {}, sobre: {} }, mas = (o, k) => o[k] = (o[k] || 0) + 1; for (const e of l) { mas(r, e.t); if (e.t === 'visto' && !e.v.nada) mas(r, 'sirvio'); mas(r.por, e.de); e.sobre.forEach(m => mas(r.sobre, m)); } return r; };

/* ---------- las vueltas ---------- */
/* las que tu Grok anotó con su plan. Las de antes se arman solas: lo que se guardó sin una pausa de cuarenta minutos es una vuelta */
const PAUSA = 40 * 6e4, MARGEN = 10 * 6e4;
function vueltas() {
  if (_vueltas) return _vueltas; const A = [], S = [];
  docs('vuelta').filter(([, v]) => objeto(v) && String(v.ini || '').length > 10).map(([id, v]) => ({ id, v, ini: +fecha(v.ini), fin: v.fin ? +fecha(v.fin) : 0, l: [] })).sort((a, b) => a.ini - b.ini).forEach(x => { const u = A.at(-1); if (u && !u.fin && x.ini - u.ini < MARGEN) { if (!lista_(u.v.plan).length) u.v = { ...x.v, ini: u.v.ini }; u.fin = x.fin; } else A.push(x); });
  const tope = A.map((x, i) => Math.min(x.fin ? x.fin + 5 * 6e4 : x.ini + 4 * 36e5, (A[i + 1]?.ini ?? Infinity) - 1));
  for (const e of trabajos()) { if (!e.conHora) continue; const i = A.findIndex((x, i) => e.f >= x.ini - MARGEN && e.f <= tope[i]), u = S.at(-1); if (i >= 0) A[i].l.push(e); else if (u && e.f - u.l.at(-1).f <= PAUSA) u.l.push(e); else S.push({ id: 's' + e.f, v: {}, ini: e.f, fin: 0, l: [e] }); }
  return _vueltas = [...A.filter(x => x.l.length || x.fin), ...S.filter(x => x.l.length > 2)].map(x => ({ ...x, cerrada: !!x.fin, ultimo: Math.max(x.l.at(-1)?.f || 0, x.ini), hizo: hizoDe(x) })).map(x => ({ ...x, fin: x.fin || x.ultimo })).map(x => ({ ...x, charla: porCharla(x) })).sort((a, b) => b.ini - a.ini);
}
/* vale la cuenta que quedó al cerrarla, salvo que después hayan llegado más cosas de esa misma vuelta */
const cuantasCosas = r => Object.keys(DEJA).reduce((s, t) => s + nro(r[t]), 0);
function hizoDe(x) { const a = resumen(x.l), b = x.v.hizo; return objeto(b) && cuantasCosas(b) >= cuantasCosas(a) ? { ...b, por: objeto(b.por) ? b.por : {}, sobre: objeto(b.sobre) ? b.sobre : {} } : a; }
/* lo que Yoda, Grogu o Dooku guardan mientras hablan con vos no es una vuelta: nadie más trabajó y vos habías escrito recién */
const porCharla = x => !x.v.ini && Object.keys(x.hizo.por).every(i => ['yoda', 'grogu', 'dooku'].includes(i)) && mensajes().some(([, m]) => m.de === 'vos' && +fecha(m.f) > x.ini - 15 * 6e4 && +fecha(m.f) < x.fin + 6e4);
const ultimaVuelta = () => vueltas().find(x => !x.charla);
/* sigue trabajando: todavía no la cerró y dejó algo hace poco */
const enMarcha = x => !x.cerrada && Date.now() - x.ultimo < (x.v.ini ? 60 : 12) * 6e4;

/* ---------- qué va primero ---------- */
/* tus partidas que nadie estudió. Arriba, las que más enseñan: las que perdiste, contra los más jugados y las más nuevas */
function sinEstudiar() {
  const ya = new Set([...Object.keys(DEJA), 'estudio', 'atendido', 'nuevo'].flatMap(t => docs(t)).flatMap(([, v]) => lista_(v?.cierra))), vale = g => (meta().uso[quienEs(g[otroLado(g.yo)]).id] || .5) * (g.gana === g.yo ? 1 : 1.6) * .5 ** (diasDesde(g.f) / 30);
  return partidas().filter(g => g.yo && !ya.has('partida/' + g.id) && !objeto(doc('visto/' + g.id))).sort((a, b) => vale(b) - vale(a));
}
/* lo que conviene en la próxima vuelta, en orden y con su motivo. Tu Grok lee esta misma cuenta al empezar, y si la cambia tiene que contar por qué */
function planear(k = modo()) {
  const P = [], n = id => mazo(id).n, va = (de, a, t, por, u = '', pide = 0) => P.push({ de, a, t, por, u, pide }), libre = id => !['listo', 'nada'].includes(atencion(id).estado);
  const [c, e] = sinRespuesta()[0] || [], d = pedidos().filter(([id]) => libre(id)), s = sinEstudiar(), per = s.filter(g => g.gana !== g.yo).length;
  if (e) va(c ? 'dooku' : 'yoda', '', 'Contestarte', `Le escribiste ${cuando(e[1].f)}.`, c === 'dojo' ? 'dojo' : c && juego(...partirMesa(c)) ? `repeticion/${partirMesa(c).filter(Boolean).join('/')}` : c ? 'dojo' : 'chat', 1);
  if (d.length) va('r2d2', '', 'Lo que dejaste vos', `${cant(d.length, 'cosa', 'cosas')} que todavía nadie estudió.`, 'hyperspace/dejar', 1);
  docs('pedido').filter(([id, p]) => objeto(p) && p.tipo === 'cruce' && mazo(p.mazo) && mazo(p.rival) && libre(id)).slice(0, 2).forEach(([, p]) => va('windu', p.mazo, `${n(p.mazo)} contra ${n(p.rival)}`, 'Pediste que estudien este cruce.', `cruce/${p.mazo}/${p.rival}`, 1));
  /* el Dojo: lo que autorizaste, lo que ya se jugó y falta estudiar, y tus partidas. Una herramienta del bot anterior a la versión 5 no conoce estas piezas */
  if (typeof batallas === 'function') {
    const N = x => `${n(x.a)} contra ${n(x.b)}`, l = batallas(), en = (...e) => l.filter(([id]) => e.includes(enQueVa(id))), sv = dojoSinVer();
    en('espera', 'corte').slice(0, 2).forEach(([id, x]) => va('windu', x.a, `Batalla: ${N(x)}`, enQueVa(id) === 'espera' ? 'La autorizaste y todavía no se jugó.' : 'Quedó a medias y hay que terminarla.', 'dojo/agentes', 1));
    en('piensa').slice(0, 2).forEach(([id, x]) => va('windu', x.a, `Conclusiones: ${N(x)}`, 'La batalla ya se jugó y falta que los dos agentes la estudien.', `batalla/${id}`, 1));
    if (sv.length) { const g = sv[0][1], r = g.datos[otroLado(g.yo)].id; va('thrawn', mazo(r) ? r : '', 'Tus partidas del Dojo', `${cant(sv.length, 'partida', 'partidas')} sin estudiar. ${mazo(r) ? `${n(r)} tiene que aprender de la última.` : ''}`.trim(), `repeticion/${sv[0][0]}`, 1); }
  }
  if (s.length) va('bb8', '', 'Tus partidas', `${cant(s.length, 'partida tuya', 'partidas tuyas')} sin estudiar${per ? `, ${per} ${per === 1 ? 'perdida' : 'perdidas'}. Empieza por las que perdiste contra los más jugados` : ''}.`, '', 1);
  const cruce = (id, c) => va('windu', id, `${n(id)} contra ${n(c.j)}`, `Gana ${cien(c.p)} de cada 100 y es ${num(c.w * 100)} de cada 100 rivales. Si llega a 50, su chance en un torneo sube ${num(ganancia(c) * 100)}.`, `cruce/${id}/${c.j}`);
  /* Windu: primero conocer los que menos se conocen; los que ya se conocen, el cruce que más puede subir */
  const windu = max => misMazos().map(id => [id, bueno(id), conoce(id)]).filter(x => x[1] && x[2]).sort((a, b) => a[2].nota - b[2].nota).slice(0, max).forEach(([id, b, c]) => { const x = dondeTrabajar(id)[0], y = leFalta(id, 1, ['terceros', 'charlas', 'duelos'])[0]; if (c.nota >= 5 && x) return cruce(id, x); va('windu', id, `Conocer a ${n(id)}`, `${b.evidencia === 'nada' ? 'Todavía no se sabe qué tan bueno es.' : `Su pronóstico puede errar por ${puntosDe(c)}: lo conocemos ${diez(c.nota)} de 10.`}${y ? ` Lo que puede estudiar su agente: ${minus(y.t)}.` : ''}`, `mazo/${id}`); });
  const thrawn = (max, l = RIVALES().sort((a, b) => prioridad(b) - prioridad(a))) => l.slice(0, max).forEach(id => { const y = leFalta(id, 1, ['terceros', 'charlas', 'duelos'])[0]; va('thrawn', id, `Espiar a ${n(id)}`, `Es ${num(meta().uso[id] || 0)} de cada 100 rivales.${y ? ` Lo que puede estudiar su espía: ${minus(y.t)}.` : ''}`, `rival/${id}`); });
  const quigon = max => paraVos().filter(x => !decision('nuevo-' + x.id).v).slice(0, max).forEach(x => va('quigon', x.id, `Traerte ${n(x.id)}`, `Gana ${cien(x.b.ev)} de cada 100 y te gustaría ${Math.round(x.g.v)} de 100.`, 'nuevos'));
  const conocerteMas = () => { const g = conocerte(), f = preguntasPorDia() - docs('pregunta').filter(([, p]) => objeto(p) && elDia(p.f) === hoy()).length; if (g.nota < 7 && f > 0) va('grogu', '', 'Conocerte mejor', `Qui-Gon te conoce ${num(g.nota)} de 10. Hoy te puede hacer ${cant(f, 'pregunta más', 'preguntas más')}.`, 'gustos'); };
  if (k === 'recruiting') { quigon(3); conocerteMas(); thrawn(2); windu(1); }
  else if (k === 'competencia' && principal()) { const p = principal(), l = dondeTrabajar(p); l.slice(0, 3).forEach(c => cruce(p, c)); if (!l.length) windu(1); thrawn(2, l.length ? l.map(c => c.j) : undefined); quigon(1); conocerteMas(); }
  else { windu(3); thrawn(3); quigon(1); conocerteMas(); }
  const v = texto(doc('meta/actual')?.hasta, 10); if (diasDesde(v) > 2) va('k2so', '', 'Actualizar el meta', v ? `Los números llegan hasta el ${corta(v)}.` : 'Los números son los de fábrica.', 'rivales');
  const q = enCola().length; if (q) va('r2d2', '', 'Lo que nadie pidió', `Hay ${cant(q, 'cosa', 'cosas')} en la cola. Una parte del crédito va siempre para eso.`, 'hyperspace');
  return P;
}
const losPrimeros = () => [...new Set(planear().map(p => p.a || p.de))].slice(0, 8);
/* cuántas cosas de esa vuelta tocaron lo que pedía el plan */
const hechoDe = (x, p) => Math.max(nro(x.hizo.por[p.a || p.de]), p.a ? nro(x.hizo.sobre[p.a]) : 0);

/* ---------- en la pantalla ---------- */
const haceRato = f => { const m = Math.max(0, Math.round((Date.now() - f) / 6e4)); return m < 2 ? 'recién' : m < 60 ? `hace ${m} minutos` : m < 1440 ? `hace ${cant(Math.round(m / 60), 'hora', 'horas')}` : `hace ${cant(Math.round(m / 1440), 'día', 'días')}`; };
const enCuanto = f => { const m = Math.max(0, Math.ceil((f - Date.now()) / 6e4)), h = Math.floor(m / 60), r = m % 60; return m < 60 ? `en ${cant(m, 'minuto', 'minutos')}` : `en ${cant(h, 'hora', 'horas')}${r && h < 6 ? ` y ${cant(r, 'minuto', 'minutos')}` : ''}`; };
const dura = ms => { const m = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(m / 60); return h ? `${cant(h, 'hora', 'horas')}${m % 60 ? ` y ${m % 60} minutos` : ''}` : cant(m, 'minuto', 'minutos'); };
const isoDe = f => new Date(f).toISOString(), diaV = f => { const d = elDia(isoDe(f)), n = diasDesde(d); return d === sumarDias(hoy(), 1) ? 'Mañana' : d > hoy() ? mayus(larga(d)) : n === 0 ? 'Hoy' : n === 1 ? 'Ayer' : mayus(larga(d)); };
const vueltaElegida = () => vueltas().find(x => x.id === U.vuelta) || ultimaVuelta() || vueltas()[0];
/* cómo se nombra cada cosa que quedó guardada, y a dónde lleva */
const nombreT = e => e.t === 'leccion' ? `${mazo(e.v.mazo)?.n || e.v.mazo}, mano ${nro(e.v.m, 1)}: ${recorta(texto(e.v.por), 220)}` : e.t === 'dialogo' ? `${unirY(e.sobre.map(i => mazo(i).n))}: ${recorta(texto(e.v.t), 220)}` : e.t === 'dooku' ? recorta(texto(e.v.resumen), 260) : e.t === 'hoja' ? `Cómo juega ${mazo(e.id)?.n || e.id}: ${recorta(texto(e.v.cambio), 220)}` : e.t === 'conclusion' ? recorta(texto(e.v.resumen), 260) : e.t === 'cruce' ? `Plan de ${unirY(e.sobre.map(i => mazo(i).n)).replace(' y ', ' contra ')}` : recorta(e.v.t || e.v.n || e.v.nota || e.id, 260);
const vaA = e => e.t === 'leccion' ? `repeticion/${partirMesa(e.v.juego).filter(Boolean).join('/')}` : e.t === 'dialogo' ? 'cruce/' + e.id.split('/').slice(0, 2).join('/') : e.t === 'dooku' ? 'dojo/dooku' : e.t === 'cruce' ? 'cruce/' + e.id : e.t === 'combo' ? 'combo/' + e.id : e.t === 'gusto' ? 'gustos' : e.t === 'hoja' ? 'hoja/' + e.id : e.t === 'batalla' ? 'dojo/agentes' : e.t === 'conclusion' ? (doc('batalla/' + e.id) ? 'batalla/' : 'repeticion/') + e.id : '';
const filaT = e => { const u = segura(e.v.u), a = vaA(e), t = esc(nombreT(e)); return `<li>${cara(e.de, 'xs')}<div><p>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t}</a>` : a ? `<a href="#${esc(a)}">${t}</a>` : t}</p><small>${nombreDe(e.de)}, ${e.conHora ? hora(e.v.f) : corta(e.v.f)}. ${mayus(DEJA[e.t][0])}${e.t === 'visto' && e.v.nada ? ', no aportó nada nuevo' : ''}</small></div></li>`; };
const filaPlan = (p, marca = '') => { const t = esc(texto(p.t, 120)), u = /^[a-z]+(\/[\w-]+)*$/.test(p.u || '') ? p.u : p.a && mazo(p.a) ? (esMio(p.a) ? 'mazo/' : 'rival/') + p.a : ''; return `<li>${cara(p.a || p.de, 's')}<div><p class="n-t">${u ? `<a href="#${esc(u)}">${t}</a>` : t}</p><p class="n-p">${legible(p.por, 400)}</p><p class="n-l"><span>${p.de === 'cuenta' ? '' : nombreDe(p.de)}</span>${marca}</p></div></li>`; };

/* el día, de la mañana a la noche: cada vuelta donde ocurrió, y las que faltan */
B.diaVueltas = () => {
  const d = U.diaV || hoy(), l = vueltas().filter(x => elDia(isoDe(x.ini)) === d).reverse(), falta = d === hoy() ? agenda(d).filter(x => x.f > Date.now()) : [], sel = vueltaElegida(), v = l.filter(x => !x.charla), cero = +fecha(d), h = f => (f - cero) / 36e5;
  const desde = Math.floor(Math.min(6, ...l.map(x => h(x.ini)))), X = f => entre(0, (h(f) - desde) / (24 - desde) * 100, 100), min = v.reduce((s, x) => s + x.fin - x.ini, 0), atras = vueltas().some(x => elDia(isoDe(x.ini)) < d);
  return `<div class="p-cab"><h2>Cómo vienen trabajando</h2><div class="dv-n">${btn(ic('volver'), 'diaV', `data-v="-1" aria-label="El día anterior" ${atras ? '' : 'disabled'}`, 'mini')}<b>${diaV(cero)}</b>${btn(ic('ir'), 'diaV', `data-v="1" aria-label="El día siguiente" ${d < hoy() ? '' : 'disabled'}`, 'mini')}</div></div>
    <p class="gris">${v.length ? `${cant(v.length, 'vuelta', 'vueltas')}, ${dura(min)} de trabajo. Tocá una para ver qué hizo.` : d === hoy() ? 'Hoy todavía no hubo ninguna vuelta.' : 'Ese día no hubo vueltas.'}</p>
    <div class="dv"><i class="dv-r"></i>${[6, 9, 12, 15, 18, 21, 24].filter(x => x >= desde).map(x => `<small style="left:${(x - desde) / (24 - desde) * 100}%">${x}</small>`).join('')}
      ${falta.map(x => `<span class="dv-f" style="left:${X(x.f)}%" title="${esc(`${hora(isoDe(x.f))}: ${unirY(x.n)}`)}"></span>`).join('')}
      ${l.map(x => { const a = X(x.ini), b = X(x.fin), k = cuantasCosas(x.hizo); return `<button type="button" class="dv-v ${enMarcha(x) ? 'ya' : ''} ${x.charla ? 'conv' : ''}" style="left:${a}%;width:${Math.max(0, b - a)}%" data-a="vuelta" data-id="${esc(x.id)}" aria-pressed="${sel?.id === x.id}" aria-label="${x.charla ? 'Charla' : 'Vuelta'} de las ${hora(isoDe(x.ini))}: ${cant(k, 'cosa guardada', 'cosas guardadas')}"><b>${hora(isoDe(x.ini))}</b></button>`; }).join('')}
      ${d === hoy() ? `<i class="dv-a" style="left:${X(Date.now())}%" title="Ahora"></i>` : ''}</div>
    <p class="dv-l"><span><i class="hecha"></i>Vuelta</span>${l.some(x => x.charla) ? '<span><i class="hecha conv"></i>Por una charla con vos</span>' : ''}${d === hoy() ? '<span><i class="falta"></i>Lo que falta hoy</span><span><i class="ahora"></i>Ahora</span>' : ''}</p>`;
};
B.vuelta = () => {
  const x = vueltaElegida(); if (!x) return `<h2>Última vuelta</h2>${vacio(botListo() ? 'Tu equipo todavía no dejó nada con su hora. Después de la próxima vuelta, acá vas a ver a qué le dio prioridad y por qué.' : 'Cuando conectes tu Grok Bot, acá vas a ver cada vuelta: a qué le dio prioridad, por qué y qué dejó.')}`;
  const h = x.hizo, ult = x === ultimaVuelta(), anda = enMarcha(x), plan = lista_(x.v.plan).filter(p => objeto(p) && p.t), de = Object.entries(h.por).sort((a, b) => b[1] - a[1]), so = Object.entries(h.sobre).filter(([i]) => mazo(i)).sort((a, b) => b[1] - a[1]), top = nro(so[0]?.[1], 1), c = objeto(x.v.cupo) ? x.v.cupo : {}, gasto = c.fin != null && c.ini != null ? nro(c.fin) - nro(c.ini) : null;
  const cuenta = Object.entries(DEJA).filter(([t]) => h[t]).map(([t, n]) => `<li><b>${h[t]}</b><span>${h[t] === 1 ? n[0] : n[1]}${t === 'visto' && h.sirvio != null && h.sirvio < h.visto ? `, ${h.sirvio} ${h.sirvio === 1 ? 'sirvió' : 'sirvieron'}` : ''}</span></li>`).join('');
  return `<div class="p-cab"><h2>${x.charla ? 'Por una charla con vos' : anda ? 'Trabajando ahora' : ult ? 'Última vuelta' : 'Vuelta de las ' + hora(isoDe(x.ini))}</h2><span class="gris">${anda ? 'empezó ' + haceRato(x.ini) : haceRato(x.fin)}</span></div><p class="vt-h">${diaV(x.ini)}, ${x.fin - x.ini < 6e4 ? `a las ${hora(isoDe(x.ini))}` : `de ${hora(isoDe(x.ini))} a ${anda ? 'ahora' : hora(isoDe(x.fin))}`}</p>
    ${cuenta ? `<ul class="vt-n">${cuenta}</ul>` : '<p class="gris">No dejó nada guardado.</p>'}${gasto > 0 ? `<p class="gris">Usó ${num(gasto)} de cada 100 del crédito de la semana.</p>` : ''}
    ${plan.length ? `<h3>A qué le dieron prioridad</h3>${x.v.por ? `<p class="dicho">«${esc(texto(x.v.por, 500))}»</p>` : ''}<ol class="vt-p">${plan.slice(0, U.todaVuelta ? 12 : 5).map(p => { const k = hechoDe(x, p); return filaPlan(p, `<em class="tag ${k ? 'si' : ''}">${k ? `Hecho, ${cant(k, 'cosa', 'cosas')}` : anda ? 'Todavía no' : 'Quedó para otra'}</em>`); }).join('')}</ol>${plan.length > 5 ? btn(U.todaVuelta ? 'Ver menos' : `Ver ${Math.min(12, plan.length) - 5} más`, 'todaVuelta', '', 'mini fino') : ''}`
      : `<h3>A qué le dedicaron más</h3>${so.length ? `<ul class="vt-b">${so.slice(0, 7).map(([i, k]) => `<li><a href="#${(esMio(i) ? 'mazo/' : 'rival/') + i}">${cara(i, 's')}<span><b>${esc(mazo(i).n)}</b><i><u style="width:${k / top * 100}%"></u></i></span><em>${k}</em></a></li>`).join('')}</ul>` : ''}${x.charla ? '' : '<p class="gris">En esta vuelta todavía no anotaban su plan: esto sale de lo que dejaron guardado.</p>'}`}
    ${de.length ? plegable(`Quién trabajó: ${esc(unirY([...de.slice(0, 3).map(([i]) => agente(i).n), ...(de.length > 3 ? [`${de.length - 3} más`] : [])]))}`, `<div class="habla">${de.slice(0, 14).map(([i, k]) => `<button type="button" data-a="ficha" data-id="${esc(i)}">${cara(i, 'm')}<small>${nombreDe(i)}<br><b>${k}</b></small></button>`).join('')}</div>`) : ''}
    ${x.v.sigue ? plegable('Qué dejaron para la próxima', `<p>${legible(x.v.sigue, 600)}</p>`) : ''}${x.l.length ? plegable(`Ver todo lo que dejó, ${cant(x.l.length, 'cosa', 'cosas')}`, `<ul class="vt-t">${[...x.l].reverse().slice(0, 80).map(filaT).join('')}</ul>`) : ''}`;
};
B.proxima = () => {
  const l = proximas(6), x = sinCupoHoy() ? l.find(p => elDia(isoDe(p.f)) > hoy()) || l[0] : l[0], P = planear(), u = ultimaVuelta(), propio = objeto(doc('sistema/ritmo')), dijo = u && !enMarcha(u) ? texto(u.v.sigue, 600) : ''; if (!x) return '';
  return `<div class="p-cab"><h2>Próxima vuelta</h2><span class="gris">${enCuanto(x.f)}</span></div><p class="vt-h">${diaV(x.f)} a las ${hora(isoDe(x.f))}</p><p class="gris">${esc(unirY(x.n))}.${sinCupoHoy() ? ' El crédito de hoy ya se usó: las de hoy terminan sin despertar a nadie.' : ' Si se termina el crédito del día, espera a la mañana siguiente.'}${propio ? '' : ' Es el horario que le pedimos a tu Grok; si tiene otro, lo corrige.'}</p>
    <h3>Qué va primero y por qué</h3>${dijo ? `<p class="dicho">«${esc(dijo)}»</p>` : ''}<ol class="vt-p">${P.slice(0, U.todoPlan ? 30 : 5).map(p => filaPlan(p)).join('')}</ol>${P.length > 5 ? btn(U.todoPlan ? 'Ver menos' : `Ver ${P.length - 5} más`, 'todoPlan', '', 'mini fino') : ''}
    <p class="gris">Este orden cambia solo con lo que jugás, lo que contestás y lo que van aprendiendo. Tu Grok lo lee al empezar, y si elige otro anota el motivo.</p><div class="botones">${irA('Dejarles algo para mirar', 'hyperspace/dejar', 'mini')}</div>`;
};
/* cada uno, con la última vez que dejó algo. Los que hace más que no aparecen se ven enseguida */
const ultimaDe = id => trabajos().findLast(x => x.de === id);
B.cadaUno = () => { const s = +fecha(sumarDias(hoy(), -6)); return `<h2>Cuándo trabajó cada uno</h2><p class="gris">La última vez que dejó algo guardado, y cuántas cosas dejó en siete días. Tocá a uno para ver qué hizo.</p><div class="cu">${['centro', ...Object.keys(JEFES)].map(k => `<div class="b-${EQUIPOS[k].color}"><h3>${EQUIPOS[k].n}</h3><ul>${(k === 'centro' ? ['yoda', 'grogu', 'dooku'] : [JEFES[k], ...plantel(k)]).map(id => { const u = ultimaDe(id), n = trabajos().filter(x => x.de === id && x.f >= s).length; return `<li><button type="button" data-a="ficha" data-id="${esc(id)}" class="${u ? '' : 'nunca'}">${cara(id, 's')}<span><b>${nombreDe(id)}</b><small>${u ? mayus(cuando(u.v.f)) : 'Todavía no dejó nada'}</small></span>${n ? `<em>${n}</em>` : ''}</button></li>`; }).join('')}</ul>${k !== 'centro' && plantel(k).filter(id => !ultimaDe(id)).length > 2 && trabajos().filter(x => x.de === JEFES[k]).length > 5 ? `<p class="gris">Los que todavía no tienen su propio Bot trabajan por medio de ${nombreDe(JEFES[k])}, y lo que hacen figura a su nombre.</p>` : ''}</div>`).join('')}</div>`; };
/* para la ficha de un agente: qué hizo y qué le toca */
function trabajoDe(id) {
  const l = trabajos().filter(x => x.de === id), s = l.filter(x => x.f >= +fecha(sumarDias(hoy(), -6))), r = resumen(s), P = planear().filter(p => p.a === id || p.de === id), t = Object.entries(DEJA).filter(([k]) => r[k]).map(([k, n]) => cant(r[k], ...n));
  return `<h3>Qué hizo</h3>${l.length ? `<p>Lo último que dejó: ${cuando(l.at(-1).v.f)}.${t.length ? ` En siete días dejó ${unirY(t)}.` : ''}</p><ul class="vt-t">${l.slice(-4).reverse().map(filaT).join('')}</ul>` : '<p class="gris">Todavía no dejó nada con su nombre.</p>'}${P.length ? `<h3>Qué le toca en la próxima</h3><ol class="vt-p">${P.slice(0, 4).map(p => filaPlan(p)).join('')}</ol>` : ''}`;
}
/* una línea para el inicio */
const resumenVueltas = () => { const u = ultimaVuelta(), x = proximas(1)[0]; return u && x && botListo() ? `<p class="vt-l">${ic('reloj')}<span>${enMarcha(u) ? 'Están trabajando ahora' : `Última vuelta, ${cuando(isoDe(u.fin))}`}. La próxima, ${diaV(x.f) === 'Hoy' ? 'a' : minus(diaV(x.f)) + ' a'} las ${hora(isoDe(x.f))}.</span></p>` : ''; };

alTema('vuelta visto aprende cruce combo informe gusto consejo pregunta propuesta', 'diaVueltas', 'vuelta', 'proxima', 'cadaUno'); alTema('sistema ajuste mio mazo rival partida pedido atendido cola mensaje decision respuesta', 'diaVueltas', 'vuelta', 'proxima');
/* la cuenta regresiva y lo que está en marcha se ponen al día solos */
setInterval(() => { if (!document.hidden && $('[data-b="proxima"]')) pintar('diaVueltas', 'proxima'); }, 60000);
