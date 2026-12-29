/* Mazos: las dos medidas, la página de cada mazo tuyo y el mazo abierto con todas sus cartas. */
const tono = p => p >= .55 ? 'bien' : p >= .45 ? 'par' : 'mal';
const TONO = { bien: 'A favor', par: 'Parejo', mal: 'En contra' };
/* la barra va de 30 a 70 ganadas de cada 100: la franja es dónde puede estar el número real */
const riel = b => { const x = p => entre(0, (p - .3) / .4, 1) * 100; return `<div class="rango ${tono(b.ev)}" role="img" aria-label="Entre ${cien(b.desde)} y ${cien(b.hasta)} de cada 100"><i class="fr" style="left:${x(b.desde).toFixed(1)}%;right:${(100 - x(b.hasta)).toFixed(1)}%"></i><i class="medio"></i><i class="pt" style="left:${x(b.ev).toFixed(1)}%"></i><span>30</span><span>50</span><span>70</span></div>`; };
function basadoEn(b, breve) {
  if (breve) return unirY([b.publicas && cant(b.publicas, 'partida pública', 'partidas públicas'), b.propias && cant(b.propias, 'tuya', 'tuyas'), b.estimados && `la opinión de ${cant(b.estimados, 'especialista', 'especialistas')}`].filter(Boolean));
  const g = b.cruces.reduce((s, c) => s + c.pub[0], 0), mg = b.cruces.reduce((s, c) => s + c.mia.g, 0), a = [];
  if (b.publicas) a.push(`${cant(b.publicas, 'partida pública', 'partidas públicas')} de torneo, ${cantG(g)}`); if (b.propias) a.push(`${cant(b.propias, 'tuya', 'tuyas')}, ${cantG(mg)}`); if (b.estimados) a.push(`lo que estiman tus especialistas en ${cant(b.estimados, 'rival', 'rivales')}`);
  return a.length ? unirY(a.length > 1 && /ganadas?$/.test(a[0]) ? a.map((x, i) => i < a.length - 1 ? x.replace(/, (\d+ ganadas?)$/, ' ($1)') : x.replace(/, (\d+ ganadas?)$/, ' ($1)')) : a) : '';
}
function medBueno(id, corto, lista) {
  const b = bueno(id); if (!b) return ''; const nada = b.evidencia === 'nada', e = basadoEn(b, lista);
  return `<div class="med bu"><h3>Qué tan bueno es</h3>${nada ? '<p class="mnum"><b>?</b> Todavía no hay con qué saberlo</p>' : `<p class="mnum">Gana <b>${cien(b.ev)}</b> de cada 100</p>${riel(b)}`}<p class="gris">${nada ? `Casi no hay partidas de este mazo${e ? `: ${e}` : ''}.` : `${mayus(EVIDENCIA[b.evidencia])}: el número real está entre ${cien(b.desde)} y ${cien(b.hasta)}.${corto ? '' : ` Se basa en ${e}.`}`}</p>${tuyas(id, lista)}</div>`;
}
/* tu propio resultado con el mazo, y si se aleja del de los torneos */
function tuyas(id, lista) {
  const m = mazo(id); if (!m?.mio) return ''; const t = enTusManos(id), b = bueno(id), r = b.cruces.reduce((o, c) => (o.g += c.mia.g, o.p += c.mia.p, o), { g: 0, p: 0 }), n = r.g + r.p, pub = b.cruces.reduce((o, c) => (o.g += c.pub[0], o.p += c.pub[1], o), { g: 0, p: 0 }), dif = distinto(r, pub);
  return n ? `<p class="tuyas"><b>En tus manos</b> ganaste ${r.g} de ${n}${!lista && t && t.n < n ? `, contando ${n - t.n} que no están grabadas` : ''}.${dif ? ` En torneos ganan ${cien(pub.g / (pub.g + pub.p))} de cada 100: ${r.g / n > pub.g / (pub.g + pub.p) ? 'a vos te va mejor. Falta ver si se sostiene contra los mazos más jugados' : 'a vos te cuesta más. Puede ser la versión, jugar a una sola partida o cómo se juega'}.` : ''}</p>` : '<p class="tuyas"><b>En tus manos</b> todavía no hay partidas.</p>';
}
/* cuánto puede errar el pronóstico: con más partidas, de torneo o tuyas, el número se vuelve más firme y la nota sube */
function medConoce(id) {
  const c = conoce(id); if (!c) return ''; const b = bueno(id);
  return `<div class="med sab"><h3>Cuánto lo conocemos</h3><p class="mnum"><b>${diez(c.nota)}</b> de 10${pips(c.nota, 'oro')}</p><p>${c.hay ? `El «gana ${cien(b.ev)} de cada 100» puede errar por <b>${num(c.margen)} puntos</b>, para arriba o para abajo.` : 'Todavía no hay ninguna partida de este mazo.'}</p><p class="gris">${mazo(id).mio ? conMas(id, 100) - c.base < .5 ? `Ya es firme: con 100 partidas tuyas más pasaría apenas a ${diez(conMas(id, 100))}. Lo que más lo mueve son los torneos.` : `Con 20 partidas tuyas más pasa a ${diez(conMas(id, 20))}, y con 100, a ${diez(conMas(id, 100))}.` : 'Sube con cada torneo que se publica.'}${c.base > .3 && c.fresco < .995 ? ` Hoy cuenta menos: la última partida nueva es de hace ${c.dias} días.` : ''}</p></div>`;
}
const medidas = (id, corto, lista) => `<div class="meds">${medBueno(id, corto, lista)}${medConoce(id)}</div>`;
/* de dónde sale la duda: qué parte del margen pone cada rival. Lo que más pesa es lo que más te cruzás y menos se vio */
function dudaPorRival(id) {
  const b = bueno(id), mio = !!mazo(id).mio, v = b.cruces.reduce((s, x) => s + x.duda, 0) || 1, l = [...b.cruces].sort((x, y) => y.duda - x.duda), N = 6, M = l[0].duda, cola = l.slice(N).reduce((s, x) => s + x.duda, 0) / v;
  return `<div class="scroll"><table class="cruces fu dud"><thead><tr><th>Contra</th><th>De torneo</th>${mio ? '<th>Tuyas</th>' : ''}<th>Parte de la duda</th></tr></thead><tbody>${l.slice(0, N).map(x => `<tr><th>${x.j === 'resto' ? `Otros mazos<small>Son ${cien(x.w)} de cada 100 rivales</small>` : `<a href="#${mio ? `cruce/${id}` : 'rival'}/${x.j}">${esc(mazo(x.j).n)}</a>`}</th><td>${x.pub[0] + x.pub[1]}</td>${mio ? `<td>${x.mia.g + x.mia.p}</td>` : ''}<td><span><i class="barra"><u style="width:${(x.duda / M * 100).toFixed(0)}%"></u></i><b>${cien(x.duda / v)}%</b></span></td></tr>`).join('')}</tbody></table></div>${cola > .005 ? `<p class="gris">Los otros ${l.length - N} rivales ponen el ${cien(cola)}% entre todos.</p>` : ''}`;
}
const comoSeArma = id => {
  const c = conoce(id), mio = !!mazo(id).mio;
  return `<p>El 10 es errar por ${FIRME} puntos como mucho. El 0 es errar por ${SIN_DATOS}, que es no tener ninguna partida. ${mio ? 'Cuentan las de torneo y las tuyas. Una tuya pesa la mitad, porque en los torneos cada cruce es al mejor de tres.' : 'Cuentan las de los torneos que se publican.'}</p>${mio && conMas(id, 100) - c.base >= .5 ? `<h3>Si jugás más con él, contra lo que salga</h3><ul class="sube">${[20, 50, 100].map(n => `<li><b>${diez(conMas(id, n))}</b><span>con ${n} partidas más</span></li>`).join('')}</ul>` : ''}${c.hay ? `<h3>De dónde sale la duda</h3>${dudaPorRival(id)}` : ''}<p class="gris">Si pasa una semana sin partidas nuevas, la nota empieza a bajar, y a las tres semanas queda en la mitad: el meta cambia. No dice si el mazo es bueno: para eso está la otra medida.</p>`;
};
/* con qué lo estudió su agente. No mueve la nota: de acá salen los planes, los combos y cómo juega la IA en el Dojo */
/* fila por fila, qué hay contra cada uno */
function tablaFuentes(id, c) {
  const de = (x, n) => x >= n ? num(x, x % 1 ? 1 : 0) : `${num(x, x % 1 ? 1 : 0)} de ${n}`, celda = (v, t, s = '') => `<td class="${v > .99 ? 't-bien' : v > .02 ? 't-par' : 'igual'}">${t}${s ? `<small>${s}</small>` : ''}</td>`, mio = !!mazo(id).mio;
  return `<div class="scroll"><table class="cruces fu"><thead><tr><th>Contra</th>${['Tuyas', 'De otros', 'Charlas', 'Duelos'].map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${c.pares.map(y => `<tr><th><a href="#cruce/${mio ? `${id}/${y.con}` : `${y.con}/${id}`}">${esc(mazo(y.con).n)}</a></th>${celda(y.v.propias, de(y.propias, LLENA.propias))}${celda(y.v.terceros, de(y.otras, LLENA.terceros), y.otras ? y.g >= 1 && y.p >= 1 ? 'ganó y perdió' : y.g >= 1 ? 'falta verlo perder' : y.p >= 1 ? 'falta verlo ganar' : 'falta verlo ganar y perder' : '')}${celda(y.v.charlas, `${y.dias} de ${LLENA.dias} días`, y.consejos ? cant(y.consejos, 'consejo', 'consejos') : '')}${celda(y.v.duelos, de(y.duelos, LLENA.duelos), y.comentarios ? cant(y.comentarios, 'comentario tuyo', 'comentarios tuyos') : '')}</tr>`).join('')}</tbody></table></div>`;
}
const masFlojo = c => Object.keys(APORTAN).reduce((a, f) => c.p[f] < c.p[a] ? f : a);
const loQueEstudio = id => { const c = conoce(id); return `<p class="gris">Con esto arma los planes y los combos, y juega en el Dojo. No cambia la nota de «Cuánto lo conocemos».</p><ul class="partes">${Object.entries(APORTAN).map(([f, n]) => { const x = leFalta(id, 1, [f])[0]; return `<li><span>${n}</span><i class="barra"><u style="width:${cien(c.p[f])}%"></u></i><b>${cien(c.p[f])} de 100</b><small>${x ? `Lo que más falta: ${esc(minus(x.t.replace(`${mazo(id).n} contra`, 'contra').replace(/^([^,:]*): /, '$1, ')))}.` : 'Está completo.'}</small></li>`; }).join('')}</ul><h3>Contra ${mazo(id).mio ? 'los más jugados' : 'cada mazo tuyo'}</h3>${tablaFuentes(id, c)}`; };

