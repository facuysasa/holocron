/* Aprender: lo que cierra el ciclo.
   1. Combos. La app cuenta qué hizo cada unidad en cada mano; si una hace algo fuera de lo normal y nadie lo explicó, lo muestra.
   2. Consejos que se miden solos. Cada uno trae un pronóstico y una señal que se puede ver en tus partidas.
   3. La matemática de cada mazo. Todos usan esta misma calculadora, así los números se pueden comparar.
   4. Los informes de tu Grok Bot, para leerlos enteros. */

/* de dónde sale cada afirmación */
const SELLO = { dato: ['Dato', 'Se vio en una partida, una tabla o un texto oficial'], cuenta: ['Cuenta', 'Sale de una cuenta exacta'], estimacion: ['Estimación', 'Es lo que cree un especialista: falta comprobarlo jugando'] };
const sello = k => SELLO[k] ? `<em class="sello ${k}" title="${SELLO[k][1]}">${SELLO[k][0]}</em>` : '';
const ganadas = l => l.filter(g => g.gana === g.yo).length;

/* ---------- golpes: qué hizo cada unidad en cada mano ---------- */
const RARO = { golpes: 2, dano: 14 };            // dos golpes más que copias en mesa, o 14 de daño una sola carta: pasa en 1 de cada 16 partidas
const _golpes = new Map(); memoria.alTocar(t => { if (t === 'partida') _golpes.clear(); });
function golpes(g) {
  if (_golpes.has(g.id)) return _golpes.get(g.id); const R = [], par = f => ({ a: f(), b: f() }), mesa = par(() => new Map()), encima = par(() => new Map()), jugo = par(() => new Set());
  for (const y of g.r) {
    const H = new Map(), tope = { a: new Map(mesa.a), b: new Map(mesa.b) }, entro = par(() => new Set()), de = (q, c) => { const k = q + c; return H.get(k) || H.set(k, { q, m: y.n, c, n: 0, dano: 0 }).get(k); };
    for (const [q, que, c0, d] of y.e) {
      const c = uno(c0), M = mesa[q];
      if (que === 'j' || que === 'l') {
        jugo[q].add(c); if (typeof d === 'string' && d) { const w = uno(d); encima[q].set(w, [...(encima[q].get(w) || []), c]); } else { M.set(c, (M.get(c) || 0) + 1); tope[q].set(c, (tope[q].get(c) || 0) + 1); entro[q].add(c); }
      } else if (que === 'x' || que === 'v') M.set(c, Math.max(0, (M.get(c) || 0) - 1)); else if (que === 'b' && c0) { const z = de(q, c); z.n++; z.dano += nro(d); } else if (que === 'a') de(q, c).n++;
    }
    for (const z of H.values()) R.push({ ...z, copias: Math.max(1, tope[z.q].get(z.c) || 0), entro: entro[z.q].has(z.c), con: [...new Set(encima[z.q].get(z.c) || [])], jugo: new Set(jugo[z.q]) });
  }
  _golpes.set(g.id, R); return R;
}
const raro = z => 'UL'.includes(carta(z.c)?.t || '-') && (z.n >= z.copias + RARO.golpes || z.dano >= RARO.dano);
const frase = z => z.c ? `${nombreCarta(z.c)} ${z.n > 1 ? `pegó ${z.n} veces` : 'pegó'}${z.dano ? ` y ${z.n > 1 ? 'sumó' : 'hizo'} ${z.dano} de daño a la base` : ''}${z.con?.length ? `, con ${unirY(z.con.map(nombreCarta))} encima` : ''}.` : 'Bajaron todas en la misma mano.';

/* ---------- combos ---------- */
const combo = id => { const c = doc('combo/' + id); return objeto(c) && c.n ? c : null; };
const combos = () => docs('combo').filter(([, c]) => objeto(c) && c.n && lista_(c.cartas).length);
const combosDe = id => combos().filter(([, c]) => c.mazo === id);
const EN_COMBO = { visto: ['Falta entenderlo', ''], explicado: ['Explicado, falta tu sí', 'cur'], confirmado: ['Confirmado por vos', 'si'] };
/* tu «no» vale hasta que lo expliquen de nuevo */
const estadoCombo = (id, c) => { const d = decision('combo-' + id); return d.v === 'si' ? 'confirmado' : d.v === 'no' && !(fecha(c.f) > fecha(d.f)) || !['explicado', 'confirmado'].includes(c.estado) ? 'visto' : 'explicado'; };
/* en qué manos se dio. La señal dice qué buscar: que una carta repita golpe, que entre pegando, que haga mucho daño o que bajen juntas */
const senales = x => (Array.isArray(x) ? x : [x]).filter(objeto);
function salio(c, g, q) {
  const r = new Map(), S = senales(c.senal), va = (x, z) => uno(texto(x.c, 12)) === z.c && (!x.con || z.jugo.has(uno(texto(x.con, 12)))) && (x.t === 'repite' ? z.n > z.copias : x.t === 'entra' ? z.entro && z.n > 0 : x.t === 'dano' && z.dano >= nro(x.min, RARO.dano));
  for (const z of golpes(g)) if (z.q === q && S.some(x => va(x, z)) && !(r.get(z.m)?.dano >= z.dano)) r.set(z.m, z);
  if (S.some(x => x.t === 'juntas')) for (const y of g.r) { const j = new Set(y.e.filter(e => e[0] === q && (e[1] === 'j' || e[1] === 'l')).map(e => uno(e[2]))); if (!r.has(y.n) && lista_(c.cartas).every(k => j.has(uno(k)))) r.set(y.n, { q, m: y.n }); }
  return [...r.values()].sort((a, b) => a.m - b.m);
}
function cuentaCombo(c) { const mio = esMio(c.mazo), l = partidasDe(c.mazo).filter(([g]) => g.gana && (!mio || jugue(g, c.mazo))).map(([g, q]) => ({ g, q, m: salio(c, g, q) })), si = l.filter(x => x.m.length), no = l.filter(x => !x.m.length), G = a => a.filter(x => x.g.gana === x.q).length; return { n: l.length, si, g: G(si), no: no.length, gNo: G(no) }; }
/* lo que nadie explicó todavía. En un mazo tuyo, solo tus partidas; en un rival, todas las suyas */
const claveRaro = (g, z) => `raro-${g.id}-${z.m}-${z.q}`;
const explicado = (g, z) => combos().some(([, c]) => ladoDe(g, c.mazo) === z.q && salio(c, g, z.q).some(x => x.m === z.m));
const sinExplicar = id => partidasDe(id).filter(([g]) => !esMio(id) || jugue(g, id)).flatMap(([g, q]) => golpes(g).filter(z => z.q === q && raro(z) && !decision(claveRaro(g, z)).v && !explicado(g, z)).map(z => ({ g, q, z }))).sort((a, b) => b.z.dano - a.z.dano || b.z.n - a.z.n);

