/* Evolución: cómo le fue a cada mazo tuyo, partida por partida y versión por versión.
   Son tres lugares que no se mezclan: Karabast, el Dojo jugando vos y el Dojo con la IA de los dos lados. */
const LUGARES = { karabast: ['Karabast', 'Karabast'], vos: ['Vos vs IA', 'Dojo, vos vs IA'], ia: ['IA vs IA', 'Dojo, IA vs IA'] };
const _evol = new Map(); memoria.alTocar(t => { if (/^(partida|resultado|juego|dojo|batalla|mazo|mio|rival|cartas)$/.test(t)) _evol.clear(); });

/* ---------- con qué versión se jugó ---------- */
/* las listas que tuvo el mazo, de la vigente hacia atrás: el mazo solo (m) y con su side (p) */
function evListas(id) {
  const z = mazo(id), M = pila(z.m), P = pila(`${z.m},${z.s}`), limpia = Q => new Map([...Q].filter(([, n]) => n > 0)), mover = (Q, l, k) => { for (const [n, c] of leerLista(texto(l, 900))) Q.set(c, (Q.get(c) || 0) + k * n); };
  return z.hist.map(h => { const x = { v: h.v, f: h.f, t: texto(h.t, 400), m: limpia(M), p: limpia(P) }; for (const Q of [M, P]) { mover(Q, h.entra, -1); mover(Q, h.sale, 1); } mover(P, h.sentra, -1); mover(P, h.ssale, 1); return x; });
}
/* entre partidas de un mismo cruce se cambian cartas con el side, y eso no es otra versión: se compara de las dos formas y vale la que menos cambia */
const evLejos = (a, b) => { const x = distintas(a.m, b.m), y = distintas(a.p, b.p); return [Math.min(x, y), x + y]; };
const evCerca = (z, l) => { let r = null; for (const x of l) { const [d, t] = evLejos(z, x); if (d <= 5 && (!r || d < r.d || d === r.d && t < r.t)) r = { x, d, t }; } return r?.x; };

