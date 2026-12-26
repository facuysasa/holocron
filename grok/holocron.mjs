#!/usr/bin/env node
/* El Holocrón desde la línea de comandos: con esto tu Grok Bot lee y escribe en la misma memoria que ve la app.
   Es un solo archivo, no instala nada y necesita Node 18 o más nuevo. Empezá por «node holocron.mjs ayuda».

   Para las cuentas usa los módulos de la propia app, que baja del sitio: los números de los agentes son los mismos de la pantalla.
   Qué se guarda, quién lo escribe y cómo se cierra el ciclo está en CONTRATO.md. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITIO = 'https://facuysasa.github.io/holocron/';
const AQUI = process.env.HOLOCRON_DIR || path.dirname(fileURLToPath(import.meta.url));
const en = (...p) => path.join(AQUI, ...p);
class Corte extends Error { }
const di = (...x) => console.log(...x);

/* ---------- archivos de esta carpeta ----------
   llave.json    la llave de este bot. No se muestra ni se copia a ningún lado
   memoria.json  la última copia de la base, para trabajar rápido y sin internet
   copia/        lo mismo en archivos sueltos, para buscar con cualquier herramienta. Se lee, no se edita
   app/          los módulos de la app que hacen las cuentas, y la mesa del Dojo
   dojo/         la batalla que se está jugando, para poder seguirla si se corta */
const leerJson = (f, si) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return si; } };
function escribirArchivo(f, t, modo) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, t, modo ? { mode: modo } : undefined); fs.renameSync(tmp, f);
}
let C = leerJson(en('llave.json'), {});
const guardarLlave = () => escribirArchivo(en('llave.json'), JSON.stringify(C, null, 1), 0o600);

/* ---------- lo que se escribe después de la orden ---------- */
const BANDERAS = new Set(['todo', 'igual', 'mio', 'sin-guardar', 'solo-lista', 'otra']), OP = {}, PAL = [];
for (let i = 2, a = process.argv; i < a.length; i++) {
  if (!a[i].startsWith('--')) { PAL.push(a[i]); continue; }
  const [k, ...v] = a[i].slice(2).split('='); OP[k] = v.length ? v.join('=') : BANDERAS.has(k) ? true : a[++i] ?? '';
}
const ORDEN = PAL.shift() || 'ayuda';
if (OP.zona) C.zona = OP.zona;
process.env.TZ = C.zona || 'America/Argentina/Buenos_Aires';

/* ---------- red ---------- */
async function red(u, o = {}, segundos = 40) {
  let r; try { r = await fetch(u, { ...o, signal: AbortSignal.timeout(segundos * 1000) }); } catch (e) { throw new Corte(`No pude llegar a ${new URL(u).host}: ${e.cause?.code || e.name}`); }
  return r;
}
async function bajarTexto(u, segundos) { const r = await red(u, {}, segundos); if (!r.ok) throw new Corte(`${u} contestó ${r.status}`); return r.text(); }
async function bajarJson(u) { const r = await red(u, { headers: { accept: 'application/json' } }); if (!r.ok) throw new Corte(`${u} contestó ${r.status}`); return r.json(); }
const deBase = u => (String(u || '').trim().match(/^(https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+|http:\/\/(?:localhost|127\.0\.0\.1):\d+)(?:\/|$)/i) || [])[1] || '';

/* llama a una función de la base. Las tablas no se ven desde afuera: solo existen las funciones de base.sql */
async function pedir(f, a = {}) {
  if (!C.u || !C.k) throw new Corte('Este bot todavía no está conectado. Corré «conectar» con la dirección y la clave pública que muestra la app en Conexión.');
  const r = await red(`${C.u}/rest/v1/rpc/holocron_${f}`, { method: 'POST', headers: { apikey: C.k, 'Content-Type': 'application/json' }, body: JSON.stringify(a) }), x = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Corte(x?.code === '28000' ? 'La base no reconoce a este bot: falta aprobarlo o lo sacaron. Corré «estado».' : `La base contestó ${r.status}: ${x?.message || 'sin explicación'}`), { code: x?.code });
  return x;
}
const con = (f, a = {}) => pedir(f, { llave: C.llave, ...a });

/* ---------- la memoria ---------- */
let M = null, sinRed = '';
const abrirMemoria = () => M ||= leerJson(en('memoria.json'), { desde: 0, docs: {} });
const archivoDe = k => en('copia', k.startsWith('informe/') ? k + '.md' : k + '.json');
function copiar(claves) {
  for (const k of claves) {
    const v = M.docs[k]?.v, f = archivoDe(k);
    if (v == null) { fs.rmSync(f, { force: true }); continue; }
    escribirArchivo(f, k.startsWith('informe/') ? `<!-- ${k}, de ${v.de || '?'}, ${v.f || 'sin fecha'} -->\n${v.x || ''}\n` : JSON.stringify(v, null, 1) + '\n');
  }
}
const guardarMemoria = () => escribirArchivo(en('memoria.json'), JSON.stringify(M));
/* trae lo que cambió desde la última vez. Sin internet sigue con la copia */
async function bajar() {
  abrirMemoria(); const nuevas = [];
  try {
    for (; ;) {
      const r = await con('leer', { desde: M.desde, limite: 400 });
      for (const d of r.docs) if (!d.k.startsWith('foto/')) { M.docs[d.k] = { v: d.v, n: d.n, q: d.q, f: d.f }; nuevas.push(d.k); }
      M.desde = r.n; if (!r.mas) break;
    }
  } catch (e) { if (e.code || !Object.keys(M.docs).length) throw e; sinRed = e.message; di(`Aviso: ${e.message}. Uso la copia que ya tenía.\n`); }
  if (nuevas.length) { guardarMemoria(); copiar(nuevas); }
  return nuevas;
}
/* lo que decide el jugador no lo escribe un bot: la base tampoco lo aceptaría */
const DEL_JUGADOR = ['ajuste', 'mio', 'marca', 'coleccion', 'foto', 'guia'];
async function subir(l) {
  if (!l.length) return; if (sinRed) throw new Corte('No guardé nada: no hay conexión con la base. Probá de nuevo en un rato.');
  for (let i = 0; i < l.length;) {
    const p = []; let peso = 0; while (i < l.length && p.length < 200) { const n = JSON.stringify(l[i].v ?? null).length; if (p.length && peso + n > 900000) break; peso += n; p.push(l[i++]); }
    const r = await con('escribir', { docs: p }), f = new Date().toISOString(); p.forEach((d, j) => M.docs[d.k] = { v: d.v, n: r[j].n, q: C.nombre, f });
  }
  guardarMemoria(); copiar(l.map(d => d.k));
}

/* ---------- la calculadora: los módulos de la app, corriendo acá ---------- */
const MODULOS = ['cartas-base', 'rasgos', 'meta', 'partidas', 'nucleo', 'memoria', 'cartas', 'swudb', 'cuentas', 'equipo', 'replay', 'aprender', 'mazo', 'cruce', 'gustos', 'vistas', 'hyper', 'vueltas', 'hojas', 'dojo', 'chat', 'conexion'];
async function modulos() {
  const sitio = OP.sitio || C.sitio || SITIO; if (!/^https?:/.test(sitio)) return path.join(sitio, 'js');
  const dir = en('app', 'js'), marca = en('app', 'version.txt'); let [ver, visto] = ['', 0]; try { [ver, visto] = fs.readFileSync(marca, 'utf8').split('|'); } catch { }
  /* esta herramienta puede necesitar módulos que la anterior no conocía: si falta alguno se baja, aunque la versión sea la misma */
  const faltan = () => MODULOS.filter(m => !fs.existsSync(path.join(dir, m + '.js')));
  if (!ver || faltan().length || Date.now() - visto > 3 * 36e5 || ORDEN === 'actualizar') {
    try {
      const v = ((await bajarTexto(`${sitio}sw.js?${Date.now()}`)).match(/CAJA = '([^']+)'/) || [])[1]; if (!v) throw new Corte('El sitio no dice qué versión tiene');
      for (const m of v !== ver ? MODULOS : faltan()) escribirArchivo(path.join(dir, m + '.js'), await bajarTexto(`${sitio}js/${m}.js?${v}`));
      if (v !== ver && ver) di('La app cambió de versión. Corré «actualizar» para renovar también esta herramienta y el contrato.\n');
      escribirArchivo(marca, `${v}|${Date.now()}`);
    } catch (e) { if (!ver || faltan().length) throw new Corte(`No pude bajar la calculadora. ${e.message}`); }
  }
  return dir;
}
let T = null, ctx = null;
const PIEZAS = 'doc docs poner memoria objeto lista_ texto nro num cien signo cant unirY minus corta larga cuando hoy ahora fecha elDia diasDesde sumarDias hora llano segura uno carta nombreCarta colorBase leerLista cuantas TIPO meta metaLocal DEL_META RIVALES masJugados mazo misMazos esMio partidas partida partidasDe ladoDe jugue otroLado quienEs PUBLICO nombreCorto bueno buenoLocal cruceDe conoce ganancia mias top8 ficha ejemplo versiones versionDe enTusManos semana medirHoy cuesta numeros curva EVIDENCIA NIVEL AGENTES EQUIPOS JEFES agente plantel espias hablaCon modo MODOS principal golpes raro frase combo combos combosDe salio cuentaCombo estadoCombo sinExplicar claveRaro seguimiento medirConsejos seVe aplico pronostico consejos preguntas propuestas decision respuesta dondeTrabajar aCiegas prioridad fuentesDe candidatos gustos gustaria perfil porQueEs paraVos conocerte preguntasPorDia TIENTA ESTILOS DINAMICAS TOPES VOTO personaje apodo gente losQue nombreGusto vistos enCola pedidos atencion mensajes esperando vueltas planear trabajos resumen agenda proximas sinEstudiar haceRato enCuanto DEJA ritmo enMinutos hechoDe informe Replay Swudb guardarLista paraGuardar coleccion buscadas aProxiar loQueTengo tengo hojaDe practicaDe saberDojo preparado listaNueva combosDojo entreCuanto delMazo sumarPractica loQueSeVio juego juegos dojoSinVer dojo batallas batalla enQueVa VA idBatalla POR_BATALLA docsDeBatalla mejoresBatallas conclusion cambiosPor'.split(' ');
async function motor() {
  if (T) return T; const dir = await modulos(), nada = () => { };
  ctx = vm.createContext({
    window: { matchMedia: () => ({ matches: false }) }, document: { querySelectorAll: () => [], querySelector: () => null, addEventListener: nada, body: { dataset: {} } }, location: { protocol: 'https:', origin: 'https://holocron.invalid', pathname: '/', hash: '' },
    navigator: { userAgent: 'Bot' }, addEventListener: nada, setInterval: () => 0, setTimeout: (f, ms) => ms ? 0 : setTimeout(f, 0), clearTimeout, console, URL, Blob, Response, DecompressionStream, TextDecoder, TextEncoder, AbortSignal, fetch, btoa, atob, crypto: crypto.webcrypto
  });
  for (const m of MODULOS) vm.runInContext(fs.readFileSync(path.join(dir, m + '.js'), 'utf8'), ctx, { filename: m + '.js' });
  T = vm.runInContext(`({${PIEZAS.join(',')}})`, ctx);
  T.memoria.semilla(Object.fromEntries(Object.entries(M?.docs || {}).filter(([, d]) => d.v != null).map(([k, d]) => [k, d.v]))); return T;
}
/* deja que las listas guardadas en la calculadora se enteren de lo que se acaba de escribir */
const asentar = () => new Promise(r => setTimeout(r, 2));
/* sube lo que las piezas de la app dejaron escrito */
async function subirPendientes() { const l = T.memoria.pendientes().filter(d => ![...DEL_JUGADOR, 'decision', 'respuesta'].includes(d.k.split('/')[0])); await subir(l.map(({ k, v }) => ({ k, v }))); T.memoria.confirmar(l.map(d => ({ k: d.k, p: d.p, n: M.docs[d.k].n }))); return l.map(d => d.k); }
const abrir = async () => { const n = await bajar(); await motor(); return n; };

