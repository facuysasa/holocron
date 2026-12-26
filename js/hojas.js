/* La primera hoja de cada mazo público: cómo se juega, en datos que la IA del Dojo puede usar. Está armada con la lista de cada uno.
   Cuando el agente de un mazo escribe la suya (hoja/<mazo>), esa manda, y la va corrigiendo con lo que ve en videos y en las partidas del Dojo.
   Estas quedan como están: son la vara. Contra la IA que juega con ellas se mide, cada semana, si lo que aprendieron los agentes sirve (dojo.js, «si la IA mejora») */

/* rivales que juegan casi todo en el espacio: contra ellos conviene guardar lo que saca naves */
const DE_NAVES = ['vader', 'luke', 'wedge'];
/* inicial: qué buscar en la primera mano. curva: qué bajar en cada mano, desde la primera. guardar: no va de recurso. recurso: lo primero que va de recurso.
   clave: cuánto más (o menos) vale de lo que parece, de -2 a 3. estilo: de -2 (aguantar) a 2 (apurar). combos: nombre, cartas y cómo funciona. elige: de a pares, cuando la primera carta pregunta, elegir la segunda. naves: qué guardar contra mazos del espacio */
const hojaBase = ({ inicial, curva, guardar, recurso, clave = '', estilo = 0, combos = [], elige = '', naves = '', plan }) => {
  const l = t => t.split(' ').filter(Boolean), deADos = t => l(t).flatMap((c, i, x) => i % 2 ? [] : [[c, x[i + 1]]]);
  return {
    inicial: l(inicial), curva: Object.fromEntries(curva.map((t, i) => [i + 1, l(t)]).filter(x => x[1].length)), guardar: l(guardar), recurso: l(recurso), clave: Object.fromEntries(deADos(clave).map(([c, n]) => [c, +n])), elige: Object.fromEntries(deADos(elige).map(([c, x]) => [c, [x]])), estilo,
    combos: combos.map(([n, cartas, que]) => ({ n, cartas: l(cartas), que })), contra: naves ? Object.fromEntries(DE_NAVES.map(k => [k, { guardar: l(naves) }])) : {}, plan
  };
};
const HOJAS_BASE = Object.fromEntries(Object.entries({
  mace: {
    plan: 'Baja criaturas de dos que aguantan golpes y gana tiempo con Mace, que ataca y cura. Overgrowth hace daño y suma un recurso, así que adelanta una mano a Kelleran Beq. Cierra con Bo-Katan Kryze.',
    inicial: 'LOF:93 ASH:56 SEC:94 LOF:45 JTL:96 HMW:151', curva: ['LOF:93 ASH:56 SEC:94 LOF:45', 'JTL:96 LAW:39 IC27:35', 'ASH:62 SEC:98', 'HMW:151', 'HMW:35 SEC:48 LAW:133', 'LOF:100', 'LOF:100 IC27:42', 'SEC:51 IC27:43'],
    guardar: 'LAW:133 HMW:151 LOF:100 SEC:51', recurso: 'SEC:78 SEC:46 IC27:42 ASH:133', clave: 'LOF:100 2 SEC:51 2 HMW:151 1', estilo: -1, naves: 'SEC:78'
  },
  lando: {
    plan: 'Se defiende mientras junta créditos con Lando y R2-D2. Agota o devuelve a la mano lo que molesta, y gana tarde: Liberty, Raddus y Bo-Katan Kryze, una atrás de la otra.',
    inicial: 'IC27:151 LAW:219 HMW:211 IC27:44 ASH:62', curva: ['IC27:151', 'HMW:211 LAW:219', 'ASH:62 IC27:157 IC27:37 LAW:89 SEC:204', 'IC27:39 HMW:78', 'LOF:200', 'LOF:200 IC27:41', 'LAW:224 IC27:165', 'SEC:51 IC27:43'],
    guardar: 'SEC:51 IC27:43 LAW:224 IC27:165 LOF:200', recurso: 'SEC:46 IC27:166 HMW:218 IC27:163', clave: 'SEC:51 2 IC27:43 2 LAW:224 1 IC27:151 1', estilo: -1
  },
  hemlock: {
    plan: 'Saca del medio casi todo lo que baja el rival: fichas de Debilidad al principio, daño directo en el medio y la mesa limpia desde los ocho recursos. Gana cuando el otro se queda sin cartas.',
    inicial: 'ASH:30 HMW:64 HMW:100 LAW:208 ASH:48 IC27:136', curva: ['HMW:100 IC27:47 IC27:15', 'ASH:30 HMW:64 HMW:62', 'ASH:48 HMW:65 JTL:140', 'ASH:49 JTL:43', 'LAW:133', 'ASH:148', 'IC27:109 ASH:53 LAW:44 HMW:42'],
    guardar: 'LAW:44 LAW:133 JTL:43 ASH:53 IC27:109', recurso: 'SEC:34 ASH:179 HMW:94 LAW:132 LAW:191', clave: 'ASH:53 2 IC27:109 1', estilo: -2,
    combos: [['Debilidad en cadena', 'HMW:62 HMW:100', 'Con Nuvo Vindi en mesa, cuando cae una unidad que tenía Debilidad, otra recibe una ficha.']]
  },
  maceR: {
    plan: 'Presiona desde la primera mano con unidades baratas y las hace pelear dos veces con Mon Mothma. Kelleran Beq encuentra otra unidad y la baja más barata. Si cae Anakin, aparece Darth Vader.',
    inicial: 'LOF:93 SEC:148 SEC:94 ASH:153 LAW:145 JTL:96 HMW:44', curva: ['LOF:93 SEC:148 SEC:94 ASH:153 LAW:145', 'HMW:44 JTL:96 JTL:151', 'HMW:46 IC27:119 IC27:77', 'IC27:78 HMW:151', 'HMW:48', 'LOF:100', 'ASH:133', 'HMW:43'],
    guardar: 'LOF:100 HMW:151 HMW:43', recurso: 'ASH:133 LAW:191 ASH:156', clave: 'LOF:100 2 HMW:43 1 IC27:77 1', estilo: 1,
    combos: [['Anakin y Darth Vader', 'IC27:78 HMW:43', 'Cuando cae Anakin, busca a Darth Vader en el mazo. Con Anakin en el descarte, Vader se juega sin penalización de aspecto.']]
  },
  wicket: {
    plan: 'Llena la mesa de unidades de uno y de dos. Cada vez que una ataca a algo más caro, Wicket roba una carta. Verdant Fortress le suma un punto de fuerza a cada ataque.',
    inicial: 'ASH:34 HMW:115 HMW:175 HMW:45 SEC:148 HMW:126 HMW:130', curva: ['ASH:34 HMW:115 HMW:175 SEC:148 HMW:45', 'HMW:126 ASH:168 HMW:177', 'HMW:177 JTL:96 JTL:250', 'HMW:195'],
    guardar: 'HMW:126 HMW:118', recurso: 'LAW:205 ASH:220 HMW:195 LAW:191', clave: 'HMW:126 2 HMW:45 1 HMW:115 1', estilo: 1,
    combos: [['Emerie Karr y Logray', 'HMW:130 HMW:45', 'Emerie Karr le hace un punto a otra unidad propia de tierra: Logray se lo devuelve a una del rival, y la próxima unidad cuesta uno menos.']]
  },
  vader: {
    plan: 'Nave tras nave. Ataca con una barata y Vader crea un TIE Fighter. Victor Leader y Clone Combat Squadron crecen con cada nave en mesa. Cierra con Victor Squadron, que entra listo para atacar.',
    inicial: 'JTL:81 SEC:185 JTL:212 LAW:135 LAW:211 IC27:169', curva: ['JTL:81 SEC:185 JTL:212 LAW:135 LAW:211 IC27:169', 'JTL:221 JTL:85 JTL:217 ASH:192', 'JTL:115 ASH:194', 'JTL:115 JTL:85', 'HMW:203', 'HMW:203'],
    guardar: 'HMW:203 JTL:85 JTL:115', recurso: 'SEC:82 SEC:186 SEC:189 LAW:217', clave: 'JTL:85 2 JTL:115 1 HMW:203 1', estilo: 2
  },
  boba: {
    plan: 'Suma de a un punto: cada daño que no viene de un ataque deja que Boba haga uno más. Con la mesa armada remata directo a la base, con General Grievous y Devastator.',
    inicial: 'LAW:173 LOF:130 HMW:177 ASH:32 LAW:174 JTL:162', curva: ['LAW:173 LOF:130 HMW:177 ASH:32', 'LAW:174 JTL:162 ASH:30 JTL:137', 'JTL:240 JTL:140', 'ASH:146', '', 'HMW:159', 'JTL:143'],
    guardar: 'HMW:159 JTL:143', recurso: 'SEC:172 SEC:183 LAW:44', clave: 'JTL:143 2 JTL:240 1 HMW:159 1', elige: 'JTL:140 ASH:32', estilo: 1,
    combos: [['BT-1 y 0-0-0', 'LAW:173 LAW:174', 'BT-1 manda cartas rojas al descarte y 0-0-0 las cambia por un punto de daño a la base.'], ['Rancor Keeper con daño propio', 'ASH:32 JTL:140', 'IG-2000 también puede lastimar a las propias: si sobreviven, Rancor Keeper le pega a la base.']]
  },
  maul: {
    plan: 'Consigue la Fuerza atacando y la gasta en sacar unidades chicas: Maul reparte dos puntos de daño y Talzin\'s Assassin da menos tres. Con la mesa limpia gana Ninth Sister o Pre Vizsla.',
    inicial: 'LOF:129 LOF:31 SEC:28 LOF:61 HMW:39 ASH:30', curva: ['LOF:129 LOF:31 SEC:28 LOF:61', 'HMW:39 ASH:30 LOF:261', 'LOF:231 LOF:35 LOF:67', 'HMW:185 JTL:43', 'LOF:70', 'ASH:148 HMW:159', 'ASH:53'],
    guardar: 'JTL:43 LOF:79 ASH:148 ASH:53', recurso: 'SEC:163 JTL:143 LOF:140 SEC:38', clave: 'ASH:53 2 HMW:39 1 LOF:35 1 LOF:70 1', estilo: 0
  },
  luke: {
    plan: 'Pelea en el espacio, donde muchos mazos tienen poco. Luke hace un punto de daño cada vez que ataca un caza. Con más naves que el rival, Air Superiority y Resistance Blue Squadron sacan lo que haya en tierra.',
    inicial: 'JTL:158 ASH:153 JTL:147 IC27:73 JTL:151 LOF:144 JTL:149', curva: ['ASH:153 JTL:147 IC27:73 LOF:144 JTL:149', 'JTL:151 JTL:96 JTL:250 IC27:75', 'JTL:102 ASH:157', 'ASH:110 JTL:103 LOF:147'],
    guardar: 'ASH:110 JTL:103 JTL:125 JTL:102', recurso: 'HMW:124 SEC:98 SEC:172 JTL:177', clave: 'JTL:149 1 JTL:102 1 ASH:110 1', elige: 'JTL:174 JTL:151', estilo: 1,
    combos: [['Hotshot Maneuver con Red Five', 'JTL:174 JTL:151', 'La maniobra le hace dos de daño a una unidad, y al atacar Red Five le hace otros dos a la que ya está lastimada.']]
  },
  talzin: {
    plan: 'Unidades de la Fuerza desde la primera mano. Atacando la consigue, y Talzin la usa para bajarle un punto de vida a lo que moleste. Darth Tyranus entra atacando si tiene la Fuerza.',
    inicial: 'LOF:31 SEC:28 LOF:61 HMW:55 LOF:183 ASH:191', curva: ['LOF:31 SEC:28 LOF:61 ASH:191', 'HMW:55 LOF:183 ASH:219 LOF:261', 'LOF:231 LOF:35 ASH:194', 'LAW:86 JTL:43', 'HMW:203', 'HMW:204', 'ASH:53'],
    guardar: 'JTL:43 ASH:53 LOF:231', recurso: 'SEC:186 IC27:168 IC27:176 HMW:204', clave: 'ASH:53 2 HMW:55 1 LOF:35 1 LOF:231 1', estilo: 0
  },
  hemlockV: {
    plan: 'Arranca lento y llega lejos. Aguanta con centinelas y cura la base con Owen Lars y Kelnacca. Con Darth Sidious en mesa, lo que cura se vuelve daño. Termina con Pre Vizsla y Annihilator.',
    inicial: 'LAW:97 LAW:37 LOF:57 ASH:97 HMW:64 ASH:48', curva: ['LAW:97 LAW:37 LOF:57', 'ASH:97 HMW:64 HMW:62 LAW:39', 'ASH:48 HMW:36', 'ASH:49 JTL:43 LOF:91', 'LAW:133 LOF:70', 'IC27:26', 'ASH:53 LAW:101 HMW:42 LAW:44', '', '', 'JTL:41'],
    guardar: 'LAW:133 JTL:43 ASH:53 JTL:41 IC27:26', recurso: 'SEC:78 JTL:78 LAW:101 HMW:113', clave: 'ASH:53 2 IC27:26 2 JTL:41 2', elige: 'HMW:42 IC27:26', estilo: -2, naves: 'SEC:78 JTL:78',
    combos: [['Darth Sidious y Kelnacca', 'IC27:26 HMW:36', 'Con Darth Sidious en mesa, lo que Kelnacca le cura a la base se vuelve daño a una unidad del rival.'], ['Darth Sidious y Dooku', 'IC27:26 HMW:42', 'Dooku prepara a otra unidad y cura lo que ella cuesta: Sidious hace ese mismo daño.']]
  },
  landoA: {
    plan: 'Arranca rápido: en la primera mano Luke Skywalker entra listo. Devuelve y agota al rival mientras pega. Con Ritual Dragon y su base de Tatooine, todo lo que baja entra listo para atacar.',
    inicial: 'HMW:219 IC27:151 HMW:208 LAW:229 HMW:211 JTL:221', curva: ['HMW:219 IC27:151 HMW:208', 'HMW:211 JTL:221 LAW:229', 'SEC:204 ASH:206 LAW:237', 'LAW:223 IC27:159', '', 'LOF:200', 'HMW:234 LAW:224 SEC:209 IC27:165'],
    guardar: 'HMW:234 LAW:224 LOF:200 IC27:165', recurso: 'IC27:163 IC27:176 HMW:218', clave: 'HMW:234 2 HMW:219 1 IC27:151 1', estilo: 0,
    combos: [['Ritual Dragon y los grandes', 'HMW:234 SEC:209', 'Con Ritual Dragon en mesa, The Mandalorian entra listo: ataca dos veces y captura lo que quede.']]
  },
  talzinV: {
    plan: 'Inunda la mesa de unidades de uno y de dos y las agranda. Garnac hace atacar a otra, y Mastery o Craving Power convierten a cualquiera en una amenaza. Tiene que ganar antes de que le limpien la mesa.',
    inicial: 'HMW:104 HMW:103 LAW:37 SEC:28 LOF:31 LAW:135 HMW:130', curva: ['HMW:104 HMW:103 LAW:37 SEC:28 LOF:31', 'HMW:38 LAW:39 LAW:135', 'LOF:231 LOF:35 LAW:129', 'LOF:91', 'HMW:111'],
    guardar: 'HMW:38 LAW:129 LOF:91', recurso: 'SEC:82 SEC:111 HMW:111 ASH:77', clave: 'HMW:104 1 LOF:231 1 HMW:38 1', estilo: 2,
    combos: [['Bestial Bond en una de la Fuerza', 'HMW:38 LOF:31', 'Encima de una unidad de la Fuerza, además de agrandarla crea una Bestia.']]
  },
  mando: {
    plan: 'Un remedio para cada amenaza y unidades enormes para cerrar. Toma seguido la iniciativa, porque con eso el Mandaloriano roba. Aguanta hasta Rey y Bo-Katan Kryze.',
    inicial: 'LAW:97 ASH:153 SEC:148 ASH:31 LAW:49 ASH:163 IC27:136', curva: ['SEC:148 ASH:153 LAW:97', 'ASH:31 LAW:49', 'IC27:119', 'LAW:45', 'LOF:70 JTL:153 LAW:133', '', 'LAW:149 LAW:44', 'SEC:51'],
    guardar: 'LAW:133 LAW:44 SEC:51 LAW:149 LOF:70', recurso: 'JTL:79 HMW:42 HMW:81 JTL:78', clave: 'SEC:51 2 LAW:149 2 JTL:153 1 LOF:70 1', estilo: -1, naves: 'JTL:78'
  },
  vel: {
    plan: 'Apura. Vel da una ficha de Experiencia por mano, y el crédito que eso le regala al rival lo rompe Arvel Skeen, que además hace un punto de daño. Con una mejora encima, Peppi Bow y Yellow Aces Bomber pegan más.',
    inicial: 'JTL:147 ASH:153 SEC:148 HMW:73 HMW:177 JTL:151 LAW:191', curva: ['SEC:148 ASH:153 HMW:73 JTL:147 HMW:177', 'JTL:151 LAW:191 ASH:253', 'ASH:62 ASH:253', 'ASH:255 LAW:45'],
    guardar: 'ASH:255 ASH:62', recurso: 'SEC:176 SEC:46 JTL:78', clave: 'HMW:73 1 LAW:191 1', estilo: 2, naves: 'JTL:78',
    combos: [['Yellow Aces Bomber con una mejora', 'ASH:253 SEC:69', 'El bombardero le presta su efecto a la que ataca: si esa unidad tiene una mejora, hace dos puntos de daño a la base.']]
  },
  dedra: {
    plan: 'Dedra se despliega con cuatro recursos, y cada mano hace elegir al rival: dos de daño en una unidad suya o una carta para ella. Centinelas adelante, remoción atrás y la mesa limpia con ocho recursos. Cierra con Supremacy.',
    inicial: 'HMW:180 SEC:133 ASH:30 LAW:208 SEC:163 ASH:48', curva: ['SEC:133 HMW:180 SEC:163', 'ASH:30 HMW:39 ASH:77', 'ASH:48 LAW:42', 'LAW:121 JTL:43', 'LAW:133', 'ASH:148', 'ASH:53 IC27:109 LAW:44', '', 'IC27:110'],
    guardar: 'JTL:43 LAW:133 LAW:44 ASH:53 IC27:110', recurso: 'JTL:41 ASH:151 SEC:37 LAW:217', clave: 'ASH:53 2 IC27:110 2 LAW:121 1', estilo: -2,
    combos: [['Stormchaser y los desastres', 'HMW:180 LAW:208', 'Con una carta de Desastre en la mano o en el descarte, como Collateral Damage, Stormchaser roba una carta.']]
  },
  vaderIC: {
    plan: 'Sacrifica sus propias unidades con Vader para robar una carta y curar dos, y casi todas dejan algo al irse. La mejor es The Legacy Run, que reparte seis puntos de daño.',
    inicial: 'JTL:32 LOF:59 LAW:97 IC27:15 ASH:192', curva: ['LOF:59 JTL:32 IC27:15', 'ASH:192 HMW:55 ASH:77', 'ASH:48 IC27:144 ASH:194', 'LOF:213 HMW:202 ASH:49', '', 'HMW:204 IC27:148', 'ASH:53 HMW:94 LAW:44'],
    guardar: 'LOF:213 JTL:43 ASH:53 HMW:204 LAW:96', recurso: 'SEC:186 JTL:41 LAW:101 SEC:38', clave: 'ASH:53 2 LOF:213 1 JTL:32 1 HMW:94 1', elige: 'HMW:204 LOF:213', estilo: -1,
    combos: [['The Legacy Run dos veces', 'LOF:213 HMW:204', 'Nightbrother la trae del descarte por dos recursos y lista para atacar. Cuando termina la mano cae de nuevo y vuelve a repartir seis de daño.']]
  },
  lukeA: {
    plan: 'Criaturas que aguantan y Luke, que las cura después de cada ataque: los cambios le salen siempre mejor. Overgrowth hace daño y suma un recurso. Cierra con Kelleran Beq, Rey y Bo-Katan Kryze.',
    inicial: 'LOF:93 ASH:56 LOF:45 SEC:94 LOF:96 JTL:96', curva: ['LOF:93 ASH:56 LOF:45 SEC:94', 'LOF:96 JTL:96 LAW:39', 'SEC:98', 'HMW:151 HMW:142', 'HMW:35 LAW:133', 'LOF:100', 'LAW:149', 'SEC:51'],
    guardar: 'HMW:151 LOF:100 LAW:133 SEC:51 LAW:149', recurso: 'SEC:78 JTL:78 LOF:91 LOF:128', clave: 'LOF:100 2 SEC:51 2 LAW:149 1', estilo: -1, naves: 'SEC:78 JTL:78'
  },
  vane: {
    plan: 'Ataca rápido y usa sus mejoras dos veces: primero en la unidad, y después Vane las rompe para hacerle dos puntos de daño a la base. Las fichas de Escudo y de Ventaja también le sirven.',
    inicial: 'ASH:144 LAW:211 ASH:167 LOF:179 LAW:75 SEC:185 IC27:174', curva: ['ASH:167 LAW:211 LOF:179 LAW:75', 'ASH:144', 'IBH:64', '', 'HMW:203', 'HMW:159'],
    guardar: 'HMW:203 HMW:159', recurso: 'LAW:77 HMW:205 HMW:235 LAW:217', clave: 'ASH:144 2 HMW:159 1 HMW:203 1', estilo: 2,
    combos: [['Fichas que rompe Vane', 'ASH:144 LAW:211', 'Vane\'s Snub Fighter junta fichas de Ventaja y Black Sun Patroller trae un Escudo: cada una son dos puntos a la base.']]
  },
  thrawnA: {
    plan: 'Cuando cae una unidad con «When Defeated», Thrawn repite el efecto. The Legacy Run reparte doce en vez de seis, y con Chimaera ni siquiera hace falta que caiga.',
    inicial: 'JTL:32 LOF:59 IC27:15 LAW:97 ASH:192 ASH:191', curva: ['LOF:59 JTL:32 IC27:15 ASH:191', 'ASH:192 HMW:55 HMW:87', 'ASH:48 LAW:237', 'LOF:213 HMW:202', 'JTL:39 LOF:70 HMW:203', 'HMW:204', 'ASH:53 HMW:94'],
    guardar: 'LOF:213 JTL:39 LAW:133 ASH:53', recurso: 'HMW:94 LAW:86 HMW:202', clave: 'JTL:39 2 LOF:213 1 JTL:32 1 ASH:53 1', elige: 'JTL:39 LOF:213 HMW:204 LOF:213', estilo: 0,
    combos: [['The Legacy Run y Chimaera', 'LOF:213 JTL:39', 'Chimaera usa el efecto de The Legacy Run sin que caiga, y Thrawn lo repite: doce puntos de daño repartidos.'], ['The Legacy Run y Nightbrother', 'LOF:213 HMW:204', 'Nightbrother la trae del descarte, ataca, y al final de la mano cae otra vez.']]
  },
  wedge: {
    plan: 'Cazas baratos con pilotos encima. Wedge baja un piloto por uno menos en cada mano. Red Leader cuesta menos con cada piloto y crea un X-Wing cuando recibe uno. Tiene que cerrar rápido.',
    inicial: 'JTL:147 ASH:153 IC27:73 JTL:247 JTL:145 JTL:93', curva: ['JTL:147 ASH:153 IC27:73 JTL:247', 'JTL:249 JTL:145 JTL:93 ASH:253', 'JTL:101 JTL:100 JTL:102', 'JTL:103 JTL:101'],
    guardar: 'JTL:103 JTL:100 JTL:101', recurso: 'SEC:176 LAW:202 ASH:171', clave: 'JTL:101 1 JTL:247 1 JTL:103 1', elige: 'JTL:100 JTL:147 JTL:93 JTL:101', estilo: 2,
    combos: [['Black One con Poe Dameron', 'JTL:147 JTL:100', 'Con Poe Dameron en juego, Black One hace un punto de daño en cada ataque, y con una mejora pega más fuerte.'], ['Red Leader con piloto', 'JTL:101 JTL:93', 'Cada piloto abarata a Red Leader, y cuando le subís uno crea un X-Wing.']]
  },
  obiverde: {
    plan: 'Muchas unidades chicas que crecen. Obi-Wan gasta la Fuerza para dar Experiencia y Verdant Fortress le suma uno a cada ataque. Con la mesa llena, Unity of Purpose termina la partida.',
    inicial: 'LOF:93 SEC:94 HMW:115 HMW:126 ASH:106 JTL:111 HMW:254', curva: ['LOF:93 JTL:111 ASH:106 SEC:94 HMW:115', 'HMW:126 HMW:128 LOF:96', 'HMW:138 LOF:105', 'LOF:105 HMW:128', 'JTL:106'],
    guardar: 'HMW:126 HMW:138 HMW:128', recurso: 'SEC:256 SEC:111 SEC:104 JTL:106', clave: 'HMW:126 2 HMW:138 1 LOF:93 1', estilo: 1,
    combos: [['Commander Gree y la fortaleza', 'HMW:138 HMW:126', 'Con tres íconos de Comando entre unidades y mejoras, Gree suma cuatro de fuerza cuando ataca, y uno más por la fortaleza.']]
  }
}).map(([id, x]) => [id, hojaBase(x)]));