/* los cruces de un mazo, del que más te cruzás al que menos */
const conocidos = b => b.cruces.filter(c => c.j !== 'resto' && !c.espejo);
const chip = (id, c) => `<a class="chr ${tono(c.p)}" href="#cruce/${id}/${c.j}">${cara(c.j, 's')}<span>${esc(mazo(c.j).n)}</span><b>${cien(c.p)}</b></a>`;
/* un mazo recién agregado: cuánto falta para tener un número y qué combo ya mostró */
function porSaber(id, b) {
  const f = Math.max(1, Math.ceil(12 - b.publicas - b.propias)), c = combosDe(id).slice(0, 2);
  return `<div class="fyf"><div><h4>Qué falta para saberlo</h4><p>Con ${cant(f, 'partida más', 'partidas más')} ya hay un número. Las que más enseñan son contra ${esc(unirY(masJugados(3).map(j => mazo(j).n)))}, los más jugados.</p></div>${c.length ? `<div><h4>Lo que ya mostró</h4>${c.map(([k, x]) => { const n = cuentaCombo(x); return `<p><a href="#combo/${esc(k)}">${esc(texto(x.n, 80))}</a>. ${n.si.length ? `Salió en ${n.si.length} de ${cant(n.n, 'partida', 'partidas')}, y ganaste ${n.g}.` : 'Todavía no salió en tus partidas.'}</p>`; }).join('')}</div>` : ''}</div>`;
}
function fuertes(id) { const n = 3; const b = bueno(id), l = conocidos(b).sort((x, y) => y.p - x.p); return b.evidencia === 'nada' ? porSaber(id, b) : `<div class="fyf"><div><h4>Le va mejor contra</h4>${l.slice(0, n).map(c => chip(id, c)).join('')}</div><div><h4>Le cuesta contra</h4>${l.slice(-n).reverse().map(c => chip(id, c)).join('')}</div></div>`; }
/* en la lista de mazos, lo mismo en dos renglones */
function enDosRenglones(id) { const b = bueno(id), l = conocidos(b).sort((x, y) => y.p - x.p), r = (t, z) => `<p><span>${t}</span>${z.map(c => `<a class="${tono(c.p)}" href="#cruce/${id}/${c.j}">${cara(c.j, 'xs')}<i>${esc(mazo(c.j).n)}</i><b>${cien(c.p)}</b></a>`).join('')}</p>`; return b.evidencia === 'nada' ? porSaber(id, b) : `<div class="mjp">${r('Mejor <u>contra</u>', l.slice(0, 2))}${r('Peor <u>contra</u>', l.slice(-2).reverse())}</div>`; }
/* con casi ninguna partida, un número por rival sería inventado: se muestra lo que hay */
const aCiegas = (b, c) => b.evidencia === 'nada' && c.n < 4;
const jugadas = c => c.mia.g + c.mia.p ? `Ganaste ${c.mia.g} de ${c.mia.g + c.mia.p}` : 'Sin partidas todavía';
const grillaRivales = id => { const b = bueno(id); return `<div class="rivs">${conocidos(b).map(c => { const x = aCiegas(b, c); return `<a class="riv ${x ? 'nada' : tono(c.p)}" href="#cruce/${id}/${c.j}" title="Es ${num(c.w * 100)} de cada 100 rivales">${cara(c.j, 'm')}<b>${esc(mazo(c.j).n)}</b><span class="rv-n">${x ? '?' : cien(c.p)}<small>${x ? jugadas(c) : TONO[tono(c.p)]}</small></span></a>`; }).join('')}</div>`; };

