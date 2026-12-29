/* Núcleo: formatos, íconos y piezas chicas que usan todas las vistas. */
const DONDE = window.HOLOCRON_DONDE || 'app';      // 'app' en GitHub, 'claude' en la vista previa privada
const REALES = DONDE === 'app';                    // en claude.ai no se pueden cargar los dibujos de las cartas
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const objeto = x => !!x && typeof x === 'object' && !Array.isArray(x);
const lista_ = x => Array.isArray(x) ? x : [];
const texto = (x, max = 4000) => typeof x === 'string' ? x.slice(0, max) : typeof x === 'number' ? String(x) : '';
/* corta un texto largo en una palabra entera */
const recorta = (x, n) => { const t = texto(x, 4000).trim(); return t.length <= n ? t : t.slice(0, n - 1).replace(/[\s,;:.]*\S*$/, '') + '…'; };
const nro = (x, si = 0) => { const n = typeof x === 'string' ? parseFloat(x.replace(',', '.')) : +x; return Number.isFinite(n) ? n : si; };
const entre = (a, x, b) => Math.max(a, Math.min(b, x));
const num = (x, d = 1) => (+x).toFixed(d).replace('.', ',');
const signo = (x, d = 1) => { const r = +Math.abs(x).toFixed(d); return (r ? x > 0 ? '+' : '−' : '') + num(r, d); };
const cien = p => Math.round(p * 100);
const pct = p => cien(p) + '\u00a0%';
const cant = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const cantG = n => cant(n, 'ganada', 'ganadas'), cantP = n => cant(n, 'perdida', 'perdidas');
const unirY = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + (/^h?i/i.test(a.at(-1)) ? ' e ' : ' y ') + a.at(-1);
const minus = s => s.charAt(0).toLowerCase() + s.slice(1), mayus = s => s.charAt(0).toUpperCase() + s.slice(1);
const llano = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/* fechas: los días van como AAAA-MM-DD, en la hora de quien mira */
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const z2 = n => String(n).padStart(2, '0');
const diaDe = d => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`;
const hoy = () => diaDe(new Date());
const ahora = () => new Date().toISOString();
const esDia = f => /^\d{4}-\d{2}-\d{2}/.test(f || '');
const fecha = f => { const t = String(f || ''); if (t.length > 10) { const d = new Date(t); return isNaN(d) ? new Date(0) : d; } const [a, m, d] = t.split('-').map(Number); return new Date(a || 1970, (m || 1) - 1, d || 1); };
const elDia = f => diaDe(fecha(f));
const corta = f => { const d = fecha(f); return `${d.getDate()}/${d.getMonth() + 1}`; };
const larga = f => { const d = fecha(f); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const diasDesde = f => esDia(f) ? Math.max(0, Math.round((fecha(hoy()) - fecha(elDia(f))) / 864e5)) : 999;
const sumarDias = (f, n) => { const d = fecha(elDia(f)); d.setDate(d.getDate() + n); return diaDe(d); };
const hora = f => { const d = fecha(f); return `${z2(d.getHours())}:${z2(d.getMinutes())}`; };
const cuando = f => { if (!esDia(f)) return 'sin fecha'; const n = diasDesde(f), h = String(f).length > 10 ? ` a las ${hora(f)}` : ''; return n === 0 ? `hoy${h}` : n === 1 ? `ayer${h}` : `el ${corta(f)}${h}`; };
const idNuevo = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* los nombres con guion no se parten al final del renglón. Solo en lo que se lee: adentro de una etiqueta o de un cuadro de texto se guardaría con un carácter de más */
const unir = h => h.replace(/<textarea[\s\S]*?<\/textarea>|<[^>]*>|\b(BB|K|C|R2|L3|Qui|Obi|SWU|YT|T)-(?=(?:8|2SO|3PO|D2|37|Gon|Wan|DB|6)\b)/g, (x, a) => a ? a + '-\u2060' : x);

/* fotos: las del paquete privado (o, en la vista previa, los archivos de al lado). Sin foto se usa el emblema propio */
const FOTOS = window.HOLOCRON_IMG || {};
const foto = k => FOTOS[k] || '';
const EMBLEMA = {
  vos: '<circle cx="24" cy="17" r="8"/><path d="M8 44c1-11 7-16 16-16s15 5 16 16z"/>', vacante: '<path d="M22 12h4v10h10v4H26v10h-4V26H12v-4h10z"/>', dojo: '<path d="M10 8l12 13-3 3L8 11zM38 8L26 21l3 3 11-13zM19 27l3 3-9 9-4 1 1-4zM29 27l-3 3 9 9 4 1-1-4z"/>', dooku: '<path d="M10 8l12 13-3 3L8 11zM38 8L26 21l3 3 11-13zM19 27l3 3-9 9-4 1 1-4zM29 27l-3 3 9 9 4 1-1-4z"/>',
  centro: '<path d="M24 5l5 14 14 5-14 5-5 14-5-14L5 24l14-5z"/>', hyperspace: '<circle cx="24" cy="24" r="5"/><path d="M24 4v9M24 35v9M4 24h9M35 24h9M10 10l6 6M32 32l6 6M38 10l-6 6M16 32l-6 6"/>', consejo: '<circle cx="24" cy="24" r="8"/><path d="M24 4v5M24 39v5M4 24h5M39 24h5M9.9 9.9l3.5 3.5M34.6 34.6l3.5 3.5M38.1 9.9l-3.5 3.5M13.4 34.6l-3.5 3.5"/><path d="M15 24a9 9 0 0 1 18 0" opacity=".55"/>', jocasta: '<path d="M24 13C19 8 12 7 5 8.5v28c7-1.500 14-.5 19 4.500 5-5 12-6 19-4.500v-28C36 7 29 8 24 13zM24 13v28M11 16.500c3 0 5.500.5 8 2M11 23c3 0 5.500.5 8 2M37 16.500c-3 0-5.500.5-8 2M37 23c-3 0-5.500.5-8 2"/>',
  mando: '<path d="M24 4l17 10v20L24 44 7 34V14zM24 14l9 5v10l-9 5-9-5V19z"/>', sense: '<path d="M4 24c6-10 13-14 20-14s14 4 20 14c-6 10-13 14-20 14S10 34 4 24z"/><circle cx="24" cy="24" r="6"/>', mazo: '<path d="M10 10l18-5 10 30-18 6zM30 8l9 2-4 24"/>'
};
function cara(id, tam = 'm', color) {
  const a = agente(id), c = color || a.color || 'oro', grande = tam === 'l' || tam === 'xl', f = foto((grande ? 'g-' : 'c-') + id) || foto('c-' + id), n = a.n || id;
  if (f) return `<span class="cara ${tam} ${c}"><img src="${esc(f)}" alt="${esc(n)}" loading="lazy" decoding="async"></span>`;
  if (a.lider && REALES) return `<span class="cara carta ${tam} ${c}"><svg viewBox="0 0 48 48" aria-hidden="true">${EMBLEMA.mazo}</svg><i><img src="${dibujo(carta(a.lider) || {})}" alt="${esc(n)}" loading="lazy" decoding="async" data-real></i></span>`;
  if (a.lider) return `<span class="cara letra ${tam} ${c}" role="img" aria-label="${esc(n)}"><b>${esc(n.replace(/^(the|the client) /i, '').slice(0, 2))}</b></span>`;
  return `<span class="cara sin ${tam} ${c}" role="img" aria-label="${esc(n)}"><svg viewBox="0 0 48 48" aria-hidden="true">${EMBLEMA[id] || EMBLEMA[a.eq] || EMBLEMA.mazo}</svg></span>`;
}
const IC = {
  ajustes: '<path d="M4 7h8M17 7h3M4 17h3M12 17h8"/><circle cx="14.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>',
  buscar: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>', copia: '<path d="M8 8h11v12H8zM5 16V4h11"/>', leer: '<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v4.5h-4.5"/>', subir: '<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>', bajar: '<path d="M12 4v12M7 11l5 5 5-5M4 16v4h16v-4"/>',
  hoy: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>', mazos: '<path d="M4 7l9-3 6 15-9 3zM16 6l4 1-2 12"/>', cartas: '<path d="M6 3h12v18H6zM9 7h6M9 11h6"/>', rivales: '<path d="M12 3l8 4v6c0 4-3 7-8 8-5-1-8-4-8-8V7zM9 11l6 0M12 8v6"/>', mas: '<path d="M4 7h16M4 12h16M4 17h16"/>', enlace: '<path d="M9 5H5v14h14v-4M13 4h7v7M20 4l-9 9"/>', enviar: '<path d="M4 12l16-8-6 17-3-7z"/>', si: '<path d="M5 13l4 4L19 7"/>', no: '<path d="M6 6l12 12M18 6L6 18"/>', imprimir: '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z"/>', video: '<path d="M4 5h16v14H4zM10 9l5 3-5 3z"/>',
  ir: '<path d="M4 12h15M13 6l6 6-6 6"/>', volver: '<path d="M20 12H5M11 6l-6 6 6 6"/>', ojo: '<path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/>', reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', lapiz: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', nota: '<path d="M5 3h10l4 4v14H5zM9 11h6M9 15h6"/>', partida: '<path d="M4 5h16v14H4zM12 5v14M7 9h2M7 12h2M15 9h2M15 12h2"/>', llave: '<circle cx="8" cy="14" r="4.5"/><path d="M11.5 11L20 3M16 7l3 3"/>', celu: '<path d="M7 2h10v20H7zM11 19h2"/>', tabla: '<path d="M4 5h16v14H4zM4 10h16M10 5v14"/>', dojo: '<path d="M5 3l9 10M19 3l-9 10M14 13l-4 0M8 14l-4 5M16 14l4 5M6 21l-3-2M18 21l3-2"/>'
};
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || IC.enlace}</svg>`;
const REAL = t => `<p class="dato real">${t}</p>`, ESTIMA = t => `<p class="dato ej">${t}</p>`;
const pips = (v, c = '') => `<span class="pips ${c}" role="img" aria-label="${num(v)} de 10">${Array.from({ length: 10 }, (_, i) => `<i style="--v:${entre(0, v - i, 1).toFixed(2)}"></i>`).join('')}</span>`;
const segura = u => /^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '';
const enlace = (u, t, k = 'enlace') => segura(u) ? `<a class="fuente" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic(k)}<span>${esc(t)}</span></a>` : t ? `<span class="fuente sin">${esc(t)}</span>` : '';
const btn = (t, a, d = '', cls = '') => `<button type="button" class="btn ${cls}" data-a="${a}" ${d}>${t}</button>`;
const irA = (t, v, cls = '') => `<a class="btn ${cls}" href="#${v}">${t}</a>`;

