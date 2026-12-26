/* Deja de cada carta solo los datos que usan las reglas: costo, fuerza, vida, rasgos y palabras clave. El texto de las cartas no se copia.
   Uso: node recortar.mjs <carpeta test/json de forceteki> <cartas.json> */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [de, a] = process.argv.slice(2), leer = f => JSON.parse(readFileSync(join(de, f), 'utf8'));
const CLAVE = /^(?:Ambush|Bolster \d+|Bounty|Coordinate|Exploit \d+|Fortify|Grit|Hidden|Overwhelm|Plot|Raid \d+|Restore \d+|Saboteur|Sentinel|Shielded|Support|(?:Smuggle|Piloting)\s*\[[^\]]*\])/;
/* de cada renglón queda la palabra clave, y un asterisco si la carta hace algo más */
const recortar = t => { let mas = 0; const l = []; for (const x of t.split('\n')) { if (!x.trim()) continue; const m = x.match(CLAVE); if (m) l.push(m[0]); else mas = 1; } return [...l, ...(mas ? ['*'] : [])].join('\n'); };
const SET = c => c && (c.number ? `${c.set}_${c.number}` : c.set), OTROS = new Set(['rules', 'epicAction', 'setCodes', 'setId', 'text', 'pilotText', 'deployBox']), filas = [];
for (const f of readdirSync(join(de, 'Card')).sort()) {
  const c = leer('Card/' + f), o = {}; for (const [k, v] of Object.entries(c)) if (!OTROS.has(k) && v != null && v !== false && v !== '' && !(Array.isArray(v) && !v.length)) o[k] = v;
  for (const k of ['text', 'pilotText', 'deployBox']) if (c[k] != null) { const t = recortar(c[k]); if (t || k !== 'deployBox') o[k] = t; }
  if (c.epicAction) o.ea = 1; o.s = SET(c.setId); const otros = (c.setCodes || []).map(SET); if (otros.join() !== o.s) o.ss = otros; filas.push(o);
}
writeFileSync(a, JSON.stringify({ v: 1, cartas: filas, jugables: leer('_playableCardTitles.json').length })); console.log(`${filas.length} cartas`);
