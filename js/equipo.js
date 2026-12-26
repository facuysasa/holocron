/* Equipo: quiénes son, qué hace cada uno y con quién habla. Los agentes de mazos se arman solos:
   los tuyos salen de tu memoria («mio/…») y los rivales, de la lista del meta. */
const EQUIPOS = {
  centro:     { n: 'Yoda, Grogu y Dooku',   color: 'oro' },
  hyperspace: { n: 'Hyperspace',            color: 'azul',     hace: 'Buscan y se adelantan' },
  consejo:    { n: 'Consejo Jedi',          color: 'verde',    hace: 'Entrenan tus mazos' },
  mando:      { n: 'Imperial High Command', color: 'rojo',     hace: 'Espían a tus rivales' },
  sense:      { n: 'Sense the Force',       color: 'amarillo', hace: 'Te conocen a vos' }
};
const JEFES = { hyperspace: 'r2d2', consejo: 'windu', mando: 'thrawn', sense: 'quigon' };
const ESPIAS = ['mace', 'lando', 'hemlock', 'wicket', 'vader', 'boba', 'talzin'];
/* los del plantel: tus mazos y los espías pueden cambiar; los demás son fijos */
/* lo que aprobaste cambiar en los equipos vive en «agente/…»: uno nuevo, otra frecuencia, otra tarea o uno que ya no está */
const ajusteDe = id => { const a = doc('agente/' + id); return objeto(a) ? a : {}; };
const FIJOS = { consejo: ['jocasta'], mando: ESPIAS, hyperspace: ['k2so', 'bb8', 'c3po', 'l337', 'gnk', 'huyang'], sense: ['ahsoka', 'grievous', 'anakin', 'han', 'nala'] };
const plantel = k => [...new Set([...(k === 'consejo' ? misMazos() : []), ...FIJOS[k], ...docs('agente').filter(([i, a]) => objeto(a) && a.eq === k && !AGENTES[i] && (mazo(i) ? k === 'mando' && !mazo(i).mio : a.n)).map(([i]) => i)])].filter(i => !ajusteDe(i).fuera);
const espias = () => plantel('mando');

