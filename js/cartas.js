/* Cartas: índice, dibujos, colección, «la busco», proxies y carteles. */
const RAREZA = { C: 'Común', U: 'Infrecuente', R: 'Rara', L: 'Legendaria', S: 'Especial' }, TIPO = { U: 'Unidad', E: 'Evento', G: 'Mejora', L: 'Líder', B: 'Base' };
const ASPECTO = { V: 'azul', C: 'verde', A: 'rojo', U: 'amarillo' };
let INDICE = null, PORNUM = null;
memoria.alTocar(t => { if (t === 'cartas') INDICE = null; });
function indice() {
  if (INDICE) return INDICE;
  INDICE = new Map(); PORNUM = new Map(); const grupos = [];
  /* las ediciones que salieron después las suma tu bot: «cartas/SET» trae los mismos renglones, con los rasgos al final */
  for (const l of [CARTAS_BASE, ...docs('cartas').map(([, x]) => texto(x?.l, 200000))].join('\n').split('\n')) {
    const [n, sub, r, t, c, a, nums, ras, gru] = l.split('|'); if (!/^[A-Z0-9]{2,5}:\d/.test(nums || '') || !TIPO[t]) continue; const g = nums.split(';').map(x => { const [s, ns] = x.split(':'); return [s, ns.split(',').map(Number)]; }), [set, [num]] = g[0], id = `${set}:${num}`;
    if (INDICE.has(id)) continue; INDICE.set(id, { id, set, num, n, sub, r, t, c, a, k: llano(n + ' ' + sub), ...(ras || gru ? { ras: [ras || '', gru || ''] } : {}) }); grupos.push([id, g]);
  }
  for (const id of INDICE.keys()) PORNUM.set(id, id);
  for (const [id, g] of grupos) for (const [s, ns] of g) for (const x of ns) if (!PORNUM.has(`${s}:${x}`)) PORNUM.set(`${s}:${x}`, id);
  return INDICE;
}
/* una carta tiene muchos números (versiones especiales, promos): «uno» lleva cualquiera al primero */
const uno = id => (indice(), PORNUM.get(id) || id || '');
const carta = id => indice().get(uno(id));
const nombreCarta = id => carta(id)?.n || texto(id, 40);
/* atras: la otra cara de un líder, la que muestra cuando está en la mesa como unidad */
const dibujo = (c, atras) => c.set ? `https://cdn.swu-db.com/images/cards/${c.set}/${String(c.num).padStart(3, '0')}${atras ? '-b' : ''}.png` : '';
const colorCarta = c => ASPECTO[[...(c.a || '')].find(x => ASPECTO[x])] || 'gris';
const acostada = c => c.t === 'L' && !c.atras || c.t === 'B';
/* un naipe propio, simple, que se tapa con el dibujo real cuando carga */
const naipe = (c, cls = '', atras = false) => { const ac = acostada(c) && !atras; return `<span class="naipe ${colorCarta(c)} ${cls} ${ac ? 'ac' : ''}"><span class="np-c">${c.c}</span><b>${esc(c.n)}</b><i>${esc(c.sub)}</i><span class="np-p">${TIPO[c.t]}<em>${c.set} ${c.num}</em></span>${REALES ? `<img src="${dibujo(c, atras)}" alt="${esc(c.n)}" loading="lazy" decoding="async" ${ac ? 'class="acostada"' : ''} data-real>` : ''}</span>`; };
/* una carta dentro de una lista: el naipe chico y al lado el texto */
const conCarta = (id, t, extra = '') => { const c = carta(id); return c ? `<li class="cc"><button type="button" class="nb" data-a="verCarta" data-id="${esc(c.id)}" aria-label="Ver ${esc(c.n)}">${naipe(c, 'mn')}</button><div><b>${esc(c.n)}</b>${t}</div>${extra}</li>` : ''; };

/* ---------- listas de mazos: «3 SOR:10,2 SHD:21» ---------- */
const leerLista = s => String(s || '').split(',').map(x => x.trim().match(/^(\d{1,2}) ([A-Z0-9]{2,5}:\d{1,4})$/)).filter(Boolean).map(m => [+m[1], uno(m[2])]).filter(([, c]) => carta(c));
const cuantas = l => l.reduce((s, [n]) => s + n, 0);