/* Windu se mide así: cuánto subió la chance en la semana, y cuánto de eso es mérito del mazo */
function windu(id) {
  const s = semana(id); if (!s || s.serie.length < 2 && s.dias < 1) return `<p class="gris">Hoy se guardó la primera medida. Desde mañana vas a ver cuánto sube o baja tu chance, y cuánto de eso es mérito de Windu.</p>`;
  const f = (x, d = 1) => `<b class="${x > .05 ? 'mas' : x < -.05 ? 'men' : ''}">${signo(x, d)}</b>`;
  return `<ul class="wnd"><li>${f(s.ev)}<span>puntos en la chance de ganar, desde ${cuando(s.desde)}</span></li><li>${f(s.porMazo)}<span>por mejoras del mazo y de cómo se juega. Es lo que se le mide a Windu</span></li><li>${f(s.porMeta)}<span>porque cambiaron los rivales que se juegan</span></li>${s.conoce == null ? '' : `<li>${f(s.conoce)}<span>en cuánto lo conocemos</span></li>`}</ul>${lineaSemana(s)}`;
}
function lineaSemana(s) {
  const l = s.serie.slice(-30); if (l.length < 3) return ''; const v = l.map(([, x]) => nro(x.ev)), a = Math.min(...v) - 1, b = Math.max(...v) + 1, X = i => 8 + i / (l.length - 1) * 284, Y = y => 74 - (y - a) / (b - a) * 60;
  return `<figure class="lin"><svg viewBox="0 0 300 84" role="img" aria-label="Chance de ganar: de ${num(v[0])} a ${num(v.at(-1))}"><path d="M${v.map((y, i) => `${X(i).toFixed(1)} ${Y(y).toFixed(1)}`).join('L')}"/><circle cx="${X(v.length - 1)}" cy="${Y(v.at(-1))}" r="4"/></svg><figcaption><span>${corta(l[0][0])}: ${num(v[0])}</span><span>${corta(l.at(-1)[0])}: ${num(v.at(-1))}</span></figcaption></figure>`;
}
const dondeTrabajar = id => conocidos(bueno(id)).filter(c => ganancia(c) > .0005).sort((a, b) => ganancia(b) - ganancia(a)).slice(0, 4);
const trabajar = id => { const l = dondeTrabajar(id); if (bueno(id).evidencia === 'nada') return `<p>Todavía no se sabe. Lo que más enseña es jugarlo contra ${esc(unirY(masJugados(3).map(j => mazo(j).n)))}, los tres más jugados.</p>`; return l.length ? `<ol class="trab">${l.map(c => `<li><a href="#cruce/${id}/${c.j}">${cara(c.j, 's')}<span><b>${esc(mazo(c.j).n)}</b><small>Le ganás ${cien(c.p)} de 100 y es ${num(c.w * 100)} de cada 100 rivales</small></span><b class="mas">+${num(ganancia(c) * 100)}</b></a></li>`).join('')}</ol><p class="gris">Es lo que subiría tu chance total si llegaras a ganarle la mitad de las veces.</p>` : '<p class="gris">Contra los rivales conocidos ya le ganás la mitad o más.</p>'; };

