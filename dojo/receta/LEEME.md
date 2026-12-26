# De dónde sale el motor del Dojo

`dojo/motor/motor.mjs` es el motor de reglas de [Karabast](https://github.com/SWU-Karabast/forceteki), que es de código abierto con licencia MIT. Los autores y la licencia están en `dojo/motor/LICENCIA`. Acá corre una copia propia, dentro de tu navegador. El Dojo nunca entra a karabast.net.

La copia está modificada. Los cambios están en `parches.mjs`, uno por uno. No tocan ninguna regla: dejan que la IA pruebe una jugada y vuelva atrás en un instante, y hacen que las mismas decisiones den siempre la misma partida.

`dojo/motor/cartas.json` tiene los datos de juego de cada carta (costo, fuerza, vida, rasgos y palabras clave), sin su texto. Salen de la base oficial, con el mismo script que usa el motor.

## Rehacerlo

En GitHub, pestaña Actions, «Motor del Dojo», «Run workflow». Tarda unos minutos. Baja el motor, le pone los cambios, prueba que conozca todos los mazos del meta y que las partidas se repitan iguales, y recién ahí lo guarda. Si algo falla, queda el que estaba.

Para pasar a una versión más nueva del motor, por ejemplo cuando sale una edición, se cambia `FORCETEKI` en `.github/workflows/motor.yml` por el commit que se quiera.

| Archivo | Qué hace |
|---|---|
| `cartas.cjs` | Baja los datos oficiales de las cartas |
| `recortar.mjs` | Deja solo lo que usan las reglas |
| `armar.mjs` | Junta el motor en un archivo, con los cambios de `parches.mjs` |
| `reemplazos/` | Lo poco que el motor usa de Node, hecho para el navegador |
| `probar.mjs` | La prueba antes de guardar |
