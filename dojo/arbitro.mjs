/* El árbitro del Dojo. Corre una partida entre dos mazos con el motor abierto de Karabast, adentro de la app o en la computadora del bot, y le muestra a cada lado solo lo que vería en la mesa.
   No entra nunca a karabast.net: sus términos no permiten bots. El motor es SWU-Karabast/forceteki, con licencia MIT (dojo/motor/LICENCIA). */
export const LADOS = ['a', 'b'], otro = l => l === 'a' ? 'b' : 'a';
export class Duda extends Error {}
const llano = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9+/=-]+/g, ' ').trim();
const cant = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`, unirY = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(l.at(-1)) ? 'e' : 'y'} ${l.at(-1)}`, mayus = t => t && t[0].toUpperCase() + t.slice(1), minus = t => t && (/^.[a-záéíóúñ ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
const codigo = c => c?.setId?.number > 0 ? `${c.setId.set}:${c.setId.number}` : '';

/* ---------- el motor ---------- */
/* M es el motor ya cargado: import('…/motor.mjs'). Este archivo no usa nada de Node, así que anda igual en el bot y adentro de la app */
export function abrirMotor(M, datos) {
  const par = s => { const [set, n] = s.split('_'); return n ? { set, number: +n } : { set }; }, cod = x => `${x.set}_${String(x.number).padStart(3, '0')}`;
  const vacia = { subtitle: undefined, cost: null, hp: null, power: null, upgradePower: null, upgradeHp: null, text: null, deployBox: null, epicAction: '', unique: false, rules: null, aspects: [], traits: [], keywords: [] };
  const filas = datos.cartas.map(({ s, ss, ea, ...c }) => ({ ...vacia, ...c, epicAction: ea ? '*' : '', setId: par(s), setCodes: (ss || [s]).map(par) })), por = new Map(filas.map(c => [c.internalName, c])), es = (c, t) => c.types.includes(t), titulos = l => [...new Set(l.map(c => c.title))].sort();
  class Cartas extends M.CardDataGetter { getCardInternalAsync(r) { return Promise.resolve(por.get(r)); } getRelativePathFromInternalName(n) { return n; } }
  const G = new Cartas(filas.map(c => ({ id: c.id, internalName: c.internalName, title: c.title, subtitle: c.subtitle, cost: c.cost })), M.CardDataGetter.getTokenCardsDataSync(n => por.get(n)), titulos(filas.filter(c => !es(c, 'leader'))), titulos(filas.filter(c => !['leader', 'token', 'base'].some(t => es(c, t)))), Object.fromEntries(filas.flatMap(c => c.setCodes.filter(x => x.number).map(x => [cod(x), c.id]))), filas.filter(c => es(c, 'leader')).map(c => ({ name: c.title, id: cod(c.setId), subtitle: c.subtitle })));
  /* los códigos que el motor todavía no conoce: una edición más nueva que él */
  const falta = m => [m.l, m.b, ...renglones(m.m).concat(renglones(m.s)).map(x => x[1])].filter(c => !G.setCodeMap.has(aMotor(c))), sinHacer = new Set(filas.filter(c => !M.cards.has(c.id) && conTexto(c)).map(c => c.id));
  return { M, G, por, falta, sinHacer, idDe: c => G.setCodeMap.get(aMotor(c)) };
}
/* una carta con habilidades propias, además de palabras clave: sin código que las haga, el motor la jugaría como si no hiciera nada */
const conTexto = c => !['leader', 'base', 'token'].some(t => c.types.includes(t)) && [c.text, c.pilotText].some(t => t && t.split('\n').some(x => x === '*' || /^(Bounty|Coordinate)/.test(x)));
const aMotor = c => { const [s, n] = String(c).split(':'); return `${s}_${String(n || '').padStart(3, '0')}`; }, renglones = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const [n, c] = x.split(' '); return c ? [+n, c] : [1, n]; });
const paraMotor = m => ({ metadata: { name: m.n, author: '' }, leader: { id: aMotor(m.l), count: 1 }, base: { id: aMotor(m.b), count: 1 }, deck: renglones(m.m).map(([count, c]) => ({ id: aMotor(c), count })), sideboard: renglones(m.s).map(([count, c]) => ({ id: aMotor(c), count })), deckID: m.id, isPresentInDb: false });

