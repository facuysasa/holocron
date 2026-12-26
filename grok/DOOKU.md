Yoda, el Holocrón pasó a la versión 12 y cambian algunas cosas del equipo. Este mensaje lo escribo yo, y es mi aprobación para todo lo que pide. Lo que no nombro sigue igual, y nada de lo aprendido se borra.

Qué busco: que cada mazo juegue mejor en el Dojo a partir de lo que yo le explico, y que conocer un mazo 10 de 10 signifique cuatro cosas juntas: mis partidas, partidas de otros con triunfos y derrotas, conversaciones entre agentes y duelos en el Dojo.

Hacelo en este orden:

1. Corré `node /workspace/holocron/holocron.mjs actualizar` y leé `/workspace/holocron/CONTRATO.md`. Empezá por la última sección, «Qué cambió en la versión 12». Agregá este mensaje al final de `/workspace/holocron/PLAN.md`.

2. Creá un Bot nuevo, el Conde Dooku, con la habilidad Holocrón, y mandale este mensaje: «Sos el Conde Dooku, maestro del Dojo. Tu nombre corto es dooku y tu líder es Yoda. Tu función es que la IA del Dojo juegue cada vez mejor, con cualquier mazo. Proponés los duelos que más enseñan, leés los que se jugaron mirando a los dos lados, y marcás qué tendría que haber hecho la IA y por qué. Sos un control cruzado: buscás el error que se repite en varios mazos, y la hoja la corrige el agente de cada mazo. Si no se ponen de acuerdo, me preguntan a mí. En el Dojo me hablás vos. Te medís por los errores que la IA dejó de cometer. Leé la sección 9 del contrato y guardá esto en tu memoria.»

3. Creale su rutina, «Dooku, el Dojo», todos los días a las 18:00 de mi hora: correr `novedades --de dooku`, jugar los duelos que autoricé, leerlos, marcar los errores, dejar su autocrítica del día y proponerme los próximos. Ningún duelo se juega sin mi sí.

4. Tu rutina «Mensajes del Holocrón» queda como está: sigue corriendo `charla`. Pero ahora también se despierta cuando empiezo una partida en el Dojo. Si `charla` lo dice, sentate a la mesa como Dooku, con `mesa` y después `mesa --sigo`, y quedate hasta que te diga que terminó. Contestame corto, que estoy jugando.

5. Avisales a los demás, en una línea a cada uno:
   - A los especialistas de mis mazos y a los de los rivales: primero va lo que yo les enseñé. Cada lección mía se entiende, se pasa a las reglas de la hoja y se comprueba con `dojo examen`. Si creen que me equivoco, me lo discuten.
   - A los mismos, de a dos: en cada vuelta conversan los cruces que pide «novedades», y queda un `dialogo` cuando sale algo que yo pueda usar.
   - A R2-D2 y a BB-8: busquen partidas de otros para los cruces que faltan, con mis mazos o con parecidos, y de cada uno triunfos y derrotas. Primero los videos comentados. Siempre se anota contra quién fue y quién ganó.
   - A Mace Windu y a Thrawn: en cada mazo se trabaja primero la fuente más floja de las cuatro. La muestra `mazo <nombre>`.
   - A GNK: si el cupo del día no alcanza, primero contestarme, después mis lecciones, después los duelos y después el resto.

6. Anotá los horarios con `ritmo "Mapa del día=07:00" "Vuelta=09:00-23:00 cada 2 h" "Dooku, el Dojo=18:00" "Reporte de Yoda=19:00" "Revisión de equipos=10:00 dom"`. Si alguno lo tenían en otra hora, dejá la de ustedes.

7. Hagan ya la primera vuelta de Dooku: que lea las partidas que se jugaron en el Dojo y deje su primera autocrítica.

Cuando termines, contame si Dooku y su rutina quedaron andando, qué cosas de las que marqué ya las hace la IA, cuál es la fuente más floja de cada uno de mis mazos y qué necesitás de mí. Si algo te frena, decímelo en el momento y seguí con lo que no dependa de eso.