/* nombre, equipo, rol, qué hace, cuándo despierta, con quién habla, cómo se mide, por qué se llama así */
const AGENTES = {
  vos:      { n: 'Vos', eq: 'centro', rol: 'Jugás y decidís', hace: 'Hablás con Yoda y con Grogu, y en el Dojo con Dooku. Aprobás los cambios, subís tus partidas y les explicás a los agentes qué jugarías distinto.', cuando: 'Cuando quieras', habla: ['yoda', 'grogu', 'dooku'] },
  yoda:     { n: 'Yoda', eq: 'centro', rol: 'Líder del sistema', hace: 'Junta lo que descubrió cada equipo, elige lo que más te sirve y te lo propone. También te trae los cambios que el sistema pide para sí mismo.', cuando: 'Cada vez que encuentra algo bueno para vos, cualquier día, y cuando le escribís', habla: ['vos', 'dooku', 'r2d2', 'windu', 'thrawn', 'quigon'], mide: 'Cuántas de sus propuestas aceptaste y cuántas funcionaron', porque: 'Maestro de maestros: enseña con pocas palabras.' },
  grogu:    { n: 'Grogu', eq: 'centro', rol: 'El que pregunta', hace: 'Junta las dudas de todos los agentes, descarta las repetidas y te hace pocas preguntas cortas.', cuando: 'Cuando hay dudas. Hasta ocho por día mientras Qui-Gon te conoce poco; después, tres', habla: ['vos', 'dooku', 'windu', 'thrawn', 'ahsoka', 'han'], mide: 'Dudas resueltas por semana', porque: 'Curioso por naturaleza: todo lo quiere mirar de cerca.' },
  dooku:    { n: 'Conde Dooku', eq: 'centro', rol: 'Maestro del Dojo', hace: 'Te acompaña en la mesa: contesta lo que le preguntás y marca las jugadas raras. Propone los duelos, y cuando terminan critica cómo jugó la IA de los dos lados y busca errores que se repiten en varios mazos. Es un control cruzado: le lleva cada lección al agente de ese mazo, que decide qué corregir. Si no se ponen de acuerdo, te preguntan a vos.', cuando: 'Todos los días a las 18, y cada vez que jugás o mirás una partida en el Dojo', habla: ['vos', 'yoda', 'grogu', 'windu', 'thrawn', 'MIOS', 'ESPIAS'], mide: 'Que la IA juegue mejor: una vez por semana la enfrenta a la del primer día, y cuenta cuántas lecciones ya aprendió', porque: 'Fue Maestro Jedi y es un duelista temido: conoce los dos bandos.' },

  r2d2:     { n: 'R2-D2', eq: 'hyperspace', jefe: true, rol: 'Líder de Hyperspace', hace: 'En cada vuelta junta lo nuevo que nadie leyó ni vio, incluido lo que le dejás vos, y lo asigna según los pedidos, el modo y el momento de la semana. También lleva lo que nadie pidió: si aparece algo que a un líder le sirve y todavía no conoce, se lo acerca igual.', cuando: 'Al empezar cada vuelta, varias por día', habla: ['yoda', 'windu', 'thrawn', 'quigon', 'k2so', 'bb8', 'c3po', 'l337', 'gnk', 'huyang'], mide: 'Cuánto de lo nuevo se vio, y cuántos hallazgos sin pedir sirvieron', porque: 'Siempre lleva el mensaje justo a quien lo necesita.' },
  k2so:     { n: 'K-2SO', eq: 'hyperspace', rol: 'Estadísticas', hace: 'Compara las tablas del meta de hoy con las de ayer. Avisa cuando un mazo sube, baja o aparece, siempre con la probabilidad al lado.', cuando: 'En cada vuelta', habla: ['r2d2', 'thrawn', 'l337'], mide: 'Cambios del meta avisados a tiempo', porque: 'Nunca se guarda una probabilidad, aunque duela.' },
  bb8:      { n: 'BB-8', eq: 'hyperspace', rol: 'Partidas grabadas', hace: 'Mira primero los videos comentados, donde quien juega prueba el mazo contra varios rivales y explica cada partida. Después, las partidas sueltas de KaraBuddy. Marca la jugada clave y se la pasa al especialista de cada mazo.', cuando: 'En cada vuelta', habla: ['r2d2', 'MIOS', 'ESPIAS'], mide: 'Partidas que terminaron en un aprendizaje', porque: 'Rueda por todos lados y guarda lo que importa: llevaba el mapa que todos buscaban.' },
  c3po:     { n: 'C-3PO', eq: 'hyperspace', rol: 'Noticias', hace: 'Lee anuncios, cartas nuevas, torneos y redes, y entrega un resumen sin rumores. Lo que toca a las reglas se lo pasa a Jocasta Nu.', cuando: 'En cada vuelta', habla: ['r2d2', 'l337', 'jocasta'], mide: 'Novedades que llegaron antes que al grupo', porque: 'Domina más de seis millones de formas de comunicación.' },
  l337:     { n: 'L3-37', eq: 'hyperspace', rol: 'Impacto', hace: 'Une puntos: qué mazo mejora con una carta nueva, a quién perjudica una suspensión, qué combo todavía nadie usa.', cuando: 'Cuando hay novedades', habla: ['k2so', 'c3po', 'quigon', 'thrawn', 'windu'], mide: 'Predicciones que se cumplieron', porque: 'Es navegante: ve rutas donde otros ven puntos sueltos.' },
  gnk:      { n: 'GNK', eq: 'hyperspace', rol: 'Presupuesto', hace: 'Reparte el cupo de la semana entre los días para que no quede nada sin usar. Si hoy sobra, arranca otra vuelta. El gasto extra queda siempre en cero.', cuando: 'Al cerrar cada vuelta', habla: ['r2d2', 'huyang', 'yoda'], mide: 'Cuánto del cupo se usó, sin gastar de más', porque: 'Los droides GNK son generadores con patas: saben de energía.' },
  huyang:   { n: 'Huyang', eq: 'hyperspace', rol: 'Archivo', hace: 'Lleva la fila de lo que nadie vio todavía, para que el cupo se aproveche entero. Guarda cada aprendizaje con fecha y fuente, y marca lo que quedó viejo cuando cambia el meta.', cuando: 'Cada vez que alguien aprende algo', habla: ['r2d2', 'gnk', 'yoda', 'windu', 'thrawn', 'quigon'], mide: 'Material sin ver al final del día, y datos vigentes', porque: 'Guarda registros y enseña a los Jedi desde hace siglos.' },

  windu:    { n: 'Mace Windu', eq: 'consejo', jefe: true, rol: 'Líder del Consejo Jedi', hace: 'Busca dos cosas: conocer a fondo cada mazo tuyo viéndolo en acción, y encontrar cambios que suban su chance de ganar. Decide qué mazo estudia primero y contra qué rival.', cuando: 'En cada vuelta, después de R2-D2', habla: ['yoda', 'r2d2', 'thrawn', 'quigon', 'MIOS'], mide: 'Cuánto subió en la semana la chance de cada mazo tuyo, y cuánto más lo conocemos', porque: 'Es del Consejo y es exigente: no regala un diez.' },
  jocasta:  { n: 'Jocasta Nu', eq: 'consejo', rol: 'Reglas y legalidad', hace: 'Lee las reglas, las aclaraciones oficiales y las suspensiones. Revisa que cada consejo y cada cambio de lista sea legal antes de que te llegue. Cuando un agente no entiende cómo funciona una carta o un combo, se lo explica con el texto y la regla.', cuando: 'Antes de cada consejo, y cuando cambia una regla', habla: ['windu', 'thrawn', 'c3po', 'grogu', 'MIOS'], mide: 'Consejos que te llegaron sin un error de reglas', porque: 'Cuida los archivos del Templo Jedi: si algo está escrito, sabe dónde.' },
  vacante:  { n: 'Próximo mazo', eq: 'consejo', rol: 'Un lugar libre', hace: 'Windu crea un agente nuevo cada vez que aprobás un mazo que te trajo Qui-Gon.', cuando: 'Cuando lo aprobás', habla: ['windu', 'quigon'] },
  dojo:     { n: 'Dojo', eq: 'consejo', rol: 'Donde se cruzan', hace: 'Tu mazo y el espía de un rival repasan partidas reales, mano por mano, hasta encontrar qué cambiar. Si autorizás una batalla, además se enfrentan en la mesa.', cuando: 'Cuando Windu pide un cruce o autorizás una batalla', habla: ['dooku', 'MIOS', 'ESPIAS'], mide: 'Consejos que mejoraron un cruce' },

  thrawn:   { n: 'Thrawn', eq: 'mando', jefe: true, rol: 'Líder del High Command', hace: 'Elige los mazos más jugados del meta y exige que su espía los conozca a fondo y siga sumando. Si aparece un rival nuevo, propone crear otro espía.', cuando: 'En cada vuelta, después de R2-D2', habla: ['yoda', 'r2d2', 'windu', 'k2so', 'ESPIAS'], mide: 'El rival importante que menos conocemos', porque: 'Estudia a su rival hasta entenderlo mejor que él mismo.' },

  quigon:   { n: 'Qui-Gon', eq: 'sense', jefe: true, rol: 'Líder de Sense the Force', hace: 'Te conoce: qué te divierte, qué cartas tenés y qué mazo te puede sorprender. Elige por dos cosas juntas: cuánto te gustaría y cuánto gana.', cuando: 'En cada vuelta, después de R2-D2', habla: ['yoda', 'r2d2', 'windu', 'ahsoka', 'grievous', 'anakin', 'han', 'nala'], mide: 'Mazos que te recomendó y terminaste jugando', porque: 'Escucha lo que otros pasan por alto.' },
  ahsoka:   { n: 'Ahsoka', eq: 'sense', rol: 'Tus gustos', hace: 'Aprende de tus respuestas y de tus partidas qué estilo, qué dinámicas y qué personajes te gustan. Con eso dice cuánto te gustaría cada mazo, de 0 a 100.', cuando: 'En cada vuelta, y cuando contestás o jugás', habla: ['quigon', 'grogu', 'anakin'], mide: 'Qué tan cerca estuvo de lo que después te gustó', porque: 'Aprendió a confiar en lo que siente, no en lo que le dicen.' },
  grievous: { n: 'Grievous', eq: 'sense', rol: 'Tu colección', hace: 'Lleva las S, R y L que cargás en swudb. Da por hecho que tenés todas las C y U, salvo que le avises.', cuando: 'Cuando cambia tu colección', habla: ['quigon', 'anakin', 'han', 'nala'], mide: 'Cartas bien contadas', porque: 'Colecciona trofeos: nunca pierde de vista una pieza.' },
  anakin:   { n: 'Anakin', eq: 'sense', rol: 'Mazos nuevos', hace: 'Arma y busca mazos que te gusten y que además ganen, para probar en Karabast hoy mismo o para llevar al weekly del sábado.', cuando: 'Cualquier día, cuando encuentra uno para vos', habla: ['quigon', 'ahsoka', 'grievous', 'l337'], mide: 'Mazos nuevos que probaste', porque: 'De chico ya armaba droides y carreras con repuestos.' },
  han:      { n: 'Han Solo', eq: 'sense', rol: 'Compra y venta', hace: 'Revisa el grupo de WhatsApp y avisa si alguien vende lo que buscás. Arma los carteles de «se busca». No compra.', cuando: 'Cuando hay mensajes nuevos', habla: ['quigon', 'grievous', 'grogu'], mide: 'Cartas conseguidas al precio que querías', porque: 'Contrabandista con contactos: sabe quién vende qué.' },
  nala:     { n: 'Nala Se', eq: 'sense', rol: 'Proxies', hace: 'Prepara el archivo para imprimir las cartas que te faltan mientras las conseguís.', cuando: 'Cuando elegís qué proxiar', habla: ['quigon', 'grievous'], mide: 'Mazos listos para practicar', porque: 'Viene de Kamino, el planeta de los clones. Acá clona cartas.' }
};
const COLOR_DE = c => ['azul', 'verde', 'rojo', 'amarillo'].includes(c) ? c : 'gris';
function agente(id) {
  const j = ajusteDe(id), cambio = Object.fromEntries(['rol', 'hace', 'cuando', 'mide'].filter(k => texto(j[k])).map(k => [k, texto(j[k], 500)])), a = AGENTES[id]; if (a) return { id, color: EQUIPOS[a.eq].color, ...a, ...cambio };
  const m = mazo(id); if (!m && j.n && EQUIPOS[j.eq]) return { id, n: texto(j.n, 40), eq: j.eq, color: EQUIPOS[j.eq].color, rol: '', hace: '', cuando: '', porque: texto(j.porque, 300), ...cambio, habla: [...new Set([JEFES[j.eq], ...lista_(j.habla).map(x => texto(x, 30))])].filter(x => x && x !== id).slice(0, 12) };
  if (!m) return { id, n: texto(id, 40) || 'Alguien', eq: 'centro', color: 'gris', rol: '', hace: '', cuando: '', habla: [] };
  const c = COLOR_DE(m.c), base = { id, n: m.n, color: c, lider: m.l, mazo: true, porque: 'Es el líder del mazo y el color de su base.' };
  if (m.mio) return { ...base, eq: 'consejo', rol: 'Tu mazo', hace: 'Estudia sus triunfos y sus derrotas, hace la matemática de tu lista y busca sus combos. Arma su mano por mano y su side contra cada rival, y escribe la hoja con la que juega en el Dojo. Charla con los espías del High Command, mira cómo jugaste y corrige con cada lección que le das.', cuando: 'Cuando Windu lo llama, cada vez que traés una partida y cada vez que le dejás una lección', habla: ['windu', 'dooku', 'bb8', 'jocasta', 'ESPIAS'], mide: 'Cuánto lo conocemos y cuánto sube su chance de ganar', ...cambio };
  return { ...base, eq: 'mando', rol: espias().includes(id) ? 'Espía de ese mazo' : 'Rival sin espía propio', hace: `Conoce cómo gana y cómo pierde ${m.n}, la matemática de su lista, sus combos, qué cartas le duelen y de cuáles cuidarte. Escribe la hoja con la que la IA lo juega contra vos en el Dojo, y charla con los agentes de tus mazos para que sepan cómo ganarle.${m.uso ? ` Es ${num(m.uso)} de cada 100 partidas del meta.` : ''}`, cuando: 'En cada vuelta que trae algo de su mazo', habla: ['thrawn', 'dooku', 'bb8', 'MIOS'], mide: 'Cuánto conoce a ese mazo, de 0 a 10', ...cambio };
}
const colorDe = id => agente(id).color;
const hablaCon = id => [...new Set((agente(id).habla || []).flatMap(x => x === 'MIOS' ? misMazos() : x === 'ESPIAS' ? espias() : [x]))];
const cuantosSomos = () => Object.keys(JEFES).reduce((s, k) => s + plantel(k).length + 1, 3);

