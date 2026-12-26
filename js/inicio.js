/* Cuida que la app abra. Recién publicada una versión, por unos segundos pueden llegar juntos archivos nuevos y viejos: no se entienden y la pantalla quedaría en blanco.
   Si algo falla y la app no llega a mostrar su primera pantalla, baja todo de nuevo y vuelve a abrir, hasta tres veces. Si abre pero un archivo no llegó, lo intenta una vez más.
   Por eso va primero y no usa nada de los demás. */
(() => {
  const VUELTAS = 'holocron-arranque', ESPERA = [1500, 9000, 25000]; let listo = false, falla = '', falta = false;
  const lee = () => { try { return +sessionStorage.getItem(VUELTAS) || 0; } catch { return ESPERA.length; } }, anota = n => { try { if (n) sessionStorage.setItem(VUELTAS, n); else sessionStorage.removeItem(VUELTAS); } catch { /* sin esa memoria no se reintenta solo */ } };
  function mostrar(t, boton) {
    const s = document.createElement('section'), p = document.createElement('p'); s.className = 'panel b-oro'; p.textContent = t; s.append(p);
    if (boton) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn lleno'; b.textContent = 'Probar de nuevo'; b.onclick = () => deNuevo(0); s.append(b); } document.getElementById('app')?.replaceChildren(s);
  }
  async function deNuevo(n) {
    mostrar('El Holocrón se está actualizando. Vuelve a abrir solo, en unos segundos.'); await new Promise(r => setTimeout(r, ESPERA[n])); if (listo) return;
    await Promise.all([...document.querySelectorAll('script[src], link[rel=stylesheet]')].map(e => fetch(e.src || e.href, { cache: 'reload' }).catch(() => { }))); anota(n + 1); location.reload();
  }
  /* le da un momento por si la app abre igual: un error suelto no es motivo para volver a empezar */
  function fallar(t) {
    if (listo || falla) return; falla = String(t || 'error').slice(0, 200);
    setTimeout(() => { if (listo) return; const n = lee(); if (n < ESPERA.length) return deNuevo(n); anota(0); mostrar(`El Holocrón no pudo abrir. Tus datos siguen guardados. Probá de nuevo en unos minutos. Si sigue igual, este es el error: ${falla}`, true); }, 1200);
  }
  addEventListener('error', e => { if (e.target?.tagName === 'SCRIPT') falta = true; if (e.message || falta) fallar(e.message || `no llegó ${e.target.src}`); }, true);
  addEventListener('unhandledrejection', e => fallar(e.reason?.message));
  window.HOLOCRON_LISTO = () => { if (falta && !lee()) return; listo = true; anota(0); };
})();