/* ---------- lo que pregunta el motor, en castellano ---------- */
const BOTON = { Pass: 'Pasar', 'Claim Initiative': 'Tomar la iniciativa y no actuar más en esta mano', Trigger: 'Usarla', Done: 'Listo', Cancel: 'Volver atrás', 'Choose nothing': 'Nada', 'Choose no targets': 'Nada', 'Confirm Resources': 'Listo', 'Skip Resourcing': 'No poner ningún recurso', Mulligan: 'Cambiar la mano', Keep: 'Quedarte con esta mano', Yourself: 'Vos', You: 'Vos', Opponent: 'El rival', 'Use it anyway': 'Usarla igual', 'Play anyway': 'Jugarla igual', Attack: 'Atacar', 'Your deck': 'Tu mazo', "Opponent's deck": 'El mazo del rival', 'Take nothing': 'Nada', 'Discard nothing': 'No descartar nada', 'Put on top': 'Arriba del mazo', 'Put on bottom': 'Abajo del mazo', Discard: 'Descartar', Draw: 'Robar', Yes: 'Sí', No: 'No', 'Leave on top': 'Dejar arriba', Top: 'Arriba', Bottom: 'Abajo', Damage: 'Que reciba el daño', Draws: 'Que el rival robe', Ground: 'Tierra', Space: 'Espacio', 'Pass attack': 'No atacar', 'Pay costs without Credit tokens': 'Pagar sin créditos', 'Select amount': 'Elegir cuántos créditos', 'Deal indirect damage to yourself': 'Daño indirecto para vos', 'Deal indirect damage to opponent': 'Daño indirecto para el rival', 'Deal damage normally': 'Que los dos peguen a la vez', 'Defender deals damage first': 'Que quien defiende pegue primero', 'Attacker deals damage first': 'Que quien ataca pegue primero', 'Return it to your hand': 'Devolverla a tu mano', 'Put on the bottom of your deck and heal 3 damage from your base': 'Ponerla abajo de tu mazo y curarle 3 a tu base', 'Play cards in selection order': 'Jugarlas en el orden en que las elegiste' };
const ATRAS = /^(Cancel|Volver)/, FIN = /^(Done|Confirm Resources|Choose nothing|Choose no targets|Take nothing|Discard nothing|Skip Resourcing|Pass)$/;
/* la IA lee miles de veces los mismos carteles: se traducen una sola vez */
const unaVez = f => { const m = new Map(); return t => { let r = m.get(t); if (r === undefined) { if (m.size > 5000) m.clear(); m.set(t, r = f(t)); } return r; }; };
const boton = unaVez(t => { const m = t.match(/^\(No effect\) (.*)$/s); if (m) return `${boton(m[1])} (hoy no haría nada)`; if (BOTON[t]) return BOTON[t]; const n = t.match(/^Use (\d+) Credits?$/)?.[1]; if (n) return `Usar ${n} ${n === '1' ? 'crédito' : 'créditos'}`; const a = t.match(/^(.+) -> (.+)$/s); if (a) return `${boton(a[1])}: ${a[2]}`; const y = titulo(t); if (y) return mayus(y); const j = t.match(/^(Play|Deploy) (.+?)( with Piloting| as a Pilot| with (?:Smuggle|Plot))?$/); return j ? `${j[1] === 'Play' ? 'Jugar' : 'Desplegar'} ${j[2]}${/Pilot/.test(j[3] || '') ? ' como piloto' : j[3] ? ` con ${j[3].slice(6)}` : ''}` : t; });
const PIDE = [[/^Choose an action$/, 'Elegí tu acción.'], [/^You won the flip/, 'Ganaste el sorteo. ¿Quién arranca con la iniciativa?'], [/^.*mulligan or keep/, '¿Te quedás con esta mano o la cambiás entera?'], [/^Select (\d+) cards? to resource/, 'Elegí $1 cartas de tu mano para que sean tus recursos.'], [/^Select between 0 and 1 cards? to resource/, 'Elegí una carta de tu mano para que sea recurso, o ninguna.'], [/^You may trigger this ability/, 'Podés usar esta habilidad.'], [/^Choose a target for attack/, 'Elegí a quién atacar.'], [/^You have multiple triggers/, 'Se activaron varias cosas a la vez. ¿Cuál resolvés primero?'], [/^Both players have triggered/, 'Los dos tienen habilidades para resolver. ¿Quién va primero?'], [/^Choose an action for (.+)$/, '¿Qué hacés con $1?'], [/^Choose how to play (.+)$/, '¿Cómo jugás $1?'],
  [/^Choose an? card to discard for (.+?)'s? effect$/, 'Elegí qué carta descartar, por $1.'], [/^Choose cards for (.+) ability$/, 'Elegí cartas para $1.'], [/^Select a card$/, 'Elegí una carta.'], [/^Name a card$/, 'Nombrá una carta.'], [/^Choose an arena$/, 'Elegí una arena.'], [/^Choose an aspect$/, 'Nombrá un aspecto.'], [/^Choose a deck to discard from$/, 'Elegí de qué mazo se descarta la carta de arriba.'], [/^Choose how damage is dealt for this attack$/, 'Elegí quién pega primero en este ataque.'], [/^Choose cards to reveal\. Cards not revealed cannot be played with Plot/, 'Elegí qué cartas mostrar. Las que no muestres no se pueden jugar con Plot.'], [/^(?:Choose|Select) a player.*$/, 'Elegí un jugador.'], [/^Choose a number$/, 'Elegí un número.'], [/^Choose how many resources to ready$/, 'Elegí cuántos recursos enderezar.'], [/^Choose an effect for (.+)$/, '¿Qué efecto de $1 elegís?'], [/^Select a card to discard$/, 'Elegí qué carta descartar.'], [/^Select a card (?:from your hand )?to put on the top or bottom of your deck$/, 'Elegí una carta para dejar arriba o abajo de tu mazo.'], [/^Your opponent chooses an effect$/, 'El rival elige un efecto.'], [/^Reveal (.+?)\??$/, '¿Mostrás $1?'], [/^Choose an option from the list$/, 'Elegí una de la lista.'],
  [/^(.+?) takes (\d+) \[Damage\] or \[Discard\] a card$/, '¿$1 recibe $2 de daño, o descartás una carta?'], [/^(.+?) takes (\d+) \[Damage\] or Opponent \[Draws\] a card$/, '¿$1 recibe $2 de daño, o el rival roba una carta?'], [/^Move (.+) to \[Top\] or \[Bottom\] of your deck$/, '¿Dejás a $1 arriba o abajo de tu mazo?']];
/* los títulos de las habilidades. Lo que no entra en estas formas queda en inglés, entre comillas */
const COSA = { unit: 'una unidad', base: 'una base', upgrade: 'una mejora', resource: 'un recurso', player: 'un jugador', card: 'una carta', leader: 'un líder', event: 'un evento' }, ES = { friendly: 'propia', enemy: 'rival', ground: 'de tierra', space: 'del espacio', damaged: 'dañada', undamaged: 'sin daño', exhausted: 'agotada', ready: 'lista', defending: 'que defiende', 'non-leader': 'que no sea líder', different: 'distinta', unique: 'única', upgraded: 'mejorada' };
function objeto(x) {
  const fijo = { 'this unit': 'esta unidad', 'that unit': 'esa unidad', it: 'esa unidad', 'your base': 'tu base', 'this base': 'esta base', 'an opponent': 'el rival', 'the opponent': 'el rival', 'your opponent': 'el rival', 'the defender': 'quien defiende', 'the attacker': 'quien ataca', 'the attacking unit': 'quien ataca', 'attached unit': 'la unidad que la lleva', 'a resource you control': 'un recurso tuyo', 'your hand': 'tu mano', 'the damaged unit': 'la unidad dañada' }[x]; if (fijo) return fijo;
  const m = x.match(/^(an?|another|each other|each|\d+|up to \d+) ((?:[\w'-]+ )*?)(unit|base|upgrade|resource|player|card|leader|event)s?( or (?:a )?base)?(?: (?:with|that costs) (\d+) or less( remaining HP| power)?)?( in (?:the same|its|this unit's) arena)?(?: without an? (\w+) token on it)?$/); if (!m) return ''; const el = /^un /.test(COSA[m[3]]), des = [];
  for (const y of m[2].trim().split(' ').filter(Boolean)) { const z = ES[y] || (/^[A-Z]/.test(y) ? y : ''); if (!z) return ''; des.push(el ? z.replace(/([dpt][oi]?[a-z]*)a$/, '$1o') : z); } const c = COSA[m[3]].split(' ')[1], n = m[1].match(/\d+/)?.[0], varios = n && n !== '1';
  return `${n ? `${/up/.test(m[1]) ? 'hasta ' : ''}${n}` : m[1] === 'another' ? (el ? 'otro' : 'otra') : m[1] === 'each' ? 'cada' : m[1] === 'each other' ? `cada ${el ? 'otro' : 'otra'}` : el ? 'un' : 'una'} ${varios ? c + (/[aeiou]$/.test(c) ? 's' : 'es') : c}${des.length ? ` ${des.join(' ')}` : ''}${m[4] ? ' o base' : ''}${m[5] ? (m[6] ? ` con ${m[5]} o menos de ${/HP/.test(m[6]) ? 'vida' : 'fuerza'}` : ` que cueste ${m[5]} o menos`) : ''}${m[7] ? ' en la misma arena' : ''}${m[8] ? ` que no tenga ${TOKEN[m[8]] ? ficha('a', m[8]).replace(/^una? /, '') : m[8]}` : ''}`;
}
const alA = x => x.replace(/^el /, 'l '), CUANTO = { ' for this phase': ' hasta el fin de la fase', ' for this attack': ' en ese ataque', ' for this round': ' en esta mano' };
const TITULO = [
  [/^Deal (\d+) damage to (.+?) and (\d+) damage to (.+)$/, m => objeto(m[2]) && objeto(m[4]) && `hacer ${m[1]} de daño a ${objeto(m[2])} y ${m[3]} a ${objeto(m[4])}`], [/^Capture (.+)$/, m => objeto(m[1]) && `capturar a ${objeto(m[1])}`], [/^Defeat a Shield attached to (.+) to prevent all damage to (.+)$/, m => `romper un Escudo de ${m[1]} para que ${m[2]} no reciba daño`], [/^Defeat Shield to prevent (.+) from taking damage$/, m => `romper un Escudo para que ${m[1]} no reciba daño`], [/^(?:Opponent discloses|Disclose) ([A-Z]\w+(?:, [A-Z]\w+)*)$/, m => `mostrar cartas con ${unirY(m[1].split(', '))}`],
  [/^Deal (\d+) (indirect )?damage to (.+)$/, m => objeto(m[3]) && `hacer ${m[1]} de daño${m[2] ? ' indirecto' : ''} a${alA(' ' + objeto(m[3])).replace(/^ el /, 'l ')}`], [/^(?:Choose|Select) (an? .+?|units) to deal (\d+) damage to$/, m => m[1] === 'units' ? `hacer ${m[2]} de daño a las unidades que elijas` : objeto(m[1]) && `hacer ${m[2]} de daño a ${objeto(m[1])}`], [/^Heal (\d+) damage from (.+)$/, m => objeto(m[2]) && `curarle ${m[1]} a ${objeto(m[2])}`],
  [/^Draw (?:a card|(\d+) cards)$/, m => `robar ${m[1] ? `${m[1]} cartas` : 'una carta'}`], [/^Create (an?|\d+) (.+?) tokens?$/, m => TOKEN[m[2]] ? `crear ${ficha(m[1], m[2])}` : `crear ${/^a/.test(m[1]) ? 'un' : m[1]} ${m[2]}`], [/^Give (an?|\d+) (\w+) tokens? to (.+)$/, m => objeto(m[3]) && `darle ${ficha(m[1], m[2])} a ${objeto(m[3])}`],
  [/^Give (.+?) ([+–-]\d+\/[+–-]\d+)(?: and ([A-Z]\w+))?( for this \w+)?$/, m => objeto(m[1]) && `darle ${m[2].replace(/–/g, '-')}${m[3] ? ` y ${m[3]}` : ''} a ${objeto(m[1])}${CUANTO[m[4]] || ''}`], [/^Give (.+?) ([A-Z]\w+(?: \d+)?)( for this \w+)?$/, m => objeto(m[1]) && `darle ${m[2]} a ${objeto(m[1])}${CUANTO[m[3]] || ''}`],
  [/^Exhaust (?:this leader|[A-Z].+?) to (.+)$/, m => { const y = titulo(mayus(m[1])); return y && `agotar a tu líder para ${y}`; }], [/^Exhaust (.+)$/, m => objeto(m[1]) && `agotar a ${objeto(m[1])}`], [/^Ready (.+)$/, m => objeto(m[1]) && `preparar ${objeto(m[1])}`], [/^Defeat (.+)$/, m => objeto(m[1]) && `derrotar a ${objeto(m[1])}`], [/^Return (.+) to (?:its|their) owner's hand$/, m => objeto(m[1]) && `devolver ${objeto(m[1])} a la mano`],
  [/^Attack with (.+?)(?:\. It gets ([+-]\d+\/[+-]\d+) for this attack)?$/, m => objeto(m[1]) && `atacar con ${objeto(m[1])}${m[2] ? `, que tiene ${m[2]} en ese ataque` : ''}`], [/^Discard a card(?: from your (hand|deck))?$/, m => `descartar una carta${m[1] ? ` de tu ${m[1] === 'hand' ? 'mano' : 'mazo'}` : ''}`], [/^Distribute (\d+) (indirect )?(damage|healing) among targets.*$/, m => `repartir ${m[1]} de ${m[3] === 'healing' ? 'curación' : `daño${m[2] ? ' indirecto' : ''}`}`],
  [/^(?:Resource the top card of your deck|Put the top card of your deck into play as a resource)$/, () => 'poner la de arriba de tu mazo como recurso'], [/^Resource a card from your hand$/, () => 'poner una carta de tu mano como recurso'], [/^Look at the top (?:card|(\d+) cards) of your deck$/, m => `mirar ${m[1] ? `las ${m[1]} de arriba` : 'la de arriba'} de tu mazo`], [/^Reveal the top card of your deck$/, () => 'mostrar la de arriba de tu mazo'],
  [/^Take control of (.+)$/, m => objeto(m[1]) && `tomar el control de ${objeto(m[1])}`], [/^Return an? (unit|event|upgrade|card) from your discard pile to your hand$/, m => `recuperar ${COSA[m[1]]} de tu descarte`], [/^Play an? (unit|event|upgrade|card) from your hand(?:\. It costs (\d+) less)?$/, m => `jugar ${COSA[m[1]]} de tu mano${m[2] ? ` por ${m[2]} menos` : ''}`], [/^Use the Force$/, () => 'usar la Fuerza'], [/^Pay (\d+) to (.+)$/, m => { const t = titulo(mayus(m[2])); return t && `pagar ${m[1]} para ${t}`; }], [/^Search the top (\d+) cards of your deck.*$/, m => `buscar entre las ${m[1]} de arriba de tu mazo`], [/^Look at (?:an opponent's|the opponent's|your opponent's) hand$/, () => 'mirar la mano del rival'], [/^The Force is with you$/, () => 'ganar la Fuerza'], [/^Each player may (.+)$/, m => { const t = titulo(mayus(m[1])); return t && `cada jugador puede ${t}`; }],
  [/^Disclose ([A-Z][\w, ]+?) to (.+?)$/, m => `mostrar cartas con ${unirY(m[1].split(', '))} para ${titulo(mayus(m[2])) || `«${m[2]}»`}`]
];
/* las que se repiten mucho y no entran en ninguna forma */
const DICHO = {
  'Attack with a unit. It gains Restore 2 for this attack': 'atacar con una unidad, que gana Restore 2 en ese ataque', 'Choose an Aspect, then discard the top card from a deck': 'nombrar un aspecto y descartar la carta de arriba de un mazo', 'Defeat a friendly Credit token to create 3 Credit tokens': 'gastar un crédito para crear tres', 'Create a TIE Fighter Token': 'crear un TIE Fighter', 'Create 2 TIE Fighter Tokens': 'crear dos TIE Fighter',
  'Deal 1 damage to a unit and 1 damage to a different unit': 'hacer 1 de daño a una unidad y 1 a otra', 'If you attacked with a Fighter unit this phase, deal 1 damage to a unit': 'hacer 1 de daño a una unidad, si en esta fase atacaste con un Fighter', 'Give an experience token to a unit, an opponent creates a Credit token': 'darle una Experiencia a una unidad, y el rival crea un crédito', 'An opponent creates a Credit token': 'que el rival cree un crédito',
  'Play a card from your hand using Piloting. It costs 1 resource less': 'jugar una carta de tu mano como piloto por 1 menos', "Attack with a unit, even if it's exhausted. It can't attack bases for this attack": 'atacar a otra unidad con una tuya, aunque esté agotada', "Choose an enemy unit. Its controller may deal 2 damage to it. If they don't, draw a card": 'elegir una unidad rival: recibe 2 de daño, o robás una carta', 'Look at the top card of your deck. You may discard it': 'mirar la de arriba de tu mazo y descartarla si querés',
  'Use the When Defeated ability again': 'usar otra vez esa habilidad de «When Defeated»', 'Give a Shield Token to this unit': 'darle un Escudo a esta unidad', 'Deal 2 damage to the defender or a base': 'hacer 2 de daño a quien defiende o a una base', 'Heal 2 damage from that unit or from your base': 'curarle 2 a esa unidad o a tu base', 'Defeat all shields': 'romper todos los Escudos', 'Defeat a Credit token': 'gastar un crédito',
  'Each other friendly Jedi unit gains Restore 1 for this phase': 'que tus otros Jedi ganen Restore 1 hasta el fin de la fase', 'Pay 2 resources to move this unit to the ground arena and give 2 Experience tokens to it': 'pagar 2 para pasarla a tierra con dos Experiencias', "Exhaust an enemy unit. If you do, look at its controller's hand and discard a card from it that shares an aspect with that unit": 'agotar a una unidad rival y descartarle de la mano una carta que comparta un aspecto con ella',
  'The defending unit can deal damage first for this attack': 'que quien defiende pueda pegar primero en este ataque', 'Deal 2 damage to a unit. Then, deal 2 damage to a base or another unit in the same arena': 'hacer 2 de daño a una unidad, y después 2 a una base o a otra unidad de la misma arena', 'Deal 2 damage to a base or a ground unit': 'hacer 2 de daño a una base o a una unidad de tierra', 'Deal 2 damage to a base or a space unit': 'hacer 2 de daño a una base o a una unidad del espacio',
  'If there a Villainy card in your discard pile, you may give a unit -3/-3 for this phase': 'darle -3/-3 a una unidad hasta el fin de la fase, si hay una carta Villainy en tu descarte', 'If there a Heroism card in your discard pile, you may give a unit -3/-3 for this phase': 'darle -3/-3 a una unidad hasta el fin de la fase, si hay una carta Heroism en tu descarte', 'Choose a non-Leader unit': 'elegir una unidad que no sea líder', 'Defeat any number of upgrades on a unit': 'sacarle a una unidad todas las mejoras que quieras',
  'An enemy unit loses all abilities for this phase. If it costs 3 or less, defeat it': 'dejar a una unidad rival sin habilidades hasta el fin de la fase, y derrotarla si cuesta 3 o menos', 'A friendly unit captures an enemy non-leader unit': 'que una unidad tuya capture a una rival que no sea líder', 'Deal 3 damage to a unit. If you have the initiative, you may deal 2 damage to another unit in the same arena': 'hacer 3 de daño a una unidad y, si tenés la iniciativa, 2 a otra de la misma arena',
  'Deal 1 damage to another ground unit. If you control that unit, the next unit you play this phase costs 1 resource less': 'hacer 1 de daño a otra unidad de tierra. Si es tuya, la próxima unidad que juegues cuesta 1 menos', 'Saboteur: defeat all shields': 'romper los Escudos, por Saboteur'
};
const titulo = t => { const s = String(t || '').replace(/\n\(because[\s\S]*$/, '').trim().replace(/\.$/, ''); if (DICHO[s]) return DICHO[s]; for (const [r, f] of TITULO) { const m = s.match(r); if (m) { const y = f(m); if (y) return y; } } const p = s.match(/^(.+?)(\. If you do, |, then | and )(.+)$/); if (!p) return ''; const a = titulo(p[1]), b = titulo(mayus(p[3])); return a && b ? `${a}${p[2][0] === '.' ? ' para ' : ' y '}${b}` : ''; };
const pide = unaVez(t => { const s = String(t || ''); for (const [r, x] of PIDE) if (r.test(s)) return s.replace(new RegExp(r.source + '.*$', 's'), x); const y = titulo(s); return y ? `${mayus(y)}.` : s ? `«${s.trim()}»` : ''; });
const ZONA = { hand: 'en tu mano', groundArena: 'en tierra', spaceArena: 'en el espacio', resource: 'en tus recursos', discard: 'en el descarte', deck: 'en el mazo', base: '', capture: 'capturada' };

/* ---------- lo que cuenta el motor, en castellano ---------- */
const FICHA = { 'battle-droid': 'Battle Droid', 'clone-trooper': 'Clone Trooper', 'tie-fighter': 'TIE Fighter', xwing: 'X-Wing', spy: 'Spy', mandalorian: 'Mandalorian', beast: 'Beast', experience: 'Experiencia', shield: 'Escudo', advantage: 'Ventaja', weakness: 'Debilidad', 'the-force': 'la Fuerza', credit: 'Crédito' };
const TOKEN = { Shield: ['un Escudo', 'Escudos'], Experience: ['una Experiencia', 'Experiencias'], Advantage: ['una Ventaja', 'Ventajas'], Weakness: ['una Debilidad', 'Debilidades'], Credit: ['un Crédito', 'Créditos'] }, ficha = (n, t) => { const x = TOKEN[t]; return /^an?$|^1$/.test(n) ? (x ? x[0] : `un ${t}`) : `${n} ${x ? x[1] : t}`; };
const HASTA = { ' for this phase': ' hasta el fin de la fase', ' for this attack': ' en este ataque', ' for this round': ' en esta mano', ' while in play': '' };
const DE_DONDE = { hand: 'la mano', deck: 'el mazo', 'discard pile': 'el descarte', 'resource row': 'los recursos' };
/* cada efecto: cómo lo escribe el motor y cómo se lee acá. {n} son objetivos, ya traducidos */
const EFECTOS = [
  [/^deal (.+ damage to .+)$/, (m, T) => { const l = [...m[1].matchAll(/(\d+) (unpreventable |indirect )?damage to (.+?)(?=(?:,? and |, )\d+ (?:unpreventable |indirect )?damage to |$)/g)].map(x => `${x[1]} de daño${x[2] ? (x[2][0] === 'i' ? ' indirecto' : ' que no se puede prevenir') : ''} a ${T(x[3])}`); return l.length && `hace ${unirY(l)}`; }],
  [/^distribute (up to )?(\d+) (indirect )?(damage|(\w+) tokens?) among (.+)$/, m => `reparte ${m[1] ? 'hasta ' : ''}${m[5] ? ficha(m[2], m[5]) : `${m[2]} de daño${m[3] ? ' indirecto' : ''}`}`],
  [/^distribute (up to )?(\d+) (indirect )?damage to .+$/, m => `reparte ${m[1] ? 'hasta ' : ''}${m[2]} de daño`],
  [/^heal (\d+) damage from (.+)$/, (m, T) => `le cura ${m[1]} a ${T(m[2])}`],
  [/^give (?=(?:an?|\d+) \w+ tokens?)(.+)$/, (m, T) => { const l = [...m[1].matchAll(/(an?|\d+) (\w+) tokens? to (.+?)(?=(?:,? and |, )\d+ \w+ tokens? to |$)/g)].map(x => `${ficha(x[1], x[2])} a ${T(x[3])}`); return l.length && `le da ${unirY(l)}`; }],
  [/^give ([+-]\d+\/[+-]\d+) to (.+?)( for this \w+| while in play)?$/, (m, T) => `le da ${m[1]} a ${T(m[2])}${HASTA[m[3]] || ''}`],
  [/^give “.+” to (.+?)( for this \w+)?$/s, (m, T) => `le da una habilidad a ${T(m[1])}${HASTA[m[2]] || ''}`],
  [/^give ((?:[A-Z][a-z]+(?: \d+)?(?:, | and )?)+) to (.+?)( for this \w+| while in play)?$/, (m, T) => `le da ${m[1].replace(' and ', ' y ')} a ${T(m[2])}${HASTA[m[3]] || ''}`],
  [/^give .+'s abilities to (.+?)( for this \w+)?$/, (m, T) => `le presta sus habilidades a ${T(m[1])}${HASTA[m[2]] || ''}`],
  [/^remove all abilities from (.+?)( for this \w+)?$/, (m, T) => `le saca las habilidades a ${T(m[1])}${HASTA[m[2]] || ''}`],
  [/^defeat (.+)$/, (m, T) => `derrota a ${T(m[1])}`], [/^exhaust (.+)$/, (m, T) => `agota a ${T(m[1])}`], [/^ready (.+)$/, (m, T) => `prepara a ${T(m[1])}`],
  [/^capture (.+) with (.+)$/, (m, T) => `captura a ${T(m[1])} con ${T(m[2])}`], [/^take control of (.+)$/, (m, T) => `toma el control de ${T(m[1])}`],
  [/^return (.+) to (their|.+'s) hand$/, (m, T) => `devuelve ${T(m[1])} a ${m[2] === 'their' ? 'su mano' : `la mano de ${T(m[2].slice(0, -2))}`}`],
  [/^discard (.+?) from (their|.+'s) (hand|deck)$/, (m, T) => `descarta ${m[1] === 'a card' ? 'una carta' : T(m[1])} de ${m[2] === 'their' ? `su ${m[3] === 'hand' ? 'mano' : 'mazo'}` : `${DE_DONDE[m[3]].replace('el ', 'l ').replace(/^l /, 'l ')} de ${T(m[2].slice(0, -2))}`}`.replace('de l ', 'del ')],
  [/^discard (?:a card|(\d+) cards)$/, m => m[1] ? `descarta ${m[1]} cartas` : 'descarta una carta'], [/^discard (.+)$/, (m, T) => `descarta ${T(m[1])}`],
  [/^draw (?:a card|(\d+) cards)$/, m => m[1] ? `roba ${m[1]} cartas` : 'roba una carta'], [/^reveal and draw (.+)$/, (m, T) => `muestra ${T(m[1])} y la roba`], [/^reveal (.+)$/, (m, T) => `muestra ${T(m[1])}`],
  [/^search the top (\d+) cards of their deck$/, m => `busca entre las ${m[1]} de arriba de su mazo`], [/^search their deck$/, () => 'busca en su mazo'], [/^look at the top (?:card|(\d+) cards) of their deck$/, m => `mira ${m[1] ? `las ${m[1]} de arriba` : 'la de arriba'} de su mazo`], [/^look at the opponent's hand(?: and sees (.+))?$/, (m, T) => `mira la mano del rival${m[1] ? `: ${T(m[1])}` : ''}`],
  [/^move (?:a card|(\d+) cards) to the (top|bottom) of their deck$/, m => `deja ${m[1] && m[1] !== '1' ? `${m[1]} cartas` : 'una carta'} ${m[2] === 'top' ? 'arriba' : 'abajo'} de su mazo`], [/^move (.+) to the (top|bottom) of (their|.+'s) deck$/, (m, T) => `deja ${T(m[1])} ${m[2] === 'top' ? 'arriba' : 'abajo'} ${m[3] === 'their' ? 'de su mazo' : `del mazo de ${T(m[3].slice(0, -2))}`}`],
  [/^move (?:a card|(.+)) to their resources$/, (m, T) => `pone ${m[1] ? T(m[1]) : 'una carta'} como recurso`], [/^move (.+) from the (space|ground) arena to the (space|ground) arena$/, (m, T) => `pasa a ${T(m[1])} ${m[3] === 'ground' ? 'a tierra' : 'al espacio'}`], [/^shuffle their deck$/, () => ''],
  [/^create (an?|\d+) (.+?) tokens?$/, m => `crea ${TOKEN[m[2]] ? ficha(m[1], m[2]) : `${/^a/.test(m[1]) ? 'un' : m[1]} ${m[2]}`}`],
  [/^deploy (.+?)(?: as a pilot upgrade on (.+))?$/, (m, T) => `despliega a ${T(m[1])}${m[2] ? ` como piloto de ${T(m[2])}` : ''}`], [/^gain the Force$/, () => 'gana la Fuerza'], [/^use the Force$/, () => 'usa la Fuerza'],
  [/^play (.+) from (their|.+'s) (hand|deck|discard pile|resource row)(?: using \w+)?$/, (m, T) => `juega ${T(m[1])} desde ${m[2] === 'their' ? { hand: 'su mano', deck: 'su mazo', 'discard pile': 'su descarte', 'resource row': 'sus recursos' }[m[3]] : `${DE_DONDE[m[3]]} del rival`}`], [/^initiate an attack with (.+)$/, (m, T) => `ataca con ${T(m[1])}`],
  [/^attach (.+) to (.+)$/, (m, T) => `le pone ${T(m[1])} a ${T(m[2])}`], [/^prevent all damage to (.+)$/, (m, T) => `evita todo el daño a ${T(m[1])}`], [/^cancel the effects of (.+)$/, (m, T) => `anula ${T(m[1])}`], [/^pay (\d+) resources?$/, m => `paga ${cant(+m[1], 'recurso', 'recursos')}`],
  [/^choose (Vigilance|Command|Aggression|Cunning|Villainy|Heroism)$/, m => `elige ${m[1]}`], [/^make (\S+) (discard|draw) (?:a card|(\d+) cards)$/, (m, T) => { const n = m[3] ? `${m[3]} cartas` : 'una carta', d = m[2] === 'discard'; return m[1] === 'themself' ? `${d ? 'descarta' : 'roba'} ${n}` : `hace que ${T(m[1])} ${d ? 'descarte' : 'robe'} ${n}`; }], [/^make (\S+) create (an?|\d+) (.+?) tokens?$/, (m, T) => `le da a ${T(m[1])} ${ficha(m[2], m[3])}`],
  [/^discount the next unit/, () => 'abarata su próxima unidad'], [/^use (.+)'s When Defeated ability$/, (m, T) => `usa lo que hace ${T(m[1])} al morir`]
];
const J = ['\u27ea', '\u27eb'], C = ['\u27e8', '\u27e9'];
/* aplana un mensaje del motor. Los jugadores y las cartas quedan marcados, para no confundir un nombre con una palabra */
function plano(x, cartas) {
  if (x == null) return ''; if (Array.isArray(x)) return x.map(y => plano(y, cartas)).join(''); if (typeof x !== 'object') return String(x); if (x.message) return plano(x.message, cartas); if (x.alert) return plano(x.alert.message, cartas);
  if (/^player/.test(x.type || '')) return J[0] + (x.id || x.name) + J[1]; if (x.name != null) return C[0] + (cartas.push(x) - 1) + C[1]; return '';
}
/* devuelve { q: de quién es, t: la frase, c: las cartas que nombra, tipo } o null si no hay nada que contar */
export function traducir(msg, nombres, tapadas) {
  const P = `${J[0]}(\\w)${J[1]}`, K = `${C[0]}(\\d+)${C[1]}`, cartas = [], s = plano(msg.message ?? msg, cartas).trim(), nom = i => { const c = cartas[+i]; return tapadas?.has(c.uuid) ? 'una carta' : FICHA[c.internalName] || FICHA[String(c.name).toLowerCase()] || c.name; };
  const T = x => { x = x.trim(); if (x === 'their base') return 'su propia base'; const una = y => y.trim().replace(new RegExp(`^(?:${J[0]}(\\w)${J[1]}'s )?base$`), (_, l) => l ? `la base de ${nombres[l]}` : 'la base').replace(/^their base$/, 'su propia base').replace(/^an? (friendly |enemy )?units?$/, (_, a) => `una unidad${a ? (a[0] === 'f' ? ' propia' : ' rival') : ''}`).replace(new RegExp(`${J[0]}(\\w)${J[1]}'s ${C[0]}`, 'g'), C[0]).replace(new RegExp(`${C[0]}(\\d+)${C[1]}`, 'g'), (_, i) => nom(i)).replace(new RegExp(`${J[0]}(\\w)${J[1]}`, 'g'), (_, l) => nombres[l]); return unirY(x.split(/,? and |, /).map(una)); };
  const efectos = t => { if (!t) return []; const l = [], piezas = t.split(/(?:, then|,? and then|, and|,? and) to (?=[a-z])/); for (const p of piezas) { const y = p.replace(/^to /, '').trim(); for (const [r, f] of EFECTOS) { const m = y.match(r); if (m) { const z = f(m, T); if (z && !/[\u27ea\u27eb\u27e8\u27e9]/.test(z)) l.push(z); break; } } } return l; };
  const es = (r, f) => { const m = s.match(new RegExp(r, 's')); return m ? f(m) : null; }, d = (q, t, c = [], tipo = '') => ({ q, t, c: c.filter(i => i != null).map(i => cartas[+i]), tipo });
  if (new RegExp(`^${P} uses ${K} to exhaust ${K}$`).test(s) && cartas[0].uuid === cartas[1].uuid || /^Round: \d+/.test(s) || /is shuffling|cards in their starting hand|attempted to use|has won the game|does not resolve/.test(s)) return null;
  return es(`^${P} passes$`, m => d(m[1], 'pasa', [], 'pasa')) || es(`^${P} claims initiative and passes$`, m => d(m[1], 'toma la iniciativa', [], 'iniciativa'))
    || es(`^${P} has resourced (\\d+) cards? from hand$`, m => d(m[1], m[2] === '1' ? 'pone un recurso' : `pone ${m[2]} recursos`, [], 'recurso')) || es(`^${P} has not resourced any cards$`, m => d(m[1], 'no pone recursos', [], 'recurso'))
    || es(`^${P} will (keep their hand|mulligan)$`, m => d(m[1], m[2] === 'mulligan' ? 'cambia la mano' : 'se queda con su mano', [], 'mano'))
    || es(`^${P} attacks (?:(?:${P}'s )?${K}|${P}'s base) with ${K}(?: and uses .+? to (.+))?$`, m => d(m[1], `ataca ${m[3] ? `a ${nom(m[3])}` : 'la base'} con ${nom(m[5])}${m[6] && efectos(m[6]).length ? `, y ${unirY(efectos(m[6]))}` : ''}`, [m[5], m[3]], 'ataca'))
    || es(`^${P} plays ${K}( with Piloting)?(?:, attaching it to (?:${P}'s )?${K})?(?: from (their|.+?'s) (hand|deck|discard pile|resource row))?(?: using (\\w+))?(?: with Piloting, attaching it to ${K})?(?: to (.+))?$`, m => { const en = m[5] ?? m[9], e = efectos(m[10]); return d(m[1], `juega ${nom(m[2])}${en ? ` ${m[3] ? 'como piloto de' : 'sobre'} ${nom(en)}` : ''}${m[7] ? ` desde ${{ hand: 'la mano', deck: 'el mazo', 'discard pile': 'el descarte', 'resource row': 'los recursos' }[m[7]]}` : ''}${e.length ? `: ${unirY(e)}` : ''}`, [m[2], en], 'juega'); })
    || es(`^${P} uses ${K}(?:'s gained ability from ${K}|'s effect)?((?:,? (?:and )?(?:exhausting ${K}|using the Force|defeating [^,]+?|[a-z]+ing [^,]+?))*)(?: to (.+?))?(?: \\((\\d+) uses? left\\))?$`, m => { const e = efectos(m[6]), c = cartas[+m[2]], des = e.length === 1 && /^despliega/.test(e[0]); if (c.name === 'Shield' && /instead of/.test(s)) return es(`instead of (?:${P}'s )?${K} taking`, x => d('', `el Escudo de ${nom(x[2])} frena el daño`, [x[2]], 'efecto')); return { ...d(m[1], des ? e[0] : `usa ${nom(m[2])}`, [m[2]], des ? 'despliega' : 'usa'), ...(des ? {} : { ef: [...(/using the Force/.test(m[4] || '') ? ['gasta la Fuerza'] : []), ...e] }) }; })
    || es(`^(?:${P}'s )?${K} is defeated by `, m => d('', `muere ${nom(m[2])}${m[1] ? `, de ${nombres[m[1]]}` : ''}`, [m[2]], 'muere')) || es(`^${P} defeats 1 copy of ${K} due to the uniqueness rule$`, m => d(m[1], `ya tenía otro ${nom(m[2])}: se queda con uno solo`, [m[2]], 'muere'))
    || es(`^${P} defeats (\\d+) Credit tokens? to pay (\\d+) resources? less for ${K}$`, m => d(m[1], `gasta ${cant(+m[2], 'Crédito', 'Créditos')} para pagar menos por ${nom(m[4])}`, [m[4]], 'efecto')) || es(`^${P} names (.+) using ${K}$`, m => d(m[1], `con ${nom(m[3])}, nombra «${m[2]}»`, [m[3]], 'efecto'))
    || es(`^${P} discards (.+) from their hand due to ${K}$`, m => d(m[1], `descarta ${T(m[2])} por ${nom(m[3])}`, [m[3]], 'efecto')) || es(`^${P} attempts to draw (\\d+) cards? from their empty deck and takes (\\d+) damage instead$`, m => d(m[1], `se quedó sin mazo: recibe ${m[3]} de daño por no poder robar`, [], 'efecto'))
    || es(`^${P} reveals (.+) to play using Plot$`, m => d(m[1], `muestra ${T(m[2])} para jugarla con Plot`, [], 'efecto'));
}

/* junta lo que hizo una misma carta en un solo renglón, y saca lo que se cuenta dos veces: primero el reparto y después a quién le tocó */
const frase = x => x.ef?.length ? `${x.t}: ${unirY(x.ef)}` : x.t;
function juntar(l) {
  const r = []; for (const x of l) { const u = r.at(-1); if (u?.tipo === 'usa' && x.tipo === 'usa' && u.q === x.q && u.c[0]?.uuid === x.c[0]?.uuid) u.ef = [...u.ef, ...x.ef.filter(e => !u.ef.includes(e))]; else r.push(x.ef ? { ...x, ef: [...x.ef] } : x); }
  for (const x of r) if (x.ef?.length > 1) x.ef = x.ef.filter((e, i) => { const sig = x.ef.slice(i + 1).join(' '); return !(/^reparte/.test(e) && /de daño|Ventaja|Experiencia/.test(sig) || /de daño indirecto a (?!la base|su propia)/.test(e) && x.nombres?.some(n => e.endsWith(` a ${n}`)) && /daño indirecto/.test(sig)); });
  return r;
}

/* ---------- una partida ---------- */
const COMO = 'Va así: "Gungi=2" "base=1".', reloj = { setTimeout: () => ({ cancel() {} }), setInterval: () => ({ cancel() {} }), now: () => Date.now(), currentDate: () => new Date() };
export class Partida {
  constructor(motor, { semilla, a, b }) {
    const { M, G } = motor; Object.assign(this, { motor, semilla: String(semilla), mazos: { a, b }, nombres: { a: a.n, b: b.n }, dec: [], roto: null }); const yo = this;
    this.g = new M.Game({ name: 'dojo', id: 'dojo', owner: 'a', saveGameId: 'dojo', players: LADOS.map(x => M.Settings.getUserWithDefaultsSet({ id: x, username: x })), cardDataGetter: G, pushUpdate: () => true, scheduler: reloj, useActionTimer: false, undoMode: M.UndoMode.Free }, { router: { gameWon() {}, handleGameEnd() {}, handleUndoGameEnd() {}, handleError(g, e) { yo.roto = e; throw e; } } });
    this.g.setRandomSeed(this.semilla); this.codigos = new Map(); for (const l of LADOS) for (const c of [this.mazos[l].l, this.mazos[l].b, ...renglones(this.mazos[l].m).concat(renglones(this.mazos[l].s)).map(x => x[1])]) this.codigos.set(motor.idDe(c), c);
    for (const l of LADOS) this.g.selectDeck(l, new M.Deck(paraMotor(this.mazos[l]), G));
  }
  /* rehace una partida guardada: la semilla y las decisiones alcanzan para llegar siempre al mismo lugar */
  static async abrir(motor, datos, dec = [], mira) { const p = new Partida(motor, datos); await p.g.initialiseAsync(); mira?.(p, null); if (!dec.length) p.solas(mira); for (const x of dec) { mira?.(p, x); p.aplicar(x[0], x[1]); p.dec.push(x); } return p; }
  get mano() { return this.g.roundNumber || 0; } get termino() { return this.g.isEnded; } get gana() { const l = this.g.winnerNames; return l.length === 1 ? l[0] : ''; }
  jugador(l) { return this.g.getPlayerById(l); }
  /* cómo se llama una carta para la app: su código en la lista, o el de la ficha */
  cod(c) { return this.codigos.get(c.id) || codigo(c) || `ficha:${c.internalName || (this.motor.G.cardMap.get(c.id) || {}).internalName}`; }
  dato(c) { return this.motor.por.get(this.motor.G.cardMap.get(c.id)?.internalName) || {}; }

  /* ---- preguntas ---- */
  pregunta(l) {
    if (this.termino) return null; const p = this.jugador(l), q = p.currentPrompt(), est = p.promptState, sel = est.selectableCards || [], ya = est.selectedCards || [], botones = (q.buttons || []).filter(b => !b.disabled), muestra = q.displayCards || [];
    if (/^Waiting for opponent/i.test(q.menuTitle || '') || !(botones.length || sel.length || muestra.some(x => x.selectionState === 'selectable') || q.dropdownListOptions?.length || q.selectNumber || q.distributeAmongTargets)) return null;
    const varias = /multiple|upTo|unlimited|totalCost|exactly/i.test(q.selectCardMode || '') || q.promptType === 'resource', tipo = q.distributeAmongTargets ? 'reparto' : q.dropdownListOptions?.length ? 'nombre' : q.selectNumber ? 'numero' : q.promptType === 'actionWindow' ? 'accion' : q.promptType === 'resource' ? 'recurso' : /mulligan/i.test(q.promptTitle || '') ? 'mulligan' : q.promptType || (sel.length ? 'cartas' : 'botones'), ops = [];
    /* las copias iguales van en un solo renglón */
    const grupos = new Map(); for (const c of sel) if (!ya.includes(c)) { const s = this.resumen(c, l), k = tipo === 'reparto' ? c.uuid : [s.nombre, s.sub, s.donde, s.det, s.dueno].join('|'); if (!grupos.has(k)) grupos.set(k, { ...s, uu: [] }); grupos.get(k).uu.push(c.uuid); }
    for (const x of grupos.values()) ops.push({ k: ['c', x.uu[0]], uu: x.uu, t: tipo === 'accion' ? this.accionDe(x) : `${x.nombre}${x.uu.length > 1 ? ` (${x.uu.length} copias)` : ''}${x.det ? `, ${x.det}` : ''}${x.donde ? `, ${x.donde}` : ''}${x.dueno === 'rival' && x.tipo !== 'base' ? ', del rival' : ''}`, al: x.al });
    for (const x of muestra.filter(x => x.selectionState === 'selectable')) { const n = this.nombreInterno(x.internalName), c = this.codInterno(x.internalName); if (q.perCardButtons?.length) for (const y of q.perCardButtons) ops.push({ c, k: ['x', y.arg, x.cardUuid], t: `${n}: ${boton(y.text).toLowerCase()}`, al: [`${n} ${boton(y.text)}`, `${n} ${y.text}`] }); else ops.push({ c, k: ['m', x.cardUuid], t: n, al: [n] }); }
    if (tipo !== 'reparto') botones.forEach((b, i) => { const de = tipo === 'triggerWindow' && b.sourceCard?.name; ops.push({ k: ['b', i, b.text], t: de ? `${de}: ${minus(boton(b.text))}` : boton(b.text), al: [boton(b.text), b.text], atras: ATRAS.test(b.text), fin: FIN.test(b.text) }); if (b.passArg) ops.push({ k: ['p', i, b.passText], t: boton(b.passText), al: [boton(b.passText), b.passText], fin: true }); });
    if (q.selectNumber && tipo === 'numero') for (let n = q.selectNumber.min; n <= q.selectNumber.max; n++) ops.push({ k: ['n', n], t: String(n), al: [String(n)] });
    const carta = q.promptTitle && !/^(Action Window|Resource Step|Mulligan Step|Framework effect|choose initiative|Choose Triggered|Unique rule)/i.test(q.promptTitle) ? q.promptTitle : '';
    const rotulo = tipo === 'optionalTrigger' && botones.find(b => b.label)?.label, dice = rotulo ? `podés ${titulo(rotulo) || `usar «${rotulo}»`}.` : pide(tipo === 'nombre' && q.dropdownListOptions.length > 400 ? 'Name a card' : q.menuTitle); if (tipo === 'reparto') for (const o of ops) o.hasta = q.distributeAmongTargets.isIndirectDamage ? this.aguanta(o.k[1], q.distributeAmongTargets.amount) : q.distributeAmongTargets.amount;
    return { tipo, de: carta, varias: varias && tipo !== 'accion', texto: carta && !(q.menuTitle || '').includes(carta) ? `${carta}: ${minus(dice)}` : dice, ops, elegidas: ya.map(c => c.title), ya: ya.map(c => c.uuid), reparto: q.distributeAmongTargets || null, lista: q.dropdownListOptions?.length ? q.dropdownListOptions : null, ve: muestra.filter(x => x.selectionState !== 'selectable').map(x => ({ n: this.nombreInterno(x.internalName), c: this.codInterno(x.internalName), si: x.selectionState === 'selected' })) };
  }
  codInterno(n) { const d = this.motor.por.get(n); return d ? this.cod({ id: d.id, setId: d.setId, internalName: n }) : ''; }
  nombreInterno(n) { return FICHA[n] || this.motor.por.get(n)?.title || n; }
  resumen(c, l) {
    const mio = (c.controller?.id || c.owner?.id) === l, tipo = c.isBase?.() ? 'base' : c.isLeader?.() ? 'lider' : 'carta', z = c.zoneName, d = this.dato(c), unidad = c.isUnit?.() && /Arena/.test(z || '');
    return { nombre: tipo === 'base' ? (mio ? 'Tu base' : 'La base del rival') : c.title, sub: c.subtitle || '', tipo, zona: z, dueno: mio ? 'vos' : 'rival', costo: d.cost, det: unidad ? `${c.getPower()}/${c.getHp()}${c.damage ? ` con ${c.damage} de daño` : ''}${c.exhausted ? ', agotada' : ''}` : tipo === 'base' ? `le quedan ${c.remainingHp}` : '', donde: tipo === 'base' || unidad && !mio ? '' : (ZONA[z] || '').replace(/^en tu/, mio ? 'en tu' : 'en su'), al: tipo === 'base' ? (mio ? ['tu base', 'mi base', 'base propia'] : ['base', 'la base', 'base rival', 'base del rival', 'la base del rival']) : [c.title, `${c.title} ${c.subtitle || ''}`, ...(mio ? [`mi ${c.title}`, ...(tipo === 'lider' ? ['lider', 'mi lider'] : [])] : [`${c.title} rival`, `${c.title} del rival`])] };
  }
  accionDe(x) {
    if (x.tipo === 'base') return 'Tu base: usar su habilidad'; const n = x.uu.length > 1 ? ` (tenés ${x.uu.length})` : '';
    if (x.zona === 'hand') return `Jugar ${x.nombre}${n}${x.costo != null ? `, cuesta ${x.costo}` : ''}`; if (/Arena/.test(x.zona || '')) return `${x.nombre}${n}, ${x.det}: atacar o usar su habilidad`; if (x.tipo === 'lider') return `Tu líder, ${x.nombre}: su habilidad o desplegarlo`; if (x.zona === 'resource') return `Jugar ${x.nombre}${n} desde tus recursos`; return `${x.nombre}${n}, ${x.donde}`;
  }
  /* lo que no tiene elección se resuelve solo, para no gastar una consulta */
  obligada(l) {
    const q = this.pregunta(l); if (!q || ['accion', 'recurso', 'mulligan', 'initiative', 'reparto', 'nombre'].includes(q.tipo)) return null; const todas = q.ops.find(o => /^Resolve all/.test(o.k[2] || '')); if (todas) return todas.k;
    const sin = q.ops.filter(o => !o.atras && !o.fin); if (q.ops.length === 1) return q.ops[0].k; if (q.tipo === 'triggerWindow' && new Set(q.ops.map(o => o.t)).size === 1) return q.ops[0].k; if (/^Elegí a quién atacar|a quién atacar\.$/.test(q.texto) && sin.length === 1 && sin[0].uu?.length === 1) return sin[0].k; return null;
  }
  solas(mira) { for (let i = 0; i < 400 && !this.termino; i++) { const l = LADOS.find(x => this.obligada(x)); if (!l) return; const x = [l, this.obligada(l), '', 1]; mira?.(this, x); this.aplicar(l, x[1]); this.dec.push(x); } }
  toca() { return LADOS.filter(l => this.pregunta(l)); }

  /* ---- respuestas ---- */
  aplicar(l, k) {
    const g = this.g, q = this.jugador(l).currentPrompt(), b = ['b', 'p'].includes(k[0]) ? (q.buttons || []).filter(x => !x.disabled)[k[1]] : null; if (b === undefined) throw new Error('La partida no se pudo repetir igual.');
    if (k[0] === 'b') g.menuButton(l, b.arg, b.uuid || q.promptUuid, b.method); else if (k[0] === 'p') g.menuButton(l, b.passArg, b.uuid || q.promptUuid, b.method); else if (k[0] === 'c') g.cardClicked(l, k[1]); else if (k[0] === 'x') g.perCardMenuButton(l, k[1], k[2], q.promptUuid); else if (k[0] === 'r') g.statefulPromptResults(l, { type: q.distributeAmongTargets.type, valueDistribution: k[1].map(([uuid, amount]) => ({ uuid, amount })) }, q.promptUuid); else g.menuButton(l, String(k[1]), q.promptUuid);
    g.continue();
  }
  buscar(q, r) {
    const t = llano(r), n = /^\d+$/.test(t) ? +t : 0; if (q.tipo === 'numero') { const o = q.ops.find(o => o.k[0] === 'n' && String(o.k[1]) === t); if (o) return o; }
    if (n) { if (q.ops[n - 1]) return q.ops[n - 1]; throw new Duda(`No hay una opción ${n}.`); } if (!t) throw new Duda('Falta decir qué elegís.');
    if (q.lista) { const x = q.lista.find(y => llano(y) === t) || (l => l.length === 1 ? l[0] : null)(q.lista.filter(y => llano(y).includes(t))); if (x) return { k: ['t', x], t: x }; throw new Duda(`«${r}» no está entre los nombres posibles. Va en inglés, como en la carta.`); }
    /* «atacar Gungi» y «jugar Gungi» también valen */
    const limpio = t.replace(/^(jugar|juego|atacar con|atacar a|atacar|ataco con|ataco a|usar|uso|desplegar a|desplegar) /, ''), de = f => q.ops.filter(o => (o.al || []).some(a => f(llano(a), t) || f(llano(a), limpio)));
    if (/^(listo|nada|ninguna|ninguno|no)$/.test(t)) { const o = q.ops.find(o => o.fin); if (o) return o; } if (/^(volver|atras|cancelar)/.test(t)) { const o = q.ops.find(o => o.atras); if (o) return o; }
    for (const f of [(a, x) => a === x, (a, x) => a.startsWith(x), (a, x) => a.includes(x), (a, x) => x.length > 5 && x.includes(a) && a.length > 3]) { const l = de(f); if (l.length === 1) return l[0]; if (l.length > 1) throw new Duda(`«${r}» puede ser ${unirY(l.slice(0, 5).map(o => `${q.ops.indexOf(o) + 1} (${o.t})`)).replace(/ y (?=[^y]*$)/, ' o ')}. Decilo con el número.`); }
    throw new Duda(`«${r}» no está entre las opciones.`);
  }
  /* respuestas seguidas: cada una contesta la pregunta que abre la anterior. Devuelve cuántas se usaron y, si algo no cerró, por qué */
  elegir(l, resp, por = '') {
    const antes = this.dec.length; let hechas = 0, error = '', roto = false; const pone = (k, p = '') => { try { this.aplicar(l, k); } catch (e) { roto = true; throw e instanceof Duda ? e : new Duda(`El motor no pudo con esa jugada (${String(e.message).split('\n')[0].slice(0, 140)}). Elegí otra.`); } this.dec.push(p ? [l, k, p] : [l, k]); };
    try {
      for (let i = 0; i < resp.length; i++) {
        const q = this.pregunta(l); if (!q) throw new Duda(hechas ? 'Con eso ya terminó tu jugada: lo que seguía no hizo falta.' : 'Ahora no te toca elegir.');
        if (q.tipo === 'reparto') { const [x, usa] = this.repartir(q, resp.slice(i)); pone(x, hechas ? '' : por); i += usa - 1; hechas += usa; this.solas(); continue; }
        const o = this.buscar(q, resp[i]); pone(o.k, hechas ? '' : por); hechas++; const s = this.pregunta(l); if (!(s && s.varias && s.texto === q.texto)) this.solas(); else if (q.tipo === 'recurso' && !o.fin) { const fin = s.ops.find(x => x.fin && x.k[2] === 'Confirm Resources'), tope = +(q.texto.match(/^Elegí (\d+)/)?.[1] || 1); if (fin && s.elegidas.length >= tope) { pone(fin.k); this.solas(); } }
      }
      /* en las de elegir varias, lo que se nombró es todo */
      const q = this.pregunta(l); if (hechas && q?.varias && q.elegidas.length) { const fin = q.ops.find(o => o.fin); if (fin) { pone(fin.k); this.solas(); } }
    } catch (e) { if (!(e instanceof Duda)) throw e; error = e.message; }
    return { hechas, error, roto, nuevas: this.dec.slice(antes) };
  }
  /* el daño indirecto no puede pasar de lo que le queda a cada unidad. A la base puede ir todo, aunque sobre */
  aguanta(u, n) { const c = this.g.findAnyCardInAnyList(u); return c.isBase?.() ? n : Math.min(n, c.remainingHp); }
  repartir(q, resp) {
    const r = q.reparto, m = new Map(), entra = o => r.isIndirectDamage ? this.aguanta(o.k[1], r.amount) - (m.get(o.k[1]) || 0) : 99; let usa = 0, queda = r.amount;
    const hallar = t => { const x = llano(t); if (/^\d+$/.test(x)) return [q.ops[x - 1]].filter(Boolean); for (const f of [(a, y) => a === y, (a, y) => a.startsWith(y), (a, y) => a.includes(y)]) { const l = q.ops.filter(o => o.al.some(a => f(llano(a), x))); if (l.length) return l; } return []; };
    for (const t of resp) { if (queda <= 0) break; const x = String(t).match(/^(.*?)\s*=\s*(\d+)$/), l = hallar(x ? x[1] : t); if (!l.length) { if (usa) break; throw new Duda(`«${t}» no está entre los objetivos. ${COMO}`); } const o = l.find(o => !m.has(o.k[1]) && entra(o) > 0) || l.find(o => entra(o) > 0); usa++; if (!o) throw new Duda(`A ${l[0].t} ya no le entra más.`); const n = Math.min(x ? +x[2] : queda, queda, entra(o)); if (x && n < Math.min(+x[2], queda)) throw new Duda(`A ${o.t} le entran ${n} como mucho.`); if (n) { m.set(o.k[1], (m.get(o.k[1]) || 0) + n); queda -= n; } }
    if (r.maxTargets && m.size > r.maxTargets) throw new Duda(`Podés elegir hasta ${r.maxTargets}.`); if (!m.size && !r.canChooseNoTargets || queda && m.size && !r.canDistributeLess) throw new Duda(`Hay que repartir ${r.amount} y repartiste ${r.amount - queda}. ${COMO}`); return [['r', [...m]], Math.max(usa, 1)];
  }

  /* ---- la mesa, como la ve cada uno ---- */
  ver(l) {
    const e = this.g.getState(l), sobre = new Map(); for (const x of LADOS) for (const z of ['groundArena', 'spaceArena', 'capturedZone']) for (const c of e.players[x].cardPiles[z] || []) if (c.parentCardId) { if (z === 'capturedZone') c.presa = true; if (!sobre.has(c.parentCardId)) sobre.set(c.parentCardId, []); sobre.get(c.parentCardId).push(c); }
    const lado = x => {
      const p = e.players[x], z = p.cardPiles, u = c => ({ c: this.cod(c), n: FICHA[this.dato(c).internalName] || c.name, p: c.power, v: c.hp, d: c.damage || 0, ag: !!c.exhausted, cen: !!c.sentinel, esc: !!c.cannotBeAttacked, u: c.uuid, mej: (sobre.get(c.uuid) || []).filter(y => !y.presa).map(y => ({ c: this.cod(y), n: FICHA[this.dato(y).internalName] || y.name, u: y.uuid, lid: /leader/i.test(y.printedType || y.type) })), cap: (sobre.get(c.uuid) || []).filter(y => y.presa).map(y => ({ c: y.id ? this.cod(y) : '', n: y.name || 'una carta tapada', u: y.uuid })) }), lid = p.leaders[0], base = p.base, en = z.groundArena.concat(z.spaceArena), enMesa = en.some(c => /leader/i.test(c.type)) || en.some(c => /leader/i.test(c.printedType || ''));
      return { base: base.hp - (base.damage || 0), max: base.hp, bases: this.cod(base), baseU: base.uuid, lider: lid && { c: this.cod(lid), u: lid.uuid, n: lid.name, enMesa, ag: !!lid.exhausted, usado: !!lid.epicDeployActionSpent }, rec: [z.resources.filter(c => !c.exhausted).length, z.resources.length], recs: z.resources.map(c => c.id ? { c: this.cod(c), u: c.uuid, ag: !!c.exhausted } : null), mano: z.hand.map(c => c.id ? { c: this.cod(c), n: c.name, u: c.uuid } : null), tierra: z.groundArena.filter(c => !c.parentCardId).map(u), espacio: z.spaceArena.filter(c => !c.parentCardId).map(u), descarte: z.discard.map(c => ({ c: this.cod(c), n: c.name, u: c.uuid })), mazo: p.numCardsInDeck, fuerza: !!p.forceToken?.active, creditos: (p.credits || []).length, ini: !!p.hasInitiative };
    };
    return { mano: this.mano, tomada: !!e.initiativeClaimed, a: lado('a'), b: lado('b') };
  }
  /* la mesa entera, para la repetición: a cada lado, lo que ve su dueño */
  foto() { const x = this.ver('a'), y = this.ver('b'); return { ...x, b: y.b }; }
}

/* ---------- la repetición ---------- */
/* va contando una partida mientras se juega: un paso por jugada, con la mesa como quedó. Los nombres de las cartas van una sola vez */
export class Cronista {
  constructor(datos) { Object.assign(this, { nombres: { a: datos.a.n, b: datos.b.n }, cartas: [], idx: new Map(), pasos: [], leidos: 0, abierto: null, previa: null }); }
  ix(c) { if (!this.idx.has(c)) { this.idx.set(c, this.cartas.length); this.cartas.push(c); } return this.idx.get(c); }
  uni = u => [this.ix(u.c), u.p ?? 0, u.v ?? 0, u.d, (u.ag ? 1 : 0) + (u.cen ? 2 : 0), ...(u.mej.length ? [u.mej.map(y => this.ix(y.c))] : [])];
  lado = x => [x.base, x.rec[0], x.rec[1], x.mazo, x.descarte.length, (x.fuerza ? 1 : 0) + (x.ini ? 2 : 0) + (x.lider?.enMesa ? 4 : 0) + (x.lider?.ag ? 8 : 0), x.creditos, x.mano.filter(Boolean).map(c => this.ix(c.c)), x.tierra.map(this.uni), x.espacio.map(this.uni)];
  empieza(p) { this.previa = p.foto(); this.abierto = { m: 0, q: '', t: 'Arranca la partida', tipo: 'inicio', k: 0 }; }
  /* se llama antes de aplicar cada decisión */
  antes = (p, x) => {
    if (!x) return this.empieza(p); const t = p.pregunta(x[0])?.tipo, a = this.abierto;
    if (t === 'accion') { this.cierra(p); this.abierto = { m: p.mano, q: x[0], por: x[2] || '', k: p.dec.length }; } else if (t === 'recurso' && a?.tipo !== 'recurso' && p.mano > 0) { this.cierra(p); this.abierto = { m: p.mano, q: '', t: `Termina la mano ${p.mano}: roban dos cartas y suman recursos`, tipo: 'recurso', k: p.dec.length }; } else if (x[2] && a && !a.por) a.por = x[2];
  };
  /* para contar en vivo: cierra el paso apenas lo que se pregunta ya es de la jugada que sigue */
  alDia(p) { const t = LADOS.map(l => p.pregunta(l)?.tipo).find(Boolean); return !t || t === 'accion' || t === 'recurso' && p.mano > 0 && this.abierto?.tipo !== 'recurso' ? this.cierra(p) : null; }
  /* cierra el paso que estaba abierto y lo devuelve, si pasó algo para contar */
  cierra(p) {
    const { abierto: ab, nombres, leidos } = this; if (!ab) return null; const l = juntar(p.g.gameChat.messages.slice(leidos).map(m => traducir(m, nombres)).filter(Boolean).map(x => ({ ...x, nombres: [nombres.a, nombres.b] }))); this.leidos = p.g.gameChat.messages.length; const f = p.foto(), ant = this.previa || f, bases = LADOS.filter(z => f[z].base !== ant[z].base).map(z => `La base de ${nombres[z]} ${f[z].base < ant[z].base ? 'baja' : 'sube'} de ${ant[z].base} a ${Math.max(0, f[z].base)}`);
    const i = l.findIndex(x => x.q === ab.q && JUGADAS.includes(x.tipo)), ppal = ab.q ? l[i] : null, resto = l.filter((_, k) => k !== i || !ppal); this.previa = f; this.abierto = null;
    /* un ataque que sale de una carta («usa Trench Run: ataca con…») se cuenta junto con ella */
    if (!ppal && !resto.length && !bases.length) return null;
    const paso = { m: ab.m, q: ab.q, t: ppal ? mayus(frase(ppal)) : ab.t || '', ...(ppal?.c.length ? { c: ppal.c.map(c => this.ix(p.cod({ ...c, id: c.id }))) } : {}), ...(resto.length || bases.length ? { r: [...resto.filter(x => x.tipo !== 'usa' || x.ef.length).map(x => x.q && x.q !== ab.q ? `${nombres[x.q]} ${frase(x)}` : mayus(frase(x))), ...bases] } : {}), ...(ab.por ? { por: ab.por } : {}), s: [this.lado(f.a), this.lado(f.b)], tipo: ppal?.tipo || ab.tipo, k: ab.k };
    this.pasos.push(paso); return paso;
  }
}
const JUGADAS = ['ataca', 'juega', 'usa', 'despliega', 'pasa', 'iniciativa'];
/* una jugada probada, en una frase: «Ataca la base con Yaddle».
   tapadas: las cartas que no puede ver quien la va a leer. La IA las imagina para probar la jugada, así que no se nombran, y lo que depende de cuál salga arriba de un mazo no se promete */
export function enFrase(mensajes, datos, l, tapadas) {
  const n = { a: datos.a.n, b: datos.b.n }, x = juntar(mensajes.map(m => traducir(m, n, tapadas)).filter(Boolean).map(y => ({ ...y, nombres: [n.a, n.b] }))).find(y => y.q === l && JUGADAS.includes(y.tipo)); if (!x) return ''; if (!tapadas) return mayus(frase(x));
  const i = x.ef ? x.ef.findIndex(e => /^descarta una carta (?:de su mazo$|del mazo de )/.test(e)) : -1; if (i >= 0) x.ef = [...x.ef.slice(0, i), x.ef[i].replace('una carta', 'la de arriba')];
  return mayus(frase(x).replace(/(mira la mano del rival): una carta(?:(?:, | y )una carta)*/g, '$1').replace(/una carta(?:(?:, | y )una carta)+/g, s => `${s.match(/una carta/g).length} cartas`));
}
/* corre la partida de nuevo, entera, y devuelve sus pasos */
export async function repetir(motor, datos, dec) {
  const c = new Cronista(datos), p = await Partida.abrir(motor, datos, dec, c.antes); c.cierra(p); const fin = p.foto(); return { p, cartas: c.cartas, pasos: c.pasos, fin: { gana: p.gana, manos: p.mano, bases: [Math.max(0, fin.a.base), Math.max(0, fin.b.base)] } };
}
/* la partida en números, para que cada agente saque sus conclusiones: qué hizo cada uno en cada mano y qué cartas hicieron el daño */
export function enNumeros(r) {
  const manos = new Map(), dano = { a: new Map(), b: new Map() }, sobra = { a: 0, b: 0 }, lider = {}; let ant = null;
  for (const x of r.pasos) {
    const m = manos.get(x.m) || manos.set(x.m, { m: x.m, a: [], b: [] }).get(x.m), i = { a: 0, b: 1 }[x.q]; if (x.q && ['juega', 'despliega', 'usa'].includes(x.tipo) && x.t) m[x.q].push(x.t); if (x.tipo === 'despliega') lider[x.q] ??= x.m;
    if (ant && x.q) { const d = ant[1 - i][0] - x.s[1 - i][0]; if (d > 0 && x.c?.length) dano[x.q].set(x.c[0], (dano[x.q].get(x.c[0]) || 0) + d); } if (x.tipo === 'recurso' && ant) for (const l of LADOS) sobra[l] += ant[{ a: 0, b: 1 }[l]][1]; m.bases = [Math.max(0, x.s[0][0]), Math.max(0, x.s[1][0])]; ant = x.s;
  }
  return { manos: [...manos.values()].filter(m => m.m > 0), dano: Object.fromEntries(LADOS.map(l => [l, [...dano[l]].sort((x, y) => y[1] - x[1]).map(([c, n]) => [r.cartas[c], n])])), sobra, lider };
}
/* lo que deja una partida para sumarla con otras: quién arrancó, en qué mano bajó cada carta, cuánto le pegó cada una a la base del otro, cuándo salió el líder, cómo venían las bases al terminar cada mano y el relato */
export function digerir(r) {
  const n = enNumeros(r), baja = { a: {}, b: {} }; for (const x of r.pasos) if (x.q && x.c?.length && (x.tipo === 'juega' || x.tipo === 'despliega')) baja[x.q][r.cartas[x.c[0]]] ??= x.m;
  return { gana: r.fin.gana, manos: r.fin.manos, bases: r.fin.bases, vida: LADOS.map((_, i) => r.pasos[0]?.s[i][0] ?? 30), sale: r.pasos.find(x => x.m === 1 && x.q)?.q || '', lider: n.lider, sobra: n.sobra, dano: Object.fromEntries(LADOS.map(l => [l, Object.fromEntries(n.dano[l])])), baja, hp: n.manos.map(m => m.bases), relato: r.pasos.map(({ m, q, t, r }) => r?.length ? [m, q, t, r] : [m, q, t]) };
}
