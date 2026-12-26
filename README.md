# Holocrón

Una app para entrenar mazos de Star Wars: Unlimited con un equipo de agentes. Funciona en la computadora y en el celular, también sin internet, y todos los equipos comparten la misma memoria.

Página: https://facuysasa.github.io/holocron/

## Qué hace

- **Mis mazos**: de cada uno, cuánto se lo conoce y qué tan bueno es, con las partidas en que se basa cada número.
- **Tu mazo contra cada rival**: cómo ganarle, de qué cartas cuidarse, el side y una partida ganada y una perdida, mano por mano.
- **Consejos que se miden solos**: cada uno sale con un pronóstico, y la app revisa en tus partidas si lo aplicaste y si funcionó.
- **Dojo**: una mesa con las reglas completas para jugar contra una IA que maneja el mazo rival como lo escribió su agente, o para enfrentar a dos agentes y leer qué aprendieron. Una vez por semana mide si la IA juega mejor que el primer día.
- **Combos**: busca en cada partida las cartas que juntas hacen algo que solas no pueden.
- **Chat, reporte del día, mazos nuevos, cartas que te faltan** y hoja de proxies en tamaño real.

## Cómo está armada

| Parte | Qué es |
|---|---|
| Esta carpeta | La app. HTML, CSS y JavaScript sin nada que instalar ni compilar |
| `dojo/` | La mesa y la IA. `dojo/motor` es una copia modificada del motor abierto de [Karabast](https://github.com/SWU-Karabast/forceteki), licencia MIT; `dojo/receta` dice cómo se arma |
| `grok/base.sql` | La memoria compartida, para un proyecto gratis de [Supabase](https://supabase.com) |
| `grok/holocron.mjs` | La herramienta con la que los agentes leen y escriben. Necesita Node 18 o más nuevo |
| `grok/CONTRATO.md` | Las reglas de trabajo de los agentes |
| `grok/PROMPT.md` | El mensaje para armar el equipo en Grok Bot |

## Ponerla en marcha

1. En Supabase, creá un proyecto gratis y corré `grok/base.sql` en el SQL Editor.
2. Abrí la página, entrá a Conexión y pegá la dirección del proyecto y su clave pública. El primer equipo queda aprobado; los demás entran con un código de seis letras.
3. En el celular, abrí el enlace que da la app y elegí «Agregar a inicio».
4. En Conexión, copiá el mensaje para Grok Bot y mandáselo.

## Qué es público y qué no

Acá hay solamente código y datos públicos del juego. Los mazos, las partidas, las fotos y lo que aprenden los agentes viven en tu base, y cada equipo tiene su propia llave, que se puede revocar.

## De dónde salen los datos

Resultados de torneos de [SWU Meta Stats](https://swumetastats.com), listas de [swudb](https://swudb.com), dibujos de cartas de [SWU-DB](https://www.swu-db.com) y partidas de [KaraBuddy](https://karabuddy.app). Para armar la hoja de Word, los dibujos pasan por [wsrv.nl](https://wsrv.nl), que solo recibe qué carta es.

Proyecto personal y sin fines comerciales, sin relación con Lucasfilm, Disney ni Fantasy Flight Games. Star Wars: Unlimited y sus cartas son de sus dueños.
