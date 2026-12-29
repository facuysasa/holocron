/* Cómo aprende el Dojo, contado para quien lo usa: el camino que hace una partida hasta cambiar cómo juega la IA, con los números de este Dojo, y qué tan bien juega de verdad.
   Lo que dice MEDIDO salió de jugar la IA contra sí misma en una computadora, con mazos públicos y mazos propios. Todo lo demás se cuenta acá, con lo que hay guardado. */

/* de cada dato, cuántas ganó y cuántas se jugaron. margen: cuántos puntos puede errarle la cuenta de las hojas, porque también hay suerte. cambios: con las primeras correcciones de los agentes, contra las hojas de arranque, y su margen. chance: lo que le daba a cada jugada y cuántas de esas partidas terminó ganando */
const MEDIDO = {
  f: '2026-12-26', mazos: 26, primera: [35, 52], hoja: [201, 368], margen: 4, cambios: [93, 200, 4.5], torneos: [13, 28],
  chance: { n: 5210, partidas: 314, l: [[9, 9], [28, 27], [43, 44], [57, 57], [72, 72], [89, 89]] }
};
const deCien = ([g, n]) => Math.round(100 * g / n);

/* ---------- lo que ya pasó en este Dojo ---------- */
/* cuántas veces su agente cambió la hoja. La primera, armada con la lista, no cuenta */
const cambiosHoja = id => { const h = doc('hoja/' + id); return objeto(h) ? [h, ...lista_(h.hist)].filter(x => objeto(x) && x.cambio).length : 0; };
function numerosDojo() {
  const J = juegos(), mias = J.filter(([, g]) => g.yo && g.gana), L = lecciones().filter(x => x.de === 'vos'), sabe = L.filter(x => ['respeta', 'aprendida'].includes(comoVa(x))).length, ids = new Set([...docs('hoja'), ...docs('practica')].map(([k]) => k).filter(k => mazo(k)));
  const c = docs('dooku').filter(([, d]) => objeto(d) && texto(d.resumen)).sort((a, b) => b[0].localeCompare(a[0]))[0]?.[1];
  return {
    partidas: J.reduce((s, [, g]) => s + (g.serie ? nro(g.serie.n) : 1), 0) + docs('dojo').reduce((s, [, d]) => s + lista_(d?.juegos).filter(x => x?.gana).length, 0),
    contra: [mias.filter(([, g]) => g.gana === g.yo).length, mias.length], marcas: L.length, sabe, estudiadas: docs('conclusion').filter(([, x]) => objeto(x) && texto(x.resumen)).length, cambios: [...ids].reduce((s, k) => s + cambiosHoja(k), 0), errores: lista_(c?.errores).filter(x => objeto(x) && x.t).length, ultima: mias[0]?.[0] || ''
  };
}
/* quiénes van aprendiendo: los mazos que ya tienen algo de este Dojo, primero los que más */
function quienesAprenden() {
  const ids = new Set([...docs('hoja'), ...docs('practica')].map(([k]) => k)); lecciones().forEach(x => ids.add(x.mazo));
  return [...ids].filter(k => mazo(k)).map(k => { const p = practicaDe(k), L = lecciones(k).filter(x => x.de === 'vos'), c = cambiosHoja(k); return { id: k, n: nro(p.n), g: nro(p.g), l: L.length, sabe: L.filter(x => ['respeta', 'aprendida'].includes(comoVa(x))).length, c, v: 6 * L.length + 4 * c + nro(p.n) }; }).filter(x => x.v).sort((a, b) => b.v - a.v);
}