/* ---------- formas: qué lleva cada documento ---------- */
const FECHA = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/, DIA = /^\d{4}-\d{2}-\d{2}$/;
const es = {
  texto: (max = 1000) => x => typeof x !== 'string' || !x.trim() ? 'tiene que ser un texto' : x.length > max ? `tiene ${x.length} letras y entran ${max}` : '',
  numero: (a, b) => x => typeof x === 'number' && x >= a && x <= b ? '' : `tiene que ser un número entre ${a} y ${b}`,
  uno: (...l) => x => l.includes(x) ? '' : `tiene que ser uno de estos: ${l.join(', ')}`,
  fecha: x => FECHA.test(x) && !isNaN(Date.parse(x)) ? '' : 'va como 2026-12-25 o 2026-12-25T09:30:00-03:00',
  agente: x => esAgente(x) ? '' : `no hay ningún agente «${x}». Los nombres cortos salen de «agentes»`,
  mazo: x => T.mazo(x) ? '' : `no hay ningún mazo «${x}». Los nombres cortos salen de «agentes»`,
  mio: x => T.esMio(x) ? '' : `«${x}» no es un mazo del jugador. Son: ${T.misMazos().join(', ')}`,
  rival: x => T.RIVALES().includes(x) || x === 'resto' || T.mazo(x) && !T.esMio(x) ? '' : `«${x}» no es un rival conocido`,
  carta: x => typeof x === 'string' && /^[A-Z0-9]{2,5}:\d{1,4}$/.test(x) && T.carta(x) ? '' : `«${x}» no es una carta. Van como HMW:166: buscá el código con «carta nombre»`,
  enlace: x => /^https:\/\/[^\s<>"']{4,600}$/.test(x) ? '' : 'tiene que ser un enlace que empiece con https://',
  lista: x => typeof x === 'string' && T.leerLista(x).length === x.split(',').length ? '' : 'va como «3 HMW:166,2 LOF:138» y hay cartas que no reconozco',
  clave: x => /^[a-z]+(\/[A-Za-z0-9._|:-]{1,90}){1,5}$/.test(x) ? '' : `«${x}» no es una clave de la memoria`,
  si: x => x === true || x === 1 ? '' : 'va true, o no se pone',
  varios: (f, max = 12) => x => !Array.isArray(x) ? 'tiene que ser una lista' : x.length > max ? `tiene ${x.length} y entran ${max}` : x.map((y, i) => (m => m && `el ${i + 1}.º: ${m}`)(f(y))).filter(Boolean)[0] || '',
  forma: campos => x => typeof x !== 'object' || !x || Array.isArray(x) ? `tiene que ser un objeto con ${Object.keys(campos).join(', ')}` : revisar(x, campos).join('; ')
};
const esAgente = x => !!T.AGENTES[x] || !!T.mazo(x) || T.objeto(T.doc('agente/' + x));
/* «!» adelante: obligatorio */
function revisar(v, campos) {
  const mal = []; for (const [k, f] of Object.entries(campos)) { const falta = k[0] === '!', n = falta ? k.slice(1) : k; if (v[n] == null) { if (falta) mal.push(`falta «${n}»`); continue; } const m = f[0](v[n]); if (m) mal.push(`«${n}» ${m}`); }
  for (const k in v) if (!campos[k] && !campos['!' + k]) mal.push(`«${k}» no existe en este documento. Lleva: ${Object.keys(campos).map(x => x.replace('!', '')).join(', ')}`);
  return mal;
}
const CERT = [es.uno('dato', 'cuenta', 'estimacion'), 'dato: se vio en una partida, una tabla o un texto oficial. cuenta: sale de una cuenta exacta. estimacion: lo cree un especialista y falta comprobarlo'];
const CIERRA = [es.varios(es.clave, 200), 'qué queda atendido con esto: «respuesta/…», «decision/…», «partida/…», «medicion/…». Es lo que saca cosas de «novedades»'];
const ENLACES = [es.varios(es.forma({ '!u': [x => es.enlace(x) && !/^[a-z]+(\/[\w-]+)*$/.test(x) ? 'va un enlace https o una página de la app, como «cruce/obiwan/lando»' : ''], t: [es.texto(80)] }), 8), 'botones: [{"u":"https://…","t":"Ver el video"}]. «u» también puede ser una página de la app'];
const F = [es.fecha, 'cuándo. Si falta, va la hora de ahora'], DE = [es.agente, 'quién lo escribe. Si falta, va el de --de'];
const SENAL_COMBO = x => { const l = Array.isArray(x) ? x : [x]; for (const s of l) { const m = !T.objeto(s) ? 'cada señal es un objeto' : es.uno('repite', 'entra', 'dano', 'juntas')(s.t) || (s.t !== 'juntas' && es.carta(s.c)) || (s.con && es.carta(s.con)) || (s.t === 'dano' && es.numero(1, 60)(s.min)); if (m) return m; } return ''; };
const SENAL = x => {
  if (!T.objeto(x)) return 'tiene que ser un objeto'; const n = es.numero(1, 20), f = { baja: () => es.carta(x.c) || n(x.hasta), nobaja: () => es.carta(x.c) || n(x.antes), lider: () => x.desde == null && x.hasta == null ? 'lleva «desde» o «hasta»' : (x.desde != null && n(x.desde)) || (x.hasta != null && n(x.hasta)) || '', combo: () => T.combo(x.id) ? '' : `no existe el combo «${x.id}»`, mazo: () => es.mio(x.mazo), lista: () => (x.con && es.lista(x.con)) || (x.sin && es.lista(x.sin)) || (x.con || x.sin ? '' : 'lleva «con» o «sin»'), inicia: () => '' }[x.t];
  return f ? f() : `«t» tiene que ser uno de estos: baja, nobaja, lider, combo, mazo, lista, inicia`;
};
const FRASES = [es.varios(es.forma({ '!t': [es.texto(500)], por: [es.texto(60)], u: [es.enlace], cert: CERT }), 10)];
const TIPOS = es.uno('video', 'partida', 'noticia', 'tabla', 'lista', 'red', 'informe');
/* lo que la hoja de un mazo dice de sus cartas */
const CARTAS = (max = 16) => es.varios(es.carta, max), MANO = x => /^([1-9]|1[0-2])$/.test(x) ? '' : `«${x}» no es una mano, de 1 a 12`;
const porClave = (clave, valor, ej) => x => !T.objeto(x) ? `va como ${ej}` : Object.entries(x).map(([k, v]) => clave(k) || (m => m && `«${k}»: ${m}`)(valor(v))).filter(Boolean)[0] || '';
const FORMAS = {
  aprende: { que: 'Un aprendizaje: una sola idea, con su fuente. Es la pieza que hace crecer al equipo.', campos: { '!t': [es.texto(700), 'qué se aprendió, en una o dos frases que sirvan para jugar'], '!de': DE, '!fuente': [es.texto(300), 'enlace, o el número de un informe'], cert: CERT, mazo: [es.mio, 'para cuál de los mazos del jugador'], rival: [es.rival, 'de qué rival habla'], cambio: [es.varios(es.clave, 12), 'qué documentos cambiaste gracias a esto. Si está vacío, el ciclo quedó abierto'], cartas: [es.varios(es.carta, 8), 'de qué cartas habla: aparece en la ficha de cada una'], cierra: CIERRA, f: F },
    ej: ['aprende/2026-12-26-lando-raddus', { t: 'Lando azul baja a Raddus en la mano 7 en cuatro de cada diez partidas. Guardá la salida hasta ahí.', de: 'lando', fuente: 'https://www.youtube.com/watch?v=O55optJsS24', cert: 'dato', mazo: 'obiwan', rival: 'lando', cambio: ['cruce/obiwan/lando'], cartas: ['LAW:18'], f: '2026-12-26T10:20:00-03:00' }] },
  visto: { que: 'Algo que se miró, haya servido o no. Aparece en la página de R2-D2.', campos: { '!t': [es.texto(200), 'qué era'], '!por': [es.agente, 'quién lo miró'], '!tipo': [TIPOS, 'video, partida, noticia, tabla, lista, red o informe'], res: [es.texto(600), 'qué dejó, en una frase'], para: [es.varios(es.agente, 6), 'a quién le sirvió'], u: [es.enlace, 'dónde está'], nada: [es.si, 'true si no aportó nada nuevo'], cierra: CIERRA, f: F },
    ej: ['visto/yt-O55optJsS24', { t: 'Por qué Lando azul ganó en Oviedo', por: 'bb8', tipo: 'video', u: 'https://www.youtube.com/watch?v=O55optJsS24', res: 'Explica cuándo se guarda el líder y qué descarta contra mazos agresivos.', para: ['lando', 'obiwan'], f: '2026-12-26T10:05:00-03:00' }] },
  cruce: { clave: 'cruce/<mazo del jugador>/<rival>', que: 'El plan de un mazo del jugador contra un rival: es la página que más mira antes de jugar.', campos: { est: [es.numero(2, 98), 'cuántas de cada 100 cree el especialista que gana. Pesa como 10 partidas: no la infles'], cert: [es.texto(300), 'en palabras, en qué se basa la estimación'], ganar: [...FRASES, 'cómo se gana, de lo más a lo menos importante: [{"t":"…","por":"LANDO-023","cert":"estimacion"}]'], consejos: [...FRASES, 'recomendaciones sueltas, con la misma forma'], cuidado: [es.varios(x => !Array.isArray(x) || x.length !== 2 ? 'va como ["LAW:18","por qué"]' : es.carta(x[0]) || es.texto(300)(x[1]), 12), 'cartas para cuidarse: [["LAW:18","por qué"]]'], mano: [x => !T.objeto(x) ? 'va como {"4":["qué hacés","qué hace el rival"]}' : Object.entries(x).map(([k, v]) => !/^\d{1,2}$/.test(k) ? `«${k}» no es un número de mano` : Array.isArray(v) && v.length <= 2 && v.every(y => typeof y === 'string' && y.length <= 400) ? '' : `la mano ${k} va como ["qué hacés","qué hace el rival"]`).filter(Boolean)[0] || '', 'el mano por mano ideal'], side: [es.forma({ entra: [es.varios(x => Array.isArray(x) && x.length === 2 && x[0] > 0 ? es.carta(x[1]) : 'va como [2,"HMW:166"]', 10)], sale: [es.varios(x => Array.isArray(x) && x.length === 2 && x[0] > 0 ? es.carta(x[1]) : 'va como [2,"HMW:166"]', 10)], inicia: [es.uno('Empezar', 'Ceder la iniciativa')], t: [es.texto(400)] }), 'qué cartas entran y salen, y si conviene empezar'], guarda: [es.varios(es.texto(200), 8), 'qué manos guardar'], gana: [es.texto(30), 'código de la partida que mejor muestra cómo se gana'], pierde: [es.texto(30), 'código de la que mejor muestra cómo se pierde'], de: DE, f: F },
    ej: ['cruce/obiwan/lando', { est: 41, cert: 'Vi doce partidas y tus ocho', ganar: [{ t: 'Presionalo entre las manos 4 y 7.', por: 'LANDO-003', cert: 'dato' }], cuidado: [['LAW:18', 'Si queda libre con la mano llena, el partido es suyo.']], mano: { 4: ['Guardá a Obi-Wan una mano más.', 'Baja a Kanan'] }, side: { entra: [[2, 'HMW:166']], sale: [[2, 'LOF:138']], inicia: 'Empezar', t: 'Solo si juega Tatooine.' }, de: 'obiwan' }] },
  combo: { que: 'Dos o más cartas que juntas hacen algo que solas no. La app lo busca sola en cada partida con la señal.', campos: { '!n': [es.texto(80), 'nombre corto'], '!que': [es.texto(400), 'qué logra, en una frase'], '!mazo': [es.mazo, 'de quién es'], '!cartas': [es.varios(es.carta, 6), 'las cartas que lo forman'], '!pasos': [es.varios(es.texto(500), 12), 'cómo se hace, paso por paso'], '!por': [es.varios(es.texto(600), 8), 'por qué funciona, con lo que dice cada carta en tus palabras. Nunca copies su texto'], cuando: [es.texto(600), 'el mejor momento'], corta: [es.texto(600), 'qué lo corta'], '!senal': [SENAL_COMBO, 'cómo se reconoce en una partida: {"t":"repite","c":"HMW:166"} la carta pegó más veces que sus copias; {"t":"entra","c":…} pegó en la mano en que entró; {"t":"dano","c":…,"min":14} hizo ese daño en una mano; {"t":"juntas"} bajaron todas en la misma mano. «con» exige que otra carta ya se haya jugado. Pueden ir varias en una lista'], '!estado': [es.uno('visto', 'explicado', 'confirmado'), 'visto: pasó y no lo entendés. explicado: tenés una explicación. confirmado: solo si el jugador dijo que sí'], de: DE, fuentes: [ENLACES[0], 'de dónde salió: [{"u":"https://…","t":"…"}]'], cierra: CIERRA, f: F },
    ej: ['combo/ejemplo', { n: 'Gungi que no para', que: 'Pega varias veces en la misma mano.', mazo: 'lukeR', cartas: ['HMW:166', 'LOF:138'], pasos: ['Ponele Sith Holocron a Gungi.', 'Atacá y elegí hacerle 2 de daño a él mismo.'], por: ['Gungi se vuelve a preparar cuando recibe daño, si descartás una carta.'], senal: [{ t: 'repite', c: 'HMW:166' }], estado: 'explicado', de: 'lukeR' }] },
  consejo: { que: 'Una propuesta de Yoda para el jugador. Lleva un pronóstico y una señal, y la app mide sola si se cumplió.', campos: { '!t': [es.texto(400), 'la propuesta, con la voz de Yoda'], '!por': [es.texto(700), 'en qué se basa, con números'], cert: CERT, mazo: [es.mio, 'qué mazo'], rival: [es.rival, 'si vale solo contra uno'], pron: [es.forma({ '!de': [es.numero(0, 100)], '!a': [es.numero(0, 100)], '!n': [es.numero(3, 60)] }), 'cuánto gana hoy de cada 100, cuánto debería ganar y en cuántas partidas se mide: {"de":44,"a":50,"n":8}'], senal: [SENAL, 'cómo se ve en una partida que lo aplicó: {"t":"lider","desde":5}, {"t":"baja","c":"HMW:166","hasta":3}, {"t":"nobaja","c":…,"antes":5}, {"t":"combo","id":…}, {"t":"mazo","mazo":"lukeR"}, {"t":"lista","con":"2 HMW:166","sin":"LOF:138"}, {"t":"inicia"}. Tiene que ser algo que se decide, nunca un resultado'], mide: [es.texto(300), 'si no se puede ver en una partida, qué le vas a preguntar'], enlaces: ENLACES, de: DE, cierre: [es.forma({ '!f': [es.fecha], '!t': [es.texto(500)] }), 'cuando terminó de medirse: qué pasó y qué se corrigió'], cierra: CIERRA, f: F },
    ej: ['consejo/ejemplo', { t: 'Guardar a tu líder una mano más, contra Lando debes.', por: 'Perdiste las ocho que jugaste, y en todas lo desplegaste en la mano 4. Nunca probaste esperar.', cert: 'estimacion', mazo: 'obiwan', rival: 'lando', pron: { de: 44, a: 50, n: 8 }, senal: { t: 'lider', desde: 5 }, enlaces: [{ u: 'cruce/obiwan/lando', t: 'Ver el plan' }] }] },
  pregunta: { que: 'Una duda para el jugador, que hace Grogu. Hasta ocho por día mientras Qui-Gon lo conoce menos de 7 de 10; después, tres.', campos: { '!t': [es.texto(500), 'la pregunta, corta'], '!de': [es.agente, 'de parte de quién'], op: [es.varios(es.texto(60), 5), 'respuestas para tocar'], nota: [es.texto(400), 'por qué importa'], libre: [es.si, 'true si también puede escribir'], orden: [es.numero(0, 9), '0 va primero'], combo: [x => T.combo(x) ? '' : `no existe el combo «${x}»`, 'si pregunta por un combo: su «sí» lo confirma'], partida: [x => T.partida(x) ? '' : `no está la partida «${x}»`, 'si pregunta por una partida'], mano: [es.numero(1, 30), 'y por qué mano'], src: [es.texto(60), 'informe de donde sale'], f: F },
    ej: ['pregunta/ejemplo', { t: '¿Por qué no desplegaste a tu líder en la mano 5?', de: 'obiwan', op: ['Esperaba otra carta', 'Se me pasó', 'Tenía miedo de perderlo'], nota: 'Con eso sé si el consejo está mal o si faltó la carta.', libre: true }] },
  propuesta: { que: 'Un cambio en el propio sistema: un agente nuevo, otra frecuencia, otra tarea. Nada cambia sin el sí del jugador.', campos: { '!t': [es.texto(200), 'el cambio'], '!de': DE, '!m': [es.texto(500), 'el motivo, con números'], c: [es.texto(160), 'cuánto cuesta'], cierra: CIERRA, f: F },
    ej: ['propuesta/ejemplo', { t: 'Sumar un espía de Mace rojo', de: 'thrawn', m: 'Es 5,6 de cada 100 rivales y tu Obi-Wan le ganó 2 de 10.', c: 'Unos quince videos por semana del cupo que hoy sobra.' }] },
  mensaje: { que: 'Lo que Yoda o Grogu le escriben en el chat de la app.', campos: { '!t': [es.texto(6000), 'el mensaje. Admite párrafos, listas con guion y **negrita**'], '!de': [es.uno('yoda', 'grogu'), 'solo ellos dos le escriben'], re: [es.texto(90), 'a qué mensaje contesta: lo que sigue a «mensaje/»'], op: [es.varios(es.texto(60), 5), 'respuestas para tocar'], enlaces: ENLACES, f: F },
    ej: ['mensaje/ejemplo', { t: 'Contra Lando, paciencia. Guardá a Obi-Wan hasta la mano 5.', de: 'yoda', re: 'mabc12', enlaces: [{ u: 'cruce/obiwan/lando', t: 'Ver el plan completo' }] }] },
  decision: { clave: 'decision/<lo que decidió>', que: 'Lo que el jugador decidió hablando con vos en el chat de Grok. Lo que toca en la app entra solo y manda sobre esto.', campos: { '!v': [es.uno('si', 'no', 'karabast', 'sabado'), 'si o no a un consejo, una propuesta o un combo («combo-<id>») o una batalla del Dojo («batalla-<id>»); para un mazo nuevo («nuevo-<id>»): karabast, sabado o no'], '!dijo': [es.texto(400), 'sus palabras, tal cual. Si no fue claro, preguntá antes'], f: F },
    ej: ['decision/ejemplo', { v: 'si', dijo: 'dale, la próxima lo pruebo' }] },
  respuesta: { clave: 'respuesta/<id de la pregunta>', que: 'Lo que el jugador contestó en el chat de Grok. Lo que contesta en la app entra solo.', campos: { '!t': [es.texto(1500), 'la respuesta'], '!dijo': [es.texto(1500), 'sus palabras, tal cual'], q: [es.texto(500), 'la pregunta. Si falta, se toma de «pregunta/…»'], de: [es.agente, 'de qué agente era'], f: F },
    ej: ['respuesta/ejemplo', { t: 'Jugó la v25 en el Nacional', dijo: 'la v25', q: '¿Qué lista jugaste en el Nacional?', de: 'obiwan' }] },
  reporte: { clave: 'reporte/AAAA-MM-DD', que: 'Lo más importante del día, con sus enlaces. Se reescribe durante el día.', campos: { t: [es.texto(400), 'el día en una frase'], '!items': [es.varios(es.forma({ '!de': [es.agente], '!t': [es.texto(200)], p: [es.texto(700)], h: [es.texto(12)], enlaces: ENLACES }), 14), 'entre 3 y 8: [{"de":"k2so","t":"título","p":"qué significa para el jugador","enlaces":[…]}]'] },
    ej: ['reporte/2026-12-26', { t: 'Subió Hemlock verde y apareció una lista de Obi-Wan en el top 8.', items: [{ de: 'k2so', t: 'Hemlock verde pasó de 2,4 a 3,1 de cada 100 rivales', p: 'Es de los que peor llevás.', enlaces: [{ u: 'rival/hemlockV', t: 'Ver cómo juega' }] }] }] },
  estudio: { clave: 'estudio/<mazo o rival>', que: 'Cuánto lo estudió su agente fuera de las partidas guardadas: videos comentados e informes. Con esto sube «Cuánto lo conocemos».', campos: { partidas: [es.numero(0, 100000), 'partidas vistas en videos, que no están guardadas en la memoria'], ganadas: [es.numero(0, 100000), 'de esas, cuántas ganó'], informes: [es.numero(0, 100000), 'informes escritos'], rivales: [es.varios(es.rival, 30), 'contra quiénes lo vio al menos dos veces'], ultima: [es.fecha, 'cuándo fue lo último que vio'], t: [es.texto(300), 'en palabras'], estimado: [es.forma({ '!ev': [es.numero(0, 100)], de: [es.numero(0, 100)], a: [es.numero(0, 100)], f: [es.fecha], fuente: [es.texto(60)], por: [es.texto(60)], v: [es.numero(1, 9999)] }), 'otra estimación del total, para comparar con la de la app'] },
    ej: ['estudio/lando', { partidas: 14, ganadas: 9, informes: 24, rivales: ['mace', 'boba'], ultima: '2026-12-26', t: '24 informes y 14 partidas comentadas' }] },
  cola: { que: 'Algo que nadie vio todavía. La lleva Huyang y R2-D2 la reparte.', campos: { '!t': [es.texto(200), 'qué es'], '!u': [es.enlace, 'dónde está'], '!tipo': [TIPOS, 'igual que en visto'], por: [es.texto(300), 'por qué vale la pena'], para: [es.varios(es.agente, 6), 'a quién le puede servir'], orden: [es.numero(0, 9), '0 va primero. Los videos comentados van adelante'] },
    ej: ['cola/yt-O55optJsS24', { t: 'Por qué Lando azul ganó en Oviedo', u: 'https://www.youtube.com/watch?v=O55optJsS24', tipo: 'video', por: 'Comentado, cincuenta minutos, cinco partidas.', para: ['lando', 'obiwan'], orden: 1 }] },
  atendido: { clave: 'atendido/<el mismo id del pedido>', que: 'En qué anda el material que dejó el jugador.', campos: { '!estado': [es.uno('mirando', 'manana', 'listo', 'nada'), 'mirando, manana si no queda cupo, listo, o nada si no aportó'], '!por': [es.agente, 'quién lo miró'], res: [es.texto(600), 'qué se aprendió'], para: [es.varios(es.agente, 6), 'a quién le sirvió'], f: F },
    ej: ['atendido/ejemplo', { estado: 'listo', por: 'bb8', res: 'Muestra el side correcto contra Lando.', para: ['obiwan'] }] },
  nuevo: { clave: 'nuevo/<mazo>', que: 'Un mazo que Anakin propone probar. El mazo tiene que existir: si no está entre los del meta, primero guardá «rival/…» y su lista en «mazo/…».', campos: { '!por': [es.texto(500), 'por qué le puede gustar a este jugador'], '!lista': [es.enlace, 'dónde está la lista'], de: [es.texto(60), 'qué sitio es: swudb, Melee…'], puesto: [es.texto(120), 'cómo le fue'], videos: [es.varios(es.forma({ '!u': [es.enlace], '!t': [es.texto(120)], c: [es.texto(80)], f: [es.fecha], min: [es.numero(0, 900)] }), 6), 'videos: [{"u":"https://…","t":"título","c":"canal","f":"2026-12-20","min":42}]'], f: F },
    ej: ['nuevo/mando', { por: 'Te gustan las unidades que crecen, y este no para de sumar.', lista: 'https://swudb.com/deck/IjsFEcLcUKuCf', de: 'swudb', puesto: 'Lista de una guía del 19/12', videos: [{ u: 'https://www.youtube.com/watch?v=7e8BPSOeyCA', t: 'La guía contra el meta', c: 'Pineapplez TCG', f: '2026-12-20', min: 42 }] }] },
  gusto: { clave: 'gusto/<estilo, dinamica, personaje o mazo>-<cuál>', que: 'Lo que le gusta o no al jugador, cuando lo cuenta en Grok o lo deduce Ahsoka. Lo que marca en la app entra solo y manda sobre esto.', campos: { '!t': [es.uno('estilo', 'dinamica', 'personaje', 'mazo'), 'de qué clase es'], '!q': [es.texto(60), 'cuál: un estilo (combo, mid, aggro, control), una dinámica de las que muestra «gustos», el nombre del personaje como en su carta, o el nombre corto de un mazo'], v: [es.numero(-1, 2), '2 le encanta, 1 le gusta, 0 le da igual, -1 no le gusta'], dijo: [es.texto(400), 'sus palabras, tal cual, si lo dijo'], cuanto: [es.numero(0, 100), 'solo para un mazo: cuánto cree Ahsoka que le gustaría, de 0 a 100. La app lo promedia con su propia cuenta'], estilo: [es.uno('combo', 'mid', 'aggro', 'control'), 'solo para un mazo: qué estilo es, después de verlo jugar'], por: [es.texto(300), 'por qué, en una frase que lo nombre a él: qué momento va a disfrutar o lo va a aburrir'], de: DE, cierra: CIERRA, f: F },
    ej: ['gusto/mazo-talzinV', { t: 'mazo', q: 'talzinV', cuanto: 72, estilo: 'aggro', por: 'Llena la mesa rápido y crece con cada baja, como su Wedge.', de: 'ahsoka' }] },
  hoja: { clave: 'hoja/<mazo>', que: 'Cómo se juega un mazo, escrito por su agente. La IA del Dojo la lee antes de cada partida: con esto entrena el jugador. Lo que no nombres queda como estaba, y en «curva», «desde», «clave», «elige» y «contra» se corrige de a una entrada.', campos: { '!cambio': [es.texto(400), 'qué cambió y por qué, en una frase que entienda el jugador'], fuente: [es.texto(300), 'de dónde salió: «batalla/…», «juego/…», «partida/…», un enlace o el número de un informe'], plan: [es.texto(600), 'cómo gana, en dos o tres frases'], inicial: [CARTAS(12), 'qué busca en la mano inicial. Con dos o más de estas, se la queda'], curva: [porClave(MANO, CARTAS(8), '{"2":["HMW:211"]}'), 'qué quiere bajar en cada mano: {"2":["HMW:211"],"7":["LAW:224"]}'], guardar: [CARTAS(), 'las que no pone de recurso'], recurso: [CARTAS(), 'las primeras que pone de recurso. Las que tienen Plot son buenas antes de que salga el líder'], desde: [porClave(es.carta, es.numero(1, 12), '{"SEC:51":8}'), 'no la juega antes de esa mano: {"SEC:51":8}'], clave: [porClave(es.carta, es.numero(-2, 3), '{"SEC:51":2}'), 'solo las que valen más o menos de lo que parecen, de -2 a 3: {"SEC:51":2}'], elige: [porClave(es.carta, CARTAS(6), '{"LOF:138":["HMW:166"]}'), 'cuando esa carta le hace elegir una propia, cuál: {"LOF:138":["HMW:166"]} lastima a Gungi con Sith Holocron. Va cuando a primera vista parece mala idea'], estilo: [es.numero(-2, 2), 'de -2, aguantar, a 2, apurar'], contra: [porClave(x => es.mazo(x), es.forma({ matar: [CARTAS(10)], guardar: [CARTAS(10)], recurso: [CARTAS(10)], estilo: [es.numero(-2, 2)], t: [es.texto(400)] }), '{"mace":{"matar":["…"]}}'), 'qué cambia contra un rival: {"mace":{"matar":["LAW:18"],"guardar":["HMW:166"],"recurso":["LOF:138"],"estilo":1,"t":"por qué"}}. «matar» son cartas de él que hay que sacar primero; las demás, propias'], combos: [es.varios(es.forma({ '!n': [es.texto(90)], '!cartas': [CARTAS(6)], '!que': [es.texto(400)] }), 10), 'los que todavía no están en «combo/…». Los que están ahí ya los usa sola'], de: DE, f: F, hist: [x => Array.isArray(x) ? '' : 'tiene que ser una lista', 'los cambios anteriores. Se arma sola'], primera: [es.si, 'todavía es la que salió de su lista. Se borra sola'] },
    ej: ['hoja/lando', { clave: { 'SEC:51': 3 }, desde: { 'SEC:51': 8 }, contra: { wedge: { guardar: ['LAW:89'], estilo: -2, t: 'Wedge pega antes de la mano 5: hasta ahí solo importa llegar vivo.' } }, cambio: 'Guarda a Liberty hasta la mano 8. Antes la bajaba sin poder protegerla.', fuente: 'batalla/wedge-lando-1226', de: 'lando' }] },
  conclusion: { clave: 'conclusion/<batalla o partida del Dojo>', que: 'Lo que sacaron los agentes de una batalla, o de una partida que jugó el jugador en el Dojo. La lee al terminar.', campos: { '!resumen': [es.texto(1200), 'qué pasó y qué aprendieron, en dos a cuatro frases para el jugador'], '!claves': [es.varios(es.forma({ '!t': [es.texto(500)], por: [es.texto(300)] }), 8), 'de lo más a lo menos importante: [{"t":"qué conviene hacer","por":"en qué partidas se vio"}]'], proba: [es.texto(600), 'una sola cosa para probar en su próxima partida'], '!de': DE, cierra: CIERRA, f: F },
    ej: ['conclusion/wedge-lando-1226', { resumen: 'Wedge ganó 9 de 20, y ocho de esas nueve terminaron antes de la mano 7. Cuando Lando llegó vivo a la mano 8, no perdió nunca.', claves: [{ t: 'Pegale a la base desde la mano 2, aunque deje unidades vivas.', por: 'Las que ganó atacando la base duraron seis manos; las otras, nueve.' }], proba: 'Quedate solo con manos que tengan dos unidades de una o dos manos.', de: 'wedge' }] },
  mazo: { clave: 'mazo/<rival>', que: 'La lista de un rival. Las del jugador se leen solas con «swudb».', campos: { b: [es.carta, 'la base'], '!m': [es.lista, 'el mazo: «3 HMW:166,2 LOF:138»'], s: [es.lista, 'el side'], v: [es.numero(1, 9999)], f: F, de: DE, nombre: [es.texto(80)], hist: [x => Array.isArray(x) ? '' : 'tiene que ser una lista'], leido: [es.fecha] },
    ej: ['mazo/lando', { b: 'LOF:21', m: '3 HMW:166,2 LOF:138', f: '2026-12-20' }] },
  rival: { clave: 'rival/<nombre corto nuevo>', que: 'Un mazo del meta que la app no conocía. «meta» los suma solo; a mano, para un candidato de Anakin.', campos: { '!n': [es.texto(60), 'líder y color de la base: «Sidious verde»'], '!l': [es.carta, 'el líder'], '!c': [es.uno('azul', 'verde', 'rojo', 'amarillo', 'gris'), 'color de la base; gris si no tiene'], b: [es.carta, 'la base más usada'], uso: [es.numero(0, 100), 'cuántos de cada 100 rivales'] },
    ej: ['rival/sidiousV', { n: 'Sidious verde', l: 'IC27:1', c: 'verde', uso: 1.8 }] },
  agente: { clave: 'agente/<nombre corto>', que: 'Un cambio aprobado en los equipos: uno nuevo, otra frecuencia, otra tarea, o uno que se va. Solo después del sí del jugador.', campos: { n: [es.texto(40), 'nombre, si es nuevo'], eq: [es.uno('hyperspace', 'consejo', 'mando', 'sense'), 'equipo, si es nuevo. Para un espía: el id de su mazo y «mando»'], rol: [es.texto(80)], hace: [es.texto(500)], cuando: [es.texto(200)], mide: [es.texto(200)], porque: [es.texto(300)], habla: [es.varios(es.agente, 12)], fuera: [es.si, 'true si ya no está'], cierra: CIERRA, f: F },
    ej: ['agente/maceR', { eq: 'mando', f: '2026-12-26' }] },
  aviso: { que: 'Han Solo encontró a alguien que vende lo que busca el jugador.', campos: { '!t': [es.texto(200), 'qué carta y a cuánto'], q: [es.texto(300), 'dónde y cuándo. Sin nombres ni teléfonos'], f: F }, ej: ['aviso/ejemplo', { t: 'Ofrecen una de las que buscás', q: 'En el grupo de compra y venta, hace una hora.' }] },
  resultado: { que: 'Un resultado que el jugador contó y no está grabado. Las grabadas entran solas: no las repitas acá.', campos: { '!mazo': [es.mio], '!rival': [es.agente, 'el rival'], '!g': [es.numero(0, 99), 'partidas ganadas'], '!p': [es.numero(0, 99), 'partidas perdidas'], '!f': [es.fecha], t: [es.texto(300)], torneo: [es.texto(120)], partida: [es.texto(30)] }, ej: ['resultado/2026-12-26-mace', { mazo: 'obiwan', rival: 'mace', g: 2, p: 1, f: '2026-12-26', torneo: 'Weekly del sábado' }] },
  informe: { clave: 'informe/<ID>', que: 'Un trabajo largo, en Markdown. Queda en la biblioteca y se puede citar por su ID.', campos: { '!t': [es.texto(200), 'título'], '!x': [es.texto(390000), 'el texto completo'], '!de': DE, f: F }, ej: ['informe/obiwan-20261226-1', { t: 'Por qué pierde contra Lando', de: 'obiwan', x: '# Por qué pierde contra Lando\n\n…' }] },
  meta: { clave: 'meta/local', que: 'Lo que se jugó en un torneo de la zona del jugador. El meta mundial lo escribe la orden «meta».', campos: { '!n': [es.texto(80), 'qué torneo'], '!f': [es.fecha], '!total': [es.numero(4, 5000), 'cuántos jugadores'], '!uso': [x => T.objeto(x) && Object.entries(x).every(([k, v]) => T.mazo(k) && v >= 0) ? '' : 'va como {"mace":7,"lando":4}', 'cuántos llevaron cada mazo'], nota: [es.texto(300)], de: [es.texto(60), 'qué clase de torneo: Nacional, Weekly…'] }, ej: ['meta/local', { n: 'Weekly del 26/12', f: '2026-12-26', total: 14, uso: { mace: 3, lando: 1 } }] },
  sistema: { clave: 'sistema/nombres', que: 'De quién es cada carpeta de la biblioteca vieja, para no mezclar lo aprendido.', campos: null, ej: ['sistema/nombres', { lando: 'lando', matematica: 'obiwan' }] }
};
/* estos los escriben las órdenes, no «guardar» */
const CON_ORDEN = { partida: 'traer', cartas: 'cartas', medida: 'cerrar', medicion: 'cerrar', vuelta: 'plan', batalla: 'dojo proponer', dojo: 'dojo pelear', repeticion: 'dojo pelear', practica: 'dojo pelear' };
const SUMA_FECHA = ['decision', 'respuesta', 'aprende', 'visto', 'cruce', 'combo', 'consejo', 'pregunta', 'propuesta', 'mensaje', 'atendido', 'nuevo', 'aviso', 'informe', 'agente', 'gusto', 'hoja', 'conclusion'];
const nuevoId = () => Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
const ahoraLocal = (d = new Date()) => { const z = n => String(n).padStart(2, '0'), m = -d.getTimezoneOffset(), a = Math.abs(m); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}${m < 0 ? '-' : '+'}${z(Math.floor(a / 60))}:${z(a % 60)}`; };

/* un gusto se guarda siempre con el mismo nombre, para no tener dos veces el mismo */
function claveGusto(id, v) {
  const m = id.match(/^(estilo|dinamica|personaje|mazo)-(.+)$/), t = v.t || m?.[1], q = v.q || (t !== 'personaje' && m?.[2]) || '', d = T.doc('ajuste/gustos'); if (!t || !q) return { mal: 'lleva «t» (estilo, dinamica, personaje o mazo) y «q» (cuál)' };
  const n = t === 'personaje' ? T.personaje(q) : q, no = { estilo: () => !T.ESTILOS[n] && `«${n}» no es un estilo. Son: ${Object.keys(T.ESTILOS).join(', ')}`, dinamica: () => !T.DINAMICAS[n] && `«${n}» no es una dinámica. Son: ${Object.keys(T.DINAMICAS).join(', ')}`, mazo: () => es.mazo(n), personaje: () => { if (T.gente().has(n)) return ''; const l = [...T.gente().keys()].filter(x => T.llano(n).split(' ').some(p => p.length > 2 && T.llano(x).includes(p))).slice(0, 6); return `no hay ningún personaje «${n}»${l.length ? `. ¿Es ${l.join(', ')}?` : '. Va como en su carta, en inglés'}`; } }[t]; if (!no) return { mal: '«t» tiene que ser estilo, dinamica, personaje o mazo' };
  const e = no(); if (e) return { mal: e }; if (v.v != null && d?.[t]?.[n] != null) return { mal: `en la app ya marcó «${T.VOTO[d[t][n]]}», y manda eso. Si cambió de idea, pasale el botón «gustos» para que lo toque` }; if (t !== 'mazo' && v.v == null) return { mal: 'falta «v»: 2 le encanta, 1 le gusta, 0 le da igual, -1 no le gusta' }; if (t === 'mazo' && v.v != null && !v.dijo) return { mal: 'sin sus palabras en «dijo», para un mazo va «cuanto», de 0 a 100, y no «v»' };
  return { id: `${t}-${t === 'personaje' ? T.llano(n).replace(/ /g, '-') : n}`, v: { ...v, t, q: n } };
}

/* lo que se está guardando en la misma tanda */
const JUNTAS = new Set();
/* revisa un documento y lo deja listo. Lo que no nombrás queda como estaba; null saca un campo */
function preparar(k, v) {
  const [tipo, ...resto] = k.split('/'), mal = [], avisos = [], forma = FORMAS[tipo];
  if (DEL_JUGADOR.includes(tipo) || tipo === 'juego') return { mal: [`«${tipo}/…» lo escribe el jugador desde la app`] };
  if (CON_ORDEN[tipo]) return { mal: [`«${tipo}/…» lo escribe la orden «${CON_ORDEN[tipo]}»`] };
  if (!forma) return { mal: [`no hay documentos «${tipo}/…». Hay: ${Object.keys(FORMAS).join(', ')}`] };
  if (tipo === 'gusto' && T.objeto(v)) { const g = claveGusto(resto.join('/'), v); if (g.mal) return { mal: [g.mal] }; v = g.v; resto.splice(0, 9, g.id); k = 'gusto/' + g.id; }
  if (resto.at(-1) === '+') { resto[resto.length - 1] = nuevoId(); k = [tipo, ...resto].join('/'); }
  if (es.clave(k)) return { mal: ['la clave solo lleva letras sin tilde, números, punto, guion y barra'] };
  const a = T.doc(k); if (v === null) return a ? { k, v: null, mal, avisos: ['queda oculto, y la versión anterior en la historia'] } : { mal: ['no existe'] };
  if (!T.objeto(v)) return { mal: ['tiene que ser un objeto'] };
  if (!forma.campos) return { k, v: { ...(a || {}), ...v }, mal, avisos };
  const b = T.objeto(a) ? a : tipo === 'hoja' && T.hojaDe(resto[0]) || {}, d = { ...b, ...v }; for (const c in d) if (d[c] === null) delete d[c];
  /* "ganar+": […] suma a lo que había en vez de reemplazarlo. Las manos de un cruce se suman siempre */
  const igual = x => JSON.stringify(Array.isArray(x) ? x[0] : T.objeto(x) ? x.t || x.u || x : x), sumar = (x, y) => Array.isArray(x) && Array.isArray(y) ? [...x.filter(z => !y.some(w => igual(w) === igual(z))), ...y] : T.objeto(x) && T.objeto(y) ? Object.fromEntries(Object.entries({ ...x, ...y }).filter(([, z]) => z !== null)) : y;
  for (const c of Object.keys(v)) if (c.endsWith('+')) { const n = c.slice(0, -1); delete d[c]; d[n] = sumar(b[n], v[c]); } if (tipo === 'cruce' && v.mano) d.mano = sumar(b.mano, v.mano);
  if (tipo === 'hoja') {
    for (const c of ['curva', 'desde', 'clave', 'elige']) if (T.objeto(v[c])) d[c] = sumar(T.objeto(b[c]) ? b[c] : {}, v[c]);
    if (T.objeto(v.contra)) d.contra = sumar(T.objeto(b.contra) ? b.contra : {}, Object.fromEntries(Object.entries(v.contra).map(([r, x]) => [r, T.objeto(x) ? sumar(T.objeto(b.contra?.[r]) ? b.contra[r] : {}, x) : x])));
    /* cada cambio queda en la historia, con su motivo */
    if (T.objeto(a) && b.cambio) d.hist = [...T.lista_(b.hist), { f: b.f, de: b.de, cambio: b.cambio, ...(b.fuente ? { fuente: b.fuente } : {}) }].slice(-12); delete d.primera; if (!v.fuente) delete d.fuente;
    if (!Object.keys(v).some(c => !['cambio', 'fuente', 'de', 'f'].includes(c))) mal.push('no cambia nada de cómo se juega');
  }
  for (const c in v) if (Array.isArray(v[c]) && Array.isArray(b[c]) && v[c].length < b[c].length) avisos.push(`«${c}» tenía ${b[c].length} y ahora ${v[c].length}. Si solo querías sumar, usá "${c}+"`);
  if (forma.campos['!de'] === DE || forma.campos.de === DE) d.de = v.de || OP.de || d.de; if (d.de == null) delete d.de;
  if (forma.campos['!por']?.[0] === es.agente) d.por = v.por || OP.de || d.por; if (d.por == null) delete d.por;
  if (SUMA_FECHA.includes(tipo) && !v.f) d.f = ahoraLocal();
  mal.push(...revisar(d, forma.campos));
  if (tipo === 'cruce') { mal.push(...[es.mio(resto[0] || ''), es.rival(resto[1] || '')].filter(Boolean)); if (resto.length !== 2) mal.push('la clave va como cruce/obiwan/lando'); }
  if (['estudio', 'mazo', 'hoja'].includes(tipo) && es.mazo(resto[0])) mal.push(es.mazo(resto[0])); if (tipo === 'mazo' && T.esMio(resto[0])) mal.push('las listas del jugador se leen con «swudb»');
  if (tipo === 'conclusion') { const i = resto.join('/'), x = T.batalla(i); if (!x && !T.juego(i)) mal.push(`no hay ninguna batalla ni partida del Dojo «${i}». Mirá «dojo»`); else if (x && !['piensa', 'lista'].includes(T.enQueVa(i))) mal.push('esa batalla todavía no se jugó'); }
  if (tipo === 'nuevo' && !T.mazo(resto[0])) mal.push(`primero guardá «rival/${resto[0]}» con su líder y su color`);
  if (tipo === 'reporte' && !DIA.test(resto[0])) mal.push('la clave va como reporte/2026-12-26'); if (tipo === 'meta' && resto[0] !== 'local') mal.push('el meta mundial lo escribe la orden «meta»');
  if (tipo === 'atendido' && !T.doc('pedido/' + resto.join('/'))) mal.push(`no existe «pedido/${resto.join('/')}»`);
  if (tipo === 'sistema') mal.push('eso lo escribe la orden «cerrar»');
  if (tipo === 'decision' || tipo === 'respuesta') {
    const i = resto.join('/'), p = T.doc('pregunta/' + i); if (T.objeto(a) && !a.dijo) mal.push('eso ya lo tocó en la app, y manda lo que tocó ahí'); if (tipo === 'respuesta' && T.objeto(p)) { d.q ||= p.t; d.de ||= p.de; }
    if (tipo === 'decision' && !['consejo/' + i, 'propuesta/' + i, 'aviso/' + i, i.replace(/^combo-/, 'combo/'), i.replace(/^nuevo-/, 'nuevo/'), i.replace(/^batalla-/, 'batalla/')].some(x => T.objeto(T.doc(x)))) mal.push(`no existe ningún consejo, propuesta, combo, mazo nuevo ni batalla «${i}»`);
  }
  if (tipo === 'agente' && !d.eq && !esAgente(resto[0])) mal.push('un agente nuevo lleva nombre («n») y equipo («eq»)');
  if (tipo === 'pregunta' && !a && !OP.igual) { const n = T.docs('pregunta').filter(([, p]) => T.objeto(p) && T.elDia(p.f) === T.hoy()).length; if (n >= T.preguntasPorDia()) mal.push(`Grogu ya hizo ${n} preguntas hoy. Guardala para mañana, o juntala con otra`); }
  if (!mal.length) {
    if (tipo === 'hoja') {
      const suyas = id => new Set([T.mazo(id).l, ...[T.mazo(id).m, T.mazo(id).s].flatMap(l => T.leerLista(l || '').map(([, c]) => T.carta(c)?.id || c))]), M = suyas(resto[0]), van = [...T.lista_(d.inicial), ...T.lista_(d.guardar), ...T.lista_(d.recurso), ...Object.values(d.curva || {}).flat(), ...Object.keys(d.desde || {}), ...Object.keys(d.clave || {}), ...Object.entries(d.elige || {}).flat(2), ...Object.values(d.contra || {}).flatMap(x => [...T.lista_(x.guardar), ...T.lista_(x.recurso)])], fuera = [...new Set(van)].filter(c => !M.has(T.carta(c)?.id || c)); if (T.mazo(resto[0]).m && fuera.length) avisos.push(`no están en su lista, y la IA las va a ignorar: ${fuera.map(cartaT).join('; ')}`);
      for (const [r, x] of Object.entries(d.contra || {})) if (T.mazo(r).m) { const R = suyas(r), no = T.lista_(x.matar).filter(c => !R.has(T.carta(c)?.id || c)); if (no.length) avisos.push(`contra ${T.mazo(r).n}, en «matar» hay cartas que ese mazo no lleva: ${no.map(cartaT).join('; ')}`); }
    }
    if (tipo === 'conclusion') { const i = resto.join('/'), x = T.batalla(i), g = x || T.juego(i).datos, l = [x ? x.a : g.a.id, x ? x.b : g.b.id]; if (!T.cambiosPor(i, l).length && ![...JUNTAS].some(k => k.startsWith('hoja/'))) avisos.push(`ninguna de las dos hojas cambió por esto. Si aprendieron algo, corregí «hoja/${l[1]}» o «hoja/${l[0]}» con "fuente":"${x ? 'batalla' : 'juego'}/${i}": si no, la próxima se juega igual`); }
    if (tipo === 'combo') { const r = T.cuentaCombo(d), n = r.si.length; avisos.push(n ? `con esa señal lo encuentro en ${n} de ${r.n} partidas: ${r.si.slice(0, 5).map(x => `${x.g.id} mano ${x.m.map(z => z.m).join(' y ')}`).join(', ')}` : `con esa señal no lo encuentro en ninguna de las ${r.n} partidas guardadas. Revisala, salvo que todavía nadie lo haya jugado grabado`); if (d.estado === 'confirmado' && T.decision('combo-' + resto.join('/')).v !== 'si') mal.push('«confirmado» solo va si el jugador dijo que sí. Mientras tanto, «explicado»'); }
    if (tipo === 'consejo') { if (!d.senal && !d.mide) mal.push('lleva «senal», o «mide» si no se puede ver en una partida'); if (d.senal && !d.pron) mal.push('una señal sin pronóstico no se puede medir: falta «pron»'); if (d.senal && d.pron && !mal.length) avisos.push(antesDe(d)); if (d.pron && d.pron.a - d.pron.de > 12) avisos.push('subir más de 12 de cada 100 con un solo consejo es muy raro: ¿seguro?'); }
    if (tipo === 'aprende' && !d.cambio?.length) avisos.push('todavía no cambió ningún plan: cuando lo haga, agregale «cambio»');
  }
  return { k, v: d, mal, avisos };
}
/* cuántas veces ya pasó lo que pide un consejo: sirve para no inventar el punto de partida */
function antesDe(c) {
  const de = c.senal.t === 'mazo' ? c.senal.mazo : c.mazo || T.principal(), l = T.partidas().filter(g => g.gana && T.jugue(g, de) && (!c.rival || T.quienEs(g[T.otroLado(g.yo)]).id === c.rival)), si = l.filter(g => T.aplico(c.senal, g, de) === true), G = x => x.filter(g => g.gana === g.yo).length;
  return `en sus partidas guardadas${c.rival ? ' contra ese rival' : ''} ganó ${G(l)} de ${l.length}; en las que ya hacía esto, ${G(si)} de ${si.length}`;
}

/* ---------- textos ---------- */
const lado = (g, s, a) => g.yo ? (g.yo === s ? 'Él' : 'El rival') : s === a ? 'Este mazo' : 'El otro';
const nom = c => c ? T.nombreCarta(c) : 'algo que la grabación no muestra';
const quienJuega = z => T.quienEs(z).n;
/* una partida contada mano por mano, para leerla sin interpretar códigos */
function contar(g) {
  const L = [], A = g.yo || 'a', B = T.otroLado(A), q = s => s === A ? (g.yo ? 'Jugador' : quienJuega(g[A])) : (g.yo ? 'Rival' : quienJuega(g[B]) + (quienJuega(g[A]) === quienJuega(g[B]) ? ' (el otro)' : ''));
  const abre = T.lista_(g.abre).map(nom);
  L.push(`${g.id}, ${T.corta(g.h || g.f)}${g.h ? ' ' + T.hora(g.h) : ''}. ${g.yo ? 'El jugador con ' : ''}${quienJuega(g[A])} contra ${quienJuega(g[B])}. ${g.gana ? `Ganó ${q(g.gana)}` : 'Sin final'}${g.rinde ? ' porque el otro abandonó' : ''}, en ${T.cant(g.r.length, 'mano', 'manos')}${g.min ? ` y ${g.min} minutos` : ''}. https://karabuddy.app/r/${g.id}`);
  if (abre.length) L.push(`Mano inicial de ${q('a')}: ${abre.join(', ')}${/a/.test(g.mull || '') ? ' (la cambió)' : ''}.`);
  for (const y of g.r) {
    const e = []; let quien = ''; const va = (s, t) => { e.push(`${s === quien ? '' : q(s) + ': '}${t}`); quien = s; };
    for (const [s, que, c, d] of y.e) {
      if (que === 'j') va(s, `juega ${nom(c)}${typeof d === 'string' && d ? ` sobre ${nom(d)}` : ''}`); else if (que === 'l') va(s, `despliega a su líder${typeof d === 'string' && d ? ` sobre ${nom(d)}` : ''}`);
      else if (que === 'b') va(s, c ? `${nom(c)} pega ${d} a la base` : `${d} a la base, no se ve con qué`); else if (que === 'p') va(s, `${nom(c)} le hace ${d} a su propia base`); else if (que === 'h') va(s, `cura ${d}${c ? ` con ${nom(c)}` : ''}`);
      else if (que === 'a') va(s, `${nom(c)} ataca a ${nom(d)}`); else if (que === 'x') va(s, `pierde ${nom(c)}${d ? `, por ${nom(d)}` : ''}`); else if (que === 'v') va(s, `le vuelve a la mano ${nom(c)}${d ? `, por ${nom(d)}` : ''}`);
      else if (que === 't') va(s, `se queda con ${nom(c)}${d ? `, con ${nom(d)}` : ''}`); else if (que === 'c') va(s, `captura ${nom(c)}`); else if (que === 'i') va(s, 'toma la iniciativa');
    }
    L.push(`\nMano ${y.n}. Recursos ${y['r' + A]} y ${y['r' + B]}${y.i ? `, empieza ${q(y.i)}` : ''}\n  ${e.join('. ') || 'nadie hizo nada'}.\n  Daño: la base de ${q(A)} lleva ${y[A]} de ${g['v' + A] || 30}; la de ${q(B)}, ${y[B]} de ${g['v' + B] || 30}.`);
  }
  const r = T.golpes(g).filter(T.raro); if (r.length) L.push('\nFuera de lo normal:\n' + r.map(z => `  Mano ${z.m}, ${q(z.q)}: ${T.frase(z)} Clave: ${T.claveRaro(g, z)}`).join('\n'));
  for (const [id, c] of T.combos()) { const s = T.ladoDe(g, c.mazo), m = s && T.salio(c, g, s); if (m?.length) L.push(`Salió el combo «${c.n}» (combo/${id}), mano ${m.map(z => z.m).join(' y ')}.`); }
  return L.join('\n');
}
const pc = p => T.num(p * 100);
/* lee una tabla .csv, con comillas y saltos de línea adentro */
function tabla(x) {
  x = x.replace(/^\uFEFF/, ''); const c1 = x.split('\n')[0], sep = [',', ';', '\t'].sort((a, b) => c1.split(b).length - c1.split(a).length)[0], R = [[]]; let c = '', q = false;
  for (let i = 0; i < x.length; i++) { const y = x[i]; if (q) { if (y !== '"') c += y; else if (x[i + 1] === '"') { c += '"'; i++; } else q = false; } else if (y === '"' && !c.trim()) { c = ''; q = true; } else if (y === sep) { R.at(-1).push(c); c = ''; } else if (y === '\n') { R.at(-1).push(c); c = ''; R.push([]); } else if (y !== '\r') c += y; }
  R.at(-1).push(c); return R.filter(r => r.some(z => z.trim()));
}
const renglon = (t, l) => l.length ? di(`\n${t}\n${l.map(x => '  ' + x).join('\n')}`) : 0;
const cartaT = c => { const x = T.carta(c); return x ? `${x.n}${x.sub ? `, ${x.sub}` : ''} (${x.id})` : c; };
function medidasDe(id) {
  const b = T.bueno(id), c = T.conoce(id), l = T.buenoLocal(id);
  di(`Qué tan bueno es: gana ${pc(b.ev)} de cada 100 (entre ${pc(b.desde)} y ${pc(b.hasta)}), ${T.EVIDENCIA[b.evidencia]}. Sale de ${b.publicas} partidas de torneo${T.esMio(id) ? `, ${b.propias} suyas y ${b.estimados} estimaciones` : ''}.${l != null ? ` Con lo que se juega en su zona, ${pc(l)}.` : ''}`);
  di(`Cuánto lo conocemos: ${T.num(c.nota)} de 10. ${c.partidas} partidas (${c.ganadas} ${c.ganadas === 1 ? 'ganada' : 'ganadas'}), ${c.informes} informes, lo último ${c.ultima ? T.cuando(c.ultima) : 'nunca'}. ${c.faltan.length ? `Falta verlo contra ${c.faltan.map(k => T.mazo(k).n).join(', ')}.` : 'Se lo vio contra los más jugados.'}`);
}
function listaDe(id) {
  const m = T.mazo(id), una = l => T.leerLista(l).sort((a, b) => T.cuesta(T.carta(a[1]), m) - T.cuesta(T.carta(b[1]), m)).map(([n, c]) => { const x = T.carta(c), k = T.cuesta(x, m); return `${n} ${cartaT(c)}, ${T.TIPO[x.t].toLowerCase()} de ${k}${k !== T.nro(x.c) ? ` (impreso ${x.c}, paga de más por su color)` : ''}`; });
  if (!m.m) return di('\nNo tengo su lista.');
  renglon(`Lista${m.v ? ` v${m.v}` : ''}, ${T.cuantas(T.leerLista(m.m))} cartas. Base ${cartaT(m.b)}`, una(m.m)); renglon('Side', una(m.s));
  const z = T.numeros(T.leerLista(m.m), m); if (z) di(`\nMatemática: costo medio ${T.num(z.costo, 2)}. ${z.uno} unidades se pueden bajar en la mano 1: aparece alguna en ${pc(z.mano)} de cada 100 manos, y en ${pc(z.cambio)} si cambia la mala. ${z.U} unidades, ${z.E} eventos, ${z.G} mejoras.`);
}