const cartasCombo = (c, cls = 'mn') => `<div class="cb-c">${lista_(c.cartas).filter(k => carta(k)).slice(0, 4).map((k, i) => `${i ? '<i>+</i>' : ''}<button type="button" class="nb" data-a="verCarta" data-id="${uno(k)}" aria-label="Ver ${esc(nombreCarta(k))}">${naipe(carta(k), cls)}</button>`).join('')}</div>`;
const comoLeFue = (n, mio) => { const s = n.si.length, todas = s === 1 ? 'esa' : `las ${s}`; return !s ? 'Todavía no salió en ninguna partida grabada.' : `Salió en ${s} de ${cant(n.n, 'partida', 'partidas')}: ${n.g === s ? `${mio ? 'ganaste' : 'ganó'} ${todas}` : n.g ? `${mio ? 'ganaste' : 'ganó'} ${n.g}` : `${mio ? 'perdiste' : 'perdió'} ${todas}`}.`; };
function listaCombos(id) {
  const mio = esMio(id), l = combosDe(id);
  return `${l.length ? `<ul class="cbs">${l.map(([k, c]) => { const [t, cl] = EN_COMBO[estadoCombo(k, c)]; return `<li>${cartasCombo(c)}<div><a class="cb-n" href="#combo/${esc(k)}">${esc(texto(c.n, 80))}</a><p>${esc(texto(c.que, 300))}</p><p class="n-l"><em class="tag ${cl}">${t}</em><span class="gris">${comoLeFue(cuentaCombo(c), mio)}</span></p></div></li>`; }).join('')}</ul>` : `<p class="gris">${mio ? 'Todavía no hay ninguno anotado. Cuando una carta tuya haga algo fuera de lo normal en una partida grabada, aparece acá.' : 'Todavía no hay ninguno anotado.'}</p>`}`;
}
/* lo que pasó fuera de lo normal y todavía nadie explicó */
function listaRaras(id) {
  const mio = esMio(id), s = sinExplicar(id), v = s.slice(0, U.todosRaros ? 40 : 3);
  return `${v.length ? `<ul class="lec">${v.map(({ g, q, z }) => `<li><p>${esc(frase(z))}</p><small>Mano ${z.m} contra ${esc(quienEs(g[otroLado(q)]).n)}, ${corta(g.h || g.f)}. ${g.gana === q ? mio ? 'Ganaste' : 'Ganó' : mio ? 'Perdiste' : 'Perdió'}</small><div class="botones">${irA(ic('ojo') + 'Ver esa mano', 'partida/' + g.id, 'mini')}${btn('Lo explico yo', 'explicar', `data-id="${esc(g.id)}" data-m="${z.m}" data-q="${z.q}"`, 'mini')}</div></li>`).join('')}</ul>${s.length > 3 ? btn(U.todosRaros ? 'Ver menos' : `Ver los ${s.length}`, 'todosRaros', '', 'mini fino') : ''}<p class="gris">El agente del mazo los revisa en su próxima vuelta. Si no lo entiende, te pregunta Grogu.</p>` : '<p class="gris">Ninguna por ahora. Cuando una carta haga algo fuera de lo normal en una partida grabada, aparece acá.</p>'}`;
}
B.mazoCombos = id => `<div class="p-cab"><h2>Combos</h2><span class="gris">los busca la app en cada partida</span></div>${listaCombos(id)}`;
B.mazoRaras = id => `<h2>Jugadas para explicar</h2>${listaRaras(id)}`;
B.rivCombos = id => combosDe(id).length || sinExplicar(id).length ? `<h2>Combos para cuidarte</h2>${combosDe(id).length ? listaCombos(id) : ''}${sinExplicar(id).length ? `<h3>Pasó algo raro y nadie lo explicó</h3>${listaRaras(id)}` : ''}` : '';
/* la marca dentro de una partida, en la mano donde pasó */
function marcasMano(g, m) {
  if (!g.id) return ''; const r = [], ya = new Set(); for (const [id, c] of combos()) { const q = ladoDe(g, c.mazo), z = q && salio(c, g, q).find(x => x.m === m); if (z) { ya.add(q); r.push(`<p class="cbm si">${ic('mazos')}<span><b>Combo: <a href="#combo/${esc(id)}">${esc(texto(c.n, 80))}</a>.</b> ${esc(frase(z))}</span></p>`); } }
  for (const z of golpes(g)) if (z.m === m && raro(z) && !ya.has(z.q)) { const d = decision(claveRaro(g, z)).v; r.push(`<p class="cbm">${ic('ojo')}<span><b>Fuera de lo normal.</b> ${esc(frase(z))}${d === 'explicado' ? ' Ya lo explicaste: falta que su agente arme la ficha.' : d ? '' : ' Todavía nadie lo explicó.'}</span>${d ? '' : btn('Lo explico yo', 'explicar', `data-id="${esc(g.id)}" data-m="${m}" data-q="${z.q}"`, 'mini')}</p>`); }
  return r.join('');
}
VISTAS.combo = ([id]) => {
  const c = combo(id); if (!c) return `<div class="miga"><a href="#mazos">${ic('volver')}Mis mazos</a></div><section class="panel b-gris">${vacio('Ese combo no está en la memoria.')}</section>`; const m = mazo(c.mazo);
  return `<div class="miga"><a href="#mazos">Mis mazos</a>${m ? `<a href="#${m.mio ? 'mazo' : 'rival'}/${esc(c.mazo)}">${esc(m.n)}</a>` : ''}<span>Combo</span></div>${bloque('comboCab', 'panel b-oro', 'section', id)}<div class="dos">${bloque('comboPasos', 'panel b-verde', 'section', id)}${bloque('comboPor', 'panel b-azul', 'section', id)}</div>${bloque('comboVisto', 'panel b-gris', 'section', id)}`;
};
B.comboCab = id => { const c = combo(id); if (!c) return ''; const e = estadoCombo(id, c), [t, cl] = EN_COMBO[e], a = agente(c.de || c.mazo); return `<div class="cb-g">${cartasCombo(c, 'gr2')}<div><h1>${esc(texto(c.n, 80))}</h1><p class="lema">${esc(texto(c.que, 500))}</p><p class="n-l">${quien(c.de || c.mazo, 's')}<span>Lo explicó ${esc(a.n)}${c.f ? `, ${cuando(c.f)}` : ''}</span><em class="tag ${cl}">${t}</em></p>${e === 'confirmado' ? '' : `<div class="botones">${btn(ic('si') + 'Sí, es así', 'comboSi', `data-id="${esc(id)}"`, 'lleno')}${btn('No es así', 'comboNo', `data-id="${esc(id)}"`)}</div>`}</div></div>`; };
B.comboPasos = id => { const c = combo(id); return !c ? '' : `<h2>Cómo se hace</h2>${lista_(c.pasos).length ? `<ol class="gano">${lista_(c.pasos).slice(0, 12).map(x => `<li><p>${esc(texto(x, 500))}</p></li>`).join('')}</ol>` : '<p class="gris">Falta escribir los pasos.</p>'}`; };
B.comboPor = id => { const c = combo(id); return !c ? '' : `<h2>Por qué funciona</h2>${lista_(c.por).length ? `<ul class="gano">${lista_(c.por).slice(0, 8).map(x => `<li><p>${esc(texto(x, 600))}</p></li>`).join('')}</ul>` : '<p class="gris">Falta explicarlo con el texto de cada carta.</p>'}${c.cuando ? `<h3>El mejor momento</h3><p>${esc(texto(c.cuando, 600))}</p>` : ''}${c.corta ? `<h3>Qué lo corta</h3><p>${esc(texto(c.corta, 600))}</p>` : ''}<p class="links">${lista_(c.fuentes).slice(0, 6).map(e => destino(e.u, e.t)).join('')}</p>`; };
B.comboVisto = id => {
  const c = combo(id); if (!c) return ''; const n = cuentaCombo(c), mio = esMio(c.mazo), p = x => cien(x);
  return `<div class="p-cab"><h2>Dónde se vio</h2><span class="gris">la app lo busca sola en cada partida nueva</span></div><p>${comoLeFue(n, mio)}${n.si.length && n.no ? ` En las otras ${n.no} ${mio ? 'ganaste' : 'ganó'} ${n.gNo}.` : ''}${n.si.length > 5 && n.no > 5 ? ` Son ${p(n.g / n.si.length)} de cada 100 contra ${p(n.gNo / n.no)}.` : n.si.length ? ' Son pocas para medir cuánto suma.' : ''}</p>${n.si.length ? `<ul class="resus">${n.si.slice(0, 30).map(({ g, q, m }) => `<li><b class="${g.gana === q ? 'mas' : 'men'}">${g.gana === q ? mio ? 'Ganaste' : 'Ganó' : mio ? 'Perdiste' : 'Perdió'}</b><span>contra ${esc(quienEs(g[otroLado(q)]).n)}<small>${corta(g.h || g.f)}. ${m.map(z => `Mano ${z.m}: ${esc(frase(z))}`).join(' ')}</small></span>${irA(ic('ojo') + 'Mano por mano', 'partida/' + g.id, 'mini fino')}</li>`).join('')}</ul>` : ''}`;
};
function dialogoExplicar(slug, m, q) {
  const g = partida(slug), z = g && golpes(g).find(x => x.m === +m && x.q === q && raro(x)); if (!z) return; const de = misMazos().find(i => ladoDe(g, i) === q) || quienEs(g[q]).id || 'bb8';
  dialogo(`<h2>¿Qué pasó en esa mano?</h2><p>${esc(frase(z))} Fue en la mano ${z.m} contra ${esc(quienEs(g[otroLado(q)]).n)}.</p><form class="dejar" data-f="explicar" data-id="${esc(slug)}" data-m="${z.m}" data-q="${z.q}" data-de="${esc(de)}"><label>Contalo como se lo contarías a un amigo<textarea name="t" class="largo" rows="5" maxlength="1500" placeholder="Qué cartas se juntan, en qué orden y por qué vuelve a pegar"></textarea></label><p class="hecho" data-r hidden></p><div class="botones"><button class="btn lleno">Enseñárselo a ${esc(agente(de).n)}</button>${btn('No es nada raro', 'raroNo', `data-k="${esc(claveRaro(g, z))}"`)}${btn('Cerrar', 'cerrar', '', 'fino')}</div></form>`);
}
function explicar(f) {
  const t = f.t.value.trim(), g = partida(f.dataset.id), z = g && golpes(g).find(x => x.m === +f.dataset.m && x.q === f.dataset.q && raro(x)); if (!z) return; if (t.length < 8) return avisar('Con una o dos frases alcanza.', true); const k = claveRaro(g, z);
  poner('respuesta/' + k, { t: t.slice(0, 1500), q: `${frase(z)} Mano ${z.m} de ${g.id}.`, de: f.dataset.de, f: ahora(), partida: g.id, mano: z.m, carta: z.c, con: z.con }); decidir(k, 'explicado'); dlg.close(); globo(`Gracias. ${agente(f.dataset.de).n} arma la ficha con eso.`);
}
/* tu sí o tu no a la explicación de un combo. También cierra la pregunta de Grogu, si la había */
function sobreCombo(id, v) { decidir('combo-' + id, v); const p = preguntas().find(([, x]) => x.combo === id); if (p) contestar(p[0], v === 'si' ? 'Sí, es así' : 'No es así'); }