/* ---------- el camino, paso por paso ---------- */
const PASOS_DOJO = N => {
  const a = lecciones()[0]?.mazo || quienesAprenden()[0]?.id || RIVALES()[0];
  return [
    [ic('dojo'), 'Jugás', 'Contra la IA, o mirás cómo juegan dos entre ellas. La partida queda grabada entera, jugada por jugada.', N.partidas, 'partida guardada', 'partidas guardadas', 'Todavía ninguna.'],
    [ic('lapiz'), 'Corregís', 'Tocás una jugada y decís si estuvo mal, qué había que hacer y por qué. La IA te hace caso desde la partida siguiente.', N.marcas, 'jugada que marcaste', 'jugadas que marcaste', 'Todavía no marcaste ninguna.'],
    [cara(a, 'm'), 'Estudia su agente', 'El especialista de ese mazo lee la partida y tu porqué, y corrige la hoja que la IA lee antes de jugar.', N.cambios, 'cambio en sus hojas', 'cambios en sus hojas', 'Todavía ninguno cambió la suya.'],
    [ic('si'), 'Da examen', 'La IA vuelve a esa misma mesa y tiene que jugar bien. Si no le sale, su agente lo trabaja otra vez.', N.marcas ? `${N.sabe} de ${N.marcas}` : 0, '', 'ya le salen', 'Empieza con la primera que marques.'],
    [cara('dooku', 'm'), 'Controla Dooku', 'Lee las partidas de todos los mazos y busca el error que se repite. Si no coincide con el agente, decidís vos.', N.errores, 'error en la mira', 'errores en la mira', 'Todavía no dejó su primera crítica.'],
    [ic('leer'), 'Vuelve a la mesa', 'La próxima vez que te toque ese mazo, la IA juega con todo eso. Y arranca otra vuelta.']
  ];
};
B.coCamino = () => `<div class="p-cab"><h2>El camino de una partida</h2><span class="gris">con los números de tu Dojo</span></div><ol class="co">${PASOS_DOJO(numerosDojo()).map(([i, t, d, n, uno_, varios, nada]) => `<li class="${n ? 'si' : ''}"><span class="co-i">${i}</span><div><h3>${t}</h3><p>${d}</p>${nada ? `<p class="co-n">${n ? `<b>${n}</b> ${n === 1 ? uno_ : varios}` : nada}</p>` : ''}</div></li>`).join('')}</ol><p class="gris">Cada mazo aprende lo suyo: lo que le enseñás a uno no lo sabe otro. Por eso conviene repetir el rival que más te cuesta. Cada duelo suma a lo que estudió el agente de los dos mazos, más todavía si lo comentaste. Y si pedís la revancha con side deck, después lee qué cambió cada uno y si sirvió, y corrige su plan para la próxima.</p>`;