/* ---------- lo que muestran tus partidas ---------- */
const deN = x => `${x.g} de ${x.g + x.p}`, cienDe = x => cien(x.g / Math.max(1, x.g + x.p));
/* dos barras por mano: el daño que hay hecho al terminarla, en las ganadas y en las perdidas */
function porMano(t, G, P, eG, eP, cG, cP) {
  const n = [1, 2, 3, 4, 5, 6, 7].filter(i => G[i] != null && P[i] != null); if (n.length < 3) return ''; const M = Math.max(10, ...n.flatMap(i => [G[i], P[i]]));
  return `<figure class="reloj"><figcaption>${t} <span class="ley"><span class="${cG}">${eG}</span><span class="${cP}">${eP}</span></span></figcaption><div>${n.map(i => `<p title="Mano ${i + 1}: ${num(G[i])} ${eG}, ${num(P[i])} ${eP}"><i class="${cG}" style="height:${(G[i] / M * 100).toFixed(0)}%"><b>${Math.round(G[i])}</b></i><i class="${cP}" style="height:${(P[i] / M * 100).toFixed(0)}%"><b>${Math.round(P[i])}</b></i><small><span>Mano </span>${i + 1}</small></p>`).join('')}</div></figure>`;
}
B.mazoManos = id => {
  const e = enTusManos(id); if (!e) return `<h2>Lo que muestran tus partidas</h2>${vacio('Todavía no hay partidas tuyas grabadas con este mazo.', btn(ic('subir') + 'Traer de KaraBuddy', 'traer', `data-id="${id}"`, 'lleno'))}`;
  const [a, b] = margen(e.g, e.n), firme = (x, y) => distinto(x, y) ? '<em class="tag si">No parece casualidad</em>' : '<em class="tag">Puede ser casualidad: faltan partidas</em>', q = [], junto = (x, y) => x.g + x.p > 3 && y.g + y.p > 3;
  if (junto(e.meta, e.resto)) q.push([`Contra los ${RIVALES().length} mazos más jugados ganás ${cienDe(e.meta)} de cada 100. Contra los demás, ${cienDe(e.resto)}.`, `${deN(e.meta)} y ${deN(e.resto)}`, firme(e.meta, e.resto)]);
  if (junto(e.corta, e.larga)) q.push([`Si la partida termina en la mano ${CORTA} o antes, ganás ${cienDe(e.corta)} de cada 100. Si se alarga, ${cienDe(e.larga)}.`, `${deN(e.corta)} y ${deN(e.larga)}`, firme(e.corta, e.larga)]);
  let k = -1, d = 2; for (let i = 2; i < 6; i++) if (e.hechoG[i] != null && e.hechoP[i] != null && e.hechoG[i] - e.hechoP[i] > d) { k = i; break; }
  if (k > 0) q.push([`El primer quiebre es la mano ${k + 1}: cuando ganás ya hiciste ${Math.round(e.hechoG[k])} de daño, cuando perdés ${Math.round(e.hechoP[k])}.`, 'Promedio al terminar esa mano', '']);
  return `<div class="p-cab"><h2>Lo que muestran tus partidas</h2><span class="gris">${cant(e.n, 'grabada', 'grabadas')}, del ${corta(e.desde)} al ${corta(e.hasta)}</span></div><p class="mnum">Ganaste <b>${e.g}</b> de ${e.n}</p><p class="gris">Son ${cien(e.g / e.n)} de cada 100. Con esta cantidad, el número real puede estar entre ${cien(a)} y ${cien(b)}.</p>
  ${q.length ? `<ul class="lec">${q.map(([t, n, f]) => `<li><p>${t}</p><small>${n}</small>${f}</li>`).join('')}</ul>` : ''}${porMano('Daño que llevás hecho al terminar cada mano', e.hechoG, e.hechoP, 'cuando ganás', 'cuando perdés', 'verde', 'gris')}`;
};
/* el que tiene pocas partidas pero puede ser mejor que el elegido: conviene probarlo */
function sorpresa(orden) {
  const [a, b] = orden[0], l = orden.slice(1).map(([id, x]) => [id, x, enTusManos(id)]).filter(([, x, t]) => t && t.g / t.n >= .6 && x.evidencia !== 'mucha' && t.n < 25).sort((x, y) => y[2].g / y[2].n * Math.min(1, y[2].n / 8) - x[2].g / x[2].n * Math.min(1, x[2].n / 8))[0];
  return l ? ` <b>Y seguí probando ${esc(mazo(l[0]).n)}:</b> en tus manos ganó ${l[2].g} de ${l[2].n}. Son pocas para saber si es mejor, con ${Math.max(5, 20 - l[2].n)} más ya se puede comparar.` : '';
}

/* ---------- mis mazos ---------- */
B.mazos = () => {
  const l = misMazos(); if (!l.length) return vacio('Todavía no hay mazos tuyos en el Holocrón.', `<div class="botones">${btn(ic('mazos') + 'Agregar mi mazo de swudb', 'agregarMazo', '', 'lleno')}${irA('Conectar mi memoria', 'conexion')}</div>`);
  const orden = l.map(id => [id, bueno(id)]).sort((a, b) => (a[1].evidencia === 'nada') - (b[1].evidencia === 'nada') || b[1].ev - a[1].ev), top = orden[0];
  return `<section class="panel b-verde elige fina"><div>${cara('windu', 's')}<p><b>Para jugar hoy, ${esc(mazo(top[0]).n)}.</b> Es el que más gana de los tuyos: ${cien(top[1].ev)} de cada 100, ${top[1].evidencia === 'nada' ? 'aunque casi sin datos' : `con ${EVIDENCIA[top[1].evidencia]}`}.${sorpresa(orden)}</p></div></section>` + l.map(id => {
    const m = mazo(id), a = agente(id), sin = !m.m; return `<article class="panel b-${a.color} mz"><a class="mz-t" href="#mazo/${id}">${cara(id, 'l')}<span><h2>${esc(m.n)}</h2><small>${sin ? 'Falta tu lista de swudb' : `Versión ${m.v || 1}, leída ${m.leido ? cuando(m.leido) : 'del paquete'}`}</small></span></a>${dosMedidas(id, true)}${enDosRenglones(id)}${evCorto(id)}${sin ? btn(ic('enlace') + 'Vincular mi lista', 'vincular', `data-id="${id}"`, 'mini') : ''}</article>`;
  }).join('') + `<div class="botones">${btn(ic('mazos') + 'Agregar otro mazo', 'agregarMazo')}</div>`;
};
VISTAS.mazos = () => `${heroe({ foto: 'h-duelo', jefe: 'windu', color: 'verde', t: 'Mis mazos', lema: 'De cada mazo, dos cosas distintas: qué tan bueno es y cuánto lo conocemos.', dice: 'Con dos números me miden: cuánto conocemos a cada mazo, y cuánto sube su chance de ganar.' })}${bloque('mazos', 'mzs', 'div')}`;