/* ---------- consejos que se miden solos ---------- */
/* cómo se da cuenta la app de que lo aplicaste */
function seVe(x) {
  if (!objeto(x)) return ''; const c = x.c ? nombreCarta(x.c) : '';
  return { baja: `bajaste ${c} en la mano ${x.hasta} o antes`, nobaja: `no bajaste ${c} antes de la mano ${x.antes}`, lider: x.desde ? `desplegaste a tu líder en la mano ${x.desde} o después` : `desplegaste a tu líder en la mano ${x.hasta} o antes`, dano: `al terminar la mano ${x.mano} ya habías hecho ${x.min} de daño`, combo: `salió el combo ${combo(x.id)?.n || ''}`, mazo: `jugaste con ${mazo(x.mazo)?.n || 'ese mazo'}`, lista: 'jugaste con la lista cambiada', inicia: 'empezaste vos' }[x.t] || '';
}
/* true: lo aplicaste. false: no. null: esa partida no alcanza para saberlo */
function aplico(x, g, id) {
  const s = g.yo, cuando_ = (k, c) => { for (const y of g.r) if (y.e.some(e => e[0] === s && e[1] === k && (!c || uno(e[2]) === uno(c)))) return y.n; return 0; };
  if (x.t === 'baja') return (n => n > 0 && n <= nro(x.hasta, 99))(cuando_('j', x.c)); if (x.t === 'nobaja') return (n => n ? n >= nro(x.antes) : null)(cuando_('j', x.c));
  if (x.t === 'lider') { const n = cuando_('l'); return n ? (!x.desde || n >= nro(x.desde)) && (!x.hasta || n <= nro(x.hasta)) : x.hasta && g.r.length >= nro(x.hasta) ? false : null; }
  if (x.t === 'dano') { const y = g.r[nro(x.mano) - 1]; return y ? y[otroLado(s)] >= nro(x.min) : null; } if (x.t === 'combo') { const c = combo(x.id); return c ? salio(c, g, s).length > 0 : null; }
  if (x.t === 'mazo') return jugue(g, x.mazo); if (x.t === 'inicia') return g.r[0]?.i ? g.r[0].i === s : null;
  if (x.t === 'lista') { const L = pila(g[s].m); return L.size ? leerLista(texto(x.con, 600)).every(([n, c]) => (L.get(c) || 0) >= n) && leerLista(texto(x.sin, 600)).every(([, c]) => !L.get(c)) : null; }
  return null;
}
const EN_CONSEJO = { espera: ['Esperando tu próxima partida', ''], sin: ['Todavía no lo aplicaste', ''], midiendo: ['Midiendo', 'cur'], bien: ['Se cumplió', 'si'], medio: ['A medias', 'cur'], mal: ['No se cumplió', 'no'], vos: ['Contame cómo fue', ''] };
/* qué pasó después de que aceptaste un consejo, mirando solo tus partidas grabadas */
function seguimiento(id) {
  const c = doc('consejo/' + id), d = decision(id); if (!objeto(c) || d.v !== 'si') return null; const x = objeto(c.senal) ? c.senal : null, de = x?.t === 'mazo' ? x.mazo : c.mazo || principal(), P = objeto(c.pron) ? c.pron : {}, pide = entre(3, Math.round(nro(P.n, 10)), 60);
  const l = partidas().filter(g => g.gana && jugue(g, de) && (!c.rival || quienEs(g[otroLado(g.yo)]).id === c.rival)).sort((a, b) => String(a.h || a.f).localeCompare(String(b.h || b.f))), nueva = g => g.h ? fecha(g.h) > fecha(d.f) : (g.f || '') > elDia(d.f);
  const des = l.filter(nueva), ant = l.filter(g => !nueva(g)), si = x ? des.filter(g => aplico(x, g, de) === true) : [], antSi = x && x.t !== 'mazo' ? ant.filter(g => aplico(x, g, de) === true) : ant, g = ganadas(si), p = si.length ? 100 * g / si.length : 0;
  const estado = !x ? d.res ? d.res === 1 ? 'bien' : 'mal' : 'vos' : !des.length ? 'espera' : !si.length ? 'sin' : si.length < pide ? 'midiendo' : p >= nro(P.a, 50) ? 'bien' : p > nro(P.de, 0) ? 'medio' : 'mal';
  return { id, c, d, x, de, pide, jugadas: des.length, ids: si.map(y => y.id), si, g, antes: { n: ant.length, g: ganadas(ant), hacias: antSi.length }, estado, firme: distinto({ g, p: si.length - g }, { g: ganadas(ant), p: ant.length - ganadas(ant) }) };
}
/* deja el resultado escrito para que tu Grok Bot lo lea, corrija y aprenda */
function medirConsejos() { if (DONDE !== 'app') return; for (const [id] of consejos()) { const s = seguimiento(id); if (!s?.x) continue; const v = { estado: s.estado, jugadas: s.jugadas, n: s.si.length, g: s.g, pide: s.pide, antes: s.antes, firme: s.firme, ids: s.ids.slice(-60) }, a = doc('medicion/' + id); if (!objeto(a) || Object.keys(v).some(k => JSON.stringify(a[k]) !== JSON.stringify(v[k]))) poner('medicion/' + id, { ...v, f: ahora() }); } }
let relojMedir = 0; memoria.alCambiar(t => { if (t.some(x => ['partida', 'decision', 'consejo', 'combo', 'mio'].includes(x))) { clearTimeout(relojMedir); relojMedir = setTimeout(medirConsejos, 1200); } });
const pronostico = c => { const P = objeto(c.pron) ? c.pron : null; return P ? `Pronóstico: pasar de ganar ${num(P.de, 0)} de cada 100 a ganar ${num(P.a, 0)}, medido en ${cant(Math.round(nro(P.n, 10)), 'partida', 'partidas')}.` : ''; };
function filaConsejo([id, c]) {
  const s = seguimiento(id); if (!s) return ''; const [t, cl] = EN_CONSEJO[s.estado], falta = s.pide - s.si.length, ci = objeto(c.cierre) ? c.cierre : null;
  return `<li class="cj ${s.estado}"><p>${esc(texto(c.t, 400))}</p><p class="n-l"><em class="tag ${cl}">${t}${s.estado === 'midiendo' ? `: ${falta === 1 ? 'falta' : 'faltan'} ${cant(falta, 'partida', 'partidas')}` : ''}</em><span class="gris">Lo aceptaste ${cuando(s.d.f)}${s.d.dijo ? `, en Grok: «${esc(texto(s.d.dijo, 160))}»` : ''}</span>${s.d.dijo ? btn('No dije eso', 'yoda', `data-id="${esc(id)}" data-v=""`, 'mini fino') : ''}</p>
  ${s.x ? `<p class="gris">${esc(pronostico(c))} Cuenta cada partida${c.rival && mazo(c.rival) ? ` contra ${esc(mazo(c.rival).n)}` : ''} en la que ${esc(seVe(s.x))}.</p>` : c.mide ? `<p class="gris">${esc(texto(c.mide, 300))}</p>` : ''}
  ${s.si.length ? `<p class="cj-p"><b>${s.g} de ${s.si.length}</b> ganadas al aplicarlo. Antes, ${s.antes.g} de ${s.antes.n}.${s.estado === 'midiendo' ? '' : s.firme ? ' La diferencia no parece casualidad.' : ' Con esta cantidad todavía puede ser suerte.'}</p><p class="cj-g">${s.si.slice(-20).map(g => `<a class="${g.gana === g.yo ? 'g' : 'p'}" href="#partida/${g.id}" title="${corta(g.h || g.f)} contra ${esc(quienEs(g[otroLado(g.yo)]).n)}">${g.gana === g.yo ? 'G' : 'P'}</a>`).join('')}</p>` : s.x && s.jugadas ? `<p class="gris">Jugaste ${cant(s.jugadas, 'partida', 'partidas')} desde entonces y en ninguna se dio.</p>` : ''}
  ${s.estado === 'vos' ? `<div class="botones">${btn('Me sirvió', 'medir', `data-id="${esc(id)}" data-v="1"`, 'mini lleno')}${btn('No me sirvió', 'medir', `data-id="${esc(id)}" data-v="0"`, 'mini')}</div>` : ''}${ci ? `<p class="cierre"><b>Qué se corrigió:</b> ${esc(texto(ci.t, 500))}</p>` : ''}</li>`;
}
const aceptados = () => consejos().filter(([id]) => decision(id).v === 'si');
B.medidos = () => { const l = aceptados(), e = l.map(([id]) => seguimiento(id)?.estado), ok = e.filter(x => x === 'bien').length, no = e.filter(x => x === 'mal' || x === 'medio').length; return `<div class="p-cab"><h2>Consejos que aceptaste</h2><span class="gris">${ok + no ? `${ok} de ${ok + no} se cumplieron` : ''}</span></div>${l.length ? `<ul class="lec">${l.slice(0, 12).map(filaConsejo).join('')}</ul>` : '<p class="gris">Cuando aceptes un consejo de Yoda, la app mira en tus partidas si lo aplicaste y cómo te fue. Con eso el equipo corrige.</p>'}`; };
B.mazoConsejos = id => { const l = aceptados().filter(([, c]) => (c.senal?.t === 'mazo' ? c.senal.mazo : c.mazo) === id), n = consejos().filter(([k, c]) => (c.senal?.t === 'mazo' ? c.senal.mazo : c.mazo) === id && !decision(k).v); return `<div class="p-cab"><h2>Consejos en prueba</h2><span class="gris">se miden solos con tus partidas</span></div>${l.length ? `<ul class="lec">${l.slice(0, 6).map(filaConsejo).join('')}</ul>` : `<p class="gris">Todavía no aceptaste ninguno para este mazo.</p>`}${n.length ? `<h3>Para que decidas</h3><ul class="lec">${n.slice(0, 4).map(([k, c]) => `<li><p>${esc(texto(c.t, 400))}</p><small>${esc(pronostico(c))}</small><div class="botones">${btn('Hagámoslo', 'yoda', `data-id="${esc(k)}" data-v="si"`, 'mini lleno')}${btn('Hoy no', 'yoda', `data-id="${esc(k)}" data-v="no"`, 'mini')}</div></li>`).join('')}</ul>` : ''}`; };