/* ---------- un caso, de punta a punta ---------- */
/* { t: de qué trata, l: [[qué es, qué dice]…], pie } */
const CASO = { t: 'Lando azul contra Mace azul, mano 4', l: [['La IA hizo esto', 'Ataca la base con Tech.'], ['Alguien le explicó', 'Había que atacar a Latts Razzi con Tech. <em>«Latts Razzi molesta más que tres de daño a la base.»</em>'], ['La regla que le quedó', 'Contra Mace azul, entre las manos 3 y 5, siempre que puede, busca atacar a Latts Razzi con Tech.'], ['Hoy', '<b class="t-verde">Le sale.</b> En esa misma mesa ataca a Latts Razzi con Tech, las tres veces que la probamos.']], pie: '<p class="gris">Es una prueba nuestra, con dos mazos públicos. Cuando marques una jugada o un agente estudie una partida tuya, acá va a estar tu caso.</p>' };
/* lo que le enseñaste vos: primero lo que ya aprendió */
function casoTuyo() {
  const orden = ['aprendida', 'respeta', 'falla', 'discute', 'anotada'], x = lecciones().filter(y => y.de === 'vos' && y.tipo !== 'consejo' && (y.dice || y.v === 'bien')).sort((a, b) => orden.indexOf(comoVa(a)) - orden.indexOf(comoVa(b)) || fecha(b.f) - fecha(a.f))[0]; if (!x) return null;
  const h = lista_(hojaDe(x.mazo)?.reglas).filter(r => objeto(r) && saleDe(r).includes(x.id)), r = (h.length ? h : reglasDeLeccion(x)).slice().sort((a, b) => nro(b.v) - nro(a.v))[0], e = examenDe(x) || x.prueba;
  const hoy_ = comoVa(x) === 'discute' ? `<b>Su agente no está de acuerdo.</b> ${esc(texto(examenDe(x).no, 300))}` : e ? `<b class="${e.ok ? 't-verde' : 't-rojo'}">${e.ok ? 'Le sale.' : 'Todavía no le sale.'}</b> En esa misma mesa ahora elige ${esc(minus(infinitivo(texto(e.hace, 200))))}.` : 'Todavía no volvió a esa mesa. La podés probar desde el Dojo.';
  return { t: `${esc(mazo(x.mazo)?.n || x.mazo)} contra ${esc(mazo(x.rival)?.n || x.rival)}, mano ${nro(x.m, 1)}`, l: [['Lo que pasó', `${esc(texto(x.hizo, 200))}.`], ['Lo que le dijiste', `${x.v === 'bien' ? 'Estuvo bien.' : `Había que ${esc(x.dice)}.`}${x.por ? ` <em>«${esc(texto(x.por, 260))}»</em>` : ''}`], [h.length ? 'La regla que escribió su agente' : 'La regla que le quedó', r ? esc(reglaEnPalabras(r)) : 'La está escribiendo su agente.'], ['Hoy', hoy_]], pie: `<div class="botones">${irA(`La hoja de ${esc(mazo(x.mazo)?.n || x.mazo)}`, 'hoja/' + esc(x.mazo), 'mini')}</div>` };
}
/* una partida tuya que ya le cambió la hoja a alguno de los dos mazos, y cómo les fue desde entonces */
function casoPartida() {
  for (const [id, g] of juegos()) {
    if (!g.yo || !g.gana) continue; const c = cambiosPor(id, [g.datos[otroLado(g.yo)].id, g.datos[g.yo].id])[0]; if (!c) continue;
    const M = mazo(c.m).n, rival = g.datos[otroLado(g.yo)].id === c.m, k = conclusion(id), v = juegos().filter(([, y]) => y.yo && y.gana && fecha(y.f) > fecha(c.f) && y.datos[rival ? otroLado(y.yo) : y.yo].id === c.m), n = v.length, p = v.filter(([, y]) => y.gana === y.yo).length;
    return { t: `${esc(g.datos.a.n)} contra ${esc(g.datos.b.n)}, ${cuando(g.f)}`, l: [['Jugaste', `Con ${esc(g.datos[g.yo].n)}. ${esc(comoTermino(g))}`], ['La estudiaron', k ? esc(recorta(texto(k.claves?.[0]?.por || k.resumen, 400), 210)) : 'Su agente la leyó jugada por jugada.'], [`Cambió la hoja de ${esc(M)}`, esc(recorta(c.t, 260))], ['Desde entonces', n ? `${rival ? `Le jugaste ${cant(n, 'vez', 'veces')} más y le ganaste ${p}` : `Lo jugaste ${cant(n, 'vez', 'veces')} más y ganaste ${p}`}.` : rival ? `Todavía no volviste a jugarle a ${esc(M)}. La próxima vez, vas a encontrar a ese rival.` : `Todavía no volviste a jugar con ${esc(M)}.`]], pie: `<div class="botones">${irA('Ver esa partida', 'repeticion/' + esc(id), 'mini')}${irA(`La hoja de ${esc(M)}`, 'hoja/' + esc(c.m), 'mini fino')}${n ? '' : irA(rival ? 'Jugarle de nuevo' : 'Jugar con él', `dojo/vos/${esc(g.datos[g.yo].id)}/${esc(g.datos[otroLado(g.yo)].id)}`, 'mini lleno')}</div>` };
  }
  return null;
}
B.coCaso = () => { const l = [casoTuyo(), casoPartida()].filter(Boolean); return `<h2>${l.length > 1 ? 'Dos casos tuyos, de punta a punta' : l.length ? 'Un caso tuyo, de punta a punta' : 'Un caso, de punta a punta'}</h2>${(l.length ? l : [CASO]).map(c => `<div class="co-u"><p class="gris">${c.t}</p><ol class="co-c">${c.l.map(([t, d]) => `<li><small>${t}</small><p>${d}</p></li>`).join('')}</ol>${c.pie}</div>`).join('')}`; };