const MODOS = {
  recruiting: { n: 'Recruiting', d: 'Buscar mazos nuevos que te gusten', primero: ['anakin', 'ahsoka', 'grievous', 'l337'], t: 'Qui-Gon va primero en la fila. Tus mazos siguen estudiando con lo que sobra de cada vuelta.' },
  entrenamiento: { n: 'Entrenamiento', d: 'Conocer cada mazo tuyo para elegir el principal', primero: ['MIOS', 'bb8'], t: 'Tus mazos estudian en cada vuelta. Si aparece uno nuevo que te va a encantar, Qui-Gon te avisa igual, cualquier día.' },
  competencia: { n: 'Competencia', d: 'Un solo mazo, camino al top 8', primero: ['PRINCIPAL', 'mace', 'lando', 'hemlock'], t: 'Tu mazo principal va primero en cada vuelta y pasa todos los días por el dojo. Los demás estudian con lo que sobra.' }
};
const modo = () => { const k = doc('ajuste/general')?.modo; return MODOS[k] ? k : 'entrenamiento'; };
const principal = () => { const k = doc('ajuste/general')?.principal; return esMio(k) ? k : misMazos()[0] || ''; };
const primeros = k => [...new Set(MODOS[k].primero.flatMap(x => x === 'MIOS' ? misMazos() : x === 'PRINCIPAL' ? [principal()].filter(Boolean) : [x]))];