/* ---------- la página de un mazo ---------- */
/* las dos medidas en chico, siempre a la vista. Tocás una y se abre de dónde sale */
const dosMedidas = (id, corta) => {
  const b = bueno(id), c = conoce(id), nada = b.evidencia === 'nada';
  return `<div class="dm"><a class="${nada ? 'nada' : tono(b.ev)}" href="#mazo/${id}/rivales"><span>Qué tan bueno es</span><b>${nada ? '?' : cien(b.ev)}<small>${nada ? 'todavía no se sabe' : 'de cada 100'}</small></b>${nada ? '' : riel(b)}<em>${corta && b.publicas + b.propias ? `Con ${cant(b.publicas + b.propias, 'partida', 'partidas')}` : b.publicas + b.propias ? `${unirY([b.publicas && cant(b.publicas, 'partida pública', 'públicas'), b.propias && cant(b.propias, 'tuya', 'tuyas')].filter(Boolean))}${nada ? '' : `. Entre ${cien(b.desde)} y ${cien(b.hasta)}`}` : 'Sin partidas todavía'}</em></a><a class="oro" href="#mazo/${id}/estudio"><span>Cuánto lo conocemos</span><b>${diez(c.nota)}<small>de 10</small></b>${pips(c.nota, 'oro')}<em>${c.hay ? `Puede errar por ${puntosDe(c)}` : 'Sin partidas todavía'}</em></a></div>`;
};
B.mazoCabeza = id => { const m = mazo(id), L = carta(m.l), base = m.b && carta(m.b); return `<div class="mz-t">${cara(id, 'xl')}<div><h1>${esc(m.n)}</h1><p class="gris">${L?.sub ? `<i>${esc(L.sub)}. </i>` : ''}${esc([base && `Base ${base.n}`, m.v && `Versión ${m.v}`].filter(Boolean).join('. '))}</p><p class="links">${m.m ? btn(ic('cartas') + 'Ver las cartas', 'verMazo', `data-id="${id}"`, 'mini fino') : ''}${m.swudb ? enlace(m.swudb, 'swudb') : btn(ic('enlace') + 'Vincular mi lista de swudb', 'vincular', `data-id="${id}"`, 'mini lleno')}</p></div></div>${dosMedidas(id)}`; };
/* si tu Grok Bot había estimado otra chance, se explica de dónde sale cada número */
function porqueDistinto(id) {
  const e = doc('estudio/' + id)?.estimado, b = bueno(id); if (!objeto(e) || !nro(e.ev) || !b || b.evidencia === 'nada') return ''; const de = nro(e.de, e.ev), a = nro(e.a, e.ev), tocan = de / 100 <= b.hasta && a / 100 >= b.desde;
  return plegable(`Por qué tu Grok Bot decía ${num(e.ev)} y acá dice ${num(b.ev * 100)}`, `<p>El ${corta(e.f)}, ${esc(texto(e.por, 60) || agente(id).n)} calculó <b>${num(e.ev)}</b> de cada 100${e.v ? ` para la versión ${esc(e.v)}` : ''}, con un margen de ${num(de)} a ${num(a)} ${sello('estimacion')}. Es lo que creían los especialistas de cada rival antes de tener partidas de esa lista${e.fuente ? ` <small class="src">${conRef(esc(texto(e.fuente, 80)))}</small>` : ''}</p><p>El Holocrón parte de esas mismas estimaciones y les suma resultados: ${basadoEn(b)}. Por eso da <b>${num(b.ev * 100)}</b>, entre ${cien(b.desde)} y ${cien(b.hasta)}. ${tocan ? 'Los dos márgenes se tocan: todavía no se contradicen. Con más partidas tuyas de esta lista se va a ver cuál se acerca más.' : 'Los márgenes no se tocan: Windu tiene que revisar las estimaciones de los especialistas.'}</p>`);
}
B.mazoBueno = id => { const b = bueno(id), nada = b.evidencia === 'nada', e = basadoEn(b); return `<p>${nada ? `Todavía no hay con qué saber qué tan bueno es: casi no hay partidas de este mazo${e ? `, solo ${e}` : ''}.` : `Gana <b>${cien(b.ev)} de cada 100</b>, con ${EVIDENCIA[b.evidencia]}: el número real está entre ${cien(b.desde)} y ${cien(b.hasta)}. Se basa en ${e}.`}</p>${tuyas(id)}${porqueDistinto(id)}`; };
B.mazoSabe = id => `${medConoce(id)}${plegable('Cómo se arma esta cuenta', comoSeArma(id))}`;
B.mazoFuentes = id => `<h2>Qué estudió su agente</h2>${loQueEstudio(id)}`;
B.mazoRivales = id => `<div class="p-cab"><h2>Elegí un rival</h2><span class="gris">Cuántas ganás de cada 100. Primero, los que más te cruzás</span></div>${grillaRivales(id)}`;
B.mazoWindu = id => `<div class="p-cab"><h2>Esta semana</h2><span class="gris">así se mide a Mace Windu</span></div>${windu(id)}`;
B.mazoTrabajo = id => `<h2>Dónde conviene trabajar</h2>${trabajar(id)}`;
B.mazoTorneo = id => { const b = bueno(id), L = metaLocal(), aca = !!L && !!U.aca, p = aca ? buenoLocal(id) : b.ev, sale = aca ? [...b.cruces].filter(c => c.j !== 'resto').map(c => [c, (pesoLocal(c.j) - c.w) * 100]).filter(x => Math.abs(x[1]) >= 2).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 3) : [];
  return `<div class="p-cab"><h2>En un torneo</h2>${L ? `<div class="seg" role="group" aria-label="Qué meta usar"><button type="button" data-a="aca" data-v="" aria-pressed="${!aca}">Mundial</button><button type="button" data-a="aca" data-v="1" aria-pressed="${aca}">${esc(texto(L.n, 24))}</button></div>` : ''}</div>${b.evidencia === 'nada' ? '<p class="gris">Falta evidencia para calcularlo.</p>' : `${L ? `<p>Con ${aca ? `lo que se jugó en el ${esc(texto(L.de, 80))}, el ${corta(L.f)}` : 'el meta de los torneos del mundo'}, gana <b>${num(p * 100)}</b> de cada 100.</p>` : ''}<div class="chips">${[32, 64, 128].map(n => `<button type="button" data-a="torneo" data-v="${n}" aria-pressed="${U.torneo === n}">${n} jugadores</button>`).join('')}</div><p class="mnum">Top 8 en <b>${cien(top8(ronda(p), U.torneo))}</b> de cada 100</p>${sale.length ? `<p class="gris">Acá ${unirY(sale.map(([c, d]) => `hay ${d > 0 ? 'más' : 'menos'} ${esc(mazo(c.j).n)} (${num(pesoLocal(c.j) * 100)} contra ${num(c.w * 100)} de cada 100)`))}. Es un solo torneo: sirve de pista, no de regla.</p>` : ''}<p class="gris">Con rondas al mejor de tres${aca ? '' : ' y el meta de las últimas cuatro semanas'}. Un mazo que gana la mitad llega en ${cien(8 / U.torneo)} de cada 100.${aca && L.nota ? ` ${esc(texto(L.nota, 300))}` : ''}</p>`}`; };