/* vistas: el estado de lo que se está mirando y los bloques, que se vuelven a pintar solos cuando cambia la memoria */
const U = { filtro: '', busca: '', historia: 0, paso: 0, apuntes: 'todos', torneo: 64, pliegos: {} };
const B = {}, VISTAS = {}, LUEGO = {}, ACC = {}, CAMBIA = {}, RESUMEN = {};
const bloque = (k, cls = '', tag = 'section', arg = '') => `<${tag} class="${cls}" data-b="${k}"${arg ? ` data-arg="${esc(arg)}"` : ''}>${B[k](arg)}</${tag}>`;
/* si estabas leyendo lo último de la charla, lo sigue mostrando, y lo que habías abierto queda abierto */
function pintar(...ks) { for (const k of ks) $$(`[data-b="${k}"]`).forEach(e => { const f = document.activeElement, abajo = e.matches('.hilo') && e.scrollHeight - e.scrollTop - e.clientHeight < 90; if (!(e.contains(f) && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && f.type !== 'checkbox')) { const ren = () => $$('details > summary', e), antes = new Map(ren().map(s => [s.textContent, s.parentNode.open])); e.innerHTML = unir(B[k](e.dataset.arg || '')); if (antes.size) ren().forEach(s => { if (antes.has(s.textContent)) s.parentNode.open = antes.get(s.textContent); }); } if (abajo) bajarHilo(e); }); for (const k of ks) if (RESUMEN[k]) $$(`[data-res="${k}"]`).forEach(e => { e.innerHTML = unir(RESUMEN[k](e.dataset.arg)); }); }
const heroe = ({ foto: f, jefe, color, t, lema, dice, extra = '' }) => `<header class="heroe b-${color}"><div class="cine">${foto(f) ? `<img src="${esc(foto(f))}" alt="">` : '<span class="estrellas"></span>'}</div>
  <div class="hc">${jefe ? `<button type="button" class="hjefe" data-a="ficha" data-id="${jefe}" aria-label="Ver a ${agente(jefe).n}">${foto('j-' + jefe) ? `<span class="cara xl ${color}"><img src="${esc(foto('j-' + jefe))}" alt="${agente(jefe).n}"></span>` : cara(jefe, 'xl', color)}</button>` : ''}<div class="ht"><h1>${t}</h1>${lema ? `<p class="lema">${lema}</p>` : ''}${dice ? `<p class="dice"><b class="t-${color}">${agente(jefe).n}</b> <span>«${dice}»</span></p>` : ''}${extra}</div></div></header>`;