/* ---------- todo lo jugado con un mazo, del primero al último ---------- */
/* cada renglón es una partida, un cruce de torneo o una serie: cuándo, con qué versión, contra quién, cuántas ganó y cuántas fueron */
function evolucion(id) {
  if (_evol.has(id)) return _evol.get(id); const L = evListas(id), raras = [], de = { karabast: [], vos: [], ia: [] };
  const lista = z => { if (!z?.m) return '?'; const y = { m: pila(z.m), p: pila(`${z.m},${z.s || ''}`) }; let x = evCerca(y, L) || evCerca(y, raras); if (!x) raras.push(x = { ...y, v: `Lista ${'ABCDEFGHIJ'[raras.length] || 'Z'}`, rara: true }); return x.v; };
  const enFecha = f => L.find(x => String(f).length > 10 ? fecha(x.f) <= fecha(f) : elDia(x.f) <= f)?.v ?? '?';
  const deLado = z => { const q = quienEs(z); return { k: q.k, n: q.n, id: q.id || '' }; }, porId = (r, t) => { const m = mazo(r); return m ? { k: `${m.l}|${m.c}`, n: m.n, id: r } : { k: 't ' + llano(t || r), n: texto(t || r, 60), id: '' }; };
  const va = (d, x) => { if (x.n > 0) de[d].push({ ...x, t0: +fecha(x.f) + (String(x.f).length > 10 ? 0 : 864e5 - 1) }); };
  for (const g of partidas().filter(g => g.gana && jugue(g, id)).sort((a, b) => fecha(a.h || a.f) - fecha(b.h || b.f))) va('karabast', { f: g.h || g.f, v: lista(g[g.yo]), q: deLado(g[otroLado(g.yo)]), g: +(g.gana === g.yo), n: 1, ir: 'partida/' + g.id });
  for (const [, x] of docs('resultado')) if (objeto(x) && x.mazo === id && !(x.partida && partida(x.partida))) va('karabast', { f: x.f, v: enFecha(x.f), q: porId(x.rival, x.t), g: nro(x.g), n: nro(x.g) + nro(x.p), en: texto(x.torneo, 80) || 'Anotada a mano' });
  for (const [k, g] of juegos()) {
    if (g.datos.a.id === g.datos.b.id) continue;
    for (const s of ['a', 'b']) { if (g.datos[s].id !== id || g.yo && g.yo !== s) continue; const x = { f: g.f, v: lista(g.datos[s]), q: deLado(g.datos[otroLado(s)]) }; if (objeto(g.serie)) va('ia', { ...x, g: nro(g.serie[s]), n: nro(g.serie.n), ir: 'batalla/' + k }); else if (g.gana) va(g.yo ? 'vos' : 'ia', { ...x, g: +(g.gana === s), n: 1, ir: 'repeticion/' + k }); }
  }
  for (const [k, b] of batallas()) { const x = dojo(k); if (b.a === b.b || !objeto(x.res)) continue; for (const s of ['a', 'b']) if (b[s] === id) va('ia', { f: x.arranco || x.f || b.f, v: enFecha(x.arranco || x.f || b.f), q: porId(b[otroLado(s)]), g: nro(x.res[s]), n: nro(x.res.n), ir: 'batalla/' + k }); }
  for (const k in de) de[k].sort((a, b) => a.t0 - b.t0); const r = { L, raras, de }; _evol.set(id, r); return r;
}
const evSuma = l => l.reduce((o, x) => ({ g: o.g + x.g, n: o.n + x.n }), { g: 0, n: 0 });
const evVe = (id, d) => evolucion(id).de[d].filter(x => !evRival(id) || x.q.k === U.evR);
const evJunta = (l, k) => { const m = new Map(); for (const x of l) (m.get(k(x)) || m.set(k(x), []).get(k(x))).push(x); return m; };
const evNombre = v => v === '?' ? 'Sin lista' : typeof v === 'string' && v.startsWith('Lista') ? v : `v${v}`;
/* los rivales con los que ya hay algo, y el elegido (si con este mazo nunca se cruzó, no filtra) */
const evRivales = id => [...evJunta(Object.entries(evolucion(id).de).flatMap(([d, l]) => l.map(x => ({ ...x, d }))), x => x.q.k)].map(([k, l]) => ({ k, q: l.at(-1).q, l, n: d => evSuma(l.filter(x => x.d === d)).n })).sort((a, b) => b.n('karabast') + b.n('vos') - a.n('karabast') - a.n('vos') || b.n('ia') - a.n('ia'));
const evRival = id => U.evR && evRivales(id).find(x => x.k === U.evR) || null;
const evDonde = id => LUGARES[U.evDe] ? U.evDe : Object.keys(LUGARES).find(k => evolucion(id).de[k].length) || 'karabast';

/* en una línea, para la lista de mazos: la versión que más se usó último contra las anteriores */
function evCorto(id) {
  const E = evolucion(id), l = E.de.karabast; if (!l.length) return ''; const act = E.L[0]?.v, v = l.some(x => x.v === act) ? act : l.at(-1).v, a = evSuma(l.filter(x => x.v === v)), b = evSuma(l.filter(x => x.v !== v)), d = a.n > 5 && b.n > 5 ? a.g / a.n - b.g / b.n : 0, firme = distinto({ g: a.g, p: a.n - a.g }, { g: b.g, p: b.n - b.g });
  return `<a class="ev-1" href="#mazo/${esc(id)}"><span>Ganaste <b>${a.g} de ${a.n}</b> con ${E.raras.some(x => x.v === v) ? 'otra lista' : `la v${esc(v)}`}${b.n ? `. Antes, ${b.g} de ${b.n}` : ''}</span><span class="ev-w" aria-hidden="true">${l.flatMap(c => Array.from({ length: c.n }, (_, i) => `<i class="${i < c.g ? 'g' : 'p'}"></i>`)).slice(-10).join('')}</span>${Math.abs(d) < .08 ? '' : `<em class="tag ${firme ? d > 0 ? 'si' : 'no' : ''}">${firme ? d > 0 ? 'Mejoró' : 'Empeoró' : d > 0 ? 'Viene mejor' : 'Viene peor'}</em>`}</a>`;
}