const ronda = p => p * p * (3 - 2 * p);
B.mazoHistoria = id => { const m = mazo(id), z = doc('mazo/' + id), h = lista_(m.hist); return `<div class="p-cab"><h2>Versiones de la lista</h2>${m.swudb ? btn(ic('leer') + 'Volver a leer swudb', 'releer', `data-id="${id}"`, 'mini') : ''}</div>${U.releido ? `<p class="hecho">${esc(U.releido)}</p>` : ''}${h.length ? `<ul class="vers">${h.slice(0, 12).map(x => `<li><b>v${esc(texto(x.v, 6))}</b><div><small>${esDia(x.f) ? corta(x.f) : ''}</small><p>${esc(texto(x.t, 400))}</p>${cambios(x)}</div></li>`).join('')}</ul>` : `<p class="gris">${m.m ? 'Todavía no hay cambios guardados.' : 'Cuando vincules tu lista, acá queda cada cambio con su fecha.'}</p>`}${z?.leido ? `<p class="gris">Última lectura: ${cuando(z.leido)}.</p>` : ''}`; };
const cambios = x => { const f = (l, c, s) => leerLista(l).map(([n, k]) => `<button type="button" class="${c}" data-a="verCarta" data-id="${k}">${s}${n} ${esc(nombreCarta(k))}</button>`).join(''); const t = f(texto(x.entra, 900), 'mas', '+') + f(texto(x.sale, 900), 'men', '−'); return t ? `<p class="cam">${t}</p>` : ''; };
B.mazoPartidas = id => { const r = docs('resultado').filter(([, x]) => objeto(x) && x.mazo === id), g = partidasDe(id), l = [...r.map(([k, x]) => ({ k: 'resultado/' + k, f: x.f, n: x.t || mazo(x.rival)?.n || x.rival, g: nro(x.g), p: nro(x.p), e: x.torneo, r: x.rival, id: x.partida })), ...g.map(([y, s]) => ({ f: y.f, n: quienEs(y[otroLado(s)]).n, g: y.gana === s ? 1 : 0, p: y.gana === s ? 0 : 1, e: jugue(y, id) ? `Tuya, ${cant(y.r.length, 'mano', 'manos')}` : 'Pública de KaraBuddy, no es tuya', id: y.id, h: y.h, ajena: !jugue(y, id) }))].filter(x => !x.ajena || U.ajenas).sort((a, b) => String(b.h || b.f).localeCompare(String(a.h || a.f))), aj = g.filter(([y]) => !jugue(y, id)).length;
  return `<div class="p-cab"><h2>Partidas</h2><div class="botones">${btn(ic('subir') + 'Traer de KaraBuddy', 'traer', `data-id="${id}"`, 'mini lleno')}${btn('Anotar un resultado', 'anotar', `data-id="${id}"`, 'mini')}</div></div>${aj ? `<label class="tilde"><input type="checkbox" data-i="ajenas" ${U.ajenas ? 'checked' : ''}> Sumar ${cant(aj, 'partida pública', 'partidas públicas')} de este mismo mazo</label>` : ''}${l.length ? `<ul class="resus">${l.slice(0, U.todasPart ? 200 : 8).map(x => `<li class="${x.ajena ? 'ajena' : ''}"><b class="${x.g > x.p ? 'mas' : x.g < x.p ? 'men' : ''}">${x.g} a ${x.p}</b><span>${esc(texto(x.n, 80))}<small>${[x.f ? corta(x.f) : '', texto(x.e, 80)].filter(Boolean).map(esc).join(', ')}</small></span>${x.id && partida(x.id) ? irA(ic('ojo') + 'Mano por mano', 'partida/' + x.id, 'mini fino') : x.k ? btn('Borrar', 'borrarRes', `data-k="${esc(x.k)}"`, 'mini fino') : ''}</li>`).join('')}</ul>${l.length > 8 ? btn(U.todasPart ? 'Ver menos' : `Ver las ${l.length}`, 'todasPart', '', 'mini fino') : ''}` : '<p class="gris">Todavía no hay partidas. Pegá el enlace de una de KaraBuddy o anotá un resultado: enseguida cambia la cuenta.</p>'}`; };