/* historias del mapa: quiénes hablan, a quién y qué dicen. TU = tu mazo principal */
const HISTORIAS = [
  { id: 'vuelta', n: 'Una vuelta', pasos: [
    [['huyang'], ['r2d2'], 'Huyang le pasa a R2-D2 todo lo nuevo que nadie leyó ni vio: videos, partidas, tablas, noticias y lo que le dejaste vos.'],
    [['windu', 'thrawn', 'quigon'], ['r2d2'], 'Cada líder pide lo que le falta: Windu, partidas de tus mazos; Thrawn, material de un rival que conoce poco; Qui-Gon, mazos raros.'],
    [['r2d2'], ['k2so', 'bb8', 'c3po', 'l337'], 'R2-D2 reparte según los pedidos, el modo y el momento de la semana, y suma lo que nadie pidió. Deja escrito qué va primero y por qué: es el plan que ves en esta página. Si algo no cierra, Yoda desempata mirando tu objetivo.'],
    [['bb8'], ['TU', 'vader', 'boba'], 'BB-8 mira primero los videos comentados y manda cada partida a los dos especialistas que aparecen en ella.'],
    [['windu', 'thrawn', 'quigon'], ['yoda'], 'Cada líder le resume a Yoda lo que aprendió su equipo.'],
    [['gnk'], ['r2d2'], 'GNK mira el cupo y cierra la vuelta: queda anotado qué se hizo y qué falta. Si sobra cupo, arranca otra, sin gasto extra.'],
    [['yoda', 'grogu'], ['vos'], 'Si algo vale la pena, Yoda te escribe en el momento, sea lunes o sábado. Grogu junta las dudas y te hace pocas preguntas, cortas.'] ] },
  { id: 'ciclo', n: 'El ciclo de aprendizaje', pasos: [
    [['bb8'], ['TU'], 'BB-8 ve algo raro en una partida tuya: una carta pegó cuatro veces en la misma mano. Se la lleva al agente de ese mazo.'],
    [['TU'], ['jocasta'], 'El agente lee las cartas y arma una explicación. Jocasta Nu revisa que las reglas lo permitan.'],
    [['grogu'], ['vos'], 'Grogu te pregunta si es así, o te pide que lo expliques. Con tu sí, queda como combo confirmado.'],
    [['TU'], ['windu'], 'Con eso cambia el plan: qué manos guardar, cuándo bajar cada carta, contra quién sirve.'],
    [['yoda'], ['vos'], 'Yoda te lo propone con un pronóstico: cuánto debería subir y en cuántas partidas se mide.'],
    [['vos'], ['TU'], 'Jugás y traés tus partidas. La app mira sola en cuáles lo aplicaste y cómo te fue.'],
    [['windu'], ['huyang'], 'Si se cumplió, queda guardado como dato. Si no, se anota qué se corrige, y eso cambia lo que se mira en la próxima vuelta.'] ] },
  { id: 'leccion', n: 'Una lección tuya', pasos: [
    [['vos'], ['dooku'], 'Mirás una partida del Dojo y ves una jugada mal hecha. La tocás y le decís a Dooku qué hubieras hecho vos, y por qué.'],
    [['dooku'], ['TU'], 'Dooku te contesta ahí mismo y le lleva la lección al agente de ese mazo, con la mesa tal como estaba.'],
    [['TU'], ['jocasta'], 'El agente corrige su hoja. Si la duda es de reglas, la revisa Jocasta Nu.'],
    [['TU'], ['dooku'], 'La IA vuelve a esa misma mesa con la hoja corregida. Si ahora juega lo que le enseñaste, la lección queda aprendida.'],
    [['dooku'], ['TU', 'mace'], 'Dooku también critica por su cuenta, de los dos lados, y busca errores que se repiten en varios mazos.'],
    [['dooku'], ['grogu'], 'Si Dooku y el agente no se ponen de acuerdo, no lo deciden solos.'],
    [['grogu'], ['vos'], 'Grogu te cuenta las dos miradas y te pregunta quién tiene razón.'] ] },
  { id: 'sugerido', n: 'Lo que dejás vos', pasos: [
    [['vos'], ['r2d2'], 'Dejás un enlace en Hyperspace: un video, una partida, una nota.'],
    [['r2d2'], ['gnk'], 'R2-D2 le pregunta a GNK si queda cupo hoy. Si no queda, pasa a la cola de mañana, primero en la fila.'],
    [['r2d2'], ['bb8', 'c3po'], 'Lo estudia quien corresponde: BB-8 si es una partida, C-3PO si es una noticia.'],
    [['r2d2'], ['windu', 'thrawn', 'quigon'], 'Con lo que encontró, R2-D2 decide si a alguien le sirve. Si no le sirve a nadie, también te lo dice.'],
    [['r2d2'], ['vos'], 'En tu lista queda qué se aprendió y a quién le llegó.'] ] },
  { id: 'nadie', n: 'Lo que nadie pidió', pasos: [
    [['thrawn'], ['r2d2'], 'Thrawn pide lo que ya sabe que le falta: partidas nuevas de cuatro cruces.'],
    [['r2d2'], ['bb8', 'k2so'], 'R2-D2 cumple, y además guarda una parte del cupo para mirar lo que no está en la lista de nadie.'],
    [['k2so'], ['r2d2'], 'En esa reserva, K-2SO encuentra un mazo nuevo que gana más de lo esperado.'],
    [['r2d2'], ['thrawn'], 'R2-D2 se lo lleva a Thrawn, que no podía pedirlo porque no sabía que existía.'],
    [['r2d2'], ['quigon'], 'También se lo muestra a Qui-Gon: lo que para Thrawn es un rival, para vos puede ser un mazo divertido.'],
    [['thrawn', 'quigon'], ['yoda'], 'Thrawn propone crearle un espía, Qui-Gon lo suma a tus candidatos y Yoda te cuenta las dos cosas.'] ] },
  { id: 'chance', n: 'Subir la chance', pasos: [
    [['windu'], ['TU'], 'Windu mira en qué rival se pierden más puntos: el que más te cruzás y menos le ganás.'],
    [['thrawn'], ['mace'], 'Le pide a Thrawn el espía de ese rival, con sus partidas ganadas y perdidas.'],
    [['TU', 'mace'], ['dooku'], 'Los dos charlan, y en el Dojo Dooku los pone frente a frente. Buscan qué cambiar: una carta, el side o la forma de jugarlo.'],
    [['windu'], ['yoda'], 'Windu calcula cuánto subiría tu chance y se lo cuenta a Yoda.'],
    [['yoda'], ['vos'], 'Yoda te lo propone con las partidas que lo respaldan. Vos lo probás.'],
    [['vos'], ['windu'], 'Con tus resultados se vuelve a calcular. Así se mide a Windu: cuánto subió la chance en la semana.'] ] },
  { id: 'mazo', n: 'Un mazo para vos', pasos: [
    [['l337'], ['quigon'], 'L3-37 encuentra un mazo poco jugado que gana más de lo que se esperaba.'],
    [['quigon'], ['ahsoka'], 'Ahsoka dice cuánto te gustaría, de 0 a 100: mira el estilo, las dinámicas y los personajes que trae.'],
    [['quigon'], ['grievous'], 'Grievous cuenta cuántas de sus cartas ya tenés.'],
    [['anakin'], ['yoda'], 'Anakin lo suma al gráfico de Mazos nuevos: cuánto gana y cuánto te gustaría. Si es alto en las dos cosas, lo propone para Karabast ese mismo día, aunque sea lunes y te falten cartas. Si las tenés todas, sirve también para el weekly.'],
    [['yoda'], ['vos'], 'Yoda te lo propone y vos decidís.'],
    [['windu'], ['vacante'], 'Si te gustó y lo aprobás, Windu le crea su propio agente en el Consejo.'] ] },
  { id: 'carta', n: 'Una carta', pasos: [
    [['grievous'], ['han'], 'Grievous ve que te faltan dos legendarias para el mazo que aprobaste.'],
    [['han'], ['quigon'], 'Han Solo revisa el grupo de compra y venta. Alguien ofrece una de las dos.'],
    [['grogu'], ['vos'], 'Grogu te pregunta si ese precio te sirve. Comprar, comprás vos.'],
    [['han'], ['yoda'], 'Para la otra carta, Han arma un cartel de «se busca» listo para mandar al grupo.'],
    [['nala'], ['yoda'], 'Mientras tanto, Nala Se deja lista la hoja de proxies con las que elegiste.'],
    [['vos'], ['grievous'], 'Cuando la conseguís, Grievous la suma a tu colección y Han deja de buscarla.'] ] },
  { id: 'mejora', n: 'La mejora', pasos: [
    [['thrawn'], ['yoda'], 'Un líder propone un cambio en su equipo: un agente nuevo, otra frecuencia, otra pregunta.'],
    [['windu', 'quigon', 'r2d2'], ['yoda'], 'Los otros líderes también mandan ideas.'],
    [['gnk'], ['yoda'], 'GNK calcula cuánto costaría cada una.'],
    [['yoda'], ['vos'], 'Yoda te trae las dos mejores, con el motivo y el costo.'],
    [['vos'], ['yoda'], 'Vos aprobás o no. Nada cambia sin tu sí.'],
    [['huyang'], ['yoda'], 'A las dos semanas, Huyang compara antes y después. Si no mejoró, se vuelve atrás.'] ] }
];
const actores = l => [...new Set(l.map(x => x === 'TU' ? principal() || 'vacante' : x))];