/* ---------- colección ---------- */
const coleccion = () => { const c = doc('coleccion/actual'); return objeto(c) && objeto(c.tengo) ? c : null; };
const limite = n => entre(0, Math.round(+n) || 0, 60);
const marca = id => ({ busca: 0, proxy: 0, falta: 0, ...(objeto(doc('marca/' + id)) ? doc('marca/' + id) : {}) });
function marcar(id, x) { const m = { ...marca(id), ...x }; m.busca = m.busca ? 1 : 0; m.proxy = limite(m.proxy); poner('marca/' + id, m); }
/* las C y U se dan por tenidas salvo que avises; de las demás cuenta lo que dice tu colección. null: todavía no lo sé */
function tengo(id) { const c = carta(id); if (!c) return 0; const m = marca(c.id); if (m.falta) return Math.max(0, 3 - m.falta); if ('CU'.includes(c.r) && c.t !== 'L') return 99; const k = coleccion(); return k ? Math.max(0, +k.tengo[c.id] || 0) : null; }
let _piden = null; memoria.alTocar(t => { if (t === 'mio' || t === 'mazo' || t === 'decision') _piden = null; });
/* qué carta usa qué mazo tuyo, y cuántas */
function piden() {
  if (_piden) return _piden; const r = new Map(); for (const id of misMazos()) { const m = mazo(id), l = [...leerLista(m.m), ...leerLista(m.s)], t = new Map(); for (const [n, c] of l) t.set(c, (t.get(c) || 0) + n); if (m.b && carta(m.b)) t.set(uno(m.b), 1); if (l.length) t.set(m.l, 1); for (const [c, n] of t) { const x = r.get(c) || { usa: 0, mazos: [] }; x.usa = Math.max(x.usa, n); x.mazos.push(id); r.set(c, x); } }
  return _piden = r;
}
const faltan = id => { const p = piden().get(uno(id)), t = tengo(id); return p && t !== null ? Math.max(0, p.usa - t) : 0; };
/* cuánto del mazo podés armar con lo que tenés: null si no cargaste tu colección */
function loQueTengo(m) { if (!coleccion()) return null; const t = new Map(); for (const [n, c] of [...leerLista(m.m), ...leerLista(m.s)]) t.set(c, (t.get(c) || 0) + n); let hay = 0, son = 0; const no = []; for (const [c, n] of t) { son += n; const x = Math.min(n, tengo(c) ?? 0); hay += x; if (x < n) no.push([n - x, c]); } return { hay, son, p: son ? hay / son : 0, no }; }
/* los líderes primero y después las bases: al fondo de la lista nadie los encuentra */
const PRIMERO = { L: 0, B: 1 }, adelante = l => [...l].sort((a, b) => (PRIMERO[carta(a).t] ?? 2) - (PRIMERO[carta(b).t] ?? 2));
const enLista = () => adelante([...new Set([...piden().keys(), ...docs('marca').filter(([, m]) => objeto(m) && (m.busca || m.proxy || m.falta)).map(([id]) => uno(id))])].filter(carta));
const buscadas = () => enLista().filter(id => marca(id).busca).map(carta);
const aProxiar = () => enLista().filter(id => marca(id).proxy > 0).map(id => ({ ...carta(id), x: marca(id).proxy }));
/* un mazo entero con sus copias: el líder, la base, y las cartas del mazo y del side */
function cartasDelMazo(m) { const t = new Map(); for (const id of [m.l, m.b]) if (carta(id)) t.set(uno(id), 1); for (const [n, c] of [...leerLista(m.m), ...leerLista(m.s)]) t.set(c, (t.get(c) || 0) + n); return [...t].map(([c, n]) => [n, c]); }
/* lo que te falta para armarlo, con el líder y la base. null: no cargaste tu colección */
const faltaDe = m => coleccion() ? cartasDelMazo(m).map(([n, c]) => [n - Math.min(n, tengo(c) ?? 0), c]).filter(([n]) => n) : null;

