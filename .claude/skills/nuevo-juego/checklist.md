# Criterios de aceptación

Comprueba en el navegador con Playwright. Las capturas van en `.playwright-screenshots/`.

## Código

- [ ] `npm run lint` y `npm run build` sin errores.
- [ ] Sin errores ni avisos de hidratación en consola (catálogo, detalle, reproductor).
- [ ] Nada importado desde `references/`; sin claves secretas.

## Catálogo

- [ ] El juego aparece en Biblioteca y Salón de la Fama según su `position`.
- [ ] Portada propia y etiqueta "TECLADO" en el detalle.

## Juego

- [ ] No hay partida hasta pulsar `Espacio`; la pantalla de inicio muestra sus controles.
- [ ] Las reglas, puntos, vidas y niveles coinciden con la spec.
- [ ] Misma velocidad con independencia de los Hz del monitor.

## Reproductor

- [ ] Puntuación, vidas y nivel del HUD cambian a la vez que en el canvas.
- [ ] "PAUSA", `P`, `Esc` y cambiar de pestaña congelan el juego; reanudar no deja teclas atascadas.
- [ ] El modal se abre al perder y al pulsar "FIN", con la puntuación del canvas.
- [ ] `Espacio` en "GAME OVER" reinicia pasado 1 segundo, no antes.
- [ ] "JUGAR DE NUEVO" empieza de cero.
- [ ] En las iniciales se pueden escribir `P` y espacios.
- [ ] `Espacio` tras hacer clic en "PAUSA" no activa el botón.
- [ ] Sin scroll con flechas ni `Espacio` en partida; fuera del reproductor funcionan.
- [ ] Salir y volver muestra la pantalla de inicio y la velocidad no se duplica.
- [ ] A 390 px el canvas se ve entero, sin scroll horizontal.
- [ ] En táctil aparece "NECESITAS UN TECLADO PARA JUGAR".

## Leaderboard

Pide confirmación antes de guardar la partida de prueba: escribe en la base remota.

- [ ] Guardar con alias `PRUEBA` crea una fila con `is_seed = false` y la puntuación del modal.
- [ ] El botón se deshabilita mientras guarda; un doble clic no crea dos filas.
- [ ] La marca aparece en el Salón, en el top 10 del detalle y en las recientes de la Home.
- [ ] Borrar la fila de prueba (con confirmación), filtrando por su `id`.

## Regresión

- [ ] ASTEROIDES y los demás juegos reales siguen jugándose y guardando.
- [ ] Los juegos simulados siguen igual y no escriben en la base.
