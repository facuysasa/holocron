/* Memoria: todo lo que sabe el Holocrón son documentos chicos, cada uno con su clave («cruce/obiwan/lando»).
   Primero se guardan en este dispositivo y después viajan a tu base, así la app también anda sin internet.
   Qué documentos hay y quién escribe cada uno está en grok/CONTRATO.md. */
const memoria = (() => {
  const D = new Map(), S = new Map(), oyentes = [], toques = []; let bd = null, modo = 'aca', cola = new Set(), pinta = 0, claude = null, relojClaude = 0;
  const TEXTO = { cargando: 'Abriendo la memoria', bien: 'Memoria al día', guardando: 'Guardando', aca: 'Guardado solo acá', corte: 'Sin internet, guardo acá', espera: 'Falta aprobar este equipo', error: 'No pude guardar' };
  const estado = m => { if (m) modo = m; $$('[data-sync]').forEach(e => { e.dataset.sync = modo; const s = $('span', e); if (s) s.textContent = TEXTO[modo]; e.title = TEXTO[modo]; }); return modo; };

  /* disco del navegador */
  const abrir = () => new Promise(ok => { try { const r = indexedDB.open('holocron', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('ajustes'); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
  const disco = (almacen, tipo, fn) => new Promise(ok => { if (!bd) return ok(undefined); try { const t = bd.transaction(almacen, tipo), r = fn(t.objectStore(almacen)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => ok(undefined); } catch { ok(undefined); } });
  const ajuste = { leer: k => disco('ajustes', 'readonly', o => o.get(k)), poner: (k, v) => disco('ajustes', 'readwrite', o => v === undefined ? o.delete(k) : o.put(v, k)) };

  const tema = k => k.split('/')[0];
  /* lo ya calculado se olvida en el acto, para que nadie haga cuentas con datos viejos. Las pantallas se pintan una sola vez, al final */
  function avisar(k) { const t = tema(k); toques.forEach(f => f(t)); cola.add(t); if (!pinta) pinta = setTimeout(() => { pinta = 0; const t = [...cola]; cola.clear(); oyentes.forEach(f => f(t)); }, 0); }
  const alEntrar = (k, v) => { if (k.startsWith('foto/')) { const d = v?.d; if (/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d || '')) FOTOS[k.slice(5)] = d; else delete FOTOS[k.slice(5)]; } };

  const doc = k => { const d = D.get(k); return d ? d.v : S.get(k) ?? null; };
  /* todos los documentos de un tema: [id, valor], sin los borrados */
  function docs(pref) {
    const p = pref.endsWith('/') ? pref : pref + '/', r = [];
    for (const [k, v] of S) if (k.startsWith(p) && !D.has(k) && v != null) r.push([k.slice(p.length), v]);
    for (const [k, d] of D) if (k.startsWith(p) && d.v != null) r.push([k.slice(p.length), d.v]);
    return r;
  }
  /* otra ventana de este mismo equipo se entera al instante */
  const canal = DONDE === 'app' && 'BroadcastChannel' in window ? new BroadcastChannel('holocron') : null;
  if (canal) canal.onmessage = e => { const x = e.data; if (typeof x?.k !== 'string') return; D.set(x.k, { ...x.d, p: undefined }); alEntrar(x.k, x.d.v); avisar(x.k); };
  function poner(k, v) {
    const antes = D.get(k), d = { v, n: antes?.n || 0, p: ahora() }; D.set(k, d); alEntrar(k, v); avisar(k); canal?.postMessage({ k, d });
    disco('docs', 'readwrite', o => o.put(d, k));
    if (claude) { clearTimeout(relojClaude); estado('guardando'); relojClaude = setTimeout(guardarClaude, 700); } else memoria.alGuardar?.();
  }
  /* cambia solo algunos campos */
  const cambiar = (k, campos) => poner(k, { ...(objeto(doc(k)) ? doc(k) : {}), ...campos });
  /* llega algo de la base. Si acá hay un cambio sin subir, gana el más nuevo de los dos */
  function recibir(l) {
    const w = []; for (const x of l) { if (typeof x?.k !== 'string') continue; const a = D.get(x.k); if (a?.p && !(Date.parse(x.f) > Date.parse(a.p)) || a && !a.p && a.n === +x.n) continue; const d = { v: x.v ?? null, n: +x.n || 0, q: x.q, f: x.f }; D.set(x.k, d); w.push([x.k, d]); alEntrar(x.k, d.v); avisar(x.k); }
    return w.length ? disco('docs', 'readwrite', o => { for (const [k, d] of w) o.put(d, k); }) : null;
  }
  const pendientes = () => [...D].filter(([, d]) => d.p && !d.mal).map(([k, d]) => ({ k, v: d.v, p: d.p }));
  function confirmar(l) { const w = []; for (const x of l) { const d = D.get(x.k); if (d && d.p === x.p) { delete d.p; d.n = Math.max(d.n || 0, +x.n || 0); w.push([x.k, d]); } } if (w.length) disco('docs', 'readwrite', o => { for (const [k, d] of w) o.put(d, k); }); }
  /* la base no lo aceptó: queda acá y no se vuelve a mandar hasta que cambie */
  const apartar = (k, mal) => { const d = D.get(k); if (d) { d.mal = mal; disco('docs', 'readwrite', o => o.put(d, k)); } };
  /* todo lo de este equipo queda para subir: al conectarse por primera vez a una base */
  function aSubir() { const f = '2000-01-01T00:00:00Z'; for (const [k, d] of D) { d.p ||= f; d.n = 0; delete d.mal; disco('docs', 'readwrite', o => o.put(d, k)); } }

  /* vista previa en claude.ai: un solo documento en la base de la página */
  async function guardarClaude() { try { await claude.set({ docs: Object.fromEntries([...D].filter(([k]) => !k.startsWith('foto/')).map(([k, d]) => [k, d.v])) }); estado('bien'); } catch { estado('error'); } }
  async function abrirClaude() {
    let db = null; try { db = await window.claude?.use?.('db'); } catch { } if (!db) return estado('aca');
    const ref = db.doc('holocron/app'); let primera = true;
    await new Promise(ok => { const lento = setTimeout(ok, 6000); ref.onSnapshot(s => { if (s.metadata.hasPendingWrites) return; const x = s.exists && objeto(s.data()?.docs) ? JSON.parse(JSON.stringify(s.data().docs)) : {}; for (const [k, v] of Object.entries(x)) if (primera || !D.get(k)?.p) { D.set(k, { v, n: 1 }); avisar(k); } primera = false; claude = ref; estado('bien'); clearTimeout(lento); ok(); }, () => { estado('aca'); clearTimeout(lento); ok(); }); });
  }

  async function arrancar() {
    estado('cargando');
    if (DONDE === 'claude') { await abrirClaude(); return; }
    bd = await abrir(); if (bd) await new Promise(ok => { try { const t = bd.transaction('docs'), c = t.objectStore('docs').openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return; D.set(x.key, x.value); alEntrar(x.key, x.value.v); x.continue(); }; t.oncomplete = t.onerror = t.onabort = ok; } catch { ok(); } });
    estado('aca'); navigator.storage?.persist?.().catch(() => { });
  }
  async function vaciar() { D.clear(); Object.keys(FOTOS).forEach(k => delete FOTOS[k]); await disco('docs', 'readwrite', o => o.clear()); }
  return { doc, docs, poner, cambiar, recibir, pendientes, confirmar, apartar, aSubir, arrancar, vaciar, estado, ajuste, semilla: o => Object.entries(o).forEach(([k, v]) => S.set(k, v)), alTocar: f => toques.push(f), alCambiar: f => oyentes.push(f), get modo() { return modo; }, get cantidad() { return D.size; }, todo: () => { const r = Object.fromEntries(S); for (const [k, d] of D) if (d.v != null) r[k] = d.v; else delete r[k]; return r; } };
})();
const { doc, docs, poner, cambiar } = memoria;
/* qué bloques se vuelven a pintar cuando cambia cada tema */
const alTema = (temas, ...bloques) => temas.split(' ').forEach(t => (CAMBIA[t] ||= []).push(...bloques));