/* ---------- el ciclo completo, en los últimos siete días ---------- */
B.ciclo = () => {
  const d = sumarDias(hoy(), -6), en = f => esDia(f) && elDia(f) >= d, sem = t => docs(t).filter(([, v]) => objeto(v) && en(v.f)), apr = sem('aprende').filter(([, v]) => v.t), cam = apr.filter(([, v]) => lista_(v.cambio).length), jug = new Set(aceptados().flatMap(([id]) => (seguimiento(id)?.si || []).filter(g => en(g.h || g.f)).map(g => g.id))).size, cor = consejos().filter(([, c]) => objeto(c.cierre) && en(c.cierre.f)).length;
  const P = [['Miró', sem('visto').length, 'videos, partidas y tablas', 'hyperspace'], ['Aprendió', apr.length, 'cada cosa con su fuente', ''], ['Cambió un plan', cam.length, 'un cruce, un combo, un side', ''], ['Te lo propuso', sem('consejo').length, 'con su pronóstico', 'hoy'], ['Lo jugaste', jug, 'partidas donde lo aplicaste', 'mazos'], ['Se corrigió', cor, 'según cómo te fue', '']], sueltos = apr.length - cam.length;
  return `<div class="p-cab"><h2>El ciclo de aprendizaje</h2><span class="gris">últimos siete días</span></div><ol class="ciclo">${P.map(([t, n, q, v]) => `<li class="${n ? 'si' : ''}">${v ? `<a href="#${v}">` : '<div>'}<b>${n}</b><span>${t}<small>${q}</small></span>${v ? '</a>' : '</div>'}</li>`).join('')}</ol><p class="gris">Lo que se corrige cambia lo que se mira en la próxima vuelta. ${sueltos ? `${sueltos === 1 ? 'Un aprendizaje todavía no cambió' : `${sueltos} aprendizajes todavía no cambiaron`} ningún plan: Huyang se los pasa a quien corresponde.` : apr.length ? 'Todo lo aprendido ya cambió algún plan.' : ''}</p>`;
};

