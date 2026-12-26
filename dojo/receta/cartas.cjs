/* Baja los datos de las cartas de la base oficial del juego y los prepara con el script del propio motor.
   La única diferencia con el original: saltea los registros que todavía no tienen número de carta, que son de ediciones sin salir. Con uno solo de esos, el original se corta.
   Uso: node cartas.cjs <carpeta de forceteki>   (con CARTAS_DE=archivo.json usa datos ya bajados, para probar sin red) */
const fs = require('fs'), path = require('path');
const raiz = path.resolve(process.argv[2]), pedir = m => require(require.resolve(m, { paths: [raiz] }));
const API = 'https://back.starwarsunlimited.com/api/card-database/cards', GRUPOS = ['leaders', 'bases', 'other'];
const TIPOS = Object.fromEntries([...fs.readFileSync(path.join(raiz, 'scripts/cardData/officialApi.ts'), 'utf8').matchAll(/(Original|Reprint) = '([0-9a-f]{24})'/g)].map(m => [m[2], m[1]]));
if (Object.keys(TIPOS).length !== 2) throw Error('El motor cambió la forma de pedir las cartas.');

async function pagina(tipo, n) {
  const u = `${API}?${new URLSearchParams({ locale: 'en', limit: '1000', page: String(n), 'filters[printingType]': tipo })}`;
  for (let i = 0; ; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout(3e5) }); if (!r.ok) throw Error(`contestó ${r.status}`); return await r.json(); }
  catch (e) { if (i === 4) throw Error(`No pude bajar las cartas: ${e.message}`); await new Promise(s => setTimeout(s, 3000 * 2 ** i)); }
}
async function bajar(tipo) {
  const una = await pagina(tipo, 1), n = Math.max(...GRUPOS.map(g => una[g].totalPages)), todas = [una]; for (let i = 2; i <= n; i++) todas.push(await pagina(tipo, i));
  return Object.fromEntries(GRUPOS.map(g => { const docs = todas.flatMap(p => p[g].docs); if (docs.length !== una[g].totalDocs) throw Error(`Las cartas llegaron incompletas: ${docs.length} de ${una[g].totalDocs}`); return [g, { docs }]; }));
}
(async () => {
  const guardadas = process.env.CARTAS_DE && JSON.parse(fs.readFileSync(process.env.CARTAS_DE, 'utf8')), datos = {}; let sin = 0;
  for (const [id, n] of Object.entries(TIPOS)) { datos[id] = guardadas ? guardadas[n] : await bajar(id); for (const g of GRUPOS) { const l = datos[id][g].docs, ok = l.filter(x => x.card?.cardUID); sin += l.length - ok.length; datos[id][g] = { docs: ok, totalDocs: ok.length, totalPages: 1 }; } }
  console.log(Object.entries(TIPOS).map(([id, n]) => `${n}: ${GRUPOS.reduce((t, g) => t + datos[id][g].docs.length, 0)}`).join(', ') + `; sin número todavía: ${sin}`);
  process.chdir(raiz); pedir('ts-node').register({ transpileOnly: true, cwd: raiz }); const axios = pedir('axios'); axios.get = async (u, o) => ({ data: datos[o.params['filters[printingType]']] }); (axios.default || axios).get = axios.get;
  require(path.join(raiz, 'scripts/cardData/fetchCardData.ts'));
})().catch(e => { console.error(e.message); process.exit(1); });