/* las razones de la app vienen listas para la pantalla */
const limpio = h => T.texto(h, 600).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const gustaT = x => `le gustaría ${Math.round(x.g.v)} de 100${x.g.por.length ? ` (${x.g.por.slice(0, 3).map(r => limpio(r.t)).join('; ')})` : ''}`;

/* ---------- qué hay para hacer ---------- */
const cerradas = () => { const s = new Set(); for (const d of Object.values(M.docs)) for (const k of T.lista_(d.v?.cierra)) s.add(k); return s; };
const recorte = (t, n = 160) => { t = T.texto(t, 5000).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
function pendientes() {
  const ya = cerradas(), S = [], va = (t, de, l, como, n = l.length) => { if (l.length) S.push({ t, de, l, como, n }); }, mio = T.misMazos(), tope = n => OP.todo || OP.de && T.mazo(OP.de) ? 400 : n;
  const ms = T.mensajes(), ult = ms.findLastIndex(([, m]) => m.de !== 'vos');
  va('LE ESCRIBIÓ A YODA Y NADIE CONTESTÓ', ['yoda', 'grogu'], ms.slice(ult + 1).map(([id, m]) => [`mensaje/${id}, ${T.cuando(m.f)}: «${recorte(m.t, 600)}»${m.re ? ` (contesta a mensaje/${m.re})` : ''}`]), 'contestale con «contestar --re <id>». Antes buscá en la memoria: «mazo», «cruce», «cuentas», «buscar»');
  va('CONTESTÓ UNA PREGUNTA', ['yoda', 'grogu', 'ahsoka'], T.docs('respuesta').filter(([id, r]) => T.objeto(r) && r.t && !ya.has('respuesta/' + id)).map(([id, r]) => { const p = T.doc('pregunta/' + id); return [`respuesta/${id}, para ${r.de || p?.de || 'yoda'}: «${recorte(p?.t || r.q, 200)}» Dijo: «${recorte(r.t, 600)}»`, r.de || p?.de]; }), 'guardá lo que cambia y cerrala: un «aprende» con "cierra":["respuesta/…"]');
  const cj = new Map(T.consejos()), pr = new Map(T.docs('propuesta'));
  va('DECIDIÓ ALGO', ['yoda'], T.docs('decision').filter(([id, d]) => T.objeto(d) && d.v && d.v !== 'visto' && !ya.has('decision/' + id)).map(([id, d]) => {
    if (cj.has(id)) return d.v === 'si' ? null : [`decision/${id}: no quiso «${recorte(cj.get(id).t)}». Aprendé por qué, sin insistir`, cj.get(id).mazo];
    if (pr.has(id)) return [`decision/${id}: ${d.v === 'si' ? 'aprobó' : 'rechazó'} «${recorte(pr.get(id).t)}»${d.v === 'si' ? '. Hacelo, y si cambia un equipo guardá «agente/…»' : ''}`, pr.get(id).de];
    if (id.startsWith('combo-')) return [`decision/${id}: ${d.v === 'si' ? 'confirmó el combo. Pasalo a "estado":"confirmado"' : 'dijo que el combo no es así. Volvé a mirar la partida y las cartas'}`, T.combo(id.slice(6))?.mazo];
    if (id.startsWith('nuevo-')) return [`decision/${id}: ${{ karabast: 'lo quiere probar en Karabast', sabado: 'lo quiere llevar el sábado', no: 'no le interesa', aprobado: 'lo sumó a sus mazos: necesita su propio agente' }[d.v] || d.v}. Ahsoka toma nota`, 'ahsoka'];
    return null;
  }).filter(Boolean), 'cerrala con "cierra":["decision/…"] en lo que guardes');
  va('DEJÓ MATERIAL', ['r2d2', 'gnk'], T.pedidos().filter(([id]) => !['listo', 'nada'].includes(T.atencion(id).estado)).map(([id, p]) => [`pedido/${id}, ${T.cuando(p.f)}: ${p.u || ''} ${p.nota ? `«${recorte(p.nota, 300)}»` : ''}`]), 'va primero en la fila. Contá en qué anda con «atendido/<mismo id>»');
  va('PIDIÓ ESTUDIAR UN CRUCE', ['windu', 'thrawn'], T.docs('pedido').filter(([id, p]) => T.objeto(p) && p.tipo === 'cruce' && !['listo', 'nada'].includes(T.atencion(id).estado)).map(([id, p]) => [`pedido/${id}: ${T.mazo(p.mazo)?.n} contra ${T.mazo(p.rival)?.n}`, p.mazo]), 'trabajalo entre los dos especialistas y guardá «cruce/…» y «atendido/…»');
  const bt = T.batallas(), enDojo = (...e) => bt.filter(([id]) => e.includes(T.enQueVa(id))), sinDojo = T.dojoSinVer(), quieta = d => d.estado !== 'juega' || Date.now() - T.fecha(d.f) > (d.en === 'app' ? 40 : 15) * 6e4;
  va('AUTORIZÓ UNA BATALLA Y TODAVÍA NO SE JUGÓ', ['yoda', 'r2d2', 'windu', 'thrawn'], enDojo('espera', 'corte', 'juega').filter(([id]) => quieta(T.dojo(id))).map(([id, x]) => [`batalla/${id}: ${contraQuien(x)}${T.enQueVa(id) === 'espera' ? '' : `, quedó en ${T.lista_(T.dojo(id).juegos).length} de ${T.dojo(id).n || x.n}`}`, [x.a, x.b]]), 'jugala: dojo pelear <batalla>. Corre sola en esta computadora, tarda unos minutos y no gasta crédito del modelo');
  va('TERMINÓ UNA BATALLA Y FALTAN LAS CONCLUSIONES', ['yoda', 'windu', 'thrawn'], enDojo('piensa').map(([id, x]) => [`batalla/${id}: ${contraQuien(x)}, ${T.mazo(x.a).n} ganó ${T.dojo(id).res?.a ?? '?'} de ${T.dojo(id).res?.n ?? '?'}`, [x.a, x.b]]), 'leela con «dojo leer <batalla>». Ahí dice qué tiene que quedar escrito');
  va('JUGÓ EN EL DOJO Y NADIE LO ESTUDIÓ', ['windu', 'thrawn', 'bb8'], sinDojo.slice(0, tope(6)).map(z => [juegoT(z), [z[1].datos.a.id, z[1].datos.b.id]]), 'leela con «dojo leer <partida>». El rival tiene que aprender de ella: corregí su «hoja» y dejá la «conclusion»', sinDojo.length);
  va('TERMINÓ DE MEDIRSE', ['yoda', 'windu'], [...cj].map(([id, c]) => [id, c, T.seguimiento(id)]).filter(([, c, s]) => s?.x && ['bien', 'medio', 'mal'].includes(s.estado) && !c.cierre).map(([id, c, s]) => [`consejo/${id}: «${recorte(c.t)}» Aplicado en ${s.si.length}, ganó ${s.g}. Antes, ${s.antes.g} de ${s.antes.n}. ${T.pronostico(c)} ${{ bien: 'Se cumplió', medio: 'Mejoró, pero menos de lo dicho', mal: 'No se cumplió' }[s.estado]}${s.firme ? '' : ', y todavía puede ser suerte'}. Partidas: ${s.ids.join(', ')}`, s.de]), 'mirá esas partidas, corregí el «cruce» y agregale al consejo "cierre":{"f":…,"t":"qué se corrigió"}');
  va('ACEPTÓ UN CONSEJO Y NO LO APLICA', ['grogu'], [...cj].map(([id, c]) => [id, c, T.seguimiento(id)]).filter(([, c, s]) => s?.estado === 'sin' && s.jugadas >= 5 && !c.cierre).map(([id, c, s]) => [`consejo/${id}: «${recorte(c.t)}» Jugó ${s.jugadas} desde entonces`, s.de]), 'preguntale qué lo frena, o cambiá el consejo por algo que se pueda hacer');
  const sinVer = T.sinEstudiar();
  va('JUGÓ Y NADIE LO ESTUDIÓ', ['bb8', 'windu'], sinVer.slice(0, tope(12)).map(g => { const m = mio.find(i => T.jugue(g, i)); return [`${g.id}, ${T.corta(g.h || g.f)}: ${quienJuega(g[g.yo])} contra ${quienJuega(g[T.otroLado(g.yo)])}, ${g.gana === g.yo ? 'ganó' : 'perdió'} en ${g.r.length} manos`, m]; }), 'leelas con «partida <código>». Al terminar: «visto/<código>» de tipo partida, y un «aprende» si dejó algo. Van primero las que más enseñan', sinVer.length);
  va('PASÓ ALGO RARO Y NADIE LO EXPLICÓ', ['jocasta', 'bb8'], [...mio, ...T.espias()].flatMap(id => T.sinExplicar(id).slice(0, tope(4)).map(({ g, z }) => [`${T.mazo(id).n}, ${g.id}, mano ${z.m}: ${T.frase(z)}`, id])), 'leé la mano y el texto de las cartas con «carta». Si lo entendés, guardá un «combo»; si no, una «pregunta» para que la haga Grogu');
  const des = T.sumarDias(T.hoy(), -21);
  va('SE APRENDIÓ Y NO CAMBIÓ NINGÚN PLAN', ['huyang'], T.docs('aprende').filter(([, a]) => T.objeto(a) && a.t && a.f && T.elDia(a.f) >= des && !T.lista_(a.cambio).length && (a.mazo || a.rival)).map(([id, a]) => [`aprende/${id}, de ${a.de}: ${recorte(a.t)}`, a.mazo || a.rival]), 'llevalo al «cruce», al «combo», a la «hoja» o a la lista, y agregale "cambio":["…"]');
  const viejas = [...mio, ...T.RIVALES().sort((a, b) => (T.meta().uso[b] || 0) - (T.meta().uso[a] || 0))].filter(id => T.mazo(id).m).map(id => [id, T.preparado(id)]).filter(([, p]) => p.base || !p.hay);
  va('SU HOJA ES LA PRIMERA, Y CON ESO JUEGA LA IA DEL DOJO', ['windu', 'thrawn'], viejas.slice(0, tope(5)).map(([id, p]) => [`${T.mazo(id).n} (${id}): ${p.hay ? 'salió de su lista y su agente nunca la revisó' : 'no tiene'}`, id]), 'mirala con «hoja <mazo>», comparala con lo que sabés de sus informes, videos y partidas, y corregí lo que esté mal', viejas.length);
  va('CAMBIÓ SU LISTA Y LA HOJA QUEDÓ ATRÁS', ['windu'], mio.map(id => [id, T.listaNueva(id)]).filter(([, z]) => z).map(([id, z]) => [`${T.mazo(id).n} (${id}): ${z}`, id]), 'la IA del Dojo ya juega con la lista nueva. Corregí su «hoja»: si lo nuevo va en la mano inicial, en qué mano se baja, qué combo se arma o se pierde. Y el «cruce», si cambia un plan');
  if (!enDojo('propuesta', 'espera', 'corte', 'juega').length) { const z = T.mejoresBatallas(1)[0]; if (z) va('NO TIENE NINGUNA BATALLA PARA AUTORIZAR', ['yoda'], [[`la que más enseña hoy es ${contraQuien(z)}. ${z.por}`]], `mirá las demás con «dojo sugerir», y proponésela: dojo proponer ${z.a} ${z.b}`); }
  const g = T.conocerte(), hoy = T.docs('pregunta').filter(([, p]) => T.objeto(p) && T.elDia(p.f) === T.hoy()).length;
  if (g.nota < 7) va('QUI-GON TODAVÍA LO CONOCE POCO', ['quigon', 'ahsoka', 'grogu'], [[`Lo conoce ${T.num(g.nota)} de 10: contestó ${T.unirY(Object.entries(T.TOPES).map(([t, [n, , q]]) => `${Math.min(n, g.n[t])} de ${n} ${q}`))}. Hoy Grogu le puede hacer ${Math.max(0, T.preguntasPorDia() - hoy)} preguntas más`]], 'las rápidas («¿te gusta Grit?», «¿jugarías Talzin verde?») ya se las hace la app sola. Preguntale lo que la app no puede: qué partida disfrutó, qué lo aburre, qué jugada quiere repetir. De parte de ahsoka, con «pregunta/…». Lo que cuente, guardalo en «gusto/…»');
  va('AHSOKA NO DIJO CUÁNTO LE GUSTARÍA', ['ahsoka', 'anakin'], T.paraVos().filter(x => T.doc('gusto/mazo-' + x.id)?.cuanto == null && !T.decision('nuevo-' + x.id).v).slice(0, OP.todo ? 40 : 5).map(x => [`${T.mazo(x.id).n} (${x.id}): gana ${pc(x.b.ev)}. La app calcula que le gustaría ${Math.round(x.g.v)} de 100${x.g.por.length ? `: ${limpio(x.g.por[0].t)}` : ', sin saber por qué'}`]), 'miralo jugar pensando en él, y guardá «gusto/mazo-<id>» con "cuanto", "estilo" y "por"');
  const v = T.doc('meta/actual')?.hasta || ''; if (T.diasDesde(v) > 2) va('EL META ESTÁ VIEJO', ['k2so'], [[v ? `los números llegan hasta el ${T.corta(v)}` : 'son los de fábrica']], 'corré «meta»');
  return S;
}
/* un líder mira lo de todo su equipo */
function equipoDe(id) { const m = es.agente(id); if (m) throw new Corte(m); const k = Object.keys(T.JEFES).find(e => T.JEFES[e] === id); return k ? [id, ...T.plantel(k)] : T.esMio(id) && T.mazo(id).publico ? [id, T.mazo(id).publico] : [id]; }
/* lo que otros agentes dejaron para este desde su última vuelta: así se hablan entre ellos sin gastar mensajes */
function paraVos(id, de) {
  const f = en('vueltas.json'), V = leerJson(f, {}), desde = V[id]?.n ?? 0, primera = !V[id], l = [], hace = T.sumarDias(T.hoy(), -7), toca = x => [x].flat().some(y => de.includes(y));
  for (const [k, d] of Object.entries(M.docs)) {
    const v = d.v, [t, ...r] = k.split('/'); if (!T.objeto(v) || d.n <= desde || primera && !(T.elDia(v.f || d.f) >= hace) || (v.de || v.por) === id) continue;
    if (t === 'visto' && !v.nada && toca(T.lista_(v.para))) l.push([d.n, `${k}: ${v.t}. ${recorte(v.res, 300)} ${v.u || ''}`]); else if (t === 'aprende' && v.t && (toca(v.mazo) || toca(v.rival))) l.push([d.n, `${k}, de ${v.de}: ${recorte(v.t, 300)}`]);
    else if (t === 'cruce' && toca(r)) l.push([d.n, `${k}: ${v.de || 'alguien'} cambió el plan`]); else if (t === 'combo' && toca(v.mazo)) l.push([d.n, `${k}: ${v.n}`]); else if (t === 'agente' && toca(r[0])) l.push([d.n, `${k}: cambió lo que hace este agente`]);
  }
  const c = fs.existsSync(en('CONTRATO.md')) ? crypto.createHash('sha256').update(fs.readFileSync(en('CONTRATO.md'))).digest('hex').slice(0, 12) : ''; if (c && V[id]?.contrato !== c) di(`\n${primera ? 'ES TU PRIMERA VUELTA: leé' : 'CAMBIÓ EL CONTRATO: releé'} ${en('CONTRATO.md')} antes de seguir.`);
  V[id] = { n: Math.max(desde, ...Object.values(M.docs).map(d => d.n || 0)), f: ahoraLocal(), contrato: c }; escribirArchivo(f, JSON.stringify(V, null, 1)); return l.sort((a, b) => b[0] - a[0]).slice(0, OP.todo ? 400 : 15).map(x => x[1]);
}
/* qué conviene estudiar: lo mismo que ven Windu y Thrawn en la app */
function prioridades() {
  const mio = T.misMazos().map(id => [id, T.bueno(id), T.conoce(id)]), w = [];
  for (const [id, b, c] of mio) w.push([`${T.mazo(id).n} (${id}): gana ${pc(b.ev)}, ${T.EVIDENCIA[b.evidencia]}; lo conocemos ${T.num(c.nota)} de 10. ${b.evidencia === 'nada' ? 'Falta verlo jugar: empezá por ahí' : 'Donde más puede subir: ' + T.dondeTrabajar(id).slice(0, 3).map(x => `${T.mazo(x.j).n} (gana ${pc(x.p)}, vale +${pc(T.ganancia(x))} si llega a 50)`).join(', ')}`, id]);
  const t = T.RIVALES().sort((a, b) => T.prioridad(b) - T.prioridad(a)).slice(0, 5).map(id => [`${T.mazo(id).n} (${id}): es ${T.num(T.meta().uso[id])} de cada 100 rivales y lo conocemos ${T.num(T.conoce(id).nota)} de 10`, id]);
  return [{ t: 'WINDU: DÓNDE SE GANA MÁS', de: ['windu', 'r2d2'], l: w }, { t: 'THRAWN: A QUIÉN ESTUDIAR PRIMERO', de: ['thrawn', 'r2d2'], l: t },
    { t: 'QUI-GON: QUÉ PROPONERLE, POR LAS DOS COSAS', de: ['quigon', 'anakin', 'r2d2'], l: T.paraVos().filter(x => !T.decision('nuevo-' + x.id).v).slice(0, 5).map(x => [`${T.mazo(x.id).n} (${x.id}): gana ${pc(x.b.ev)} de cada 100 y ${gustaT(x)}`, x.id]) }];
}

/* ---------- la vuelta: qué se iba a hacer y por qué. El jugador la ve en la app, en «Agentes» ---------- */
/* cuándo fue lo último que alguien dejó desde que empezó */
const ultimoDe = v => Math.max(+T.fecha(v.ini), ...T.trabajos().filter(e => e.conHora && e.f >= +T.fecha(v.ini)).map(e => e.f));
/* la que está abierta. Una que nadie toca hace una hora ya terminó, aunque no la hayan cerrado */
const laVuelta = () => T.docs('vuelta').filter(([, v]) => T.objeto(v) && v.ini && !v.fin).sort((a, b) => T.fecha(b[1].ini) - T.fecha(a[1].ini)).filter(([, v]) => Date.now() - ultimoDe(v) < 36e5)[0];
const semanaUsada = () => T.doc('sistema/estado')?.cupo?.semana;
/* al cerrarla queda la cuenta de lo que dejó cada uno, porque después esos documentos se siguen corrigiendo */
function cerrarVuelta(id, v, fin = Date.now(), mas = {}) {
  const l = T.trabajos().filter(e => e.conHora && e.f >= +T.fecha(v.ini) - 6e5 && e.f <= fin + 6e4), usado = semanaUsada();
  T.poner('vuelta/' + id, { ...v, fin: ahoraLocal(new Date(fin)), hizo: T.resumen(l), ...(v.cupo && usado != null ? { cupo: { ...v.cupo, fin: usado } } : {}), ...mas }); return l;
}
const delPlan = p => ({ de: p.de, ...(p.a ? { a: p.a } : {}), t: recorte(p.t, 120), por: recorte(p.por, 300), ...(p.u ? { u: p.u } : {}), ...(p.pide ? { pide: 1 } : {}) });
/* la abre el primero que pide sus novedades, con el orden que calcula la app. R2-D2 arranca cada una: si la anterior quedó abierta, la cierra */
async function abrirVuelta() {
  const a = laVuelta(); if (sinRed || a && !(OP.de === 'r2d2' && Date.now() - T.fecha(a[1].ini) > 45 * 6e4)) return a;
  for (const [id, v] of T.docs('vuelta')) if (T.objeto(v) && v.ini && !v.fin) cerrarVuelta(id, v, ultimoDe(v));
  const ini = ahoraLocal(), id = ini.slice(0, 16).replace('T', '-').replace(':', ''), usado = semanaUsada(), v = { ini, modo: T.modo(), plan: T.planear().slice(0, 12).map(delPlan), ...(usado != null ? { cupo: { ini: usado } } : {}) };
  T.poner('vuelta/' + id, v); await subirPendientes(); await asentar(); return [id, v];
}
/* el plan, en orden. Con «suyos», solo lo que les toca */
function contarPlan(v, suyos) {
  const l = T.lista_(v?.plan).filter(p => T.objeto(p) && p.t).map((p, i) => [p, `${i + 1}. ${p.t}, ${T.agente(p.de).n}: ${p.por}`]).filter(([p]) => !suyos || suyos.includes(p.de) || suyos.includes(p.a));
  if (v?.por) di(`\nHoy se busca: ${v.por}`); renglon(suyos ? 'DEL PLAN DE ESTA VUELTA, LO TUYO' : 'EL PLAN DE ESTA VUELTA, EN ORDEN (escrito para el jugador)', l.map(x => x[1])); return l.length;
}

/* ---------- la charla con el jugador ---------- */
/* salen de lo recién bajado, no de la calculadora: así se ve lo que llegó mientras se contestaba */
const charlaDe = () => Object.entries(M.docs).filter(([k, d]) => k.startsWith('mensaje/') && T.objeto(d.v) && d.v.t).map(([k, d]) => [k.slice(8), d.v]).sort((a, b) => T.fecha(a[1].f) - T.fecha(b[1].f) || a[0].localeCompare(b[0]));
const sinContestar = () => { const l = charlaDe(); return l.slice(l.findLastIndex(([, m]) => m.de !== 'vos') + 1); };
const hace = f => { const s = Math.max(0, Math.round((Date.now() - T.fecha(f)) / 1000)); return s < 90 ? `hace ${T.cant(s, 'segundo', 'segundos')}` : s < 5400 ? `hace ${Math.round(s / 60)} minutos` : T.cuando(f); };
/* deja anotado hasta dónde se leyó: en la app aparece «Yoda ya lo leyó» */
async function anotarLeido(listo) {
  const u = charlaDe().findLast(([, m]) => m.de === 'vos')?.[0], a = M.docs['sistema/leido']?.v; if (!u || sinRed || a?.m === u && !!a.listo === !!listo) return;
  await subir([{ k: 'sistema/leido', v: { f: ahoraLocal(), m: u, ...(listo ? { listo: true } : {}) } }]);
}
/* de qué mazos habla un texto. «Luke rojo» es ese; «Luke», todos los que se llaman así */
function nombrados(t) {
  const x = ` ${T.llano(t)} `, todos = [...new Set([...T.misMazos(), ...T.RIVALES(), ...Object.keys(T.DEL_META())])].filter(T.mazo).map(id => { const p = T.llano(T.mazo(id).n).split(' '); return { id, color: p.at(-1), corto: p.slice(0, -1).join(' ') || p[0], n: p.join(' ') }; });
  const l = todos.filter(z => x.includes(` ${z.corto} `)), justos = l.filter(z => x.includes(` ${z.n} `)), suyo = z => l.some(y => y.corto === z.corto && T.esMio(y.id)); return l.filter(z => justos.some(j => j.corto === z.corto) ? justos.includes(z) : T.esMio(z.id) || !suyo(z)).map(z => z.id);
}
/* después de contestar: si mientras tanto escribió otra cosa, la muestra para seguir */
async function loQueLlego() {
  await bajar(); const l = sinContestar(); if (!l.length) return; await anotarLeido(false);
  renglon('MIENTRAS CONTESTABAS, ESCRIBIÓ OTRA COSA', l.map(([id, m]) => `mensaje/${id}, ${hace(m.f)}: «${T.texto(m.t, 4000)}»`)); di('  → contestalo también, con «contestar»');
}

/* ---------- el Dojo ---------- */
/* la mesa: el árbitro, la IA y el motor de reglas, los mismos archivos que usa la app. El motor pesa cinco megas: se baja una vez, y de nuevo solo si cambió */
async function mesaDojo() {
  const sitio = OP.sitio || C.sitio || SITIO; if (!/^https?:/.test(sitio)) return path.join(sitio, 'dojo');
  const dir = en('app', 'dojo'), marca = path.join(dir, 'version.json'), ver = fs.readFileSync(en('app', 'version.txt'), 'utf8').split('|')[0], a = leerJson(marca, {}), piezas = ['arbitro.mjs', 'ia.mjs', 'pesos.json'], gordas = ['motor.mjs', 'cartas.json'];
  const hay = (l, d = dir) => l.every(f => fs.existsSync(path.join(d, f))), huella = t => crypto.createHash('sha256').update(t).digest('hex');
  try {
    if (a.app !== ver || !hay(piezas)) for (const f of piezas) escribirArchivo(path.join(dir, f), await bajarTexto(`${sitio}dojo/${f}?${ver}`));
    const m = await bajarJson(`${sitio}dojo/motor/version.json?${Date.now()}`), tengo = hay(gordas, path.join(dir, 'motor'));
    if (!tengo || a.motor !== m.sha['motor.mjs'] || a.cartas !== m.sha['cartas.json']) {
      di(tengo ? 'El motor del Dojo cambió: lo bajo de nuevo.' : 'Bajo el motor del Dojo. Son cinco megas y es una sola vez.');
      for (const f of gordas) { const t = await bajarTexto(`${sitio}dojo/motor/${f}?${m.sha[f].slice(0, 12)}`, 180); if (huella(t) !== m.sha[f]) throw new Corte(`${f} vino incompleto. Probá en unos minutos`); escribirArchivo(path.join(dir, 'motor', f), t); }
    }
    escribirArchivo(marca, JSON.stringify({ app: ver, motor: m.sha['motor.mjs'], cartas: m.sha['cartas.json'] }));
  } catch (e) { if (!hay(piezas) || !hay(gordas, path.join(dir, 'motor'))) throw new Corte(`No pude bajar la mesa del Dojo. ${e.message}`); di(`Aviso: ${e.message}. Uso la mesa que ya tenía.\n`); }
  return dir;
}
/* cada partida se juega en un hilo aparte, con su propia copia del motor. Le llega un número de partida y contesta el resultado */
const HILO = `const { parentPort: sale, workerData: d } = require('node:worker_threads'), fs = require('node:fs'), corto = e => String(e && e.message || e).split('\\n')[0].slice(0, 300); globalThis.crypto ??= require('node:crypto').webcrypto;
(async () => {
  const [{ abrirMotor }, { deSerie }, M] = await Promise.all([d.arbitro, d.ia, d.motor].map(u => import(u))), leer = f => JSON.parse(fs.readFileSync(f, 'utf8')), motor = abrirMotor(M, leer(d.cartas)), P = leer(d.pesos);
  sale.on('message', async i => { try { sale.postMessage({ i, r: await deSerie(motor, P, d.datos, d.hojas, i) }); } catch (e) { sale.postMessage({ i, mal: corto(e) }); } });
  sale.postMessage({ falta: ['a', 'b'].map(l => motor.falta(d.datos[l])) });
})().catch(e => sale.postMessage({ roto: corto(e) }));`;
/* juega las que faltan hasta llegar a n, o hasta que se acabe el tiempo. Con el mismo número y las mismas hojas, una partida sale siempre igual */
async function jugarPartidas({ dir, datos, hojas, n, lista, minutos, cada }) {
  const U = f => pathToFileURL(path.join(dir, f)).href, W = { arbitro: U('arbitro.mjs'), ia: U('ia.mjs'), motor: U('motor/motor.mjs'), cartas: path.join(dir, 'motor', 'cartas.json'), pesos: path.join(dir, 'pesos.json'), datos, hojas };
  const fin = Date.now() + minutos * 6e4, usadas = new Set(lista.map(x => x.i)), malas = []; let vuelan = 0, sig = 0, fila = Promise.resolve(), corte = null;
  const sigue = () => !corte && malas.length < 6 && Date.now() < fin && lista.length + vuelan < n, otra = () => { while (usadas.has(sig)) sig++; usadas.add(sig); return sig; };
  const uno = () => new Promise(listo => {
    let h, reloj; const cierra = () => { clearTimeout(reloj); h.terminate(); listo(); };
    const pide = () => { if (!sigue()) return cierra(); vuelan++; reloj = setTimeout(() => { vuelan--; malas.push('una partida no terminaba nunca'); h.removeAllListeners(); h.terminate(); if (sigue()) abre(); else listo(); }, 10 * 6e4); h.postMessage(otra()); };
    const abre = () => {
      h = new Worker(HILO, { eval: true, workerData: W, stdout: true, stderr: true });
      h.on('error', e => { corte ||= e.message; cierra(); });
      h.on('message', x => {
        if (x.roto) { corte ||= x.roto; return cierra(); }
        if (x.falta) { const f = [...new Set(x.falta.flat())]; if (f.length) { corte ||= `el motor todavía no conoce ${f.slice(0, 5).map(cartaT).join(', ')}: son de una edición más nueva que él`; return cierra(); } return pide(); }
        clearTimeout(reloj); vuelan--; if (x.r) { lista.push(x.r); fila = fila.then(() => cada(x.r)).catch(e => { corte ||= e.message; }); } else malas.push(x.mal || 'quedó sin final'); pide();
      });
    }; abre();
  });
  const hilos = Math.max(1, Math.min(4, os.cpus().length - 1, Math.floor(os.totalmem() / 1.2e9), n - lista.length)); await Promise.all(Array.from({ length: hilos }, uno)); await fila; return { malas, corte };
}
/* en qué anda, dicho para el bot */
const vaEn = id => { const e = T.enQueVa(id); return { propuesta: 'espera su sí', no: 'no la quiso', piensa: 'faltan las conclusiones' }[e] || T.minus(T.VA[e]); };
const deLaBatalla = id => { const x = T.batalla(id); if (!x) throw new Corte(`No existe «batalla/${id || ''}». Mirá «dojo».`); return x; };
const contraQuien = x => `${T.mazo(x.a).n} contra ${T.mazo(x.b).n}`;
const limpiaId = x => String(x || '').replace(/^(batalla|juego|dojo|conclusion)\//, '');
const gano = (g, n) => { const [x, y] = T.entreCuanto(g, n); return `ganó ${g} de ${n}${n >= 10 ? `; lo que gana de verdad puede estar entre ${pc(x)} y ${pc(y)} de cada 100, si los dos juegan como juega la IA` : ', que son pocas para sacar una conclusión'}`; };
const DOJO = {
  /* en qué anda todo */
  async ver() {
    const l = T.batallas(), de = (...e) => l.filter(([id]) => e.includes(T.enQueVa(id))), una = ([id, x]) => { const d = T.dojo(id), r = T.objeto(d.res) ? d.res : null; return `${id}: ${contraQuien(x)}, ${vaEn(id)}${r ? `, ${T.mazo(x.a).n} ganó ${r.a} de ${r.n}` : T.lista_(d.juegos).length ? `, van ${d.juegos.length} de ${d.n}` : ''}${x.busca ? `. Quiere saber: ${recorte(x.busca, 200)}` : ''}`; };
    renglon('PROPUESTAS, ESPERAN SU SÍ', de('propuesta').map(una)); renglon('AUTORIZADAS, FALTA JUGARLAS', de('espera', 'corte', 'juega').map(una)); renglon('JUGADAS, FALTAN LAS CONCLUSIONES', de('piensa').map(una)); renglon('TERMINADAS', de('lista').slice(0, OP.todo ? 99 : 6).map(una)); renglon('NO LAS QUISO', de('no').slice(0, OP.todo ? 99 : 4).map(una));
    renglon('PARTIDAS DEL JUGADOR SIN ESTUDIAR', T.dojoSinVer().slice(0, OP.todo ? 99 : 8).map(juegoT)); if (!l.length && !T.juegos().length) di('Todavía no hay batallas ni partidas en el Dojo.');
    di('\n  dojo sugerir                    qué batallas enseñan más hoy, y por qué\n  dojo proponer <mazo> <rival>    se la propone al jugador. Sin su sí no se juega\n  dojo pelear <batalla>           la juega entera acá, sin gastar crédito del modelo\n  dojo leer <batalla o partida>   qué pasó, para estudiarla');
  },
  async sugerir() {
    renglon('LAS QUE MÁS ENSEÑAN HOY', T.mejoresBatallas(OP.todo ? 20 : 8).map(z => `${z.a} ${z.b}: ${contraQuien(z)}. ${z.por} Qué averiguar: ${T.minus(z.busca)}`));
    di('  → la cuenta junta tres cosas: que los dos agentes sepan mucho de su mazo, que del cruce se sepa poco o todavía no se le gane, y que ese rival se juegue mucho. Si vos sabés algo mejor, proponé otra: dojo proponer <mazo> <rival> --busca "la pregunta que tiene que contestar" --por "por qué ahora"');
  },
  async proponer() {
    const [, a, b] = PAL, l = T.batallas(), viva = l.find(([id, x]) => x.a === a && x.b === b && !['lista', 'no'].includes(T.enQueVa(id))), espera = l.filter(([id]) => T.enQueVa(id) === 'propuesta');
    const mal = es.mazo(a) || es.mazo(b) || (a === b ? 'son el mismo mazo' : '') || [a, b].filter(i => !T.mazo(i).m).map(i => `no tengo la lista de ${T.mazo(i).n}`)[0] || (T.esMio(b) ? 'primero va el mazo del jugador o el que podría gustarle, y después el rival' : '') || (OP.busca && es.texto(300)(OP.busca)) || (OP.por && es.texto(700)(OP.por)); if (mal) throw new Corte(mal);
    if (viva) throw new Corte(`Esa batalla ya está: ${viva[0]}, ${vaEn(viva[0])}.`); if (espera.length > 2) throw new Corte(`Ya hay ${espera.length} propuestas esperando su sí: ${espera.map(([id]) => id).join(', ')}. Con tres alcanza.`);
    const z = T.mejoresBatallas(400).find(x => x.a === a && x.b === b), n = OP.n ? Math.max(6, Math.min(60, Math.round(+OP.n) || 20)) : T.POR_BATALLA, id = T.idBatalla(a, b), por = OP.por || z?.por || '', busca = OP.busca || z?.busca || ''; if (!por || !busca) throw new Corte('Decile al jugador por qué conviene y qué se quiere averiguar: --por "…" --busca "…"');
    T.poner('batalla/' + id, { a, b, t: contraQuien({ a, b }), por, busca, n, de: OP.de || 'yoda', f: ahoraLocal() }); await subirPendientes(); di(`Propuesta: batalla/${id}. ${contraQuien({ a, b })}, ${n} partidas.\nPor qué: ${por}\nQué se quiere averiguar: ${busca}\n\nEl jugador la ve en el Dojo, en «Batalla de agentes». No se juega hasta que diga que sí. Si se lo contás por el chat, sumale el enlace «dojo/agentes».`);
  },
  async pelear() {
    const id = limpiaId(PAL[1]) || T.batallas().filter(([k]) => ['espera', 'corte', 'juega'].includes(T.enQueVa(k))).at(-1)?.[0]; if (!id) throw new Corte('No hay ninguna batalla autorizada esperando. Mirá «dojo».');
    const x = deLaBatalla(id), va = T.enQueVa(id), d = T.dojo(id), n = d.n || x.n || T.POR_BATALLA, archivo = en('dojo', id + '.json'), candado = en('dojo', id + '.pid'), pausa = f => (Date.now() - T.fecha(f)) / 6e4;
    if (va === 'propuesta') throw new Corte(`El jugador todavía no la autorizó. Se decide en la app, en el Dojo. Si te lo dijo por Grok, guardá primero «decision/batalla-${id}» con sus palabras.`); if (va === 'no') throw new Corte('El jugador no la quiso.'); if (va === 'piensa' || va === 'lista') throw new Corte(`Ya se jugó. Leela con «dojo leer ${id}».`);
    if (va === 'juega' && d.en === 'app' && pausa(d.f) < 15) throw new Corte(`La está jugando el jugador en su app: van ${T.lista_(d.juegos).length} de ${d.n}. Dejala.`);
    const otro = +leerJson(candado, 0); if (otro && otro !== process.pid) { let vive = true; try { process.kill(otro, 0); } catch { vive = false; } if (vive && Date.now() - fs.statSync(candado).mtimeMs < 36e5) throw new Corte('Otra tanda la está jugando ahora mismo en esta computadora. Dejala terminar.'); }
    if (sinRed) throw new Corte('No hay conexión con la base. Probá en un rato.'); const dir = await mesaDojo(), minutos = Math.max(.1, +String(OP.minutos ?? 8).replace(',', '.') || 8), suyo = leerJson(archivo, null), puro = y => JSON.parse(JSON.stringify(y));
    const datos = suyo?.datos || puro({ semilla: id, a: T.delMazo(x.a), b: T.delMazo(x.b) }), hojas = suyo?.hojas || puro({ a: T.saberDojo(x.a), b: T.saberDojo(x.b) }), lista = suyo?.lista || [], ya = new Set(lista.map(y => y.i)); for (const y of T.lista_(d.juegos)) if (T.objeto(y) && y.hp && !ya.has(y.i)) lista.push(puro(y));
    escribirArchivo(candado, String(process.pid)); const antes = lista.length, arranca = Date.now(); let dicho = lista.length;
    const guarda = async sigue => { for (const [k, v] of T.docsDeBatalla(id, datos, lista, { en: 'grok', sigue, n })) T.poner(k, puro(v)); await subirPendientes(); }, cuenta = () => `${datos.a.n} ${lista.filter(y => y.gana === 'a').length}, ${datos.b.n} ${lista.filter(y => y.gana === 'b').length}`;
    const cada = async r => { escribirArchivo(archivo, JSON.stringify({ datos, hojas, lista })); fs.utimesSync(candado, new Date(), new Date()); di(`Partida ${lista.length} de ${n}: la ganó ${datos[r.gana].n} en ${r.manos} manos. Van ${cuenta()}.`); if (lista.length >= dicho + 4 && lista.length < n) { dicho = lista.length; await guarda(true); } };
    try {
      di(`${datos.a.n} contra ${datos.b.n}, ${n} partidas. ${antes ? `Ya estaban jugadas ${antes}. ` : ''}Cada una tarda menos de un minuto.\n`); await guarda(true); const { malas, corte } = await jugarPartidas({ dir, datos, hojas, n, lista, minutos, cada });
      if (corte || malas.length > 5) { await guarda(true); const nota = corte || `El motor no pudo terminar ${malas.length} partidas: ${malas[0]}`; T.poner('dojo/' + id, { ...T.dojo(id), estado: 'corte', nota: recorte(nota, 300) }); await subirPendientes(); throw new Corte(`Quedó a medias, con ${lista.length} de ${n}: ${nota}.`); }
      if (lista.length < n) { await guarda(true); return di(`\nSe terminó el tiempo de esta tanda, con ${lista.length} de ${n} jugadas en ${T.cant(Math.max(1, Math.round((Date.now() - arranca) / 6e4)), 'minuto', 'minutos')}. Corré lo mismo otra vez y sigue desde ahí: dojo pelear ${id}`); }
      await guarda(false); T.sumarPractica(datos, lista.filter(y => y.aprendio)); await subirPendientes(); fs.rmSync(archivo, { force: true }); const r = T.dojo(id).res;
      di(`\nTerminó: ${datos.a.n} ${gano(r.a, r.n)}. El jugador ya ve el resultado en la app.\n  → ahora la estudian los dos agentes: dojo leer ${id}`);
    } finally { fs.rmSync(candado, { force: true }); }
  },
  async leer() {
    const id = limpiaId(PAL[1]), k = PAL[2]; if (!id) throw new Corte('¿Cuál? Mirá «dojo».'); const g = T.juego(id, k); if (g && !g.serie) return leerJuego(id, k, g); if (k) throw new Corte(`No está esa repetición. Las guardadas: ${T.lista_(T.dojo(id).ver).map(([n]) => n).join(', ') || 'ninguna'}.`);
    const x = g ? { a: g.datos.a.id, b: g.datos.b.id } : deLaBatalla(id), s = g ? g.serie.res : T.dojo(id).res, datos = { a: T.mazo(x.a), b: T.mazo(x.b) }, ver = T.lista_(g ? g.serie.ver : T.dojo(id).ver); if (!T.objeto(s) || !s.n) throw new Corte(`Todavía no se jugó: ${vaEn(id)}.`);
    di(`${contraQuien(x).toUpperCase()} (${id})${x.busca ? `\nQué se quería saber: ${x.busca}` : ''}\n${datos.a.n} ${gano(s.a, s.n)}.`); const c = T.cruceDe(x.a, x.b); if (c) di(`Para comparar, fuera del Dojo: torneos ${c.pub[0]}-${c.pub[1]}${c.mia ? `, suyas ${c.mia.g}-${c.mia.p}` : ''}; la app calcula que gana ${pc(c.p)} de cada 100.`);
    renglon('LO QUE MUESTRAN LOS NÚMEROS', T.loQueSeVio(datos, s)); for (const l of ['a', 'b']) renglon(`LAS CARTAS DE ${datos[l].n.toUpperCase()}: en cuántas la jugó, cuántas de esas ganó, en qué mano, cuánto le pegó a la base`, s.cartas[l].slice(0, OP.todo ? 40 : 14).map(([c, n, w, dano, mano]) => `${cartaT(c)}: ${n}, ganó ${w}${n ? `, mano ${T.num(mano)}` : ''}${dano ? `, ${dano} de daño en total` : ''}`));
    renglon('PARA LEER ENTERAS, MANO POR MANO', ver.map(([n, q, m]) => `dojo leer ${id} ${n}: la ganó ${datos[q].n} en ${m} manos`)); if (!T.conclusion(id)) deberes(id, x, g ? 'juego' : 'batalla'); else di(`\nYa tiene conclusiones:\n  ${recorte(T.conclusion(id).resumen, 900)}`);
  }
};
const juegoT = ([id, g]) => `${id}, ${T.cuando(g.f)}: el jugador con ${g.datos[g.yo].n} contra ${g.datos[T.otroLado(g.yo)].n}, ${g.gana === g.yo ? 'ganó' : 'perdió'} en ${g.manos} manos`;
const terminoT = g => { const n = l => g.yo ? l === g.yo ? `el jugador, con ${g.datos[l].n},` : `la IA, con ${g.datos[l].n},` : g.datos[l].n; return !g.gana ? 'Quedó sin terminar.' : `Ganó ${n(g.gana)} en ${T.cant(g.manos, 'mano', 'manos')}, con ${T.lista_(g.bases)[g.gana === 'a' ? 0 : 1] ?? '?'} de vida en su base.`; };
/* una partida del Dojo contada mano por mano. Es una partida limpia: acá no hay nombres de nadie */
function leerJuego(id, k, g) {
  const q = l => !l ? '' : l === g.yo ? 'El jugador' : g.datos[l].n; di(`${g.datos.a.n} contra ${g.datos.b.n}. ${g.yo ? `El jugador llevó a ${g.datos[g.yo].n}; al otro lo jugó la IA con la hoja de ${g.datos[T.otroLado(g.yo)].n}. ` : ''}${terminoT(g)}`);
  if (g.deshizo) di(`Deshizo ${T.cant(g.deshizo, 'jugada', 'jugadas')}: estaba practicando.`); if (g.yo) renglon('DONDE LA IA HUBIERA HECHO OTRA COSA QUE ÉL. Es una opinión, no una verdad: discutila', T.lista_(g.repaso).map(x => `mano ${x.m}: hizo «${x.hizo}»; la IA, «${x.mejor}». Le costó ${x.baja} de cada 100`));
  let m = null, antes = ''; const L = []; for (const [n, l, t, r] of T.lista_(g.relato)) { if (n !== m) { L.push(`\nMano ${n || 'inicial'}`); m = n; antes = ''; } L.push(`  ${l && l !== antes ? q(l) + ': ' : ''}${t}${r?.length ? `. ${r.join('. ')}` : ''}`); antes = l; } di(L.join('\n')); if (!k && g.yo && !T.conclusion(id)) deberes(id, { a: g.datos.a.id, b: g.datos.b.id, yo: g.yo, gano: g.gana === g.yo }, 'juego');
}
/* qué tiene que quedar escrito después de estudiarla. Sin esto, la próxima partida se juega igual que esta */
function deberes(id, x, t) {
  const [mio, rival] = x.yo === 'b' ? [x.b, x.a] : [x.a, x.b]; di(`\nQUÉ TIENE QUE QUEDAR ESCRITO\n  1. ${t === 'batalla' ? `Leé enteras al menos una que ganó cada uno. ¿Jugaron como dice su hoja? ¿Qué les faltó hacer?` : x.gano === false ? `¿Con qué le ganó ${T.mazo(rival).n}? ¿Qué podía hacer el jugador, con lo que tenía en la mano?` : `¿Qué hizo el jugador que la IA no esperaba? Esa es la parte que ${T.mazo(rival).n} tiene que aprender.`}
  2. La hoja de cada mazo que tenga algo para corregir: «hoja ${rival}»${T.mazo(mio) ? `, «hoja ${mio}»` : ''}. Se guarda con {"hoja/${rival}": {…, "cambio": "qué cambió y por qué", "fuente": "${t}/${id}"}}. La IA juega con eso desde la próxima partida. Corregí solo lo que hayas visto, y no más de dos o tres cosas por vez.${T.esMio(mio) ? `\n  3. El plan «cruce/${mio}/${rival}», si algo de lo que dice no se cumplió. Es práctica entre IA: no cambia «Qué tan bueno es» ni va en "est".` : ''}
  ${T.esMio(mio) ? 4 : 3}. Las conclusiones para el jugador: {"conclusion/${id}": {"resumen": "…", "claves": [{"t": "…", "por": "…"}], "proba": "…", "de": "${T.esMio(mio) ? mio : rival}"}}. Primero qué le conviene hacer, después por qué.`);
}

/* ---------- órdenes ---------- */
const AYUDA = {
  conectar: ['--base https://… --clave sb_publishable_… [--zona America/Argentina/Buenos_Aires]', 'pide entrar a la memoria y da un código para que el jugador lo apruebe en la app'],
  estado: ['', 'si está aprobado, qué hay guardado y cuándo fue la última vuelta'],
  novedades: ['[--de agente] [--todo]', 'todo lo que espera trabajo, y qué conviene estudiar. Es lo primero de cada vuelta'],
  plan: ['[--de líder] [--por "qué se busca"] [<qué> "por qué" …]', 'el plan de esta vuelta. Un líder cambia lo suyo diciendo el motivo; «qué» es un mazo, un cruce (obiwan/lando) o un texto'],
  vueltas: ['[--todo]', 'las últimas vueltas: cuándo fueron, qué plan tenían, quién trabajó y qué dejó. También cuándo es la próxima y qué iría primero'],
  ritmo: ['["Vuelta=09:00-23:00 cada 2 h" …]', 'a qué hora trabajan, para que el jugador vea cuándo es la próxima. Se corre de nuevo si cambia una rutina'],
  charla: ['', 'lo que el jugador escribió en la app y todavía no tiene respuesta, con lo último que hablaron. Es lo que corre la rutina que se despierta con cada mensaje'],
  contestar: ['[--re id] [--de yoda] [--op "Sí; No"] [--enlaces "Ver el plan: cruce/obiwan/lando"] [--otra] <texto>', 'le contesta en el chat de la app. Sin texto, lo lee de la entrada. --otra suma un mensaje más a algo que ya tiene respuesta'],
  agentes: ['[agente]', 'los nombres cortos de todos los agentes y mazos. Con un nombre, su trabajo: qué hace, cuándo, con quién habla y cómo se mide'],
  cuentas: ['', 'los mazos del jugador y los rivales, ordenados, con la calculadora de la app'],
  mazo: ['<mazo>', 'todo de un mazo: lista, matemática, cruces, versiones, combos. Sirve para los suyos y para los rivales'],
  probar: ['<mazo> --con "2 HMW:166" --sin "1 LOF:138,1 LOF:140"', 'la matemática de la lista antes y después de un cambio, sin guardar nada ni tocar swudb'],
  cruce: ['<mazo> <rival>', 'todo de un cruce: chance, plan escrito, sus partidas y cómo juega el rival mano por mano'],
  partida: ['<código o enlace de KaraBuddy>', 'una partida contada mano por mano. Si no está guardada, la baja y la muestra'],
  carta: ['<nombre o código>', 'qué dice una carta: costo, fuerza, vida, texto y precio de referencia'],
  gustos: ['[--todo]', 'qué le gusta al jugador, cuánto lo conocemos y cuánto le gustaría cada mazo, al lado de cuánto gana. Es de donde sale lo que recomienda Qui-Gon'],
  dojo: ['[sugerir | proponer <mazo> <rival> | pelear <batalla> [--minutos 8] | leer <batalla o partida> [repetición]]', 'el Dojo: qué batallas hay, cuáles enseñan más, jugar las que el jugador autorizó y leer qué pasó. Corre acá, con una copia propia del motor de reglas. Nunca en karabast.net'],
  hoja: ['<mazo>', 'cómo juega ese mazo la IA del Dojo: mano inicial, qué baja en cada mano, qué guarda, qué cambia contra cada rival y qué aprendió jugando. Se corrige con «guardar»'],
  coleccion: ['', 'qué cartas busca, cuáles va a imprimir y qué le falta para cada mazo suyo y cada candidato'],
  buscar: ['<palabras> [--todo]', 'busca en toda la memoria, incluidos los informes viejos'],
  leer: ['<clave o comienzo>', 'un documento entero, o la lista de los que empiezan así'],
  formas: ['[documento]', 'qué campos lleva cada documento, con un ejemplo'],
  guardar: ['[archivo.json] [--de agente]', 'guarda {"clave":{…}}, de un archivo o de lo que le pases por la entrada. Revisa todo antes: si algo está mal, no guarda nada'],
  traer: ['<enlace o código…> [--mio]', 'lee partidas de KaraBuddy y las deja en la memoria, sin nombres de jugadores. --mio si las jugó el jugador'],
  swudb: ['[mazo]', 'relee los mazos del jugador en swudb y guarda la versión nueva con lo que cambió'],
  meta: ['', 'baja los torneos de SWU Meta Stats y dice qué cambió'],
  cartas: ['<edición>', 'suma una edición nueva al índice de cartas, por ejemplo SKY'],
  biblioteca: ['<carpeta> [--sin nombre,otro] [--sin-guardar]', 'copia todos los informes y documentos de una carpeta, sin moverlos ni tocarlos. --sin saltea las carpetas que empiezan así'],
  cerrar: ['--semana 40 [--renueva 2026-12-29] [--sigue "qué queda para la próxima"]', 'termina la vuelta: anota cuánto se usó del cupo de la semana, calcula cuánto queda para hoy, mide los consejos y dice qué quedó abierto'],
  actualizar: ['', 'renueva esta herramienta, el contrato y la calculadora']
};
const ORDENES = {
  async ayuda() { di('El Holocrón, para agentes. Uso: node holocron.mjs <orden>\n'); for (const [k, [a, t]] of Object.entries(AYUDA)) di(`  ${k}${a ? ' ' + a : ''}\n      ${t}`); },

  async conectar() {
    const u = deBase(OP.base || C.u), k = OP.clave || C.k; if (!u || !/^[\w.-]{20,400}$/.test(k || '')) throw new Corte('Faltan --base y --clave. Los dos están en la app, en Conexión. La clave es la pública: nunca uses otra.');
    if (C.u !== u || !C.llave) C = { ...C, u, k, llave: crypto.randomBytes(32).toString('hex'), nombre: OP.nombre || C.nombre || 'Grok Bot' }; C.k = k; if (OP.sitio) C.sitio = OP.sitio; guardarLlave();
    const pide = () => pedir('pedir', { huella: crypto.createHash('sha256').update(C.llave).digest('hex'), nombre: C.nombre, rol: 'bot' }); let r = await pide();
    if (r.estado === 'revocada') { C.llave = crypto.randomBytes(32).toString('hex'); guardarLlave(); r = await pide(); }
    if (r.estado === 'aprobada') return di('Ya está aprobado. Seguí con «novedades».');
    di(`Código: ${r.codigo}\n\nPasáselo al jugador para que lo apruebe en la app, en Conexión. Vence en 15 minutos.\nCuando avise que ya está, corré «estado».`);
  },
  async estado() {
    const e = await pedir('estado', { llave: C.llave || 'x'.repeat(64) }); if (e.estado !== 'aprobada') return di({ espera: `Falta que el jugador apruebe el código ${e.codigo} en la app, en Conexión.`, vencida: 'El código venció. Corré «conectar» otra vez.', revocada: 'El jugador sacó a este bot. Corré «conectar» para pedir entrar de nuevo.', nadie: 'La base no conoce a este bot. Corré «conectar».' }[e.estado]);
    await abrir(); const n = {}; for (const [k, d] of Object.entries(M.docs)) if (d.v != null) n[k.split('/')[0]] = (n[k.split('/')[0]] || 0) + 1; const s = T.doc('sistema/estado'), b = T.doc('sistema/bot');
    di(`Conectado como ${e.nombre}. ${Object.values(n).reduce((a, x) => a + x, 0)} documentos: ${Object.entries(n).sort((a, x) => x[1] - a[1]).map(([k, c]) => `${k} ${c}`).join(', ')}.`); const u = T.vueltas().find(x => !x.charla); di(`Última vuelta: ${u ? T.cuando(ahoraLocal(new Date(u.fin))) : 'ninguna'}. Última conexión: ${b?.f ? T.cuando(b.f) : 'ninguna'}. Cupo: ${s?.cupo ? `${T.num(s.cupo.semana)} de cada 100 en la semana, ${s.cupo.hoy ?? '?'} de lo que toca hoy` : 'sin dato'}. Timbre: ${e.timbre ? 'puesto' : 'sin poner'}.`);
  },
  async novedades() {
    const n = await abrir(), de = OP.de && equipoDe(OP.de), S = pendientes(), q = T.enCola(), p = T.principal(), fila = ['r2d2', 'bb8', 'huyang', 'gnk'].includes(OP.de); let hubo = false;
    di(`${T.larga(T.hoy())}, ${T.hora(T.ahora())}. Modo ${T.MODOS[T.modo()].n}${p ? `, mazo principal ${T.mazo(p).n}` : ''}.${de ? '' : n.length ? ` Cambiaron ${n.length} documentos desde la última vez.` : ' Nada nuevo desde la última vez.'}`);
    if (!OP.de || ['yoda', 'grogu'].includes(OP.de)) await anotarLeido(!sinContestar().length);
    const c = T.doc('sistema/estado')?.cupo; if (T.objeto(c) && c.semana != null) di(`Cupo: ${T.num(c.semana)} de cada 100 en la semana${c.dia === T.hoy() ? `, ${c.hoy ?? '?'} de cada 100 de lo que toca hoy` : '. Hoy todavía no se anotó'}.`);
    if (de && !['yoda', 'grogu'].includes(OP.de)) {
      const lider = Object.values(T.JEFES).includes(OP.de), v = await abrirVuelta(); if (v && contarPlan(v[1], lider ? null : de)) hubo = true;
      if (OP.de === 'r2d2') di('  → ese orden lo calcula la app con lo que jugó, lo que pidió y lo que falta saber. Si hoy conviene otro, dejalo dicho con su motivo: el jugador lo lee en «Agentes».\n    plan --de r2d2 --por "qué se busca en esta vuelta" wedge/mace "por qué va primero" "El torneo de Oviedo" "por qué"');
      else if (['windu', 'thrawn', 'quigon'].includes(OP.de)) di(`  → si vas a hacer otra cosa, decí qué y por qué: plan --de ${OP.de} ${OP.de === 'windu' ? 'obiwan/lando' : OP.de === 'thrawn' ? 'lando' : 'talzinV'} "por qué"`);
      const callados = lider && OP.de !== 'r2d2' ? T.plantel(Object.keys(T.JEFES).find(e => T.JEFES[e] === OP.de)).filter(i => !T.trabajos().some(e => e.de === i && Date.now() - e.f < 7 * 864e5)) : [];
      if (callados.length) renglon('EN SIETE DÍAS NADIE FIRMÓ POR ELLOS', [`${callados.join(', ')}. Lo que hagas en su lugar guardalo con --de y su nombre corto: el jugador mira cuándo trabajó cada uno`]);
      if (OP.de === 'r2d2' && !T.objeto(T.doc('sistema/ritmo'))) renglon('FALTA ANOTAR A QUÉ HORA TRABAJAN', ['el jugador ve cuándo es la próxima vuelta, y hoy la app usa el horario del plan. Dejá el de verdad: ritmo "Mapa del día=07:00" "Vuelta=09:00-23:00 cada 2 h" "Reporte de Yoda=19:00" "Revisión de equipos=10:00 dom"']);
    }
    if (de) { const l = paraVos(OP.de, de); if (l.length) { hubo = true; renglon('LO NUEVO PARA VOS DESDE TU ÚLTIMA VUELTA', l); } }
    for (const s of [...S, ...prioridades()]) { const l = s.l.filter(([, a]) => !de || s.de.includes(OP.de) || [a].flat().some(y => de.includes(y))).map(([t]) => t); if (!l.length) continue; hubo = true; const hay = de && T.mazo(OP.de) ? l.length : s.n, van = OP.todo || hay > l.length ? l : l.slice(0, de ? 15 : 400); renglon(hay > van.length ? `${s.t} (${van.length} de ${hay})` : s.t, van); if (s.como) di(`  → ${s.como}`); }
    const l = q.filter(([, c]) => !de || fila || T.lista_(c.para).some(x => de.includes(x))); if (l.length) { hubo = true; renglon(`EN LA COLA, SIN VER (${l.length})`, l.slice(0, OP.todo ? 400 : 8).map(([id, c]) => `cola/${id}: ${c.t}${c.para?.length ? `, para ${c.para.join(', ')}` : ''}. ${c.u}`)); }
    if (!hubo) di('\nNada pendiente. Si queda cupo: buscá material nuevo de lo que más conviene estudiar y sumalo a la cola.');
  },
  async plan() {
    await abrir(); const x = laVuelta(), de = OP.de; if (!PAL.length && !OP.por) { if (!x) return di('No hay ninguna vuelta abierta. Empieza con «novedades --de r2d2».'); return void contarPlan(x[1]); }
    if (!Object.values(T.JEFES).includes(de)) throw new Corte('El plan lo cambia un líder: --de r2d2, windu, thrawn o quigon.'); if (OP.por && de !== 'r2d2') throw new Corte('Qué se busca en toda la vuelta lo dice R2-D2. Vos poné el motivo al lado de cada cosa.'); if (PAL.length % 2) throw new Corte('Va de a dos: qué, y por qué. Por ejemplo: plan --de windu obiwan/lando "Perdiste las ocho, y hoy salieron tres videos de ese cruce".');
    const [id, v] = x || await abrirVuelta() || []; if (!id) throw new Corte('No hay conexión con la base. Probá en un rato.'); const l = [];
    for (let i = 0; i < PAL.length; i += 2) {
      const [q, por] = [PAL[i], PAL[i + 1]], [a, b] = q.split('/'), m = es.texto(300)(por) || es.texto(120)(q); if (m) throw new Corte(`«${recorte(q, 60)}»: el motivo o el nombre ${m}`);
      l.push({ de, ...(T.mazo(a) ? { a } : {}), t: T.mazo(a) ? `${T.mazo(a).n}${T.mazo(b) ? ` contra ${T.mazo(b).n}` : ''}` : q, por, ...(T.esMio(a) && T.mazo(b) ? { u: `cruce/${a}/${b}` } : {}) });
    }
    const viejo = T.lista_(v.plan), otros = l.length ? viejo.filter(p => p.de !== de || p.pide) : viejo, i = viejo.findIndex(p => p.de === de && !p.pide), aca = de === 'r2d2' ? otros.filter(p => p.pide).length : i < 0 ? otros.length : viejo.slice(0, i).filter(p => otros.includes(p)).length;
    const n = { ...v, plan: [...otros.slice(0, aca), ...l, ...otros.slice(aca)].slice(0, 16), ...(OP.por ? { por: recorte(OP.por, 500) } : {}) }; T.poner('vuelta/' + id, n); await subirPendientes(); contarPlan(n); di('\nListo: el jugador ya lo ve en la app.');
  },
  async ritmo() {
    await abrir(); const DIAS = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'], ver = () => renglon('A QUÉ HORA TRABAJAN', T.ritmo().map(r => `${r.n}: ${T.lista_(r.dias).length ? r.dias.map(d => DIAS[d]).join(', ') : 'todos los días'}, ${r.h}${r.cada ? ` a ${r.hasta || '23:59'}, cada ${r.cada % 60 ? r.cada + ' minutos' : r.cada / 60 + ' h'}` : ''}`)); if (!PAL.length) { ver(); return di('\nPara cambiarlo, van todas juntas: ritmo "Vuelta=09:00-23:00 cada 2 h" "Revisión de equipos=10:00 dom"'); }
    const l = PAL.map(x => {
      const m = x.match(/^([^=]{1,40})=\s*(\d{1,2}:\d{2})(?:\s*(?:-|a)\s*(\d{1,2}:\d{2}))?(?:\s*,?\s*cada\s+(\d+)\s*(h|horas?|m|min|minutos?))?\s*,?\s*(.*)$/i); if (!m) throw new Corte(`No entiendo «${x}». Va como "Vuelta=09:00-23:00 cada 2 h" o "Revisión de equipos=10:00 dom".`);
      const dias = T.llano(m[6]).split(' ').filter(Boolean).map(d => DIAS.indexOf(d.slice(0, 3))); if (dias.includes(-1)) throw new Corte(`No entiendo los días de «${x}». Van como dom, lun, mar, mie, jue, vie, sab.`); if (T.enMinutos(m[2]) == null || m[3] && T.enMinutos(m[3]) == null) throw new Corte(`Hay una hora que no existe en «${x}».`);
      return { n: m[1].trim(), h: m[2].padStart(5, '0'), ...(m[3] ? { hasta: m[3].padStart(5, '0') } : {}), ...(m[4] ? { cada: /^h/i.test(m[5]) ? m[4] * 60 : +m[4] } : {}), ...(dias.length ? { dias } : {}) };
    });
    T.poner('sistema/ritmo', { f: ahoraLocal(), l }); await subirPendientes(); await asentar(); ver(); const p = T.proximas(1)[0]; di(`\nListo.${p ? ` La próxima: ${T.unirY(p.n)}, ${T.enCuanto(p.f)}.` : ''}`);
  },
  async vueltas() {
    await abrir(); const l = T.vueltas().slice(0, OP.todo ? 60 : 5), dejo = h => Object.entries(T.DEJA).filter(([t]) => h[t]).map(([t, n]) => T.cant(h[t], ...n)).join(', ') || 'nada', quien = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([i, k]) => `${T.agente(i)?.n || i} ${k}`).join(', ');
    if (!l.length) di('Todavía no hay ninguna vuelta.');
    for (const x of l) { di(`\n${T.cuando(ahoraLocal(new Date(x.ini)))}, ${T.cant(Math.max(1, Math.round((x.fin - x.ini) / 6e4)), 'minuto', 'minutos')}${x.charla ? ', por una charla con el jugador' : x.cerrada || !x.v.ini ? '' : ', sin cerrar'}. Dejó: ${dejo(x.hizo)}.`); const de = quien(x.hizo.por, 8), so = quien(x.hizo.sobre, 6); if (de) di(`  Trabajaron: ${de}.`); if (so) di(`  Sobre: ${so}.`); if (x.v.por) di(`  Se buscaba: ${x.v.por}`); T.lista_(x.v.plan).forEach((p, i) => di(`  ${i + 1}. ${p.t}: ${p.por}${T.hechoDe(x, p) ? '' : ' No se llegó.'}`)); if (x.v.sigue) di(`  Quedó para la siguiente: ${x.v.sigue}`); }
    const p = T.proximas(1)[0]; if (p) di(`\nLA PRÓXIMA: ${T.unirY(p.n)}, ${T.enCuanto(p.f)}.`); renglon('QUÉ IRÍA PRIMERO', T.planear().slice(0, OP.todo ? 30 : 7).map((p, i) => `${i + 1}. ${p.t}, ${T.agente(p.de).n}: ${p.por}`));
  },
  async charla() {
    await abrir(); const l = charlaDe(), faltan = sinContestar(), p = T.principal(), leido = M.docs['sistema/leido']?.v, otra = faltan.length && T.objeto(leido) && !leido.listo && faltan.some(([id]) => id === leido.m) && Date.now() - T.fecha(leido.f) < 24e4;
    di(`${T.larga(T.hoy())}, ${T.hora(T.ahora())}. Modo ${T.MODOS[T.modo()].n}${p ? `, mazo principal ${T.mazo(p).n}` : ''}.`);
    if (otra) di(`\nOTRA TANDA LEYÓ ESTO ${hace(leido.f).toUpperCase()}. Si sos esa misma, seguí. Si recién te despertó un aviso nuevo, terminá acá sin contestar: la que está contestando va a ver también lo que llegó después.`);
    await anotarLeido(!faltan.length); if (!sinRed) await subir([{ k: 'sistema/bot', v: { ...(T.objeto(T.doc('sistema/bot')) ? T.doc('sistema/bot') : {}), f: ahoraLocal() } }]);
    renglon('LO ÚLTIMO QUE HABLARON', l.slice(0, l.length - faltan.length).slice(OP.todo ? -200 : -8).map(([, m]) => `${T.cuando(m.f)}, ${m.de === 'vos' ? 'el jugador' : T.agente(m.de).n}: ${recorte(m.t, 500)}`));
    renglon('TE ESCRIBIÓ Y NO TIENE RESPUESTA', faltan.map(([id, m]) => { const a = m.re && l.find(([k]) => k === m.re)?.[1]; return `mensaje/${id}, ${hace(m.f)}: «${T.texto(m.t, 4000)}»${a ? ` (contesta a «${recorte(a.t, 160)}»)` : ''}`; }));
    if (faltan.length) {
      const de = nombrados(faltan.map(([, m]) => m.t).join(' ')), suyos = de.filter(T.esMio), otros = de.filter(i => !T.esMio(i)), con_ = suyos.length ? suyos : p ? [p] : T.misMazos().slice(0, 1), una = id => { const b = T.bueno(id), c = T.conoce(id); return `${T.mazo(id).n} (${id}): gana ${pc(b.ev)} de cada 100, ${T.EVIDENCIA[b.evidencia]}. Aparte, lo conocemos ${T.num(c.nota)} de 10`; };
      renglon('SUS MAZOS HOY', T.misMazos().sort((a, b) => T.bueno(b).ev - T.bueno(a).ev).map(una)); renglon('LOS QUE NOMBRA', otros.slice(0, 6).map(id => `${T.mazo(id).n} (${id})${T.meta().uso[id] ? `: es ${T.num(T.meta().uso[id])} de cada 100 rivales` : ''}. ${con_.map(m => { const c = T.cruceDe(m, id); return c ? `${T.mazo(m).n} le gana ${T.aCiegas(T.bueno(m), c) ? 'no se sabe cuánto' : pc(c.p) + ' de cada 100'}${T.doc(`cruce/${m}/${id}`) ? '' : ', sin plan escrito'}: «cruce ${m} ${id}»` : ''; }).filter(Boolean).join('. ')}`));
      const nv = T.paraVos().filter(x => T.decision('nuevo-' + x.id).v !== 'no').slice(0, 3); if (nv.length && /nuev|prob|gust|divert|recomend|aburr|otro mazo|qu[eé] mazo/i.test(faltan.map(([, m]) => m.t).join(' '))) { renglon('SI BUSCA UN MAZO NUEVO', nv.map(x => `${T.mazo(x.id).n} (${x.id}): gana ${pc(x.b.ev)} de cada 100 y ${gustaT(x)}`)); di('  → el resto, con «gustos». En «Mazos nuevos» lo ve en un gráfico: enlace «nuevos»'); }
      const ult = faltan.at(-1)[0]; di(`\nCÓMO SEGUIR\n  1. Leé lo que ya se sabe antes de contestar: ${[...new Set([...otros.slice(0, 2).flatMap(r => con_.slice(0, 2).map(m => `«cruce ${m} ${r}»`)), ...suyos.slice(0, 2).map(m => `«mazo ${m}»`), ...(/hicieron|hiciste|trabaj|vuelta|agente|equipo|priorid|pr[oó]xim|estuvieron|est[aá]n haciendo/i.test(faltan.map(([, m]) => m.t).join(' ')) ? ['«vueltas»'] : []), '«buscar <palabras>»'])].join(', ')}.\n  2. Contestale acá mismo, con lo que encontraste: node ${en('holocron.mjs')} contestar --re ${ult} --de yoda <<'FIN'\n     (el texto, en las líneas que haga falta)\n     FIN\n     Una sola respuesta alcanza para todo lo que escribió. Si te va a llevar más de dos minutos, avisale primero en una línea y mandá el resto con --otra.\n  3. Si decidió, contó o pidió algo, guardalo también: «decision/…», «respuesta/…», «resultado/…», «aprende/…». Si le toca a otro, mandale una línea a su Bot.${T.batallas().some(([id]) => T.enQueVa(id) === 'espera') ? '\n  4. Autorizó una batalla del Dojo: después de contestarle, jugala acá mismo con «dojo pelear». Tarda unos minutos y no gasta crédito del modelo. Cuando termine, estudiala con «dojo leer» y contale qué salió.' : ''}`);
    }
    const S = pendientes().filter(s => ['CONTESTÓ UNA PREGUNTA', 'DECIDIÓ ALGO', 'DEJÓ MATERIAL', 'PIDIÓ ESTUDIAR UN CRUCE', 'AUTORIZÓ UNA BATALLA Y TODAVÍA NO SE JUGÓ', 'TERMINÓ UNA BATALLA Y FALTAN LAS CONCLUSIONES'].includes(s.t)); for (const s of S) { renglon(s.t, s.l.slice(0, 6).map(([t]) => t)); di(`  → ${s.como}`); }
    di(faltan.length ? `${S.length ? '\nPrimero contestale. De lo demás, hacé ahora solo lo que se cierra en un paso. El resto queda para la próxima vuelta.' : ''}` : S.length ? '\nNo hay mensajes sin contestar. De esto, hacé ahora solo lo que se cierra en un paso. El resto queda para la próxima vuelta.' : '\nNo hay nada sin contestar: era una prueba del aviso, u otra tanda ya contestó. Terminá acá.');
  },
  async contestar() {
    let t = PAL.join(' ').trim(); if (!t || t === '-') t = fs.readFileSync(0, 'utf8').trim(); else if (/^[^\s]+\.(md|txt)$/.test(t) && fs.existsSync(t)) t = fs.readFileSync(t, 'utf8').trim(); if (!t) throw new Corte('Falta el texto de la respuesta.');
    await abrir(); const l = charlaDe(), re = String(OP.re || sinContestar().at(-1)?.[0] || '').replace(/^mensaje\//, ''), i = l.findIndex(([id]) => id === re), partes = x => String(x || '').split(/\s*;\s+/).map(y => y.trim()).filter(Boolean); if (OP.re && i < 0) throw new Corte(`No existe «mensaje/${re}». Mirá «charla».`);
    const ya = i >= 0 && l[i][1].de === 'vos' && l.find(([, m], j) => m.de !== 'vos' && (m.re === re || j > i)); if (ya && !OP.otra) throw new Corte(`Eso ya tiene respuesta, ${hace(ya[1].f)}: «${recorte(ya[1].t, 300)}». Si querés sumarle algo, agregá --otra.`);
    const enlaces = partes(OP.enlaces).map(x => { const m = x.match(/^(.*?):\s+(\S+)$/); return m ? { u: m[2], t: m[1] } : { u: x }; }), op = partes(OP.op), r = preparar('mensaje/+', { t, de: OP.de || 'yoda', ...(re ? { re } : {}), ...(enlaces.length ? { enlaces } : {}), ...(op.length ? { op } : {}) }); if (r.mal.length) throw new Corte(`No lo mandé:\n${r.mal.map(m => '  · ' + m).join('\n')}`);
    const u = l.findLast(([, m]) => m.de === 'vos')?.[0]; await subir([{ k: r.k, v: r.v }, { k: 'sistema/bot', v: { ...(T.objeto(T.doc('sistema/bot')) ? T.doc('sistema/bot') : {}), f: ahoraLocal() } }, ...(u ? [{ k: 'sistema/leido', v: { f: ahoraLocal(), m: u, listo: true } }] : [])]); di('Listo: ya lo ve en la app.'); await loQueLlego();
  },
  async agentes() {
    await abrir(); if (PAL[0]) { const m = es.agente(PAL[0]); if (m) throw new Corte(m); const a = T.agente(PAL[0]); di(`${a.n} (${a.id}). ${a.rol}${T.EQUIPOS[a.eq] ? `, ${T.EQUIPOS[a.eq].n}` : ''}.`); for (const [t, x] of [['Qué hace', a.hace], ['Cuándo trabaja', a.cuando], ['Con quién habla', T.hablaCon(a.id).map(i => T.agente(i).n).join(', ')], ['Cómo se mide', a.mide]]) if (x) di(`  ${t}: ${x}`); return; }
    const f = i => { const a = T.agente(i); return `${i.padEnd(9)} ${a.n}${a.rol ? `, ${a.rol.toLowerCase()}` : ''}`; };
    renglon('LOS QUE HABLAN CON EL JUGADOR', ['yoda', 'grogu'].map(f)); for (const [k, j] of Object.entries(T.JEFES)) renglon(T.EQUIPOS[k].n.toUpperCase(), [j, ...T.plantel(k)].map(f));
    renglon('MAZOS DEL META, CON O SIN ESPÍA', Object.entries(T.DEL_META()).sort((a, b) => (T.meta().uso[b[0]] || 0) - (T.meta().uso[a[0]] || 0)).map(([i, m]) => `${i.padEnd(9)} ${m.n}${T.meta().uso[i] ? `, ${T.num(T.meta().uso[i])} de cada 100` : ''}`));
  },
  async cuentas() {
    await abrir(); const p = id => { const b = T.bueno(id), c = T.conoce(id), l = T.buenoLocal(id); return `${T.mazo(id).n.padEnd(20)} gana ${pc(b.ev)} (${pc(b.desde)} a ${pc(b.hasta)}), ${T.EVIDENCIA[b.evidencia]}${l != null && T.esMio(id) ? `; en su zona ${pc(l)}` : ''}; top 8 entre 64: ${Math.round(100 * T.top8(b.ev, 64))} de cada 100; lo conocemos ${T.num(c.nota)}`; };
    di(`Torneos del ${T.corta(T.meta().desde)} al ${T.corta(T.meta().hasta)}. «Gana» es de cada 100, contra todo lo que se juega. «Lo conocemos» va de 0 a 10 y no dice si el mazo es bueno.`);
    renglon('SUS MAZOS, DEL MEJOR AL PEOR', T.misMazos().sort((a, b) => T.bueno(b).ev - T.bueno(a).ev).map(p)); renglon('RIVALES, DEL MÁS AL MENOS JUGADO', T.masJugados(13).map(id => `${T.num(T.meta().uso[id]).padStart(4)} ${p(id)}`));
    for (const s of prioridades()) renglon(s.t, s.l.map(([t]) => t));
  },
  async mazo() {
    await abrir(); const id = PAL[0], m = T.mazo(id); if (!m) throw new Corte(es.mazo(id)); const mio = m.mio, b = T.bueno(id);
    di(`${m.n.toUpperCase()} (${id}). Líder ${cartaT(m.l)}. ${m.swudb || T.fuentesDe(id).lista?.[0] || ''}`); medidasDe(id); const gu = T.gustaria(id); if (gu && !mio) di(`Cuánto le gustaría: ${gustaT({ g: gu }).replace('le gustaría ', '')}. Es ${T.ESTILOS[gu.p.es][0].toLowerCase()}: ${T.porQueEs(gu.p)}.`); listaDe(id); if (OP['solo-lista']) return;
    renglon('Cruces: cuánto se juega, cuánto gana, en qué se basa', b.cruces.filter(c => c.w > .001).map(c => `${(c.j === 'resto' ? 'los demás' : T.mazo(c.j).n).padEnd(17)} ${pc(c.w).padStart(4)}  ${pc(c.p).padStart(4)}  torneos ${c.pub[0]}-${c.pub[1]}${mio ? `, suyas ${c.mia.g}-${c.mia.p}${c.est != null ? `, estimado ${pc(c.est)}` : ''}${c.j !== 'resto' && !T.doc(`cruce/${id}/${c.j}`) ? '. FALTA EL PLAN' : ''}` : ''}`));
    if (mio) {
      const t = T.enTusManos(id); if (t) { renglon(`En sus manos: ${t.g} de ${t.n}`, [`contra los más jugados ${t.meta.g}-${t.meta.p}, contra el resto ${t.resto.g}-${t.resto.p}`, `hasta la mano 7: ${t.corta.g}-${t.corta.p}; más largas: ${t.larga.g}-${t.larga.p}`, `por versión: ${[...t.v].map(([v, x]) => `${v ? 'v' + v : 'otra lista'} ${x.g}-${x.p}`).join(', ')}`]); }
      renglon('Versiones', T.lista_(m.hist).slice(0, 6).map(h => `v${h.v}, ${T.corta(h.f)}: ${h.t || ''}${h.entra ? ` entra ${T.leerLista(h.entra).map(([n, c]) => `${n} ${nom(c)}`).join(', ')}` : ''}${h.sale ? `; sale ${T.leerLista(h.sale).map(([n, c]) => `${n} ${nom(c)}`).join(', ')}` : ''}`));
      const s = T.semana(id); if (s && s.dias) di(`\nEn ${s.dias} días: su chance ${T.signo(s.ev)} (${T.signo(s.porMazo)} por el mazo, ${T.signo(s.porMeta)} porque cambió el meta), y ${s.partidas} partidas más vistas.`);
      renglon('Consejos aceptados', T.consejos().map(([k, c]) => [k, c, T.seguimiento(k)]).filter(([, , x]) => x?.de === id).map(([k, c, x]) => `consejo/${k}: ${recorte(c.t, 110)} [${x.estado}, aplicado en ${x.si.length}, ganó ${x.g}]`));
    } else { const f = T.ficha(id); if (f) fichaDe(id, f); }
    renglon('Combos', T.combosDe(id).map(([k, c]) => { const n = T.cuentaCombo(c); return `combo/${k}: ${c.n}. ${T.estadoCombo(k, c)}; salió en ${n.si.length} de ${n.n} y ganó ${n.g}`; }));
    renglon('Lo último que se aprendió', T.docs('aprende').filter(([, a]) => T.objeto(a) && a.t && (mio ? a.mazo : a.rival) === id).sort((a, x) => String(x[1].f).localeCompare(String(a[1].f))).slice(0, 8).map(([k, a]) => `aprende/${k}: ${recorte(a.t, 220)}`));
  },
  async probar() {
    await abrir(); const id = PAL[0], m = T.mazo(id); if (!m) throw new Corte(es.mazo(id)); if (!m.m) throw new Corte('No tengo su lista.');
    for (const k of ['con', 'sin']) { const e = OP[k] != null && es.lista(OP[k]); if (e) throw new Corte(`--${k}: ${e}`); } const con = T.leerLista(OP.con), sin = T.leerLista(OP.sin); if (!con.length && !sin.length) throw new Corte('Decime qué entra y qué sale: --con "2 HMW:166" --sin "2 LOF:138"');
    const L = new Map(T.leerLista(m.m).map(([n, c]) => [c, n])), hay = new Set(L.keys()); for (const [n, c] of sin) { if ((L.get(c) || 0) < n) throw new Corte(`Quiere sacar ${n} ${cartaT(c)} y la lista lleva ${L.get(c) || 0}.`); L.set(c, L.get(c) - n); } for (const [n, c] of con) L.set(c, (L.get(c) || 0) + n);
    const nueva = [...L].filter(([, n]) => n).map(([c, n]) => [n, c]), a = T.numeros(T.leerLista(m.m), m), d = T.numeros(nueva, m); if (!a || !d) throw new Corte('Quedan menos de 30 cartas.');
    di(`${m.n}${m.v ? ` v${m.v}` : ''}. Entra ${con.map(([n, c]) => `${n} ${cartaT(c)}`).join(', ') || 'nada'}. Sale ${sin.map(([n, c]) => `${n} ${cartaT(c)}`).join(', ') || 'nada'}.`);
    const f = (t, x, y) => `${t.padEnd(34)} ${String(x).padStart(6)}  ${String(y).padStart(6)}${x === y ? '' : '  *'}`;
    renglon(`${''.padEnd(34)}  antes  después`, [f('Cartas', a.N, d.N), f('Costo medio', T.num(a.costo, 2), T.num(d.costo, 2)), f('Unidades para la mano 1', a.uno, d.uno), f('Tener alguna, de cada 100 manos', pc(a.mano), pc(d.mano)), f('Lo mismo, si cambia la mala', pc(a.cambio), pc(d.cambio)), f('Unidades', a.U, d.U), f('Eventos', a.E, d.E), f('Mejoras', a.G, d.G), ...a.por.map((x, i) => f(`Cuestan ${i === 7 ? '8 o más' : i ? i + 1 : '1 o menos'}`, x, d.por[i])), f('Pagan de más por su color', T.cuantas(a.fuera), T.cuantas(d.fuera))]);
    const ojo = []; if (a.N !== d.N) ojo.push('Cambia la cantidad de cartas: fijate el mínimo que pide su base.'); for (const [n, c] of nueva) if (n > 3) ojo.push(`Quedan ${n} copias de ${cartaT(c)}: el máximo es 3, salvo que la carta diga otra cosa.`);
    if (T.coleccion()) for (const [n, c] of nueva) if (con.some(x => x[1] === c) && T.tengo(c) < n) ojo.push(`${cartaT(c)}: necesita ${n} y tiene ${T.tengo(c)}.`); ojo.push('Antes de proponerlo, que Jocasta confirme que es legal. En la app se mide con la señal {"t":"lista","con":"…","sin":"…"}.'); renglon('Ojo', ojo);
  },
  async cruce() {
    await abrir(); const [id, r] = PAL; if (es.mio(id) || es.rival(r)) throw new Corte(es.mio(id) || es.rival(r)); const c = T.cruceDe(id, r), k = T.doc(`cruce/${id}/${r}`), l = T.partidas().filter(g => T.jugue(g, id) && T.quienEs(g[T.otroLado(g.yo)]).id === r), f = T.ficha(r);
    di(`${T.mazo(id).n} contra ${T.mazo(r).n}`); if (c) di(`Gana ${T.aCiegas(T.bueno(id), c) ? 'no se sabe: casi no hay partidas' : `${pc(c.p)} de cada 100`}. Torneos ${c.pub[0]}-${c.pub[1]}, suyas ${c.mia.g}-${c.mia.p}${c.est != null ? `, estimado ${pc(c.est)}` : ''}. Es ${pc(c.w)} de cada 100 rivales: llegar a 50 suma ${pc(T.ganancia(c))} al total.`);
    di(k ? `\nEl plan guardado (cruce/${id}/${r}):\n${JSON.stringify(k, null, 1)}` : `\nTodavía no hay plan. Guardalo en «cruce/${id}/${r}».`);
    renglon(`Sus partidas (${l.length})`, l.sort((a, b) => String(b.h || b.f).localeCompare(String(a.h || a.f))).map(g => `${g.id}, ${T.corta(g.h || g.f)}: ${g.gana === g.yo ? 'ganó' : 'perdió'} en ${g.r.length} manos, v${T.versionDe(g, id).v}`));
    for (const g of [true, false]) { const x = T.ejemplo(id, r, !g); if (x) di(`${g ? '\nPara ver cómo se le gana' : 'Para ver cómo se pierde'}: ${x.g.id}${x.propia ? ', suya' : x.mismo ? ', del mismo mazo' : `, de ${quienJuega(x.g[x.lado])}`}`); }
    if (f) fichaDe(r, f);
  },
  async partida() {
    await abrir(); const s = T.Replay.slugDe(PAL[0] || ''); if (!s) throw new Corte('Pasame el enlace o el código de la partida, como r_abc123.');
    let g = T.partida(s); if (!g) { g = await T.Replay.traer(s).catch(e => { throw new Corte(e.message); }); di('No estaba guardada: la bajé recién. Para dejarla en la memoria, «traer».\n'); } di(contar({ ...g, id: s }));
  },
  async carta() {
    await abrir(); const t = PAL.join(' '), q = T.llano(t), l = T.carta(t.toUpperCase()) ? [T.carta(t.toUpperCase())] : vm.runInContext('[...indice().values()]', ctx).filter(c => q && q.split(' ').every(p => c.k.includes(p))); if (!l.length) throw new Corte(`No encontré «${t}».`);
    if (l.length > 6) return renglon(`${l.length} cartas`, l.slice(0, 60).map(c => `${c.id} ${c.n}${c.sub ? `, ${c.sub}` : ''}: ${T.TIPO[c.t].toLowerCase()} de ${c.c || '-'}`));
    for (const c of l) { const x = await bajarJson(`https://api.swu-db.com/cards/${c.set.toLowerCase()}/${String(c.num).padStart(3, '0')}`).catch(() => null); di(`\n${cartaT(c.id)}\n  ${T.TIPO[c.t]}${x?.Traits ? ` · ${x.Traits.join(', ')}` : ''} · costo ${c.c || '-'}${x?.Power ? ` · ${x.Power}/${x.HP}` : x?.HP ? ` · vida ${x.HP}` : ''}${x?.Aspects?.length ? ` · ${x.Aspects.join(', ')}` : ''}${x?.MarketPrice ? ` · cerca de US$ ${x.MarketPrice}` : ''}`); if (x) for (const k of ['FrontText', 'EpicAction', 'BackText']) if (x[k]) di('  ' + String(x[k]).replace(/\n/g, '\n  ')); if (!x) di('  No pude bajar su texto. Está en ' + `https://swudb.com/card/${c.set}/${String(c.num).padStart(3, '0')}`); for (const m of T.misMazos()) { const n = T.leerLista(T.mazo(m).m).find(([, y]) => y === c.id); if (n) di(`  ${T.mazo(m).n} lleva ${n[0]} y le cuesta ${T.cuesta(c, T.mazo(m))}.`); } }
    di('\nEl texto es para entender la carta. En lo que guardes, explicalo con tus palabras.');
  },
  async gustos() {
    await abrir(); const g = T.gustos(), c = T.conocerte(), de = { vos: 'lo marcó en la app', grok: 'lo dijo en Grok', ahsoka: 'lo supone Ahsoka' }, ids = { estilo: k => k, dinamica: k => k, personaje: k => k, mazo: k => k };
    di(`Qui-Gon lo conoce ${T.num(c.nota)} de 10: contestó ${T.unirY(Object.entries(T.TOPES).map(([t, [n, , q]]) => `${Math.min(n, c.n[t])} de ${n} ${q}`))}. ${c.nota < 7 ? 'Hasta llegar a 7, Grogu puede hacer ocho preguntas por día.' : 'Ya lo conoce bien: Grogu vuelve a tres preguntas por día.'}`);
    for (const [t, n] of [['estilo', 'Estilos'], ['dinamica', 'Dinámicas'], ['personaje', 'Personajes'], ['mazo', 'Mazos']]) renglon(n, Object.entries(g[t]).sort((a, b) => b[1].v - a[1].v).map(([k, x]) => `${T.nombreGusto(t, k)} (${ids[t](k)}): ${T.minus(T.VOTO[x.v] || '')}, ${de[x.de]}${x.por ? `: «${recorte(x.por, 200)}»` : ''}`));
    const l = T.paraVos(), f = x => `${T.mazo(x.id).n} (${x.id}): gana ${pc(x.b.ev)}, ${T.EVIDENCIA[x.b.evidencia]}; ${gustaT(x)}. Es ${T.ESTILOS[x.g.p.es][0].toLowerCase()}: ${T.porQueEs(x.g.p)}`; renglon('MAZOS PARA PROBAR, DEL MEJOR AL PEOR POR LAS DOS COSAS', l.slice(0, OP.todo ? 99 : 10).map(f)); if (l.length > 10 && !OP.todo) di(`  y ${l.length - 10} más, con --todo`);
    renglon('SUS MAZOS, PARA COMPARAR', T.misMazos().filter(id => T.gustaria(id)).map(id => f({ id, b: T.bueno(id), g: T.gustaria(id) })));
    renglon('Dinámicas que se pueden anotar', [Object.entries(T.DINAMICAS).map(([k, x]) => `${k} (${x[1].toLowerCase()})`).join(', ')]);
  },
  async dojo() {
    await abrir(); const f = DOJO[PAL[0] || 'ver']; if (!f) throw new Corte(`No existe «dojo ${PAL[0]}». Hay: ${Object.keys(DOJO).join(', ')}.`); await f();
  },
  async hoja() {
    await abrir(); const id = PAL[0], m = T.mazo(id); if (!m) throw new Corte(es.mazo(id)); const h = T.hojaDe(id), p = T.preparado(id), una = l => T.lista_(l).map(cartaT).join('; '), pares = (o, f) => Object.entries(T.objeto(o) ? o : {}).map(f);
    di(`${m.n.toUpperCase()}: CÓMO LO JUEGA LA IA DEL DOJO (hoja/${id})`); if (!h) di('Todavía no tiene hoja: la IA lo juega con la lógica general. Escribila.'); else {
      di(p.base ? 'Es la primera: salió de su lista y ningún agente la revisó.' : `La escribió ${T.agente(h.de)?.n || h.de || '?'}${h.f ? `, ${T.cuando(h.f)}` : ''}. Lo último que cambió: ${h.cambio || '?'}${h.fuente ? ` (${h.fuente})` : ''}`); if (h.plan) di(`\nPlan: ${h.plan}`); if (T.lista_(h.inicial).length) di(`\nBusca en la mano inicial: ${una(h.inicial)}`);
      renglon('Qué quiere bajar en cada mano', pares(h.curva, ([k, l]) => `${k}: ${una(l)}`)); const t = [['No las pone de recurso', una(h.guardar)], ['Las primeras que pone de recurso', una(h.recurso)], ['No las juega antes de la mano', pares(h.desde, ([c, n]) => `${cartaT(c)}, ${n}`).join('; ')], ['Valen más o menos de lo que parecen, de -2 a 3', pares(h.clave, ([c, n]) => `${cartaT(c)}, ${n}`).join('; ')], ['Cuando una carta le hace elegir', pares(h.elige, ([c, l]) => `con ${cartaT(c)}, ${una(l)}`).join('; ')], ['Estilo, de -2 (aguantar) a 2 (apurar)', String(h.estilo ?? 0)]].filter(x => x[1]); renglon('Cómo elige', t.map(([a, b]) => `${a}: ${b}`));
      renglon('Combos que usa', T.combosDojo(id).map(c => `${c.n}: ${una(c.cartas)}`)); renglon('Qué cambia contra cada uno', pares(h.contra, ([r, x]) => `${T.mazo(r)?.n || r}: ${[['saca primero a', una(x.matar)], ['se guarda', una(x.guardar)], ['pone de recurso', una(x.recurso)], ['estilo', x.estilo], ['', x.t]].filter(z => z[1]).map(z => `${z[0]} ${z[1]}`.trim()).join('. ')}`));
      const di_ = JSON.stringify([h.inicial, h.curva, h.guardar, h.recurso, h.desde, h.clave, h.elige, h.contra]); renglon('Cartas de su lista que la hoja no nombra', [T.leerLista(m.m || '').map(([, c]) => c).filter(c => !di_.includes(`"${c}"`)).map(cartaT).join('; ')].filter(Boolean));
      renglon('Cambios anteriores', T.lista_(h.hist).slice(-5).reverse().map(x => `${x.f ? T.corta(x.f) : ''}, ${x.de || '?'}: ${x.cambio}${x.fuente ? ` (${x.fuente})` : ''}`));
    }
    const y = T.practicaDe(id), v = Object.entries(y.d || {}).map(([c, z]) => [c, z[0] + z[1]]).filter(z => Math.abs(z[1]) > .01).sort((a, b) => b[1] - a[1]); if (y.n) { di(`\nEn el Dojo jugó ${T.cant(y.n, 'partida', 'partidas')} y ganó ${y.g}.`); renglon('Contra quién', pares(y.contra, ([r, [n, g]]) => `${T.mazo(r)?.n || r}: ganó ${g} de ${n}`)); renglon('Lo que aprendió sola, carta por carta', [['ahora valora más', v.filter(z => z[1] > 0).slice(0, 5)], ['ahora valora menos', v.filter(z => z[1] < 0).slice(-5).reverse()]].filter(z => z[1].length).map(([a, l]) => `${a}: ${una(l.map(z => z[0]))}`)); }
    di(`\nSe corrige con «guardar» y {"hoja/${id}": {"clave": {"HMW:166": 2}, "cambio": "qué cambió y por qué", "fuente": "de dónde salió"}}. Lo que no nombres queda como está. Todos los campos: «formas hoja».`);
  },
  async coleccion() {
    await abrir(); const c = T.coleccion(); di(c ? `Colección leída ${T.cuando(c.f)}: ${Object.keys(c.tengo).length} cartas especiales, raras y legendarias. Las comunes y poco comunes se dan por tenidas.` : 'Todavía no cargó su colección. Se carga en la app, en Cartas, con el archivo que exporta swudb.');
    renglon('Busca', T.buscadas().map(x => cartaT(x.id))); renglon('Va a imprimir', T.aProxiar().map(x => `${x.x} ${cartaT(x.id)}`));
    if (c) renglon('Cuánto tiene de cada mazo', [...T.misMazos(), ...T.docs('nuevo').map(([id]) => id)].filter(id => T.mazo(id)?.m).map(id => { const x = T.loQueTengo(T.mazo(id)); return `${T.mazo(id).n}: ${x.hay} de ${x.son}${x.no.length ? `. Le faltan ${x.no.map(([n, k]) => `${n} ${nom(k)}`).join(', ')}` : ', completo'}`; }));
  },
  async buscar() {
    await abrir(); const q = T.llano(PAL.join(' ')).split(' ').filter(Boolean); if (!q.length) throw new Corte('¿Qué busco?'); const l = [];
    for (const [k, d] of Object.entries(M.docs)) { if (d.v == null || /^(partida|foto|cartas|medida)\//.test(k)) continue; const t = k.startsWith('informe/') ? `${d.v.t}\n${d.v.x}` : JSON.stringify(d.v), n = T.llano(k + ' ' + t); if (q.every(p => n.includes(p))) l.push([k, t, d.v.f || d.f || '']); }
    l.sort((a, b) => String(b[2]).localeCompare(String(a[2]))); di(`${T.cant(l.length, 'documento', 'documentos')} con «${PAL.join(' ')}».`);
    for (const [k, t, f] of l.slice(0, OP.todo ? 1e4 : 25)) { const r = t.split(/\n|","|\\n/).map(x => x.trim()).filter(x => q.some(p => T.llano(x).includes(p))).sort((a, b) => q.filter(p => T.llano(b).includes(p)).length - q.filter(p => T.llano(a).includes(p)).length)[0] || t; di(`\n${k}${T.objeto(M.docs[k].v) && f ? `, ${T.corta(f)}` : ''}\n  ${recorte(r, 260)}`); }
    if (l.length > 25 && !OP.todo) di(`\nHay ${l.length - 25} más: sumá palabras, o --todo.`);
  },
  async leer() {
    await abrir(); const k = PAL[0] || '', d = M.docs[k]; if (d?.v != null) return di(k.startsWith('informe/') ? `${d.v.t}\n${d.v.de}, ${d.v.f}\n\n${d.v.x}` : JSON.stringify(d.v, null, 1));
    const l = Object.entries(M.docs).filter(([x, y]) => x.startsWith(k) && y.v != null); if (!l.length) throw new Corte(`No hay nada en «${k}».`); di(`${l.length} documentos`); for (const [x, y] of l.slice(0, OP.todo ? 1e5 : 150)) di(`  ${x}: ${recorte(y.v.t || y.v.n || y.v.que || (y.v.r ? `${quienJuega(y.v.a)} contra ${quienJuega(y.v.b)}` : JSON.stringify(y.v)), 110)}`);
  },
  async formas() {
    await abrir(); const t = PAL[0]; if (!t) { di('Los documentos que podés guardar. «formas <documento>» muestra sus campos.\n'); for (const [k, f] of Object.entries(FORMAS)) di(`  ${(f.clave || k + '/<id>').padEnd(38)} ${f.que}`); return; }
    const f = FORMAS[t]; if (!f) throw new Corte(`No hay «${t}». Hay: ${Object.keys(FORMAS).join(', ')}`); di(`${f.clave || t + '/<id>'}\n${f.que}\n`); for (const [k, x] of Object.entries(f.campos || {})) di(`  ${k.replace('!', '')}${k[0] === '!' ? ' (obligatorio)' : ''}${x[1] ? ': ' + x[1] : ''}`); di(`\nEjemplo:\n${JSON.stringify({ [f.ej[0]]: f.ej[1] }, null, 1)}`);
  },
  async guardar() {
    const a = PAL[0], directo = a?.trim()[0] === '{'; if (a && a !== '-' && !directo && !fs.existsSync(a)) throw new Corte(`No existe el archivo «${recorte(a, 120)}».`); const t = directo ? a : fs.readFileSync(a && a !== '-' ? a : 0, 'utf8'); let x; try { x = JSON.parse(t); } catch (e) { throw new Corte(`Eso no es JSON válido: ${e.message}`); } if (!x || typeof x !== 'object' || Array.isArray(x) || !Object.keys(x).length) throw new Corte('Va como {"clave":{…},"otra/clave":{…}}');
    await abrir(); Object.keys(x).forEach(k => JUNTAS.add(k)); const l = Object.entries(x).map(([k, v]) => [k, preparar(k, v)]), mal = l.filter(([, r]) => r.mal.length); if (mal.length) throw new Corte(`No guardé nada. Hay que corregir:\n${mal.map(([k, r]) => `  ${k}\n${r.mal.map(m => '    · ' + m).join('\n')}`).join('\n')}\n«formas <documento>» muestra cómo va cada uno.`);
    if (OP['sin-guardar']) di('Está todo bien. No lo guardé, como pediste.'); else { await subir(l.map(([, r]) => ({ k: r.k, v: r.v }))); const f = Date.parse(T.doc('sistema/bot')?.f || 0); if (!(Date.now() - f < 3e5)) { T.poner('sistema/bot', { f: ahoraLocal() }); await subirPendientes(); } } for (const [, r] of l) di(`${OP['sin-guardar'] ? 'Bien' : 'Guardado'}: ${r.k}${r.avisos.length ? `\n  ${r.avisos.join('\n  ')}` : ''}`);
    if (!OP['sin-guardar'] && l.some(([, r]) => r.k.startsWith('mensaje/') && r.v)) { await anotarLeido(true); await loQueLlego(); }
  },
  async traer() {
    await abrir(); const l = PAL.map(T.Replay.slugDe).filter(Boolean); if (!l.length) throw new Corte('Pasame enlaces o códigos de KaraBuddy, como r_abc123.'); let n = 0;
    for (const s of new Set(l)) { if (T.objeto(T.doc('partida/' + s))) { di(`${s}: ya estaba.`); continue; } try { const g = await T.Replay.traer(s); if (!T.carta(g.a.l) || !T.carta(g.b.l)) throw Error('no reconozco sus líderes. Si son de una edición nueva, corré «cartas»'); T.poner('partida/' + s, T.paraGuardar(g, OP.mio ? 'a' : '')); await asentar(); n++; di(`${s}: ${quienJuega(g.a)} contra ${quienJuega(g.b)}, ganó ${g.gana ? quienJuega(g[g.gana]) : 'nadie'} en ${g.r.length} manos.`); } catch (e) { di(`${s}: ${e.message}`); } }
    if (n) { if (OP.mio) T.medirHoy(); T.medirConsejos(); await subirPendientes(); } di(`${T.cant(n, 'partida nueva', 'partidas nuevas')}. Leelas con «partida <código>».`);
  },
  async swudb() {
    await abrir(); for (const id of PAL[0] ? [PAL[0]] : T.misMazos()) { const m = T.mazo(id), s = m?.mio && T.Swudb.idDe(m.swudb); if (!s) { di(`${id}: no tiene enlace de swudb.`); continue; } try { const x = T.Swudb.pasar(await bajarJson('https://swudb.com/api/deck/' + s)); if (!x || !T.carta(x.l)) throw new Corte('swudb no lo muestra. Tiene que estar público o con enlace'); const t = T.guardarLista(id, x); di(`${m.n}: ${t}`); if (!/^(Sin cambios|Lista cargada)/.test(t)) T.poner(`aprende/${T.hoy()}-${id}-v${x.v}`, { f: ahoraLocal(), de: id, mazo: id, t: `Cambiaste la lista de ${m.n}. ${t}`, fuente: m.swudb, cert: 'dato', cambio: ['mazo/' + id] }); await asentar(); } catch (e) { di(`${m.n}: ${e.message}`); } }
    T.medirHoy(); await subirPendientes();
  },
  async meta() {
    await abrir(); const R = 'https://swumetastats.com/api/', lim = (await bajarJson(R + 'meta-boundaries')).filter(x => x.start <= T.hoy()), u = lim.at(-1), larga = lim.filter(x => x.setId !== u.setId).at(-1)?.setId, desde = u.start, largo = lim.find(x => x.setId === larga)?.start || desde, hasta = T.hoy(), q = (a, b) => `?startDate=${a}&endDate=${b}`;
    const [A, X, Y, N] = await Promise.all([bajarJson(`${R}archetypes${q(desde, hasta)}`), bajarJson(`${R}matchups${q(desde, hasta)}&minPlayers=1`), bajarJson(`${R}matchups${q(largo, hasta)}&minPlayers=1`), bajarJson(`${R}tournaments${q(desde, hasta)}&take=1`)]);
    const COL = { Vigilance: 'azul', Command: 'verde', Aggression: 'rojo', Cunning: 'amarillo' }, todas = vm.runInContext('[...indice().values()]', ctx), lideres = new Map(todas.filter(c => c.t === 'L').map(c => [c.k, c.id])), bases = new Map(todas.filter(c => c.t === 'B').map(c => [c.k, c.id])), sin = new Set(), clave = (l, a) => { const i = lideres.get(T.llano(l.replace('|', ' '))); if (!i) sin.add(l); return i ? `${i}|${COL[a] || 'gris'}` : ''; };
    /* cuánto se juega cada mazo: su parte de todas las partidas, que es la chance de cruzarlo */
    const uso = new Map(), jugadas = X.matchups.reduce((n, x) => n + x.wins + x.losses + x.draws, 0); for (const x of X.matchups) { const k = clave(x.leader, x.aspect); if (k) uso.set(k, (uso.get(k) || 0) + 100 * (x.wins + x.losses + x.draws) / jugadas); } if (uso.size < 14) throw new Corte('SWU Meta Stats trajo muy pocos mazos. Dejé los números que había.');
    const base = k => { const z = new Map(); for (const x of A.archetypes) if (clave(x.leaderName, x.baseAspect) === k) z.set(x.baseName, (z.get(x.baseName) || 0) + +x.total); return bases.get(T.llano([...z].sort((a, b) => b[1] - a[1])[0]?.[0])); };
    const orden = [...uso].sort((a, b) => b[1] - a[1]), id = k => T.PUBLICO(k), nuevos = [], primera = !T.objeto(T.doc('meta/actual'));
    for (const [k, n] of orden.slice(0, 13)) if (!id(k)) { const [l, c] = k.split('|'), color = c === 'gris' ? 'sin color' : c, corto = `${T.nombreCorto(l)} ${color}`, rep = Object.values(T.DEL_META()).some(m => m.n === corto), nid = T.llano(T.nombreCorto(l)).replace(/ /g, '') + '-' + c + (rep ? '-' + l.replace(':', '') : ''); T.poner('rival/' + nid, { n: rep ? `${corto}, ${T.carta(l).sub}` : corto, l, c, ...(base(k) ? { b: base(k) } : {}), uso: +n.toFixed(1) }); nuevos.push(corto); }
    await asentar(); const col = orden.slice(0, 13).map(([k]) => id(k)), pos = new Map(col.map((c, i) => [c, i])), antes = { ...T.meta().uso };
    const filas = (L, min) => { const f = new Map(); for (const x of L.matchups) { const k = clave(x.leader, x.aspect), o = clave(x.opponentLeader, x.opponentAspect); if (!k) continue; const n = id(k) || k, r = f.get(n) || f.set(n, Array.from({ length: 14 }, () => [0, 0, 0])).get(n), c = r[pos.get(id(o)) ?? 13]; c[0] += x.wins; c[1] += x.losses; c[2] += x.draws; } return Object.fromEntries([...f].map(([n, r]) => [n, r, r.reduce((s, c) => s + c[0] + c[1], 0)]).filter(([n, , j]) => min ? j >= min : pos.has(n)).sort((a, b) => b[2] - a[2]).map(([n, r]) => [n, r.map(c => c[2] ? c.join('-') : c[0] || c[1] ? `${c[0]}-${c[1]}` : '0').join(' ')])); };
    const nuevo = { desde, hasta, largo, torneos: N.totalCount, col: [...col, 'resto'], uso: Object.fromEntries(orden.filter(([k]) => id(k)).map(([k, n]) => [id(k), +n.toFixed(1)])), corta: filas(X), larga: filas(Y, 4) };
    T.poner('meta/actual', nuevo); await asentar(); T.medirHoy(); await subirPendientes();
    di(`${N.totalCount} torneos del ${T.corta(desde)} al ${T.corta(hasta)} (${u.label}). Los cruces se cuentan desde el ${T.corta(largo)}.`); const dif = Object.keys({ ...antes, ...nuevo.uso }).map(k => [k, (nuevo.uso[k] || 0) - (antes[k] || 0)]).filter(([k, d]) => Math.abs(d) >= .3 && T.mazo(k)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    if (primera) renglon('Lo que más se juega, de cada 100 partidas', T.masJugados(13).map(k => `${T.num(T.meta().uso[k])} ${T.mazo(k).n}`)); else renglon('Cuánto cambió', dif.map(([k, d]) => `${T.mazo(k).n}: ${T.num(antes[k] || 0)} a ${T.num(nuevo.uso[k] || 0)} de cada 100 partidas (${T.signo(d)})`)); if (nuevos.length) di(`\nNuevos entre los más jugados: ${nuevos.join(', ')}. Thrawn puede proponerles un espía.`); if (sin.size) di(`\nLíderes que no están en el índice de cartas: ${[...sin].slice(0, 8).join('; ')}. Si son de una edición nueva, corré «cartas <edición>».`); if (!primera && !dif.length) di('\nCasi no cambió nada.');
  },
  async cartas() {
    await abrir(); const s = (PAL[0] || '').toUpperCase(); if (!/^[A-Z0-9]{2,5}$/.test(s)) throw new Corte('Decime la edición con sus letras, como SKY.'); const r = await bajarJson(`https://api.swu-db.com/cards/${s.toLowerCase()}`), A = { Vigilance: 'V', Command: 'C', Aggression: 'A', Cunning: 'U', Heroism: 'h', Villainy: 'n' }, TP = { Unit: 'U', Event: 'E', Upgrade: 'G', Leader: 'L', Base: 'B' }, RZ = { Common: 'C', Uncommon: 'U', Rare: 'R', Legendary: 'L', Special: 'S' }, g = new Map();
    for (const x of (r.data || []).sort((a, b) => (b.VariantType === 'Normal') - (a.VariantType === 'Normal') || a.Number - b.Number)) { if (!TP[x.Type]) continue; const k = `${x.Name}|${x.Subtitle || ''}|${x.Type}`, z = g.get(k) || g.set(k, { x, n: [] }).get(k); if (!z.n.includes(+x.Number)) z.n.push(+x.Number); }
    const l = [...g.values()].map(({ x, n }) => [x.Name, x.Subtitle || '', RZ[x.Rarity] || 'C', TP[x.Type], x.Cost ?? '', (x.Aspects || []).map(a => A[a] || '').join(''), `${s}:${n.join(',')}`].map(y => String(y).replace(/[|\n]/g, ' ')).join('|')); if (!l.length) throw new Corte(`No hay cartas de ${s} todavía.`); T.poner('cartas/' + s, { f: T.hoy(), l: l.join('\n') }); await subirPendientes(); di(`${l.length} cartas de ${s} sumadas.`);
  },
  async biblioteca() {
    const raiz = path.resolve(PAL[0] || '.'); if (!fs.existsSync(raiz)) throw new Corte(`No existe ${raiz}`); await abrir();
    const nombres = T.objeto(T.doc('sistema/nombres')) ? T.doc('sistema/nombres') : {}, sin = String(OP.sin || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean), fuera = [], copias = [], no = [], docs = [];
    const todos = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => { const f = path.join(d, e.name); if (/^(\.|node_modules$|__pycache__$)/.test(e.name)) return []; if (e.isDirectory()) { if (sin.some(p => e.name.toLowerCase().startsWith(p))) { fuera.push(path.relative(raiz, f)); return []; } return todos(f); } return e.isFile() ? [f] : []; });
    for (const f of todos(raiz)) {
      const rel = path.relative(raiz, f), ext = path.extname(f).toLowerCase(), base = path.basename(f, path.extname(f)); if (/(^|[-_ .])(antes|backup|bak)([-_ .]|$)/i.test(base)) { copias.push(rel); continue; } if (!['.md', '.txt', '.csv'].includes(ext)) { no.push(rel); continue; }
      let x = fs.readFileSync(f, 'utf8').replace(/\u0000/g, ''); if (!x.trim()) { no.push(rel + ' (vacío)'); continue; }
      const de = [nombres[base.toLowerCase()] ?? nombres[rel.split(path.sep).slice(0, -1).reverse().find(c => nombres[c.toLowerCase()])?.toLowerCase()]].flat().filter(Boolean), tit = (x.match(/^#+\s+(.+)$/m) || x.match(/^\s*(\S.*)$/m))[1].replace(/[*`#]|(?<![A-Za-z0-9])_|_(?![A-Za-z0-9])/g, '').trim().slice(0, 180);
      if (ext === '.csv') { const [cab, ...r] = tabla(x); if (!r.length) { no.push(rel + ' (solo tiene el encabezado)'); continue; } const una = y => `| ${y.map(c => c.replace(/\|/g, '/').replace(/\s+/g, ' ').trim()).join(' | ')} |`; x = `# ${base}\n\n${r.length} filas de \`${rel}\`.\n\n${una(cab)}\n${una(cab.map(() => '---'))}\n${r.map(una).join('\n')}\n`; }
      const ID = (base.match(/(?:^|[^A-Za-z0-9])([A-Z][A-Z0-9]{1,14}-\d{3}[a-z]?)(?![A-Za-z0-9])/) || [])[1] || '', resto = T.llano(base.replace(/\d{4}-\d{2}-\d{2}/, '').replace(ID, '')).replace(/ /g, '-');
      docs.push({ rel, x, ID, resto, t: ext === '.csv' ? `Tabla ${base}` : tit, de: de.find(i => T.mazo(i) && T.llano(tit).includes(T.llano(T.mazo(i).n).split(' ')[0])) || de[0] || 'huyang', f: (base.match(/\d{4}-\d{2}-\d{2}/) || [])[0] || new Date(fs.statSync(f).mtimeMs).toISOString().slice(0, 10), tipo: ext === '.csv' ? 'TABLA' : 'ARCHIVO' });
    }
    /* cada uno entra con su número, así lo que ya lo citaba lo encuentra. Si dos comparten número, el segundo suma su nombre */
    const usados = new Set(), l = []; docs.sort((a, b) => a.resto.length - b.resto.length || a.rel.localeCompare(b.rel));
    for (const d of docs) { let k = d.ID && !usados.has(d.ID) ? d.ID : (d.ID ? `${d.ID}-${d.resto || 'otra'}` : `${d.tipo}-${T.llano(d.rel.replace(/\.[^.]+$/, '')).replace(/ /g, '-')}`).slice(0, 80); for (let i = 2, b = k; usados.has(k); i++) k = `${b}.${i}`; usados.add(k); const n = Math.ceil(d.x.length / 120000); for (let i = 0; i < n; i++) l.push({ k: `informe/${k}${i ? `-parte${i + 1}` : ''}`, v: { t: d.t + (i ? `, parte ${i + 1}` : ''), de: d.de, f: d.f, x: d.x.slice(i * 120000, (i + 1) * 120000), ruta: d.rel } }); }
    const igual = (a, b) => T.objeto(a) && Object.keys(b).every(c => a[c] === b[c]), cambian = l.filter(d => !igual(M.docs[d.k]?.v, d.v)); if (!OP['sin-guardar']) await subir(cambian); const por = {}; for (const d of l) por[d.v.de] = (por[d.v.de] || 0) + 1;
    di(`${OP['sin-guardar'] ? 'Prueba, sin guardar. ' : ''}${docs.length} documentos leídos de ${raiz}: ${cambian.length} nuevos o cambiados, ${l.length - cambian.length} ya estaban. No moví ni toqué ningún archivo.`); di(`De quién son: ${Object.entries(por).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')}.`);
    if (!Object.keys(nombres).length) di('No hay «sistema/nombres»: quedaron todos a nombre de Huyang.'); if (copias.length) di(`${T.cant(copias.length, 'copia de seguridad', 'copias de seguridad')} del tablero: no hace falta sumarlas.`); if (fuera.length) di(`Carpetas que me pediste saltear: ${fuera.join(', ')}.`); if (no.length) renglon(`No los copié porque no son texto o están vacíos (${no.length})`, no.slice(0, OP.todo ? 1e5 : 40));
  },
  async cerrar() {
    await abrir(); T.medirHoy(); T.medirConsejos(); const h = OP.semana != null || OP.hoy != null ? anotarCupo() : null, x = laVuelta(); T.poner('sistema/bot', { f: ahoraLocal() }); await asentar();
    const sigue = OP.sigue ? { sigue: recorte(OP.sigue, 600) } : {}, ya = !x && OP.sigue && T.docs('vuelta').findLast(([, v]) => v?.fin && Date.now() - T.fecha(v.fin) < 3 * 36e5); if (ya) T.poner('vuelta/' + ya[0], { ...ya[1], ...sigue });
    if (x) { cerrarVuelta(...x, Date.now(), sigue); for (const [id, v] of T.docs('vuelta')) if (T.diasDesde(v?.ini) > 45) T.poner('vuelta/' + id, null); } await subirPendientes(); await asentar();
    const P = pendientes(), q = T.enCola().length, y = x && T.vueltas().find(z => z.id === x[0]), no = y ? T.lista_(y.v.plan).filter(p => !T.hechoDe(y, p)) : []; di(x ? 'Vuelta cerrada. El jugador ya ve lo que guardaste.' : ya ? 'Anotado en la última vuelta.' : 'No había ninguna vuelta abierta. El jugador ya ve lo que guardaste.'); if (no.length) { renglon('Del plan no se llegó a', no.map(p => `${p.t}, ${T.agente(p.de).n}`)); if (!OP.sigue) di('  → si algo de esto tiene que ir primero en la próxima, dejalo dicho: cerrar --sigue "qué queda y por qué"'); } if (P.length) renglon('Quedó abierto', P.map(x => `${x.t[0]}${x.t.slice(1).toLowerCase()}: ${x.n}`)); if (h != null) di(h < 95 ? `\nQueda ${T.num(100 - h, 0)} de cada 100 del cupo de hoy${q ? ` y ${T.cant(q, 'cosa', 'cosas')} en la cola` : ''}: arrancá otra vuelta.` : '\nEl cupo de hoy ya se usó. Lo que quedó en la cola va mañana.');
  },
  async actualizar() {
    const sitio = OP.sitio || C.sitio || SITIO; await modulos(); if (!/^https?:/.test(sitio)) return di('Estás usando una copia local del sitio: no hay nada que bajar.'); for (const f of ['CONTRATO.md', 'holocron.mjs']) { const t = await bajarTexto(`${sitio}grok/${f}?${Date.now()}`); if (!/Holocr/.test(t)) throw new Corte(`${f} vino mal. Dejé el que había.`); escribirArchivo(en(f), t); } di('Listo: herramienta, contrato y calculadora al día.');
  }
};
/* el cupo de hoy es lo que quedaba de la semana al empezar el día, repartido entre los días que faltan para que se renueve */
function anotarCupo() {
  const n = x => { const y = parseFloat(String(x).replace(',', '.')); if (!(y >= 0 && y <= 100)) throw new Corte('El cupo va de 0 a 100.'); return Math.round(y * 10) / 10; }, e = T.objeto(T.doc('sistema/estado')) ? T.doc('sistema/estado') : {}, c = T.objeto(e.cupo) ? e.cupo : {}, dia = T.hoy();
  if (OP.renueva && !DIA.test(OP.renueva)) throw new Corte('--renueva va como 2026-12-29: el día en que el cupo de la semana vuelve a cero.');
  const semana = OP.semana != null ? n(OP.semana) : c.semana, renueva = OP.renueva || (c.renueva > dia ? c.renueva : undefined), nuevoDia = c.dia !== dia, antes = nuevoDia ? c.semana ?? semana : c.inicio, inicio = semana < antes ? 0 : antes ?? semana;
  const dias = renueva ? Math.max(1, Math.round((T.fecha(renueva) - T.fecha(dia)) / 864e5)) : null, hoy = OP.hoy != null ? n(OP.hoy) : dias && semana != null ? Math.min(100, Math.round(100 * (semana - inicio) / Math.max(.1, (100 - inicio) / dias))) : nuevoDia ? undefined : c.hoy;
  T.poner('sistema/estado', { ...e, f: ahoraLocal(), cupo: { semana, ...(hoy != null ? { hoy } : {}), dia, inicio, ...(renueva ? { renueva } : {}) } }); if (hoy == null) di('Para saber cuánto queda para hoy, agregá --renueva con el día en que el cupo vuelve a cero.'); return hoy ?? null;
}
/* cómo juega un rival, según sus partidas guardadas */
function fichaDe(id, f) {
  const l = i => T.num(i, 1); di(`\nCómo juega ${T.mazo(id).n}, en ${f.n} partidas (ganó ${f.g}). Despliega a su líder en la mano ${l(f.lider)}.`);
  renglon('Mano por mano, qué baja y en cuántas de cada 100 partidas', f.mano.slice(0, 8).map((h, i) => `mano ${i + 1}: ${h.j.slice(0, 5).map(([c, p]) => `${nom(c)} ${Math.round(p * 100)}`).join(', ') || 'nada'}. Daño que lleva hecho: ${f.reloj[i] == null ? '?' : l(f.reloj[i])}`));
  renglon('Cartas para cuidarse', f.ojo.slice(0, 8).map(z => `${cartaT(z.c)}: ${l(z.d / f.n)} de daño por partida${z.x ? `, sacó ${z.x} unidades` : ''}`)); renglon('Lo que más le duele', f.duele.slice(0, 8).map(z => `${cartaT(z.c)}: en ${z.n} partidas${z.x ? ` le sacó ${z.x} unidades` : ''}${z.v ? ` le devolvió ${z.v}` : ''}${z.d ? ` le hizo ${z.d} de daño` : ''}`));
}

if (+process.versions.node.split('.')[0] < 18) { di('Hace falta Node 18 o más nuevo.'); process.exit(1); }
const orden = ORDENES[ORDEN.replace(/^-+/, '')]; if (!orden) { di(`No existe «${ORDEN}». Las órdenes son: ${Object.keys(ORDENES).join(', ')}.`); process.exit(1); }
orden().then(() => process.exit(0), e => { if (!(e instanceof Corte)) console.error(e.stack); else di(e.message); process.exit(1); });