/* ---------- semana a semana ---------- */
/* las medidas, de la última a la primera. La del estreno la hicimos nosotros; las demás las corre Dooku en la computadora de Grok y quedan en avance/<fecha> */
const lasMedidas = () => [...avances().map(([f, d]) => ({ f, g: nro(d.gana), n: nro(d.n), m: nro(d.margen), v: SALIO[d.v] ? d.v : 'igual' })), { f: MEDIDO.f, g: MEDIDO.cambios[0], n: MEDIDO.cambios[1], m: MEDIDO.cambios[2], v: 'igual' }];
const SALIO = { mejor: ['bien', 'juega mejor'], igual: ['', 'empate'], peor: ['mal', 'juega peor'] };
/* dónde cae en la regla, que va de 30 a 70 de cada 100. El medio es el empate */
const enRegla = x => entre(0, 2.5 * (x - 30), 100);
B.coSemanas = () => {
  const l = lasMedidas(), u = l[0], p = deCien([u.g, u.n]), cur = avanceEnCurso(), me = tocaMedir(), mal = hojasQueBajan(), solo = botListo() && !dookuListo();
  const dice = { mejor: `<b class="t-verde">Sí.</b> La IA de hoy le gana ${p} de cada 100 partidas a la IA del primer día.`, igual: `<b>Todavía no se nota.</b> Con lo que corrigieron ${l.length > 1 ? 'tus' : 'los'} agentes ganó ${p} de cada 100 contra la IA del primer día. Es un empate.`, peor: `<b class="t-rojo">La última vez, no.</b> Ganó ${p} de cada 100 contra la IA del primer día: algo de lo que cambió la empeoró.` }[u.v];
  const sigue = cur ? `Se está midiendo ahora: van ${cur.van} de ${cur.n} partidas.` : solo ? 'Las que siguen las corre Dooku en la computadora de Grok. Para que empiece, falta pasarle su mensaje a Yoda.' : me.toca ? 'Ya toca otra: Dooku la corre en su próxima vuelta.' : `La próxima, desde el ${larga(sumarDias(me.ultima, CADA_MEDIDA)).replace(/^\S+ /, '')}, si alguna hoja cambió. La corre Dooku en la computadora de Grok.`;
  const fila = x => { const c = deCien([x.g, x.n]), [k, t] = SALIO[x.v], a = enRegla(100 * x.g / x.n - x.m), b = enRegla(100 * x.g / x.n + x.m); return `<li class="${k}"><time>${corta(x.f)}</time><span class="av-r" role="img" aria-label="Ganó ${x.g} de ${x.n}, con un margen de ${num(x.m)} puntos"><u style="left:${a}%;width:${b - a}%"></u><b style="left:${enRegla(100 * x.g / x.n)}%"></b></span><span class="av-t"><b>${c}</b> de 100 <small>${t}</small></span></li>`; };
  return `<h2>¿Mejora semana a semana?</h2><p class="av-d">${dice}${mal.length ? ` ${mal.length === 1 ? `La hoja de ${esc(mazo(mal[0]).n)} es la que peor anduvo: la revisa su agente.` : `Las hojas de ${esc(unirY(mal.map(k => mazo(k).n)))} son las que peor anduvieron: las revisan sus agentes.`}` : ''}</p><p>Una vez por semana las dos juegan ${POR_MEDIDA} partidas con los mismos mazos y las mismas cartas, cambiando de lado. Si lo que aprendió no sirviera, ganaría 50.</p><div class="av"><p class="av-e" aria-hidden="true"><span class="av-r"><i>peor</i><i>igual</i><i>mejor</i></span></p><ol>${l.slice(0, 10).map(fila).join('')}</ol></div><p class="gris">La franja es el margen de suerte. Mientras toque la raya del medio, es un empate. ${sigue}</p>${solo ? `<div class="botones">${irA('Ir a ese mensaje', 'dojo', 'mini')}</div>` : ''}`;
};