/* ---------- vista ---------- */
B.cole = () => { const c = coleccion(); return `<h2>Tu colección</h2><div class="cole">${cara('grievous', 's')}<div><p><b>${c ? 'Según swudb' : 'Todavía no la cargaste'}</b></p><p class="gris">${c ? `${esc(c.archivo || 'Archivo')}: ${+c.copias} copias de ${+c.cartas} cartas, leídas ${cuando(c.f)}.${c.nuevas ? ` Sumaste ${+c.nuevas} desde la vez anterior.` : ''}` : 'En swudb, exportá tu colección a un archivo CSV y subilo acá. Solo miro las S, R y L: las C y U doy por hecho que las tenés.'}</p>${U.archivo ? `<p class="hecho mal">${esc(U.archivo)}</p>` : ''}<div class="botones"><label class="btn lleno mini arch">${ic('subir')}${c ? 'Volver a leer mi colección' : 'Subir archivo de swudb'}<input type="file" accept=".csv,.txt,text/csv,text/plain" data-i="csv"></label>${enlace('https://swudb.com/collection/', 'Abrir mi colección en swudb')}</div></div></div>`; };
/* cuántas copias van en la hoja, al lado de su título en el menú */
B.nProxies = () => { const n = aProxiar().reduce((s, c) => s + c.x, 0); return n ? ` (${n})` : ''; };
B.hallado = () => { const q = llano(U.busca); if (q.length < 2) return ''; const l = buscar(q);
  return l.length ? `<ul class="hall">${l.map(c => `<li><button type="button" class="nb" data-a="verCarta" data-id="${c.id}" aria-label="Ver ${esc(c.n)}">${naipe(c, 'mn')}</button><span><b>${esc(c.n)}</b><small>${esc(c.sub)}${c.sub ? ', ' : ''}${c.set} ${c.num}</small></span>${btn('La busco', 'hallBusca', `data-id="${c.id}" aria-pressed="${!!marca(c.id).busca}"`, 'mini')}${btn('Proxy', 'hallProxy', `data-id="${c.id}" aria-pressed="${!!marca(c.id).proxy}"`, 'mini')}</li>`).join('')}</ul>` : '<p class="gris">No encontré ninguna con ese nombre.</p>'; };
function buscar(q) {
  const l = [], m = q.match(/^([a-z0-9]{3,4}) ?(\d{1,4})$/), ex = m && (indice(), PORNUM.get(`${m[1].toUpperCase()}:${+m[2]}`)); if (ex) l.push(carta(ex));
  const ps = q.split(' '); for (const c of indice().values()) { if (ps.every(p => c.k.includes(p)) && c.id !== ex) l.push(c); if (l.length > 400) break; }
  return l.sort((a, b) => (b.id === ex) - (a.id === ex) || b.k.startsWith(q) - a.k.startsWith(q) || (piden().has(b.id) - piden().has(a.id)) || a.n.localeCompare(b.n)).slice(0, 6);
}
const visibles = () => enLista().filter(id => U.filtro === 'todas' || (U.filtro === 'lideres' ? carta(id).t in PRIMERO : U.filtro === 'busco' ? marca(id).busca : U.filtro === 'faltan' ? faltan(id) : U.filtro === 'extras' ? !piden().has(id) : piden().get(id)?.mazos.includes(U.filtro)));
B.naipes = () => { const extras = enLista().some(id => !piden().has(id)), con = misMazos().filter(i => mazo(i).m), f = [['todas', 'Todas'], ['lideres', 'Líderes y bases'], ['faltan', 'Me faltan'], ['busco', 'Busco'], ...con.map(i => [i, mazo(i).n]), ...(extras ? [['extras', 'Agregadas']] : [])]; if (!f.some(([k]) => k === U.filtro)) U.filtro = !U.filtro && buscadas().length ? 'busco' : !U.filtro && coleccion() ? 'faltan' : 'todas'; const l = visibles();
  return `<div class="p-cab"><h2>Las cartas de tus mazos</h2><div class="chips">${f.map(([k, n]) => `<button type="button" data-a="filtro" data-v="${esc(k)}" aria-pressed="${U.filtro === k}">${esc(n)}</button>`).join('')}</div></div><ul class="gal">${(U.masCartas === U.filtro ? l : l.slice(0, 24)).map(id => { const c = carta(id), m = marca(id), p = piden().get(id), q = faltan(id), t = tengo(id);
    return `<li class="${m.proxy ? 'px' : ''}"><button type="button" class="nb" data-a="verCarta" data-id="${id}" aria-label="Ver ${esc(c.n)}">${naipe(c)}</button><div class="gt"><b>${esc(c.n)}</b><small>${RAREZA[c.r]}, ${c.set} ${c.num}</small><small class="${q ? 'falta' : ''}">${p ? q ? `Te ${q === 1 ? 'falta' : 'faltan'} ${q} de ${p.usa} para ${esc(unirY(p.mazos.map(i => mazo(i).n)))}` : t === null ? `Van ${p.usa} en ${esc(unirY(p.mazos.map(i => mazo(i).n)))}` : `Tenés ${p.usa === 1 ? 'la' : 'las ' + p.usa} de ${esc(unirY(p.mazos.map(i => mazo(i).n)))}` : t === null || t > 60 ? 'La agregaste vos' : `Tenés ${t}`}</small>
    <div class="gb"><button type="button" class="ti han" data-a="busco" data-id="${id}" aria-pressed="${!!m.busca}">${ic('buscar')}La busco</button>${m.proxy ? `<span class="paso px" role="group" aria-label="Copias en la hoja de proxies" title="En la hoja de proxies">${ic('copia')}${btn('−', 'proxy', `data-id="${id}" data-v="-1" aria-label="Una copia menos"`)}<b>${m.proxy}</b>${btn('+', 'proxy', `data-id="${id}" data-v="1" aria-label="Una copia más"`)}</span>` : `<button type="button" class="ti nala" data-a="proxy" data-id="${id}" data-v="1">${ic('copia')}Proxy</button>`}</div></div></li>`; }).join('') || `<li class="gris">${U.filtro === 'faltan' ? coleccion() ? 'No te falta ninguna.' : 'Cargá tu colección y te digo cuáles te faltan.' : U.filtro === 'busco' ? 'No marcaste ninguna como buscada.' : 'Todavía no hay cartas: vinculá un mazo de swudb o buscá una carta arriba.'}</li>`}</ul>${l.length > 24 && U.masCartas !== U.filtro ? `<div class="botones">${btn(`Ver las ${l.length}`, 'masCartas')}</div>` : ''}`; };