/* ---------- lo que se ve ---------- */
B.mazoEvo = id => {
  const R = evRivales(id), r = evRival(id), dice = x => unirY([x.n('karabast') && `${x.n('karabast')} en Karabast`, x.n('vos') && `${x.n('vos')} contra la IA`, x.n('ia') && `${x.n('ia')} de IA vs IA`].filter(Boolean));
  return `<div class="p-cab"><h2>Cómo viene rindiendo</h2>${R.length > 1 ? `<label class="ev-s">Contra <select data-i="evR" data-id="${esc(id)}"><option value="">todos los mazos</option>${R.map(x => `<option value="${esc(x.k)}" ${r?.k === x.k ? 'selected' : ''}>${esc(x.q.n)} (${dice(x)})</option>`).join('')}</select></label>` : ''}</div>${bloque('evCuerpo', 'ev', 'div', id)}`;
};
B.evCuerpo = id => {
  const d = evDonde(id), l = evVe(id, d), r = evRival(id), anotadas = evolucion(id).de.karabast.some(x => x.en);
  return `<div class="ev-l" role="group" aria-label="Dónde se jugó">${Object.entries(LUGARES).map(([k, n]) => { const s = evSuma(evVe(id, k)); return `<button type="button" data-a="evDe" data-v="${k}" aria-pressed="${k === d}"><span>${k === 'karabast' ? anotadas ? 'Karabast y torneos' : n[1] : n[1].replace('Dojo, ', '<i>Dojo, </i>')}</span>${s.n > 4 ? `<b>${cien(s.g / s.n)}<small> de 100</small></b><small>${s.g} de ${s.n}<i> partidas</i></small>` : s.n ? `<b>${s.g}<small> de ${s.n}</small></b><small>muy pocas</small>` : '<b class="gris">–</b><small>sin partidas</small>'}</button>`; }).join('')}</div>
  ${l.length ? evGrafico(id, d, l) + `<p class="ev-d">${evDice(id, d, l)}</p>` : `<div class="vacio"><p>${evVacio(d, r)}</p>${evHacer(id, d, r)}</div>`}${evTabla(id, d)}${r ? '' : evCada(id, d, l)}`;
};
const evVacio = (d, r) => { const c = r ? ` contra ${esc(r.q.n)}` : ''; return { karabast: `Todavía no hay partidas tuyas en Karabast${c} con este mazo.`, vos: `Todavía no jugaste con este mazo${c} en el Dojo.`, ia: `Todavía no hay partidas de la IA contra la IA${c} con este mazo.` }[d]; };
const evHacer = (id, d, r) => { const c = r?.q.id && mazo(r.q.id)?.m ? '/' + r.q.id : ''; return d === 'karabast' ? btn(ic('subir') + 'Traer de KaraBuddy', 'traer', `data-id="${esc(id)}"`, 'lleno mini') : irA(ic('dojo') + (d === 'vos' ? 'Jugar una' : 'Correr una serie'), `dojo/${d}/${esc(id)}${c}`, 'lleno mini'); };

