/* Lee una partida grabada en KaraBuddy y la pasa a «mano por mano».
   La grabación trae fotos de la mesa, el registro de jugadas de Karabast y las animaciones de daño, pero se saltea
   algunas fotos. Lo que no vino avisado se deduce comparando la mesa de una foto con la siguiente.
   No se guarda el nombre de ningún jugador: los lados son «a» (quien grabó) y «b». */
const Replay = (() => {
  const DEPOSITO = 'https://lpxuji8jq7iiybyk.public.blob.vercel-storage.com/replays/';
  const slugDe = t => (String(t).match(/karabuddy\.app\/r\/(r_[a-z0-9]{4,12})/i) || String(t).trim().match(/^(r_[a-z0-9]{4,12})$/i) || [])[1]?.toLowerCase() || '';

  async function bajar(slug) {
    const r = await fetch(DEPOSITO + slug + '.json'); if (!r.ok) throw Error('KaraBuddy no encontró esa partida');
    const ab = await r.arrayBuffer(), u = new Uint8Array(ab);
    return JSON.parse(u[0] === 0x1f && u[1] === 0x8b ? await new Response(new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(ab));
  }

  /* cada foto llega entera o como cambios sobre la anterior: se devuelve la mesa completa y lo que llegó nuevo */
  const copia = x => x && typeof x === 'object' ? JSON.parse(JSON.stringify(x)) : x;
  function* fotos(P) {
    let S = null;
    for (const e of P.events || []) {
      const a = e.event === 'gamestate' && e.args?.[0]; if (!a) continue;
      const nuevo = a.patch || a.full || a;
      if (!a.patch) S = copia(nuevo); else if (S) for (const [k, v] of Object.entries(nuevo)) { const ps = k.split('/'), fin = ps.pop(); let o = S; for (const p of ps) o = o[p] ??= {}; o[fin] = copia(v); }
      if (S?.players) yield [S, nuevo];
    }
  }

  const cid = x => x?.setId?.number ? `${x.setId.set}:${x.setId.number}` : '';
  const codigo = t => { const [s, n] = String(t || '').split('_'); return n ? `${s}:${+n}` : ''; };
  const lista = l => Array.isArray(l) ? l.map(c => `${c.count} ${codigo(c.id)}`).join(',') : '';
  const zonaDe = (z, id) => { if (!z || typeof z !== 'object') return ''; if (z.uuid === id && z.zone) return z.zone; for (const v of Object.values(z)) { const r = zonaDe(v, id); if (r) return r; } return ''; };

  /* Cada jugada es [lado, qué, carta, dato]. Las cartas van como SET:número y las fichas por su nombre.
     j juega (dato: sobre cuál)          l despliega el líder (dato: sobre qué nave)
     b daña la base rival (dato: cuánto)  p daña su propia base (dato: cuánto)   h cura su base (dato: cuánto)
     a ataca a una unidad (dato: cuál)   x pierde una unidad (dato: qué la sacó)
     v vuelve a la mano (dato: qué la devolvió)   t se queda con una carta rival (dato: con qué)
     c captura (dato: quién la guarda)   i toma la iniciativa */
  function leer(P, slug = '') {
    const decks = P.decks || {}, lado = {}, L = { a: {}, b: {} }, vida = {}, mull = {}, quien = {}, saco = {}, golpe = {}, dentro = {}, vistas = new Set(), usados = new Set(), r = [];
    let yo = P.localPlayerId, mano = null, antes = null, tenia = null, ayer = new Map(), abre = [], fase = '', gana = '', ultima = '', k = 0;
    const otro = s => s === 'a' ? 'b' : 'a', va = (...e) => { while (e.length > 2 && e.at(-1) === undefined) e.pop(); mano.e.push(e); };
    const conocer = z => {
      if (!z || typeof z !== 'object') return;
      if (z.uuid && z.name && z.type !== 'player') quien[z.uuid] = { n: cid(z) || z.name, s: lado[z.controllerId || z.ownerId] || quien[z.uuid]?.s, u: /unit|leader/i.test(z.printedType) && !/token/i.test(z.printedType), ev: /event/i.test(z.printedType) };
      Object.values(z).forEach(conocer);
    };
    const entra = (q, que, id, n, sobre) => { if (dentro[id]) return; dentro[id] = q; va(q, que, n, sobre); };
    const sale = (q, que, id, n, por) => { if (dentro[id] === false) return; dentro[id] = false; va(q, que, n, por); };

    for (const [S, nuevo] of fotos(P)) {
      const ids = Object.keys(S.players), dano = {}, bases = {}, curo = {}, suma = { a: 0, b: 0 }, ocupadas = new Set(), hoy = new Map(), plata = {}, tirados = {}, evento = {}; if (ids.length < 2) continue;
      if (!ids.includes(yo)) yo = ids[0]; k++;
      for (const id of ids) {
        const s = lado[id] = id === yo ? 'a' : 'b', J = S.players[id], B = J.base || {}, D = decks[id] || {};
        dano[s] = B.damage || 0; if (B.uuid) bases[B.uuid] = s; if (B.hp) vida[s] = B.hp;
        L[s].l ||= codigo(D.leader?.id) || cid(J.leaders?.[0]); L[s].b ||= codigo(D.base?.id) || cid(B); L[s].m ??= lista(D.deck); L[s].s ??= lista(D.sideboard);
        for (const z of ['groundArena', 'spaceArena']) for (const c of Object.values(J.cardPiles?.[z] || {})) if (c?.uuid) hoy.set(c.uuid, { n: cid(c) || c.name, s, p: c.power || 0, e: !!c.exhausted, ficha: /token/i.test(c.printedType), jefe: c.printedType === 'leader', de: c.parentCardId });
        plata[s] = J.availableResources || 0; tirados[s] = Object.values(J.cardPiles?.discard || {}).filter(c => /event/i.test(c?.printedType)).map(c => c.uuid);
      }
      conocer(nuevo);
      const enMano = S.players[yo].cardPiles?.hand || [], rec = id => S.players[id]?.cardPiles?.resources?.length || 0;
      if (S.phase === 'setup' && enMano.length >= 6) abre = enMano.map(cid).filter(Boolean);
      if (S.phase !== fase) {
        if (S.phase === 'action') { const i = ids.find(id => S.players[id].hasInitiative), el = ids.find(id => id !== yo); mano = { n: r.length + 1, i: i ? lado[i] : '', ra: rec(yo), rb: rec(el), e: [], a: dano.a, b: dano.b }; r.push(mano); }
        fase = S.phase;
      }

      /* 1. lo que cuenta el registro */
      for (const m of nuevo.newMessages || []) {
        const cs = [], ps = []; let t = '';
        const sumar = z => { if (typeof z === 'string') t += z; else if (Array.isArray(z)) z.forEach(sumar); else if (z?.type === 'player') { t += '@'; ps.push(lado[z.id]); } else if (z?.name) { t += '#'; cs.push({ id: z.uuid, n: cid(z) || z.name }); } else if (z?.message) sumar(z.message); };
        sumar(m?.message ?? '');
        const q = ps[0], c0 = cs[0], tras = f => { const i = t.indexOf(f); return i < 0 ? null : cs[(t.slice(0, i).match(/#/g) || []).length]; };
        if (/will mulligan/.test(t)) mull[q] = 1;
        if (/^@ has won the game/.test(t)) gana = q;
        if (!mano || !q) continue;
        if (/claims initiative/.test(t)) va(q, 'i');
        if (!c0) continue;
        if (/^@ plays #/.test(t) && ultima !== c0.id) { ultima = c0.id; if (quien[c0.id]?.ev) { va(q, 'j', c0.n); usados.add(c0.id); } else entra(q, 'j', c0.id, c0.n, tras('attaching it to #')?.n); }
        if (/^@ uses # to deploy #/.test(t)) entra(q, 'l', c0.id, c0.n, tras('pilot upgrade on #')?.n);
        if (/^@ attacks @'s base with #/.test(t)) golpe[q] = { n: c0.n, id: c0.id, k };
        if (/^@ attacks # with #/.test(t)) { va(q, 'a', cs[1].n, c0.n); saco[c0.id] = cs[1].n; saco[cs[1].id] = c0.n; ocupadas.add(cs[1].id); }
        if (/^@ (plays|uses) #/.test(t)) {
          if (/defeat|damage|-\d+\/-\d+/.test(t)) for (const c of cs.slice(1)) if (c.id !== c0.id) saco[c.id] = c0.n;
          const v = tras('return #'), p = tras('take control of #'), c = tras('to capture #');
          if (v && / hand/.test(t.slice(t.indexOf('return #')))) sale(quien[v.id]?.s || otro(q), 'v', v.id, v.n, c0.n);
          if (p) { va(q, 't', p.n, c0.n); dentro[p.id] = q; }
          if (c) sale(q, 'c', c.id, c.n, cs[cs.indexOf(c) + 1]?.n);
        }
        if (/heal \d+ damage from (their|@'s) base/.test(t)) curo[q] = c0.n;
      }

      /* 2. las animaciones dicen con exactitud qué carta hizo cada daño y cuál salió de la mesa */
      for (const x of nuevo.newAnimations || []) {
        const c = `${S.animationEpoch ?? ''}:${x.seq}`; if (vistas.has(c)) continue; vistas.add(c);
        const z = quien[x.cardId], de = x.sourceCardIds?.[0], f = quien[de], s = bases[x.cardId]; if (de) ocupadas.add(de);
        if (x.kind === 'damage') {
          if (f) saco[x.cardId] = f.n;
          if (s) { suma[s] += x.amount; if (mano) f?.s === s ? va(s, 'p', f.n, x.amount) : va(otro(s), 'b', f?.n || '', x.amount); }
        } else if (x.kind === 'defeat' && z?.u && mano) sale(z.s, 'x', x.cardId, z.n, saco[x.cardId]);
      }

      /* 3. lo que cambió en la mesa y nadie avisó */
      if (mano) {
        for (const s of ['a', 'b']) for (const u of tirados[s]) if (!usados.has(u)) { usados.add(u); if (tenia && plata[s] < tenia[s]) { evento[s] = quien[u].n; va(s, 'j', quien[u].n); } }
        for (const [u, x] of hoy) if (!x.ficha) { if (!ayer.has(u)) entra(x.s, x.jefe ? 'l' : 'j', u, x.n, quien[x.de]?.n); else if (ayer.get(u).s !== x.s && dentro[u] !== x.s) { va(x.s, 't', x.n); dentro[u] = x.s; } }
        if (antes) for (const s of ['a', 'b']) {
          let d = suma[s] - (dano[s] - antes[s]); const q = otro(s), g = golpe[q];
          if (d > 0) va(s, 'h', curo[s] || '', d); if (d >= 0) continue; d = -d;
          const c = g && k - g.k <= 2 && !ocupadas.has(g.id) ? [{ n: g.n, p: [d] }] : [...hoy].filter(([u, x]) => x.s === q && x.e && !x.de && ayer.get(u)?.e === false && !ocupadas.has(u)).map(([u, x]) => ({ n: x.n, p: [x.p, ayer.get(u).p] }));
          const una = c.find(x => x.p.includes(d)) || (c.length === 1 && c[0]);
          let pares = null; if (!una) for (let i = 0; i < c.length && !pares; i++) for (let j = i + 1; j < c.length && !pares; j++) for (const p of c[i].p) if (!pares && c[j].p.includes(d - p)) pares = [[c[i], p], [c[j], d - p]];
          if (una) va(q, 'b', una.n, d); else if (pares) for (const [x, p] of pares) va(q, 'b', x.n, p);
          else if (c.length > 2 && c.reduce((t, x) => t + x.p[1], 0) === d) for (const x of c) va(q, 'b', x.n, x.p[1]);
          else va(q, 'b', '', d);
          delete golpe[q];
        }
        for (const [u, x] of ayer) if (!hoy.has(u) && !x.ficha && dentro[u] !== false) {
          if (x.de && !x.jefe) { dentro[u] = false; continue; }             // una mejora se va con su unidad
          const z = x.jefe ? 'discard' : zonaDe(S.players, u); sale(/capt/.test(z) ? otro(x.s) : x.s, /discard/.test(z) ? 'x' : /capt/.test(z) ? 'c' : 'v', u, x.n, /discard/.test(z) ? saco[u] || evento[otro(x.s)] : undefined);
        }
        mano.a = dano.a; mano.b = dano.b;
      }
      else for (const s of ['a', 'b']) tirados[s].forEach(u => usados.add(u));
      antes = dano; ayer = hoy; tenia = plata;
      if (!gana && S.winners?.length) { const g = ids.find(id => S.winners.includes(id) || S.winners.includes(S.players[id].name)); if (g) gana = lado[g]; }
    }
    const va_ = vida.a || 30, vb = vida.b || 30, fin = r.at(-1);
    return { id: slug, u: slug ? 'https://karabuddy.app/r/' + slug : '', f: String(P.startedAt || '').slice(0, 10), h: P.startedAt || '', min: Math.round((P.durationMs || 0) / 60000), bo: P.match?.gamesToWinMode === 'bestOfThree' ? 3 : 1,
      a: L.a, b: L.b, va: va_, vb, abre, inicia: r[0]?.i || '', mull: Object.keys(mull).join(''), gana, rinde: !!fin && (gana === 'a' ? fin.b < vb : gana === 'b' ? fin.a < va_ : false), r };
  }

  return { slugDe, bajar, leer, traer: async t => { const s = slugDe(t); if (!s) throw Error('Ese enlace no es de una partida de KaraBuddy'); return leer(await bajar(s), s); } };
})();
if (typeof module !== 'undefined') module.exports = Replay;