/* ---------- la matemática del mazo ---------- */
/* chance de no ver ninguna de K cartas al mirar n de un mazo de N */
const sinVer = (N, K, n) => { let r = 1; for (let i = 0; i < n; i++) r *= Math.max(0, N - K - i) / (N - i); return r; };
function numeros(l, m) {
  const N = cuantas(l); if (N < 30) return null; const s = f => l.reduce((t, [n, k]) => t + (f(carta(k)) ? n : 0), 0), K = s(x => x.t === 'U' && cuesta(x, m) <= 2), q = sinVer(N, K, 6);
  return { N, costo: l.reduce((t, [n, k]) => t + n * nro(carta(k).c), 0) / N, uno: K, mano: 1 - q, cambio: 1 - q * q, fuera: l.filter(([, k]) => cuesta(carta(k), m) > nro(carta(k).c)), por: Array.from({ length: 8 }, (_, i) => s(x => i === 7 ? nro(x.c) > 7 : Math.max(1, nro(x.c)) === i + 1)), U: s(x => x.t === 'U'), E: s(x => x.t === 'E'), G: s(x => x.t === 'G') };
}
B.mazoNumeros = id => {
  const m = mazo(id), z = numeros(leerLista(m.m), m); if (!z) return `<h2>La matemática</h2><p class="gris">Falta tu lista para hacer las cuentas.</p>`; const M = Math.max(...z.por), f = z.fuera.reduce((s, [n]) => s + n, 0), H = [1, 2, 4, 6], ver = (k, h) => cien(1 - sinVer(z.N, k, 6 + 2 * (h - 1)));
  const v = versiones(id).map(x => ({ v: x.v, z: numeros([...x.m].map(([c, n]) => [n, c]), m) })).filter(x => x.z && x.v).slice(0, 4);
  return `<div class="p-cab"><h2>La matemática</h2><span class="gris">la hace ${esc(agente(id).n)} ${sello('cuenta')}</span></div><div class="nms"><p><b>${num(z.costo, 2)}</b><span>costo medio</span></p><p><b>${z.uno}</b><span>unidades para la mano 1</span></p><p><b>${cien(z.mano)}</b><span>de cada 100 manos tienen una</span></p><p><b>${cien(z.cambio)}</b><span>si cambiás la mano mala</span></p></div>
  <figure class="costos" role="img" aria-label="Cartas por costo: ${z.por.map((n, i) => `${i + 1}${i === 7 ? ' o más' : ''}: ${n}`).join(', ')}"><figcaption>Cuántas cartas hay de cada costo</figcaption><div>${z.por.map((n, i) => `<p><i style="height:${(n / M * 100).toFixed(0)}%"><b>${n || ''}</b></i><small>${i + 1}${i === 7 ? '+' : ''}</small></p>`).join('')}</div></figure>
  <p class="gris">${z.U} unidades, ${z.E} eventos y ${z.G} mejoras. ${f ? `${cant(f, 'carta paga', 'cartas pagan')} 2 de más por ser de otro color: ${esc(unirY(z.fuera.slice(0, 4).map(([, c]) => nombreCarta(c))))}.` : 'Ninguna carta paga de más por su color.'}</p>
  ${plegable('Cuándo aparece una carta según sus copias', `<table class="num"><thead><tr><th>Copias</th>${H.map(h => `<th>Mano ${h}</th>`).join('')}</tr></thead><tbody>${[3, 2, 1].map(k => `<tr><th>${k}</th>${H.map(h => `<td>${ver(k, h)}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="gris">De cada 100 partidas, en cuántas ya la robaste al llegar a esa mano, sin cambiar la inicial.</p>`)}
  ${v.length > 1 ? plegable('Cómo cambió con cada versión', `<table class="num"><thead><tr><th>Versión</th><th>Costo medio</th><th>Para la mano 1</th><th>Con cambio</th></tr></thead><tbody>${v.map(x => `<tr><th>v${esc(x.v)}</th><td>${num(x.z.costo, 2)}</td><td>${x.z.uno}</td><td>${cien(x.z.cambio)}</td></tr>`).join('')}</tbody></table>`) : ''}`;
};

/* una clave de la memoria, como enlace a la página donde se ve */
function verClave(k) {
  const [t, a, b] = String(k).split('/'), m = mazo(a), va = (n, u) => `<a href="#${esc(u)}">${esc(n)}</a>`;
  return t === 'cruce' && m && mazo(b) ? va(`${m.n} contra ${mazo(b).n}`, `cruce/${a}/${b}`) : t === 'combo' && combo(a) ? va(texto(combo(a).n, 60), 'combo/' + a) : ['mazo', 'mio', 'estudio', 'rival'].includes(t) && m ? va(m.n, (m.mio ? 'mazo/' : 'rival/') + a) : t === 'hoja' && m ? va(`cómo juega ${m.n}`, 'hoja/' + a) : t === 'nuevo' && m ? va(m.n, 'nuevos') : t === 'consejo' ? va('un consejo para vos', m || !doc(k)?.mazo ? 'hoy' : 'mazo/' + doc(k).mazo) : t === 'informe' && informe(a) ? va(a, 'informe/' + a) : { propuesta: va('un pedido para vos', 'hoy'), pregunta: va('una pregunta para vos', 'hoy'), cola: va('lo que se mira después', 'hyperspace'), meta: va('los números del meta', 'rivales'), agente: va('su forma de trabajar', 'agentes') }[t] || '';
}

/* ---------- lo que se sabe de una carta ---------- */
function sabeDe(id) {
  const c = uno(id), r = []; for (const [k, x] of combos()) if (lista_(x.cartas).some(y => uno(y) === c)) r.push(`<li><p><b><a href="#combo/${esc(k)}">${esc(texto(x.n, 80))}</a>.</b> ${esc(texto(x.que, 260))}</p></li>`);
  for (const [, a] of docs('aprende').filter(([, a]) => objeto(a) && lista_(a.cartas).some(y => uno(y) === c)).sort(porFecha).slice(0, 5)) r.push(`<li><p>${esc(texto(a.t, 500))}</p><small>${nombreDe(texto(a.de, 20) || 'huyang')}${a.f ? `, ${cuando(a.f)}` : ''} ${sello(a.cert)}</small></li>`);
  for (const i of misMazos()) { const l = partidas().filter(g => g.gana && jugue(g, i)), si = l.filter(g => g.r.some(y => y.e.some(e => e[0] === g.yo && e[1] === 'j' && uno(e[2]) === c))); if (si.length) r.push(`<li><p>Con ${esc(mazo(i).n)} la bajaste en ${si.length} de ${cant(l.length, 'partida', 'partidas')}: ganaste ${ganadas(si)}.${l.length > si.length ? ` En las otras ${l.length - si.length} ganaste ${ganadas(l) - ganadas(si)}.` : ''}</p></li>`); }
  return r.length ? `<h3>Lo que sabe tu equipo</h3><ul class="lec">${r.join('')}</ul>` : '';
}

/* ---------- los informes de tu Grok Bot ---------- */
const informe = k => { const x = doc('informe/' + k); return objeto(x) && x.x ? x : null; };
/* los agentes citan por clave. «LANDO-003» se vuelve un enlace a ese informe, «r_wnu7ac» se lee «la partida del 26/12» y «cruce/obiwan/mace», «Obi-Wan azul contra Mace azul». También las del Dojo: una partida y una batalla */
const CLAVES = { aprende: 'otro aprendizaje', decision: 'lo que decidiste', respuesta: 'lo que contestaste', mensaje: 'lo que escribiste', visto: 'algo que miró', leccion: 'una lección del Dojo', dialogo: 'una charla entre agentes', conclusion: 'las conclusiones de un duelo', informe: 'un informe', cruce: 'un cruce', combo: 'un combo', mazo: 'un mazo', estudio: 'lo que estudió', hoja: 'la hoja de un mazo', batalla: 'una batalla del Dojo', juego: 'una partida del Dojo', cola: 'algo que quedó por ver', partida: 'una partida' };
const conRef = (t, menos) => String(t).replace(/\b[A-Z][A-Z0-9]{1,14}-\d{3}[a-z]?\b/g, k => k !== menos && informe(k) ? `<a href="#informe/${k}">${k}</a>` : k)
  .replace(/(?<!["\w])https:\/\/(?:www\.)?karabuddy\.app\/r\/(r_[a-z0-9]{5,8})\b/g, '$1')
  .replace(/(partidas? )?(?<![\/\w#])(r_[a-z0-9]{5,8})\b/g, (x, antes = '', k) => partida(k) ? `${antes}<a href="#partida/${k}">${antes ? '' : 'la partida '}del ${corta(partida(k).f)}</a>` : `${antes}<a href="https://karabuddy.app/r/${k}" target="_blank" rel="noopener noreferrer">${antes ? '' : 'una partida '}de KaraBuddy</a>`)
  .replace(/(partida)?( del jugador)? ?(?<![\/\w#.-])(?:juego\/)?(m[a-z0-9]{10,13})\b/g, (x, p, j, k) => juego(k) ? `${p ? `partida${j ? ' tuya' : ''} ` : `${x[0] === ' ' ? ' ' : ''}la partida `}<a href="#repeticion/${k}">del ${corta(juego(k).f)}</a>` : x)
  .replace(/(batalla |serie )?(?<![\/\w#.-])(?:batalla\/)?([a-zA-Z]\w*(?:-\w+)*-\d{4}(?:-\d)?)\b/g, (x, antes, k) => batalla(k) ? `${antes ? 'batalla' : 'la batalla'} de <a href="#batalla/${k}">${esc(mazo(batalla(k).a).n)} contra ${esc(mazo(batalla(k).b).n)}</a>` : x)
  .replace(/(?<![\/\w#.])(aprende|decision|respuesta|mensaje|visto|leccion|dialogo|conclusion|informe|cruce|combo|mazo|estudio|hoja|meta|consejo|pregunta|batalla|juego|cola|partida)\/[\w-]+(?:\/[\w-]+)*/g, (k, de) => verClave(k) || CLAVES[de] || k)
  .replace(/(?<!["\w])https:\/\/(?:www\.)?((?:&amp;|[^\s<>()«»&])*(?:&amp;|[^\s<>()«»&.,;:!?]))/g, (u, n) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${n.replace(/^([^\/]+)\/.*$/, '$1')}</a>`);
/* un texto de los agentes, listo para mostrar */
const legible = (t, n) => conRef(esc(texto(t, n)));
const DE_GROK = { VER: 'dato', CALC: 'cuenta', HIP: 'estimacion' };
/* Markdown sencillo. Primero se escapa todo: nada del informe se ejecuta. «menos» es el propio informe, para que no se enlace a sí mismo */
function marcas(t, menos) {
  const L = esc(texto(t, 400000)).split(/\r?\n/), va = (u, n) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${n}</a>`;
  const fino = s => { const G = [], g = h => `\u0001${G.push(h) - 1}\u0001`; return conRef(s.replace(/\u0001/g, '').replace(/`([^`]+)`/g, (_, c) => g(`<code>${c}</code>`)).replace(/\[([^\]]+)\]\((https:\/\/(?:&amp;|[^\s<>()&])+)\)/g, (_, n, u) => g(va(u, n))).replace(/https:\/\/(?:&amp;|[^\s<>()«»&])*(?:&amp;|[^\s<>()«»&.,;:!?])/g, u => g(va(u, u.replace(/^https:\/\/(www\.)?/, '').replace(/^(.{52}).+$/, '$1…')))).replace(/\[(VER|CALC|HIP)\]/g, (_, k) => g(sello(DE_GROK[k]))).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(«])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>'), menos).replace(/\u0001(\d+)\u0001/g, (_, i) => G[i]); }, celdas = l => l.trim().replace(/^\||\|$/g, '').split('|').map(x => fino(x.trim()));
  let h = '', en = ''; const abre = k => { if (en !== k) { h += (en ? `</${en}>` : '') + (k ? `<${k}>` : ''); en = k; } };
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; let m;
    if (/^\s*```/.test(l)) { abre(''); let c = ''; while (++i < L.length && !/^\s*```/.test(L[i])) c += L[i] + '\n'; h += `<pre>${c}</pre>`; }
    else if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(L[i + 1] || '')) { abre(''); h += `<div class="scroll"><table class="inf-t"><thead><tr>${celdas(l).map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>`; i++; while (/^\s*\|.*\|\s*$/.test(L[i + 1] || '')) h += `<tr>${celdas(L[++i]).map(x => `<td>${x}</td>`).join('')}</tr>`; h += '</tbody></table></div>'; }
    else if (m = l.match(/^(#{1,6})\s+(.*)$/)) { abre(''); const n = Math.min(4, m[1].length + 1); h += `<h${n}>${fino(m[2])}</h${n}>`; } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { abre(''); h += '<hr>'; }
    else if (m = l.match(/^\s*&gt;\s?(.*)$/)) { abre('blockquote'); if (m[1].trim()) h += `<p>${fino(m[1])}</p>`; }
    else if (m = l.match(/^\s*[-*•]\s+(.*)$/)) { abre('ul'); h += `<li>${fino(m[1])}</li>`; } else if (m = l.match(/^\s*\d+[.)]\s+(.*)$/)) { abre('ol'); h += `<li>${fino(m[1])}</li>`; }
    else if (!l.trim()) abre(''); else { abre(''); h += `<p>${fino(l)}</p>`; }
  }
  abre(''); return h;
}
VISTAS.informe = ([id]) => { const x = informe(id); return `<div class="miga"><a href="#memoria/informes">${ic('volver')}Informes</a><span>${esc(id || '')}</span></div><section class="panel b-azul">${x ? `<p class="n-l">${quien(texto(x.de, 20) || 'huyang')}<span>${nombreDe(texto(x.de, 20) || 'huyang')}</span><span class="gris">${esc(id)}${x.f ? `, ${cuando(x.f)}` : ''}</span></p><article class="inf">${marcas(x.x, id)}</article>` : vacio('Ese informe no está en la memoria.')}</section>`; };
const informes = () => docs('informe').filter(([, x]) => objeto(x) && x.x).sort((a, b) => String(b[1].f || '').localeCompare(String(a[1].f || '')) || b[0].localeCompare(a[0]));
B.biblioteca = () => {
  const l = informes(); if (!l.length) return `<h2>Los informes de tu Grok Bot</h2><p class="gris">Cuando lo conectes, copia acá su biblioteca entera. No se pierde ni se mueve nada: sus archivos siguen donde están.</p>`; const q = llano(U.buscaI || ''), v = q.length > 1 ? l.filter(([k, x]) => q.split(' ').every(p => llano(`${k} ${x.t || ''} ${agente(x.de).n}`).includes(p) || llano(x.x).includes(p))) : l;
  return `<div class="p-cab"><h2>Los informes de tu Grok Bot</h2><span class="gris">${cant(l.length, 'informe', 'informes')}</span></div><div class="linea"><input type="search" data-i="buscaI" value="${esc(U.buscaI || '')}" placeholder="Buscar en todos los informes" aria-label="Buscar en los informes"></div><div data-b="bibliotecaL">${B.bibliotecaL(v)}</div>`;
};
B.bibliotecaL = v => { if (!Array.isArray(v)) { const q = llano(U.buscaI || ''); v = informes(); if (q.length > 1) v = v.filter(([k, x]) => q.split(' ').every(p => llano(`${k} ${x.t || ''} ${agente(x.de).n} ${x.x}`).includes(p))); } return v.length ? `<ul class="filas infs">${v.slice(0, U.todosInf ? 400 : 10).map(([k, x]) => `<li><a href="#informe/${esc(k)}">${cara(texto(x.de, 20) || 'huyang', 's')}<span class="f-n"><b>${esc(texto(x.t, 120) || k)}</b><small>${esc(k)}${x.f ? `, ${corta(x.f)}` : ''}</small></span></a></li>`).join('')}</ul>${v.length > 10 ? btn(U.todosInf ? 'Ver menos' : `Ver los ${v.length}`, 'todosInf', '', 'mini fino') : ''}` : '<p class="gris">No encontré nada con esa búsqueda.</p>'; };

alTema('combo decision partida mio mazo', 'mazoCombos', 'mazoRaras', 'rivCombos', 'comboCab', 'comboPasos', 'comboPor', 'comboVisto'); alTema('consejo decision partida medicion', 'mazoConsejos', 'medidos', 'ciclo'); alTema('aprende visto', 'ciclo'); alTema('mio mazo', 'mazoNumeros'); alTema('informe', 'biblioteca');
