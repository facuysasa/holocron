/* Antes de dejar un motor nuevo en la app: que conozca todas las cartas de los mazos del meta, que la IA termine partidas y que se repitan iguales. Si algo falla, no se guarda nada.
   Uso: node probar.mjs <carpeta con motor.mjs y cartas.json> <commit del motor> */
import fs from 'node:fs'; import vm from 'node:vm'; import { createHash } from 'node:crypto'; import { join, resolve, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { abrirMotor, repetir } from '../arbitro.mjs'; import { deSerie } from '../ia.mjs';
const [de, commit] = process.argv.slice(2), dir = resolve(de), app = join(dirname(fileURLToPath(import.meta.url)), '../..'), corta = e => { console.error(String(e?.message || e).slice(0, 400)); process.exit(1); };
process.on('uncaughtException', corta); process.on('unhandledRejection', corta);
const cartas = JSON.parse(fs.readFileSync(join(dir, 'cartas.json'), 'utf8')), motor = abrirMotor(await import(pathToFileURL(join(dir, 'motor.mjs')).href), cartas);

const c = vm.createContext({}); vm.runInContext(['meta', 'hojas'].map(f => fs.readFileSync(join(app, 'js', f + '.js'), 'utf8')).join('\n') + '\nglobalThis.X = { LISTAS, MAZOS_META, HOJAS_BASE };', c); const { LISTAS, MAZOS_META, HOJAS_BASE } = c.X, mazo = id => ({ id, n: MAZOS_META[id]?.n || id, ...LISTAS[id] });
const faltan = Object.keys(LISTAS).map(id => [id, motor.falta(mazo(id))]).filter(([, l]) => l.length); if (faltan.length) corta(`Al motor le faltan cartas: ${JSON.stringify(faltan)}`); console.log(`Conoce las cartas de los ${Object.keys(LISTAS).length} mazos`);

for (const [a, b] of [['lukeA', 'mace'], ['lando', 'maceR'], ['hemlock', 'thrawnA']]) {
  const datos = { semilla: 'prueba', a: mazo(a), b: mazo(b) }, x = await deSerie(motor, {}, datos, { a: { hoja: HOJAS_BASE[a] }, b: { hoja: HOJAS_BASE[b] } }, 0); if (!x?.gana) corta(`${a} contra ${b} no terminó`);
  const r = await repetir(motor, x.datos || { ...datos, semilla: x.semilla || datos.semilla }, x.dec), igual = r.fin?.gana === x.gana && r.fin?.manos === x.manos; if (!igual) corta(`${a} contra ${b}: al repetirla dio otra cosa`); console.log(`${a} contra ${b}: ganó ${x.gana === 'a' ? a : b} en ${x.manos} manos, y se repite igual`);
}
const sha = Object.fromEntries(['motor.mjs', 'cartas.json'].map(f => [f, createHash('sha256').update(fs.readFileSync(join(dir, f))).digest('hex')])), sale = join(dir, 'version.json'), antes = (() => { try { return JSON.parse(fs.readFileSync(join(app, 'dojo/motor/version.json'), 'utf8')); } catch { return null; } })();
fs.writeFileSync(sale, JSON.stringify(antes && JSON.stringify(antes.sha) === JSON.stringify(sha) ? antes : { motor: `https://github.com/SWU-Karabast/forceteki/tree/${commit}`, f: new Date().toISOString(), cartas: cartas.cartas.length, sha }, null, 1) + '\n'); console.log('Todo bien'); process.exit();