/* un líder tiene dos caras: al imprimirlo van las dos, una al lado de la otra */
const conDorso = l => l.flatMap(c => c.t === 'L' ? [c, { ...c, id: c.id + '-b', atras: true }] : [c]);
const paginas = l => { const s = conDorso(l.flatMap(c => Array(c.x).fill(c))), r = []; for (let i = 0; i < s.length; i += 9) r.push(s.slice(i, i + 9)); return r; };
/* un renglón para elegir: el tilde la suma a la hoja, y con los botones cambiás cuántas copias van */
const renglonHoja = (id, n, pie = '') => { const c = carta(id), m = marca(id); return `<li><label><input type="checkbox" data-i="multi" data-id="${id}" data-n="${n}" ${m.proxy ? 'checked' : ''}><span${c.sub ? ` title="${esc(c.sub)}"` : ''}><b>${esc(c.n)}</b><small>${c.t in PRIMERO ? TIPO[c.t] + ', ' : ''}${c.set} ${c.num}</small></span></label>${m.proxy ? `<span class="paso">${btn('−', 'proxy', `data-id="${id}" data-v="-1" aria-label="Una copia menos"`)}<b>${m.proxy}</b>${btn('+', 'proxy', `data-id="${id}" data-v="1" aria-label="Una copia más"`)}</span>` : `<small>${pie}</small>`}</li>`; };
B.hoja = () => { const l = aProxiar(), b = buscadas(), van = adelante([...new Set([...b, ...l].map(c => c.id))]), con = misMazos().filter(k => mazo(k).m), n = l.reduce((s, c) => s + c.x, 0), pg = paginas(l), i = Math.min(U.hoja || 0, Math.max(0, pg.length - 1)), hayFalta = [...piden().keys()].some(faltan);
  return `<div class="p-cab"><h2>Hoja de proxies</h2><span class="gris">la arma Nala Se</span></div>
  <div class="hj"><div>${con.length ? `<h3>Elegí de un mazo, con su líder y su base</h3><div class="chips">${con.map(k => `<button type="button" data-a="elegir" data-id="${esc(k)}">${esc(mazo(k).n)}</button>`).join('')}</div>` : ''}
    <h3>Tildá las que van <small>las que buscás y las que ya sumaste</small></h3>${van.length ? `<ul class="multi hp-l">${van.map(id => renglonHoja(id, Math.max(1, faltan(id)), faltan(id) ? `te ${faltan(id) === 1 ? 'falta' : 'faltan'} ${faltan(id)}` : '')).join('')}</ul>` : '<p class="gris">Todavía no hay ninguna. También podés tocar «Proxy» en cualquier carta.</p>'}
    <div class="botones">${b.length ? btn('Todas las que busco', 'todasProxy', '', 'mini') : ''}${hayFalta ? btn('Sumar todo lo que me falta', 'faltanProxy', '', 'mini') : ''}${n ? btn('Vaciar la hoja', 'vaciar', '', 'mini fino') : ''}</div>
    <p class="total"><b class="gran">${n}</b> ${n === 1 ? 'copia' : 'copias'} en <b class="gran">${pg.length}</b> ${pg.length === 1 ? 'hoja' : 'hojas'} A4</p>${btn(ic('imprimir') + 'Armar la hoja para imprimir', 'armar', n ? '' : 'disabled', 'lleno grande')}</div>
    <div class="vista">${a4(pg[i] || [])}${pg.length > 1 ? `<div class="chips">${pg.map((_, k) => `<button type="button" data-a="hojaN" data-v="${k}" aria-pressed="${k === i}">Hoja ${k + 1}</button>`).join('')}</div>` : ''}<p class="gris">Tamaño real: 63 por 88 milímetros, con guías para cortar.</p></div></div>`; };