/* El gráfico: las partidas en orden, una al lado de la otra. Cada franja es una versión, el escalón es cuánto ganó con ella y la línea fina, cómo venías en las últimas diez */
function evGrafico(id, d, l) {
  const N = evSuma(l).n, T = [], pc = x => (x * 100).toFixed(2); if (N < 3) return `<div class="ev-t sola">${evMarcas(l)}</div>`;
  let x = 0; for (const c of l) { const u = T.at(-1); if (u?.v === c.v) { u.l.push(c); } else T.push({ v: c.v, x, l: [c] }); x += c.n; } const ult = T.at(-1).v;
  /* las series se dibujan como un tramo parejo: no se sabe en qué orden salieron sus partidas */
  let p = '', ven = [], a = 0, sigue = false; for (const c of l) { if (c.n > 3) { const y = (100 - c.g / c.n * 100).toFixed(1); p += `M${a} ${y}H${a + c.n}`; sigue = false; ven = []; } else for (let i = 0; i < c.n; i++) { ven.push(+(i < c.g)); if (ven.length > 10) ven.shift(); if (ven.length > 4) { p += `${sigue ? 'L' : 'M'}${(a + i + .5).toFixed(1)} ${(100 - media(ven) * 100).toFixed(1)}`; sigue = true; } } a += c.n; }
  return `<figure class="ev-g" data-id="${esc(id)}" data-d="${d}"><div class="ev-y" aria-hidden="true"><span>100</span><span>50</span><span>0</span></div><div class="ev-z"><i class="ev-m"></i>${T.map(t => { const s = evSuma(t.l), q = s.g / s.n; return `<button type="button" class="ev-b ${t.v === ult ? 'ult' : ''}" style="left:${pc(t.x / N)}%;width:${pc(s.n / N)}%" data-a="evVer" data-v="${esc(t.v)}" aria-label="${esc(evNombre(t.v))}: ganó ${s.g} de ${s.n}"><b>${esc(evNombre(t.v).replace('Lista ', ''))}</b><i class="${q > .84 ? 'alto' : ''}" style="--q:${q.toFixed(3)}"><u>${cien(q)}</u></i></button>`; }).join('')}<svg viewBox="0 0 ${N} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${p}"/></svg><i class="ev-x" hidden></i></div><div class="ev-t">${evMarcas(l)}</div><figcaption><span>${corta(l[0].f)}</span><span class="ley"><span class="k1">${T.length > 1 ? 'Cada versión' : 'Esta versión'}</span>${sigue || d !== 'ia' ? '<span class="k2">Últimas 10</span>' : '<span class="k2">Cada serie</span>'}</span><span>${corta(l.at(-1).f)}</span></figcaption><output class="ev-o" hidden></output></figure>`;
}
/* una marca por partida: arriba y verde si se ganó, abajo y roja si se perdió */
const evMarcas = l => l.map(c => Array.from({ length: c.n }, (_, i) => `<i class="${i < c.g ? 'g' : 'p'}"></i>`).join('')).join('');

/* Qué dice la comparación, sin exagerar: la versión de ahora contra las anteriores */
function evDice(id, d, l) {
  const E = evolucion(id), r = evRival(id), gano = d === 'ia' ? 'ganó' : 'ganaste', act = E.L[0]?.v, con = v => l.filter(x => x.v === v), v = con(act).length ? act : l.at(-1).v, A = con(v), O = l.filter(x => x.v !== v), a = evSuma(A), b = evSuma(O), por = s => s.n > 4 ? ` (${cien(s.g / s.n)} de cada 100)` : '';
  const cual = v === act ? `la ${evNombre(v)}, tu lista de ahora,` : v === '?' ? 'esa lista' : `la ${minus(evNombre(v))}, la última que se usó,`, antes = v === act ? '' : `La ${evNombre(act)}, tu lista de ahora, todavía no tiene partidas${r ? ` contra ${esc(r.q.n)}` : ' acá'}. `;
  if (!b.n) return `${antes}Con ${cual} ${gano} ${a.g} de ${a.n}${por(a)}. ${v === act ? 'Cuando cambies la lista, acá vas a ver si mejoró.' : 'No hay otra versión para comparar.'}`;
  const vistos = new Set(O.map(x => x.q.k)), iguales = evSuma(A.filter(x => vistos.has(x.q.k))).n / a.n, base = `${antes}Con ${cual} ${gano} ${a.g} de ${a.n}${por(a)}. Con las anteriores, ${b.g} de ${b.n}${por(b)}.`;
  return `${base} ${d === 'ia' && !r && iguales < .5 ? 'No se comparan parejo, porque les tocaron rivales distintos: elegí uno arriba.' : evCompara(a, b)}`;
}
function evCompara(a, b) {
  const z = s => ({ g: s.g, p: s.n - s.g }), p = a.g / a.n, q = b.g / b.n, mejor = p > q; if (distinto(z(a), z(b))) return `<b class="${mejor ? 't-verde' : 't-rojo'}">${mejor ? 'Mejoró' : 'Empeoró'}, y no parece casualidad.</b>`;
  if (Math.min(a.n, b.n) < 6) return 'Todavía son pocas para comparar.'; if (Math.abs(p - q) < .08) return '<b>Por ahora rinden parecido.</b>'; let k = 1; while (k < 61 && !distinto({ g: p * (a.n + k), p: (1 - p) * (a.n + k) }, z(b))) k++;
  return `<b>${mejor ? 'Viene mejor' : 'Viene peor'}, pero todavía puede ser casualidad: ${k < 61 ? `si sigue así, con unas ${Math.max(5, Math.ceil(k / 5) * 5)} partidas más se va a saber` : 'para estar seguros harían falta más de 60 partidas'}.</b>`;
}

