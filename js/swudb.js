/* swudb: pasa un mazo tal como lo entrega swudb a la forma del Holocrón, con el historial de sus versiones. */
const Swudb = (() => {
  const idDe = t => (String(t).match(/swudb\.com\/deck\/(?:edit\/|view\/)?([A-Za-z0-9]{6,20})/) || String(t).trim().match(/^([A-Za-z0-9]{8,20})$/) || [])[1] || '';
  const enlaceDe = id => 'https://swudb.com/deck/' + id;
  const cod = c => c?.defaultExpansionAbbreviation ? `${c.defaultExpansionAbbreviation}:${+c.defaultCardNumber}` : '';
  const lista = l => l.filter(([n, c]) => n > 0 && c).map(([n, c]) => `${n} ${c}`).join(',');
  function pasar(d) {
    if (!d?.leader || !Array.isArray(d.shuffledDeck)) return null; const l = cod(d.leader), b = cod(d.base), m = [], s = [];
    for (const x of d.shuffledDeck) { const c = cod(x.card); if (x.count > 0) m.push([x.count, c]); if (x.sideboardCount > 0) s.push([x.sideboardCount, c]); }
    /* swudb guarda cada cambio con su hora: los que llegan juntos son una misma versión */
    const ch = (d.historicalChanges || []).filter(x => x.changeDate).sort((x, y) => x.changeDate.localeCompare(y.changeDate)), g = [];
    for (const x of ch) { const t = Date.parse(x.changeDate); if (!g.length || t - g.at(-1).t > 5000) g.push({ t, f: x.changeDate, c: new Map() }); const z = g.at(-1).c, k = cod(x.card), v = z.get(k) || [0, 0]; v[0] += x.count; v[1] += x.sideboardCount; z.set(k, v); }
    const total = Math.max(+d.versionNumber || 1, g.length), hist = g.map((x, i) => { const v = total - g.length + i + 1, e = [...x.c]; return i || g.length === 1 && total > 1 ? { v, f: x.f, entra: lista(e.map(([c, [n]]) => [n, c])), sale: lista(e.map(([c, [n]]) => [-n, c])), sentra: lista(e.map(([c, [, n]]) => [n, c])), ssale: lista(e.map(([c, [, n]]) => [-n, c])) } : { v, f: x.f, t: 'Primera lista' }; }).reverse();
    return { n: String(d.deckName || '').slice(0, 80), l, b, m: lista(m), s: lista(s), v: total, f: g.at(-1)?.f || '', hist };
  }
  return { idDe, enlaceDe, pasar };
})();