const a4 = l => `<div class="a4">${l.length ? '' : '<p class="a4-v">Elegí una carta y aparece acá</p>'}${Array.from({ length: 9 }, (_, i) => l[i] ? `<div class="celda">${naipe(l[i], 'pr', l[i].atras)}</div>` : '<div class="celda vacia"></div>').join('')}</div>`;
B.cartel = () => { const b = buscadas(), av = docs('aviso').filter(([, a]) => objeto(a) && a.t).sort(porFecha).slice(0, 5);
  return `<div class="p-cab"><h2>Se busca</h2><span class="gris">lo arma Han Solo</span></div><div class="cartel"><p class="ct-t">Se busca</p>${b.length ? `<ul>${b.slice(0, 8).map(c => `<li><b>${Math.max(1, faltan(c.id))}</b><span>${esc(c.n)}<small>${esc(c.sub)}${c.sub ? ', ' : ''}${c.set} ${c.num}</small></span></li>`).join('')}</ul>` : '<p>Marcá «La busco» en una carta.</p>'}<p class="ct-p">Compro o cambio</p></div>
  <div class="botones">${btn(ic('bajar') + 'Descargar la imagen', 'cartelPng', b.length ? '' : 'disabled', 'lleno')}${btn('Copiar el texto', 'copiarTxt', b.length ? '' : 'disabled')}</div>${U.copiado ? `<p class="hecho">${esc(U.copiado)}</p>` : ''}
  <h3>Lo que vio en el grupo</h3>${av.length ? av.map(([, a]) => `<div class="aviso">${cara('han', 's')}<p><b>${esc(texto(a.t, 300))}</b><small>${esc([texto(a.q, 200).replace(/\.\s*$/, ''), a.f ? cuando(a.f) : ''].filter(Boolean).join(', '))}</small></p></div>`).join('') : '<p class="gris">Todavía nada. Cuando Han Solo vea que alguien vende una carta que buscás, el aviso aparece acá. Comprar, comprás vos.</p>'}`; };
VISTAS.cartas = ([parte] = []) => `${heroe({ foto: 'h-halcon', jefe: null, color: 'amarillo', t: 'Cartas', lema: 'Han Solo busca las que te faltan. Mientras tanto, Nala Se te imprime las que elijas.', extra: `<p class="duo">${cara('han', 'm')}${cara('nala', 'm')}${cara('grievous', 'm')}</p>` })}${partes('cartas', [
  ['tus', 'Tus cartas', () => `<section class="panel b-azul busq"><label class="campo">Buscar cualquier carta publicada<input type="search" data-i="busca" placeholder="Nombre o número, por ejemplo Luke o JTL 9" value="${esc(U.busca)}" autocomplete="off"></label><div data-b="hallado">${B.hallado()}</div></section>${bloque('naipes', 'panel b-amarillo')}`],
  ['proxies', `Proxies<span data-b="nProxies">${B.nProxies()}</span>`, () => bloque('hoja', 'panel b-amarillo')],
  ['busca', 'Se busca', () => bloque('cartel', 'panel b-gris')],
  ['coleccion', 'Tu colección', () => bloque('cole', 'panel b-azul')]
], parte)}<p class="gris creditos">Lista de cartas: SWU Base. ${REALES ? 'Dibujos: se cargan desde SWU-DB, la base pública de la comunidad.' : 'En la app de tu GitHub, cada carta aparece con su dibujo real.'} Las cartas y sus dibujos son de Lucasfilm y Fantasy Flight Games.</p>`;
alTema('coleccion marca mio mazo', 'cole', 'nProxies', 'hallado', 'naipes', 'hoja', 'cartel'); alTema('aviso', 'cartel');