/* lo que se lee de cada panel cuando está cerrado */
const NINGUNO = 'Todavía ninguno';
Object.assign(RESUMEN, {
  mazoTrabajo: id => bueno(id).evidencia === 'nada' ? 'Todavía no se sabe' : esc(unirY(dondeTrabajar(id).slice(0, 3).map(c => mazo(c.j).n))) || 'Ya le ganás la mitad o más a todos',
  mazoTorneo: id => bueno(id).evidencia === 'nada' ? 'Falta evidencia para calcularlo' : `Top 8 en ${cien(top8(ronda(bueno(id).ev), U.torneo))} de cada 100, entre ${U.torneo} jugadores`,
  mazoHistoria: id => { const h = lista_(mazo(id).hist); return h.length ? `${cant(h.length, 'versión', 'versiones')}, la última del ${corta(h[0].f)}` : 'Todavía sin cambios guardados'; },
  mazoCombos: id => { const n = combosDe(id).length; return n ? cant(n, 'anotado', 'anotados') : NINGUNO; },
  mazoRaras: id => { const n = sinExplicar(id).length; return n ? `${cant(n, 'jugada', 'jugadas')} fuera de lo normal que nadie explicó` : 'Ninguna por ahora'; },
  mazoNumeros: id => { const m = mazo(id), z = numeros(leerLista(m.m), m); return z ? `Costo medio ${num(z.costo, 2)}, y ${z.uno} unidades para la mano 1` : 'Falta tu lista'; },
  mazoFuentes: id => `Lo que más le falta: ${minus(APORTAN[masFlojo(conoce(id))])}`,
  mazoWindu: id => { const s = semana(id); return s && (s.serie.length > 1 || s.dias > 0) ? `${signo(s.ev)} puntos en la chance de ganar, desde ${cuando(s.desde)}` : 'Desde mañana se ve cuánto cambia'; },
  mazoConsejos: id => { const de = ([, c]) => (c.senal?.t === 'mazo' ? c.senal.mazo : c.mazo) === id, a = aceptados().filter(de).length, n = consejos().filter(x => de(x) && !decision(x[0]).v).length; return [n ? `${n} para que decidas` : '', a ? cant(a, 'aceptado', 'aceptados') : ''].filter(Boolean).join(', ') || NINGUNO; },
  mazoManos: id => { const e = enTusManos(id); return e ? `Ganaste ${e.g} de ${e.n} grabadas: ritmo, duración y daño por mano` : 'Todavía no hay partidas grabadas'; }
});
/* una parte por vez: cómo viene, contra quién, con qué cartas, cuánto se estudió y las partidas */
VISTAS.mazo = ([id, parte]) => {
  if (!mazo(id)?.mio) return VISTAS.mazos(); const b = (k, cls) => bloque(k, 'panel b-' + cls, 'section', id), p = (k, c, t, si) => pliego(k, c, t, id, si);
  return `<div class="miga"><a href="#mazos">${ic('volver')}Mis mazos</a></div>${b('mazoCabeza', `${agente(id).color} mzc mzk`)}${partes('mazo/' + id, [
    ['evolucion', 'Evolución', () => b('mazoEvo', 'oro')],
    ['rivales', 'Rivales', () => b('mazoRivales', 'rojo') + b('mazoBueno', 'verde fina') + `<div class="dos">${p('mazoTrabajo', 'verde', 'Dónde conviene trabajar')}${p('mazoTorneo', 'oro', 'En un torneo')}</div>`],
    ['cartas', 'Cartas', () => p('mazoCombos', 'verde', 'Combos', true) + p('mazoRaras', 'oro', 'Jugadas para explicar') + p('mazoHistoria', 'gris', 'Versiones de la lista') + p('mazoNumeros', 'azul', 'La matemática')],
    ['estudio', 'Estudio', () => b('mazoSabe', 'oro') + p('mazoFuentes', 'azul', 'Qué estudió su agente') + p('mazoConsejos', 'oro', 'Consejos en prueba', RESUMEN.mazoConsejos(id) !== NINGUNO) + p('mazoWindu', 'verde', 'Esta semana')],
    ['partidas', 'Partidas', () => p('mazoManos', 'azul', 'Lo que muestran tus partidas') + b('mazoPartidas', 'azul')]
  ], parte)}`;
};
alTema('mio mazo cruce resultado partida estudio meta medida foto ajuste', 'mazos', 'mazoCabeza', 'mazoBueno', 'mazoSabe', 'mazoRivales', 'mazoWindu', 'mazoTrabajo', 'mazoTorneo', 'mazoHistoria', 'mazoPartidas', 'mazoManos');
alTema('mio mazo cruce resultado partida estudio dialogo practica juego leccion', 'mazoFuentes');