const vacio = (t, extra = '') => `<div class="vacio"><p>${t}</p>${extra}</div>`;
/* subsecciones: cada página muestra una parte por vez y la dirección dice cuál («#mazo/obiwan/rivales»). Sin nada, va la primera */
const partes = (base, l, cual) => { const i = Math.max(0, l.findIndex(x => x[0] === cual)); return `<nav class="subm" aria-label="Partes de esta página">${l.map(([k, n], j) => `<a href="#${base}${j ? '/' + k : ''}" data-a="parte" ${j === i ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav><div class="parte">${l[i][2]()}</div>`; };
/* un panel que se abre y se cierra. Cerrado muestra el título y, en un renglón, lo más importante de adentro. Se acuerda de cómo lo dejaste */
const pliego = (k, color, t, id = '', abierto = false) => { const si = U.pliegos[k] ?? abierto; return `<section class="panel b-${color} plg"><h2><button type="button" data-a="pliega" data-k="${k}" data-id="${esc(id)}" aria-expanded="${si}"><span>${t}</span>${RESUMEN[k] ? `<small data-res="${k}" data-arg="${esc(id)}">${RESUMEN[k](id)}</small>` : ''}</button></h2>${si ? bloque(k, '', 'div', id) : ''}</section>`; };
const plegable = (t, dentro, cls = '') => `<details class="${cls}"><summary>${t}</summary><div>${dentro}</div></details>`;