/* ---------- qué tan bien juega ---------- */
B.coNivel = () => {
  const [g, n] = numerosDojo().contra, { primera: P, hoja: H, margen, chance: C } = MEDIDO, dato = (b, t) => `<p><b>${b}</b><span>${t}</span></p>`;
  return `<h2>¿Qué tan bien juega?</h2><p>Usa las reglas completas, con el motor abierto de Karabast. Conoce la lista de tu mazo, como un rival que ya te enfrentó, pero no mira tu mano ni qué carta viene. Para saber si mejora, la hacemos jugar contra sí misma: dos IA iguales ganarían 50 de cada 100.</p>
  <div class="nms co-m">${dato(`${deCien(H)} de 100`, `gana cuando lee las hojas con las que arrancaron los agentes, contra la misma IA sin ninguna hoja (${H[0]} de ${H[1]} partidas, con un margen de ${margen} puntos)`)}${dato(`${deCien(P)} de 100`, `le ganó a la primera IA que tuvo este Dojo (${P[0]} de ${P[1]})`)}${dato(n ? `${g} de ${n}` : 'Te toca', n ? 'le ganaste vos. Es la única prueba contra una persona' : 'a vos: contra una persona todavía no jugó. Tu primera partida empieza esa cuenta')}</div><p>La primera cuenta es lo que suma conocer el mazo: una ventaja chica, y es la que tiene que crecer.</p>
  <figure class="co-g"><figcaption><b>Su pronóstico es de fiar.</b> Juntamos ${nroMil(C.n)} jugadas de ${C.partidas} partidas según la chance que se daba, y miramos cuántas terminó ganando. Cuando se daba ${C.l[1][0]} de cada 100, ganó ${C.l[1][1]}.</figcaption><div class="co-b" role="img" aria-label="${esc(C.l.map(([a, b]) => `Decía ${a} de 100 y ganó ${b}`).join('. '))}">${C.l.map(([a, b]) => `<p><span><i class="d" style="height:${a}%"><b>${a}</b></i><i class="p" style="height:${b}%"><b>${b}</b></i></span></p>`).join('')}</div><p class="co-l"><span class="d">decía</span><span class="p">ganó, de cada 100</span></p></figure><p class="gris">Lo medimos ${cuando(MEDIDO.f)}, con ${MEDIDO.mazos} mazos y cambiando de lado en cada cruce. Tus partidas no entran en estas cuentas.</p>`;
};
const nroMil = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

/* ---------- lo que conviene saber ---------- */
B.coAyuda = () => `<h2>Qué la hace mejorar más</h2><ol class="co-a"><li><b>Explicarle por qué.</b> Una jugada corregida cambia cómo juega desde la partida siguiente. Con el porqué, su agente la lleva a otras mesas parecidas.</li><li><b>Comentar los duelos entre IA.</b> Los podés frenar en cualquier jugada. Un duelo con tus comentarios vale más que uno que nadie miró.</li><li><b>Repetir el cruce que más te cuesta.</b> Aprende por mazo y por rival, así que ahí se nota antes.</li><li><b>Seguir jugando en Karabast.</b> De tus partidas de KaraBuddy los agentes sacan cómo jugás y cómo te ganan.</li></ol>`;
B.coCredito = () => `<h2>Qué gasta crédito</h2><h3>Nada</h3><ul class="co-s"><li>Jugar, mirar a dos IA y pedir «¿Qué harías vos?». La IA corre en tu equipo.</li><li>Corregir una jugada y ver si ya le sale.</li><li>Lo que Dooku te marca al instante.</li></ul><h3>Tu crédito de Grok</h3><ul class="co-s g"><li>Que los agentes estudien las partidas y corrijan sus hojas.</li><li>Que Dooku te conteste, y que se quede mirando mientras jugás.</li></ul><div class="botones">${btn('Elegir cómo me acompaña', 'cmAjustes', '', 'mini')}</div>`;
B.coLimites = () => { const T = MEDIDO.torneos; return `<h2>Lo que no promete</h2><ul class="co-a"><li><b>No mejora en cada partida.</b> Jugar solo mueve un poco cuánto valora cada carta. Lo que enseña es estudiar la partida o comentarla.</li><li><b>Puede aprender mal.</b> Una corrección equivocada la empeora. Por eso cada cosa que le enseñás da examen, y si una hoja la hace jugar peor vuelve la anterior.</li><li><b>No sabe qué mazo es mejor.</b> Jugando sola coincidió con el favorito de los torneos en ${T[0]} de ${T[1]} cruces. Sirve para mirar jugadas, no para elegir mazo.</li><li><b>No la comparamos con otras apps,</b> ni con jugadores de torneo.</li></ul>`; };
const correcciones = (n, sabe) => n === 1 ? (sabe ? 'ya le sale lo que le corregiste' : 'todavía no le sale lo que le corregiste') : sabe === n ? `ya le salen tus ${n} correcciones` : sabe ? `ya le ${sabe === 1 ? 'sale' : 'salen'} ${sabe} de tus ${n} correcciones` : `todavía no le sale ninguna de tus ${n} correcciones`;
B.coQuienes = () => {
  const l = quienesAprenden(); return `<div class="p-cab"><h2>Quiénes van aprendiendo</h2>${l.length ? '<span class="gris">tocá uno para ver su hoja</span>' : ''}</div>${l.length ? `<ul class="filas simple co-q">${l.slice(0, 8).map(x => `<li><a href="#hoja/${esc(x.id)}">${cara(x.id, 's')}<div class="f-n"><b>${esc(mazo(x.id).n)}</b><small>${[x.n && `jugó ${cant(x.n, 'partida', 'partidas')} acá y ganó ${x.g}`, x.l && correcciones(x.l, x.sabe), x.c && `su agente cambió la hoja ${x.c === 1 ? 'una vez' : `${x.c} veces`}`].filter(Boolean).join(', ')}</small></div></a></li>`).join('')}</ul>` : '<p class="gris">Todavía ninguno. Con tu primera partida empiezan dos: tu mazo y el rival.</p>'}`;
};