/* Versión por versión, con los tres lugares al lado. Cada renglón se abre: qué cambió y contra quién jugó */
function evTabla(id, d) {
  const E = evolucion(id), por = Object.fromEntries(Object.keys(LUGARES).map(k => [k, evJunta(evVe(id, k), x => String(x.v))])), todas = new Map(); for (const k in por) for (const [v, l] of por[k]) todas.set(v, Math.max(todas.get(v) || 0, l.at(-1).t0));
  if (!todas.size) return ''; const act = String(E.L[0]?.v ?? ''); if (act && !todas.has(act)) todas.set(act, Infinity); const vs = [...todas].sort((a, b) => b[1] - a[1]).map(x => x[0]), ver = U.evTodas ? vs : vs.slice(0, 5);
  const de = v => E.L.find(x => String(x.v) === v) || E.raras.find(x => x.v === v), celda = (l, k) => { const s = evSuma(l || []); return `<span class="ev-c ${k === d ? 'on' : ''}">${s.n ? `${s.g} de ${s.n}<i class="barra"><u style="width:${cien(s.g / s.n)}%"></u></i>` : '<em>–</em>'}</span>`; };
  return `<div class="ev-v"><div class="ev-h" aria-hidden="true"><span>Versión</span>${Object.entries(LUGARES).map(([k, n]) => `<span class="${k === d ? 'on' : ''}">${n[0]}</span>`).join('')}</div>${ver.map((v, i) => { const x = de(v), ant = vs.slice(i + 1).find(de), l = por[d].get(v) || []; return `<details data-ver="${esc(v)}" ${U.evAbre === v ? 'open' : ''}><summary><span class="ev-n"><b>${esc(evNombre(v))}</b><small>${v === act ? 'la de ahora' : x?.f ? corta(x.f) : l.length ? corta(l[0].f) : ''}</small></span>${Object.keys(LUGARES).map(k => celda(por[k].get(v), k)).join('')}</summary><div>${evCambio(x, de(ant), ant)}${l.length ? `<h4>Contra quién</h4><p class="ev-q">${[...evJunta(l, y => y.q.k).values()].map(y => [y.at(-1).q.n, evSuma(y)]).sort((y, z) => z[1].n - y[1].n).map(([n, s]) => `<span>${esc(n)} <b>${s.g} de ${s.n}</b></span>`).join('')}</p>` : ''}</div></details>`; }).join('')}${vs.length > 5 ? btn(U.evTodas ? 'Ver menos' : `Ver las ${vs.length} versiones jugadas`, 'evTodas', '', 'mini fino') : ''}</div>`;
}
/* las cartas que cambiaron desde la versión anterior que se jugó, aunque en el medio haya habido otras */
function evCambio(x, y, ant) {
  if (!x) return '<p class="gris">No se guardó con qué lista se jugaron.</p>'; const raro = x.rara ? '<p class="gris">Esta lista no coincide con ninguna versión de tu mazo en swudb.</p>' : ''; if (!y) return raro || '<p class="gris">Es la primera que se jugó.</p>';
  const dif = (a, b) => [...a].map(([c, n]) => [n - (b.get(c) || 0), c]).filter(([n]) => n > 0).map(([n, c]) => `${n} ${c}`).join(','), t = cambios({ entra: dif(x.m, y.m), sale: dif(y.m, x.m) }); return `${raro}<h4>Qué cambió desde la ${esc(minus(evNombre(ant)))}</h4>${t || '<p class="gris">El mazo principal es el mismo: solo cambió el side.</p>'}`;
}
/* rival por rival, antes y ahora: tocás uno y se filtra todo */
function evCada(id, d, l) {
  const act = evolucion(id).L[0]?.v, v = l.some(x => x.v === act) ? act : l.at(-1)?.v, R = [...evJunta(l, x => x.q.k).values()].map(y => ({ q: y.at(-1).q, a: evSuma(y.filter(x => x.v !== v)), b: evSuma(y.filter(x => x.v === v)), n: evSuma(y).n })).sort((x, y) => y.n - x.n); if (R.length < 2 || !R.some(x => x.a.n) || !R.some(x => x.b.n)) return '';
  const c = s => `<td>${s.n ? `${s.g} de ${s.n}` : '–'}</td>`; return plegable('Rival por rival, antes y ahora', `<div class="scroll"><table class="ev-r"><thead><tr><th>Rival</th><th>Antes</th><th>${esc(evNombre(v))}</th></tr></thead><tbody>${R.slice(0, 30).map(x => `<tr><th><button type="button" data-a="evCon" data-k="${esc(x.q.k)}">${esc(x.q.n)}</button></th>${c(x.a)}${c(x.b)}</tr>`).join('')}</tbody></table></div>`);
}