/* ---------- el mazo abierto, con todas sus cartas ---------- */
const GRUPO = [['U', 'Unidades'], ['E', 'Eventos'], ['G', 'Mejoras']];
const cartasDe = (l, chico) => `<ul class="abre ${chico ? 'ch' : ''}">${l.map(([n, c]) => `<li><button type="button" class="nb" data-a="verCarta" data-id="${c}" aria-label="${n} ${esc(nombreCarta(c))}">${naipe(carta(c), 'ab')}<b class="x">×${n}</b></button></li>`).join('')}</ul>`;
const porCosto = l => [...l].sort((a, b) => nro(carta(a[1]).c) - nro(carta(b[1]).c) || carta(a[1]).n.localeCompare(carta(b[1]).n));
const videoDe = v => { const [u, t, c, f, min, misma] = v; return `<li>${enlace(u, t, 'video')}<small>${esc([c, f ? corta(f) : '', min ? `${min} minutos` : ''].filter(Boolean).join(', '))}${misma ? '. Juega esta misma lista' : ''}</small></li>`; };
function fuentesDe(id) { const f = FUENTES[id] || {}, n = doc('nuevo/' + id), o = objeto(n) ? n : {}; return { lista: segura(o.lista) ? [o.lista, o.de || 'Lista', texto(o.puesto, 120)] : f.lista, otra: f.otra, videos: [...lista_(o.videos).map(v => objeto(v) ? [v.u, v.t, v.c, v.f, v.min] : lista_(v)).filter(v => segura(v[0])), ...(f.videos || [])] }; }
const enlacesMazo = id => { const f = fuentesDe(id); return `${f.lista ? `<p class="fl">${enlace(f.lista[0], `Ver la lista en ${f.lista[1]}`)}<small>${esc(f.lista[2] || '')}</small></p>` : ''}${f.otra ? `<p class="fl">${enlace(f.otra[0], f.otra[2] || `Ver en ${f.otra[1]}`)}</p>` : ''}${f.videos.length ? `<ul class="vids">${f.videos.map(videoDe).join('')}</ul>` : ''}`; };
function verMazo(id) {
  const m = mazo(id); if (!m) return; const l = leerLista(m.m), s = leerLista(m.s), lid = carta(m.l), bas = carta(m.b), q = loQueTengo(m), no = lista_(faltaDe(m)), f = m.mio ? '' : enlacesMazo(id);
  dialogo(`<div class="vm"><header><div class="vm-c">${lid ? `<button type="button" class="nb" data-a="verCarta" data-id="${lid.id}" aria-label="Ver al líder">${naipe(lid, 'ac')}</button>` : ''}${bas ? `<button type="button" class="nb" data-a="verCarta" data-id="${bas.id}" aria-label="Ver la base">${naipe(bas, 'ac')}</button>` : ''}</div><div><h2>${esc(m.n)}</h2><p>${esc(lid ? `${lid.n}, ${lid.sub}` : '')}${bas ? `. Base ${esc(bas.n)}` : ''}. ${l.length ? `${cuantas(l)} cartas${s.length ? ` y ${cuantas(s)} en el side` : ''}.` : ''}</p>${q ? `<p><b>Tenés ${q.hay} de ${q.son}.</b>${no.length ? ` Te falta${no.length > 1 ? 'n' : ''} ${esc(unirY(no.slice(0, 4).map(([n, c]) => `${n} ${nombreCarta(c)}`)))}${no.length > 4 ? ` y ${no.length - 4} más` : ''}.` : ''}</p>` : ''}${f}<div class="botones">${l.length ? btn(ic('copia') + 'Copiar para Karabast o swudb', 'copiarMazo', `data-id="${id}"`, 'mini lleno') : ''}${l.length ? btn(ic('imprimir') + 'Hacer proxies', 'elegir', `data-id="${id}"`, 'mini') : ''}${no.length ? btn('Mandar las que faltan a proxies', 'proxyMazo', `data-id="${id}"`, 'mini') : ''}${m.mio ? irA('Contra cada rival', `mazo/${id}/rivales`, 'mini') : irA('Cómo juega', 'rival/' + id, 'mini')}${btn('Cerrar', 'cerrar', '', 'mini fino')}</div><p class="hecho" data-r hidden></p></div></header>
    ${l.length ? GRUPO.map(([t, n]) => { const g = porCosto(l.filter(([, c]) => carta(c).t === t)); return g.length ? `<h3>${n} <small>${cuantas(g)}</small></h3>${cartasDe(g)}` : ''; }).join('') + (s.length ? `<h3>Side <small>${cuantas(s)}</small></h3>${cartasDe(porCosto(s))}` : '') : vacio(m.mio ? 'Falta tu lista. Vinculala con el enlace de swudb.' : 'De este mazo todavía no hay una lista completa cargada.', m.mio ? btn('Vincular mi lista', 'vincular', `data-id="${id}"`, 'lleno') : '')}</div>`, 'entera');
}
/* elegir qué cartas de un mazo van a la hoja de proxies: el líder y la base arriba de todo */
const elegirProxies = id => dialogo(`<h2>Proxies de ${esc(mazo(id).n)}</h2>${bloque('elegir', 'hp', 'div', id)}`, 'entera', true);
B.elegir = id => {
  const m = mazo(id); if (!m) return ''; const l = cartasDelMazo(m), van = aProxiar(), n = van.reduce((s, c) => s + c.x, 0), pg = paginas(van).length;
  return `<div class="botones">${btn(`El mazo entero, ${cuantas(l)} cartas`, 'elegirTodo', `data-id="${id}"`, 'mini lleno')}${l.some(([, c]) => marca(c).proxy) ? btn('Sacar todas', 'elegirNada', `data-id="${id}"`, 'mini fino') : ''}</div>
    ${[['LB', 'Líder y base'], ...GRUPO].map(([t, tit]) => { const de = l.filter(([, c]) => t.includes(carta(c).t)), g = t === 'LB' ? de : porCosto(de); return g.length ? `<h3>${tit}</h3><ul class="multi hp-g">${g.map(([n, c]) => renglonHoja(c, n, n > 1 ? `lleva ${n}` : '')).join('')}</ul>` : ''; }).join('')}
    <div class="hp-pie"><p class="total"><b class="gran">${n}</b> ${n === 1 ? 'copia' : 'copias'} en <b class="gran">${pg}</b> ${pg === 1 ? 'hoja' : 'hojas'} A4</p><div class="botones">${btn(ic('imprimir') + 'Armar la hoja', 'armar', n ? '' : 'disabled', 'lleno')}${btn('Listo', 'cerrar')}</div></div>`;
};
alTema('marca', 'elegir');