RESUMEN.coCaso = () => (casoTuyo() || casoPartida() || CASO).t;
RESUMEN.coSemanas = () => { const u = lasMedidas()[0], p = deCien([u.g, u.n]); return { mejor: `Sí: la de hoy le gana ${p} de cada 100 a la del primer día`, igual: `Todavía no se nota: ganó ${p} de cada 100 contra la del primer día`, peor: `La última vez, no: ganó ${p} de cada 100 contra la del primer día` }[u.v]; };
RESUMEN.coNivel = () => `Conocer cada mazo le suma: gana ${deCien(MEDIDO.hoja)} de cada 100 contra la misma IA sin hojas`;
RESUMEN.coAyuda = () => 'Que corrijas una jugada y le expliques por qué';
RESUMEN.coQuienes = () => { const l = quienesAprenden(); return l.length ? unirY([...l.slice(0, 3).map(x => esc(mazo(x.id).n)), ...(l.length > 3 ? [`${l.length - 3} más`] : [])]) : 'Todavía ninguno'; };
RESUMEN.coCredito = () => 'Jugar y corregir no gasta. Que los agentes estudien y que Dooku te conteste, sí';
RESUMEN.coLimites = () => 'No mejora en cada partida, y también puede aprender mal';
VISTAS.como = () => `<div class="miga"><a href="#dojo">${ic('volver')}Dojo</a></div>${heroe({ foto: 'h-duelo', jefe: 'dooku', color: 'rojo', t: 'Cómo aprende el Dojo', lema: 'Cada partida que jugás y cada jugada que corregís preparan al rival de la próxima.', dice: 'Un rival que no aprende es un adorno. El suyo recuerda cada error.' })}${[['coCamino', 'oro', 'El camino de una partida', true], ['coCaso', 'verde', 'Un caso, de punta a punta'], ['coSemanas', 'azul', '¿Mejora semana a semana?'], ['coNivel', 'azul', '¿Qué tan bien juega?'], ['coAyuda', 'oro', 'Qué la hace mejorar más'], ['coQuienes', 'rojo', 'Quiénes van aprendiendo'], ['coCredito', 'gris', 'Qué gasta crédito'], ['coLimites', 'gris', 'Lo que no promete']].map(([k, c, n, si]) => pliego(k, c, n, '', si)).join('')}<div class="botones">${irA('Jugar una partida', 'dojo', 'lleno')}${numerosDojo().ultima ? irA('Corregir algo de la última', 'repeticion/' + esc(numerosDojo().ultima)) : ''}</div>`;
alTema('juego dojo practica hoja leccion examen conclusion dooku', 'djComo', 'coCamino', 'coCaso', 'coNivel', 'coQuienes'); alTema('avance patron hoja leccion dooku sistema', 'coSemanas'); alTema('avance', 'djComo');