/* una carta en grande */
function verCarta(id, encima) {
  const c = carta(id); if (!c) return; const m = marca(c.id), p = piden().get(c.id);
  dialogo(`<div class="vc ${acostada(c) ? 'ac' : ''}">${naipe(c, 'gr')}<div><h2>${esc(c.n)}</h2>${c.sub ? `<p class="gris">${esc(c.sub)}</p>` : ''}<p>${TIPO[c.t]}${c.c ? `, cuesta ${c.c}` : ''}. ${RAREZA[c.r]}, ${c.set} ${c.num}.</p>${p ? `<p>La usa ${esc(unirY(p.mazos.map(i => mazo(i).n)))}: ${p.usa === 1 ? 'una copia' : p.usa + ' copias'}.</p>` : ''}
    <div class="botones">${btn('La busco', 'hallBusca', `data-id="${c.id}" aria-pressed="${!!m.busca}"`, 'mini')}${btn(m.proxy ? `En la hoja: ${m.proxy}` : 'Proxy', 'hallProxy', `data-id="${c.id}" aria-pressed="${!!m.proxy}"`, 'mini')}${enlace(`https://swudb.com/card/${c.set}/${String(c.num).padStart(3, '0')}`, 'Verla en swudb')}</div>${sabeDe(c.id)}<div class="botones">${btn('Cerrar', 'cerrar', '', 'fino')}</div></div></div>`, 'ancha', encima);
}

/* ---------- leer archivos ---------- */
function leerColeccion(txt) {
  indice(); const ls = txt.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim()); if (!ls.length) return null;
  const sep = [';', '\t', ','].sort((a, b) => ls[0].split(b).length - ls[0].split(a).length)[0];
  const partir = l => { const r = []; let x = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (c === '"') { if (q && l[i + 1] === '"') { x += '"'; i++; } else q = !q; } else if (c === sep && !q) { r.push(x); x = ''; } else x += c; } r.push(x); return r.map(s => s.trim()); };
  const cab = partir(ls[0]).map(s => llano(s).replace(/ /g, '')), col = (...n) => cab.findIndex(c => n.includes(c));
  const iS = col('set', 'setcode', 'expansion', 'edicion'), iN = col('cardnumber', 'number', 'cardno', 'collectornumber', 'numero', 'num'), iC = col('count', 'quantity', 'qty', 'owned', 'cantidad', 'normal', 'copies'), iF = col('foil');
  if (iS < 0 || iN < 0) return null;
  const hay = {}; let copias = 0, sueltas = 0;
  for (const l of ls.slice(1)) { const f = partir(l), s = (f[iS] || '').toUpperCase(), n = parseInt(f[iN], 10); let k = iC < 0 ? 1 : parseInt(f[iC], 10) || 0; if (iF >= 0 && iF !== iC && /^\d+$/.test(f[iF])) k += +f[iF]; if (!s || !n || k <= 0) continue; const id = PORNUM.get(`${s}:${n}`); if (id) { hay[id] = Math.min(999, (hay[id] || 0) + k); copias += k; } else sueltas += k; }
  return Object.keys(hay).length ? { tengo: hay, copias, sueltas, cartas: Object.keys(hay).length } : null;
}
/* lee un mazo pegado como texto o como el JSON que exportan swudb y Karabast */
function leerMazo(txt) {
  indice(); const m = [], s = [], no = []; let l = '', b = '', lado = m;
  const va = (id, k) => { const c = carta(id); if (c.t === 'L') l ||= c.id; else if (c.t === 'B') b ||= c.id; else lado.push([entre(1, Math.round(k) || 1, 60), c.id]); };
  if (/^\s*\{/.test(txt)) try {
    const j = JSON.parse(txt), una = x => { if (!objeto(x) || typeof x.id !== 'string') return; const [e, n] = x.id.split(/[_:-]/), id = PORNUM.get(`${String(e).toUpperCase()}:${+n}`); id ? va(id, x.count ?? 1) : no.push(x.id); };
    for (const [k, v] of Object.entries(j)) { lado = /side/i.test(k) ? s : m; Array.isArray(v) ? v.forEach(una) : una(v); } return { l, b, m, s, no, n: texto(j.metadata?.name, 80) };
  } catch { }
  for (const l0 of txt.split(/\r?\n/)) {
    const x = l0.trim(); if (!x || /^(\/\/|#)/.test(x)) continue; if (/^side(board)?\b.{0,12}$/i.test(x)) { lado = s; continue; } if (/^(deck|main|leaders?|base|mazo|ground units|space units|events?|upgrades?|metadata)\b.{0,14}$/i.test(x)) { lado = m; continue; }
    const g = x.match(/^(\d{1,2})\s*(?:x|\|)?\s*(.+)$/i), k = g ? +g[1] : 1, t = (g ? g[2] : x).trim(), cod = t.match(/\b([A-Z0-9]{3,4})[\s_#:-]+0*(\d{1,4})\b/);
    let id = cod && PORNUM.get(`${cod[1]}:${+cod[2]}`);
    if (!id) { const q = llano(t.replace(/\|/g, ' ')); let mejor = null; for (const c of indice().values()) { if (c.k === q) { mejor = c; break; } if (!mejor && llano(c.n) === q) mejor = c; } id = mejor?.id; }
    id ? va(id, k) : no.push(t);
  }
  return { l, b, m, s, no, n: '' };
}
const escribirLista = l => { const t = new Map(); for (const [n, c] of l) t.set(c, (t.get(c) || 0) + n); return [...t].map(([c, n]) => `${n} ${c}`).join(','); };
/* el formato que aceptan swudb y Karabast */
const codigo = id => { const c = carta(id); return `${c.set}_${String(c.num).padStart(3, '0')}`; };
const exportarMazo = m => JSON.stringify({ metadata: { name: m.n, author: 'Holocrón' }, leader: { id: codigo(m.l), count: 1 }, ...(m.b ? { base: { id: codigo(m.b), count: 1 } } : {}), deck: leerLista(m.m).map(([count, c]) => ({ id: codigo(c), count })), sideboard: leerLista(m.s).map(([count, c]) => ({ id: codigo(c), count })) }, null, 2);

/* ---------- documento para imprimir ---------- */
const CSS_HOJA = `*{box-sizing:border-box;margin:0}@page{size:A4;margin:0}body{background:#5b6470;font:500 16px/1.4 "Segoe UI",Arial,sans-serif;color:#111}header{position:sticky;top:0;background:#070A0F;color:#F3F6F8;padding:14px 20px;display:flex;flex-wrap:wrap;gap:10px 20px;align-items:center;justify-content:space-between}header b{color:#FFD84A}button{font:700 16px "Segoe UI",Arial,sans-serif;background:#FFD84A;color:#14100A;border:0;padding:11px 20px;cursor:pointer}`;
const CSS_PAPEL = `.h{width:210mm;height:297mm;background:#fff;margin:8mm auto;position:relative;overflow:hidden;color:#111;font:500 16px/1.4 "Segoe UI",Arial,sans-serif}.g{position:absolute;left:10.5mm;top:16.5mm;width:189mm;height:264mm;display:grid;grid-template:repeat(3,88mm)/repeat(3,63mm)}.c{position:relative;width:63mm;height:88mm;overflow:hidden;outline:.2mm dashed #777;outline-offset:-.1mm;padding:5mm;text-align:center;display:flex;flex-direction:column;justify-content:center;gap:2mm}.c strong{font-size:5mm;line-height:1.15}.c small{font-size:3.4mm}.c img{position:absolute;left:0;top:0;width:63mm;height:88mm;max-width:none;object-fit:fill}.c img.a{width:88mm;height:63mm;left:-12.5mm;top:12.5mm;transform:rotate(90deg)}@media print{.h{margin:0;break-after:page}.h:last-child{break-after:auto}.h *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
const pliegos = l => paginas(l).map(p => `<div class="h"><div class="g">${p.map(c => `<div class="c"><strong>${esc(c.n)}</strong><small>${esc(c.sub)}</small><small>${TIPO[c.t]}${c.atras ? ', desplegado' : ''}${c.c ? `, cuesta ${c.c}` : ''}</small><small>${c.set} ${c.num}</small><img src="${dibujo(c, c.atras)}" alt=""${acostada(c) ? ' class="a"' : ''}></div>`).join('')}</div></div>`).join('');
function hojaHTML(l) {
  const pg = paginas(l), n = l.reduce((s, c) => s + c.x, 0);
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hoja para imprimir</title><style>${CSS_HOJA}${CSS_PAPEL}@media print{body{background:#fff}header{display:none}}</style></head><body><header><span><b>${cant(n, 'copia', 'copias')} en ${cant(pg.length, 'hoja', 'hojas')} A4.</b> Imprimí al 100 %, sin «ajustar a la página».</span><button type="button" id="i">Imprimir o guardar en PDF</button></header>${pliegos(l)}<script>document.querySelectorAll('img').forEach(function(i){i.addEventListener('error',function(){i.remove()});if(i.complete&&!i.naturalWidth)i.remove()});var b=document.getElementById('i');if(b)b.addEventListener('click',function(){print()})<\/script></body></html>`;
}
/* entrega un archivo: directo en la app o, en claude.ai, con el permiso de descargas de la página */
let bajar = null;
async function entregar(nombre, blob) {
  if (DONDE === 'app') { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'Listo: quedó en tus descargas.'; }
  try { bajar ||= await window.claude?.use?.('downloads'); } catch { }
  if (!bajar) return 'Acá no puedo descargar. Probá desde la app.';
  try { await bajar.save({ filename: nombre, data: blob }); return 'Listo: quedó en tus descargas.'; } catch (e) { return e?.code === 'declined' ? 'No se descargó nada.' : 'No se pudo descargar. Probá de nuevo en un rato.'; }
}
function armarHoja() {
  const l = aProxiar(), pg = paginas(l), n = l.reduce((s, c) => s + c.x, 0); if (!n) return;
  dialogo(`<h2>Tu hoja está lista</h2><p>${cant(n, 'copia', 'copias')} en ${cant(pg.length, 'hoja', 'hojas')} A4, a tamaño real y con guías para cortar.${l.some(c => c.t === 'L') ? ' Los líderes van con sus dos caras.' : ''}${DONDE === 'app' ? ' Para la imprenta, mandá el Word y pedí que lo impriman al 100 %, sin ajustar a la página.' : ''}</p>
    <div class="botones">${DONDE === 'app' ? btn(ic('bajar') + 'Descargar en Word', 'bajarWord', '', 'lleno') + btn(ic('imprimir') + 'Imprimir o guardar en PDF', 'imprimir') : btn(ic('bajar') + 'Descargar con los dibujos reales', 'bajarHoja', '', 'lleno')}${btn('Cerrar', 'cerrar', '', 'fino')}</div><p class="hecho" data-r hidden></p><div class="pliego">${pg.map(a4).join('')}</div>`, 'ancha', dlg.open);
}
/* imprime desde la misma página: así anda también en el celular */
async function imprimirHoja(aviso) {
  $('#papel')?.remove(); const p = document.createElement('div'); p.id = 'papel'; p.innerHTML = `<style>${CSS_PAPEL}</style>` + pliegos(aProxiar()); document.body.append(p);
  const im = $$('img', p); im.forEach(i => i.addEventListener('error', () => i.remove())); aviso(`Cargando ${cant(im.length, 'dibujo', 'dibujos')}.`);
  await Promise.race([Promise.all(im.map(i => i.complete ? 0 : new Promise(r => { i.addEventListener('load', r); i.addEventListener('error', r); }))), new Promise(r => setTimeout(r, 20000))]); im.filter(i => i.complete && !i.naturalWidth).forEach(i => i.remove());
  aviso('Listo. En la ventana de impresión elegí tamaño real, o 100\u00a0%.'); document.body.classList.add('imprime'); const fin = () => { document.body.classList.remove('imprime'); p.remove(); }; addEventListener('afterprint', fin, { once: true }); print();
}
const textoCartel = () => `Busco estas cartas de Star Wars: Unlimited:\n${buscadas().map(c => `• ${Math.max(1, faltan(c.id))} ${c.n}${c.sub ? ', ' + c.sub : ''} (${c.set} ${c.num})`).join('\n')}\nCompro o cambio. ¡Gracias!`;
async function cartelPNG() {
  await document.fonts?.ready; const l = buscadas().slice(0, 8), W = 1080, H = 420 + l.length * 118 + 170, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), F = "'Saira Condensed','Arial Narrow',sans-serif", K = "'Barlow Semi Condensed',Arial,sans-serif";
  g.fillStyle = '#070A0F'; g.fillRect(0, 0, W, H); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${.15 + r() * .6})`; const t = r() * 2.4; g.fillRect(r() * W, r() * H, t, t); }
  g.strokeStyle = '#FFD84A'; g.lineWidth = 8; g.strokeRect(34, 34, W - 68, H - 68); g.fillStyle = '#FFD84A'; g.textAlign = 'center'; g.font = `800 190px ${F}`; g.fillText('SE BUSCA', W / 2, 236); g.fillStyle = '#F3F6F8'; g.font = `600 42px ${K}`; g.fillText('Cartas de Star Wars: Unlimited', W / 2, 312); g.textAlign = 'left';
  l.forEach((x, i) => { const y = 376 + i * 118; g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(84, y, W - 168, 100); g.fillStyle = '#FFD84A'; g.font = `800 70px ${F}`; g.fillText(String(Math.max(1, faltan(x.id))), 112, y + 75); g.fillStyle = '#F3F6F8'; let z = 50; do g.font = `700 ${z}px ${F}`; while (g.measureText(x.n).width > 780 && (z -= 2) > 26); g.fillText(x.n, 190, y + 50); g.fillStyle = '#BECAD5'; g.font = `500 29px ${K}`; g.fillText([x.sub, `${x.set} ${x.num}`].filter(Boolean).join(', '), 190, y + 86, 780); });
  g.fillStyle = '#FFD84A'; g.textAlign = 'center'; g.font = `700 58px ${F}`; g.fillText('Compro o cambio', W / 2, H - 92); return new Promise(ok => c.toBlob(ok, 'image/png'));
}
