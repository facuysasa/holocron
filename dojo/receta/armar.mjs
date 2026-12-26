/* Junta el motor abierto de Karabast en un solo archivo que corre en el navegador, sin servidor.
   Uso: node armar.mjs <carpeta de forceteki> <salida.mjs> <carpeta con node_modules de esbuild y typescript> */
import { createRequire } from 'node:module';
import { readdirSync, lstatSync, readFileSync } from 'node:fs';
import { join, sep, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parchar, PARCHES } from './parches.mjs';

const [motor, salida, paquetes] = process.argv.slice(2).map(x => resolve(x));
const aca = dirname(fileURLToPath(import.meta.url)), pide = createRequire(join(paquetes, 'x.js')), { build } = pide('esbuild'), ts = pide('typescript');
const aCjs = (t, f) => ts.transpileModule(t, { fileName: f, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;

/* todas las cartas, en vez de buscarlas en el disco al arrancar */
const juntar = d => readdirSync(d).flatMap(f => {
  if (f[0] === '_') return [];
  const p = join(d, f); if (lstatSync(p).isDirectory()) return p.endsWith(`${sep}common`) ? [] : juntar(p);
  return /\.ts$/.test(f) && !/\.d\.ts$/.test(f) && !d.endsWith(`${sep}cards`) ? [p] : [];
});
const cartas = join(motor, 'server/game/cards'), lista = juntar(cartas).sort();
const indice = readFileSync(join(cartas, 'Index.ts'), 'utf8').replace(/import \{ lstatSync.*\n/, '').replace(/import \{ join.*\n/, '').replace(/function allJsFiles[\s\S]*?\n\}\n/, '').replace(/for \(const filepath of allJsFiles\(__dirname\)\) \{[\s\S]*?require\(filepath\);/, 'for (const [filepath, fileImported] of (globalThis as any).TODAS) {');
if (/allJsFiles|readdirSync/.test(indice)) throw Error('Cambió la forma de Index.ts en el motor.');
const todas = `[${lista.map(p => `[${JSON.stringify(p.slice(cartas.length + 1))}, require(${JSON.stringify(p)})]`).join(',')}]`;

/* los cambios de parches.mjs, cada uno en su archivo */
const juego = join(motor, 'server/game') + sep, puestos = new Set();
const conParche = p => { const d = p.startsWith(juego) ? p.slice(juego.length).split(sep).join('/') : '', t = readFileSync(p, 'utf8'); if (!PARCHES[d]) return t; puestos.add(d); return parchar(d, t); };
/* el registro del servidor no hace falta: solo se avisa afuera, si alguien escucha */
const REGISTRO = 'const f = t => (...a) => globalThis.__avisoMotor?.(t, ...a); exports.logger = { error: f("error"), warn: f("warn"), info() {}, debug() {}, verbose() {}, http() {}, silly() {}, log() {} };';

const r = await build({
  stdin: { resolveDir: motor, sourcefile: 'motor.ts', loader: 'ts', contents: `
export { Game } from './server/game/core/Game';
export * as Settings from './server/Settings';
export { Deck } from './server/utils/deck/Deck';
export { CardDataGetter } from './server/utils/cardData/CardDataGetter';
export { UndoMode } from './server/game/core/snapshot/SnapshotManager';
export { cards } from './server/game/cards/Index';
` },
  absWorkingDir: motor, outfile: salida, bundle: true, platform: 'browser', format: 'esm', target: 'es2020', minifyWhitespace: true, minifySyntax: true, legalComments: 'none', metafile: true, logLevel: 'warning', logLimit: 20,
  banner: { js: '/* Motor de reglas de Karabast (https://github.com/SWU-Karabast/forceteki), modificado para el Dojo del Holocrón. Licencia MIT: ver LICENCIA */\nconst process=globalThis.process?.hrtime?globalThis.process:{env:{},hrtime:{bigint:()=>BigInt(Math.round(performance.now()*1e6))}};' },
  alias: Object.fromEntries([['events', 'eventos'], ['crypto', 'cripto'], ['node:crypto', 'cripto'], ['node:v8', 'copia'], ['http', 'nada'], ['https', 'nada']].map(([a, b]) => [a, join(aca, 'reemplazos', b + '.js')])),
  tsconfig: join(motor, 'tsconfig.json'), define: { 'process.env.NODE_ENV': '"test"', 'process.env.ENVIRONMENT': '"development"' },
  plugins: [{ name: 'motor', setup(b) {
    b.onLoad({ filter: /server[\\/].*\.ts$/ }, ({ path: p }) => ({ loader: 'js', contents: p === join(motor, 'server/logger.ts') ? REGISTRO : p === join(cartas, 'Index.ts') ? aCjs(indice, p).replace('globalThis.TODAS', todas) : aCjs(conParche(p), p) }));
  } }]
});
const faltan = Object.keys(PARCHES).filter(d => !puestos.has(d)); if (faltan.length) throw Error(`Archivos del motor que ya no están: ${faltan.join(', ')}`);
console.log(`${lista.length} cartas programadas, ${Object.keys(r.metafile.inputs).length} archivos, ${(Object.values(r.metafile.outputs)[0].bytes / 1048576).toFixed(1)} MB`);