Object.assign(ACC, {
  evDe: d => { U.evDe = d.v; pintar('evCuerpo'); }, evCon: d => { U.evR = d.k; pintar('mazoEvo'); }, evTodas: () => { U.evTodas = !U.evTodas; pintar('evCuerpo'); },
  /* tocar una franja abre su renglón, sin mover la pantalla */
  evVer: (d, b) => { const c = b.closest('.ev'); U.evAbre = d.v; $$('details[data-ver]', c).forEach(x => { x.open = x.dataset.ver === d.v; }); if (!$(`details[data-ver="${CSS.escape(d.v)}"]`, c)) { U.evTodas = true; pintar('evCuerpo'); } }
});
document.addEventListener('change', e => { if (e.target.dataset?.i === 'evR') { U.evR = e.target.value; pintar('evCuerpo'); } });
/* pasar por encima, o deslizar el dedo, dice qué partida es cada punto */
const evLee = e => {
  const g = e.target.closest?.('.ev-g'); $$('.ev-g').forEach(x => { if (x !== g) evFuera(x); }); if (!g) return; const z = $('.ev-z', g), c = z.getBoundingClientRect(), l = evVe(g.dataset.id, g.dataset.d), N = evSuma(l).n, p = entre(0, (e.clientX - c.left) / c.width, .9999); let i = Math.floor(p * N), k = 0; while (l[k] && i >= l[k].n) i -= l[k++].n; const x = l[k]; if (!x) return;
  const a = evSuma(l.slice(0, k)).n, o = $('.ev-o', g), r = $('.ev-x', g), uno = x.n === 1; o.innerHTML = unir(`<b>${uno ? x.g ? 'Ganada' : 'Perdida' : `Ganó ${x.g} de ${x.n}`}</b> contra ${esc(x.q.n)}<small>${corta(x.f)}, ${esc(minus(evNombre(x.v)))}${x.en ? `. ${esc(x.en)}` : ''}</small>`); o.hidden = r.hidden = false; r.style.left = `${(a + (uno ? .5 : x.n / 2)) / N * 100}%`; o.style.left = `${entre(0, (e.clientX - g.getBoundingClientRect().left) - o.offsetWidth / 2, g.clientWidth - o.offsetWidth)}px`;
};
const evFuera = g => { for (const s of ['.ev-o', '.ev-x']) { const x = $(s, g); if (x) x.hidden = true; } };
document.addEventListener('pointermove', evLee, { passive: true }); document.addEventListener('pointerdown', evLee, { passive: true });
alTema('partida resultado juego dojo batalla mazo mio rival', 'mazoEvo', 'evCuerpo');
