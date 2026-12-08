# SPEC 09 — Juego Snake jugable

> **Estado:** Aprobado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-08
> **Objetivo:** Convertir la entrada simulada SERPENTINA en SNAKE, un juego original de serpiente con muda, jugable en el reproductor y con ranking real.

## Por qué existe este spec

El catálogo tiene una entrada de serpiente, SERPENTINA, que es una partida simulada.
Pasa a llamarse SNAKE, con `id` `snake`.
La carpeta `references/source-assets/snake-assets/` trae frutas extraídas del Snake de Google, según el comentario de `sprites.js`, y por eso no se usan.
La mecánica de muda es propia: el jugador decide cuándo cambiar longitud por puntos.
Depende del SPEC 07 porque usa sus tipos comunes y su registro de juegos reales.

## Alcance

**Dentro:**

- Sustituir la entrada `serpentina` del catálogo por `snake`, con descripciones nuevas y la portada CSS rediseñada.
- Motor del juego en TypeScript, sin React.
- Serpiente en rejilla que come núcleos de energía y crece.
- Muda: soltar la mitad trasera a cambio de puntos, dejándola como obstáculo temporal.
- 3 vidas y niveles sin fin que suben la velocidad.
- Todo el arte dibujado por código en el canvas.
- Efectos de sonido generados con Web Audio, con la tecla `M` para silenciarlos.
- Migración que crea `snake` como `playable`, le pasa las puntuaciones de `serpentina` y borra la fila antigua.
- Puntuaciones reales guardadas con `saveScore`, sin cambios en la infraestructura del SPEC 06.

**Fuera de alcance (para specs futuros):**

- Usar los archivos de `references/source-assets/` o cualquier otro sprite.
- Muros fijos, portales, núcleos especiales y multiplicadores.
- Ratón, controles táctiles y gamepad.
- Música, control de volumen y recordar el silencio entre sesiones.
- Elegir el nivel inicial.
- Cambios en el esquema de la base de datos, en las políticas RLS o en `submit_score`.
- Hacer jugables otros juegos.
- Configurar un test runner.

## Modelo de datos

### Entrada del catálogo

Fila nueva de `public.games`, que sustituye a `serpentina`.

| Campo        | Valor                                                                                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `snake`                                                                                                                                                                    |
| `title`      | `SNAKE`                                                                                                                                                                    |
| `short_desc` | `Crece, muda y no te muerdas.`                                                                                                                                             |
| `long_desc`  | `Una serpiente de luz devora núcleos magenta. Muda para soltar media cola y cobrarla: cuanto más larga, más paga. Lo que sueltas queda como obstáculo durante un momento.` |
| `cat`        | `ARCADE`                                                                                                                                                                   |
| `cover`      | `cover-snake`                                                                                                                                                              |
| `color`      | `green`                                                                                                                                                                    |
| `position`   | `4` (la que ocupaba `serpentina`)                                                                                                                                          |
| `playable`   | `true`                                                                                                                                                                     |

### Contrato del motor

Usa los tipos de `lib/games/types.ts`.

```ts
export function createSnakeEngine(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

### Tablero

Coordenadas lógicas de 800×600.

| Elemento          | Medida                                     |
| ----------------- | ------------------------------------------ |
| Franja del HUD    | 800×50, arriba                             |
| Rejilla           | 32×22 celdas de 25 px, debajo del HUD      |
| Serpiente inicial | 4 segmentos en el centro, hacia la derecha |
| Núcleo            | uno a la vez, en una celda libre al azar   |

El HUD del canvas muestra puntuación, nivel, vidas, longitud, el valor actual de la muda y el aviso de sonido silenciado.

### Movimiento

- La serpiente avanza de celda en celda a `min(16, 7 + 0.8 × (nivel − 1))` celdas por segundo.
- No se puede invertir la dirección.
- Se guardan hasta 2 giros pendientes, uno por paso.
- La cabeza puede entrar en la celda que la cola libera en ese mismo paso.

### Núcleos y niveles

| Concepto          | Valor          |
| ----------------- | -------------- |
| Puntos por núcleo | `10 × nivel`   |
| Crecimiento       | 2 segmentos    |
| Subida de nivel   | cada 5 núcleos |

- El núcleo que completa los 5 puntúa con el nivel anterior.
- Los niveles no tienen fin y no añaden muros.

### Muda

| Concepto           | Valor                                       |
| ------------------ | ------------------------------------------- |
| Longitud mínima    | 8 segmentos                                 |
| Segmentos soltados | `n = floor(longitud / 2)`, desde la cola    |
| Puntos             | `5 × n²`                                    |
| Duración del resto | 6 segundos, con parpadeo en los últimos 1.5 |

- Con menos de 8 segmentos, `Espacio` no hace nada.
- Los segmentos soltados quedan como obstáculo en sus celdas.
- El crecimiento pendiente no cuenta para `n` y se conserva.
- Puede haber varios restos a la vez, cada uno con su tiempo.
- Los núcleos no aparecen sobre un resto.

### Vidas y fin

- Chocar con el borde, con el propio cuerpo o con un resto quita una vida.
- Al perder una vida la serpiente reaparece con 4 segmentos en el centro y desaparecen los restos.
- La puntuación, el nivel y los núcleos acumulados se conservan.
- Si el núcleo queda en la fila de reaparición, se mueve a otra celda.
- Al empezar la partida y cada vida, la serpiente espera 1.5 segundos antes de moverse.
- La partida termina al perder la última vida, o si no queda ninguna celda libre para el núcleo.
- La puntuación se limita a 10 000 000.

### Colores

| Elemento               | Color     |
| ---------------------- | --------- |
| Fondo                  | `#000`    |
| Borde y textos del HUD | `#00f5ff` |
| Cuerpo de la serpiente | `#00ff88` |
| Cabeza                 | `#ffffff` |
| Núcleo                 | `#ff006e` |
| Restos de la muda      | `#f5ff00` |

### Sonido

Se genera con osciladores de Web Audio, sin archivos.
Hay un efecto distinto para comer un núcleo, mudar (más largo cuanto mayor es `n`), subir de nivel, perder una vida y terminar la partida.
El contexto de audio se crea o reanuda con la primera pulsación del jugador, se suspende en pausa y se cierra en `destroy`.

### Semilla

Las 12 puntuaciones de ejemplo de `serpentina`, entre `3667` y `7820`, pasan a `snake` cambiando su `game_id`.
Su escala encaja con las reglas nuevas y sus valores no cambian.

### Migración

`scores.game_id` referencia a `games.id` y `position` es única, así que la migración sigue este orden en una sola transacción:

1. Mover `serpentina` a una posición libre.
2. Insertar `snake` en la posición `4`.
3. Cambiar el `game_id` de las puntuaciones de `serpentina` a `snake`.
4. Borrar la fila `serpentina`.

## Comportamiento del reproductor

| Situación                            | Resultado                                                                         |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| Entrar en `/juegos/snake/jugar`      | "PULSA ESPACIO PARA JUGAR" con los controles; HUD con 0 puntos, 3 vidas, nivel 01 |
| `Espacio` en la pantalla de inicio   | Empieza la partida, sin mudar                                                     |
| Flechas o `W` `A` `S` `D`            | Cambian la dirección                                                              |
| `Espacio` en partida                 | Muda, si hay 8 segmentos o más                                                    |
| `M`                                  | Silencia o reactiva el sonido                                                     |
| "PAUSA", `P`, `Esc` o pestaña oculta | El juego, los restos y el sonido se congelan y aparece "EN PAUSA"                 |
| "REANUDAR", `P` o `Esc` en pausa     | La partida sigue donde estaba                                                     |
| Perder la última vida o pulsar "FIN" | "GAME OVER" en el canvas y modal con la puntuación final                          |
| "JUGAR DE NUEVO"                     | Empieza una partida nueva directamente                                            |
| `Espacio` en "GAME OVER"             | Pasado 1 segundo, empieza una partida nueva y el modal se cierra                  |
| "GUARDAR PUNTUACIÓN"                 | Guarda con `saveScore`, con los estados del SPEC 06                               |
| "SALIR" o navegar fuera              | El bucle y el audio se detienen; al volver aparece la pantalla de inicio          |

Controles de la pantalla de inicio: `← ↑ ↓ → / WASD` MOVER, `ESPACIO` MUDAR, `M` SONIDO, `P / ESC` PAUSA.

## Archivos

| Archivo                                                | Contenido                                                 |
| ------------------------------------------------------ | --------------------------------------------------------- |
| `lib/games/snake/entities.ts`                          | Nuevo: rejilla, serpiente, muda, restos, núcleos y puntos |
| `lib/games/snake/engine.ts`                            | Nuevo: estado, entrada, dibujo, sonido y bucle            |
| `components/games/SnakeGame.tsx`                       | Nuevo: canvas y ciclo de vida del motor                   |
| `supabase/migrations/<YYYYMMDDHHMMSS>_juego_snake.sql` | Nuevo: sustituye `serpentina` por `snake`                 |
| `components/games/registry.ts`                         | Se modifica: entrada `snake`                              |
| `app/globals.css`                                      | Se modifica: `cover-snake` rediseñada y `snake-canvas`    |

`components/GamePlayer.tsx` y `app/juegos/[id]/page.tsx` no cambian.
`references/` no se modifica ni se importa.
`lib/supabase/database.types.ts` no se regenera, porque el esquema no cambia.

## Plan de implementación

Cada paso deja la aplicación compilando.

1. Leer las guías relevantes de `node_modules/next/dist/docs/` y usar `/frontend-design` para la portada y el dibujo del juego.
2. Crear `lib/games/snake/entities.ts` con movimiento, choques, muda, niveles y puntos, como funciones sin canvas. Comprobar los casos de las reglas con un script temporal fuera del repositorio.
3. Crear `lib/games/snake/engine.ts` con entrada, bucle de paso fijo, vidas y dibujo.
4. Añadir el sonido y la tecla `M` al motor.
5. Crear `components/games/SnakeGame.tsx`, registrarlo y actualizar `app/globals.css` según `.claude/skills/nuevo-juego/integration.md`.
6. Escribir la migración a partir de `.claude/skills/nuevo-juego/migration-template.sql`, con los pasos de la sección Migración. Enseñar el SQL, pedir confirmación porque borra una fila, aplicarla con `apply_migration` y ejecutar las comprobaciones y `get_advisors`. Reiniciar `npm run dev` para refrescar la caché.

## Criterios de aceptación

Se comprueban en el navegador con Playwright, con capturas en `.playwright-screenshots/`.

**Código**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Catálogo, detalle y reproductor no muestran errores ni avisos de hidratación en la consola.
- [ ] No hay nada importado ni copiado desde `references/`, ni claves secretas en el código o en el SQL.

**Catálogo**

- [ ] SNAKE está en cuarta posición en la Biblioteca (11 tarjetas) y en el Salón de la Fama.
- [ ] `/juegos/snake` muestra la portada nueva, las descripciones nuevas y la etiqueta "TECLADO".
- [ ] `snake` tiene `playable = true` y 12 filas semilla.
- [ ] No queda ninguna fila de `serpentina` en `games` ni en `scores`, y `/juegos/serpentina` responde 404.

**Juego**

- [ ] No hay partida hasta pulsar `Espacio`, y la pantalla de inicio muestra los 4 controles.
- [ ] Las flechas y `WASD` giran la serpiente, y no permiten invertir la dirección.
- [ ] Dos giros rápidos se aplican en dos pasos seguidos.
- [ ] En el nivel 1, comer un núcleo suma 10 y alarga 2 segmentos.
- [ ] Al quinto núcleo sube el nivel y aumenta la velocidad.
- [ ] Con 7 segmentos `Espacio` no hace nada.
- [ ] Con 8 segmentos la muda suma 80 y deja 4; con 20 suma 500 y deja 10.
- [ ] El resto parpadea y desaparece a los 6 segundos, y chocar con él antes quita una vida.
- [ ] Chocar con el borde o con el cuerpo quita una vida.
- [ ] Al reaparecer hay 4 segmentos, ningún resto, y se conservan puntos y nivel.
- [ ] Al perder la tercera vida termina la partida.
- [ ] `M` silencia y reactiva el sonido, y en pausa no suena nada.
- [ ] Los colores coinciden con la tabla de colores.
- [ ] La velocidad no depende de los Hz del monitor.

**Reproductor**

- [ ] Puntuación, vidas y nivel del HUD cambian a la vez que en el canvas.
- [ ] "PAUSA", `P`, `Esc` y cambiar de pestaña congelan el juego y el tiempo de los restos.
- [ ] El modal se abre al perder y al pulsar "FIN", con la puntuación del canvas.
- [ ] `Espacio` en "GAME OVER" reinicia pasado 1 segundo, no antes.
- [ ] "JUGAR DE NUEVO" empieza con 0 puntos, 3 vidas y nivel 01.
- [ ] En las iniciales se pueden escribir `P`, `M`, `W`, `A`, `S`, `D` y espacios.
- [ ] `Espacio` tras hacer clic en "PAUSA" no activa el botón.
- [ ] La página no hace scroll con flechas ni `Espacio` en partida, y fuera del reproductor sí funcionan.
- [ ] Salir y volver muestra la pantalla de inicio y la velocidad no se duplica.
- [ ] A 390 px el canvas se ve entero, sin scroll horizontal.
- [ ] En táctil aparece "NECESITAS UN TECLADO PARA JUGAR".

**Leaderboard**

Se pide confirmación antes de guardar la partida de prueba, porque escribe en la base remota.

- [ ] Guardar con alias `PRUEBA` crea una fila con `is_seed = false` y la puntuación del modal.
- [ ] El botón se deshabilita mientras guarda y un doble clic no crea dos filas.
- [ ] La marca aparece en el Salón, en el top 10 del detalle y en las recientes de la Home si entra en cada lista.
- [ ] La fila de prueba se borra por su `id`, con confirmación.

**Regresión**

- [ ] ASTEROIDES, CORTOCIRCUITO y REACTOR se siguen jugando y guardando.
- [ ] Los juegos simulados siguen igual y no escriben en la base.

## Decisiones tomadas y descartadas

- **No:** usar `fruits.png` ni `sprites.js`. Son arte del Snake de Google, no propio.
- **Sí:** diseño propio "Muda", dentro del género de la serpiente.
- **No:** "Sobrecarga" (multiplicador que decae) ni "Portales", las otras propuestas.
- **Sí:** reutilizar el hueco de SERPENTINA, que ya era la entrada de serpiente del catálogo.
- **Sí:** llamarlo SNAKE, con `id` `snake`. Es el nombre del género.
- **No:** cambiar solo el título y dejar `serpentina` en la URL y en los datos.
- **No:** entrada adicional que conviva con SERPENTINA.
- **Sí:** arte dibujado por código con la paleta del tema.
- **No:** sprites pixel art nuevos.
- **Sí:** 3 vidas. **No:** una sola vida.
- **Sí:** el borde mata. Hace la muda más arriesgada.
- **No:** atravesar los bordes.
- **Sí:** cobro cuadrático de la muda. Premia aguantar largo.
- **No:** 20 puntos por segmento, que no penaliza mudar a menudo.
- **Sí:** niveles que solo suben velocidad y valor del núcleo. **No:** muros fijos.
- **Sí:** flechas y `WASD`.
- **Sí:** efectos de sonido generados, como CORTOCIRCUITO y REACTOR.
- **Sí:** conservar la clase `cover-snake` y los valores de las puntuaciones semilla.
- **No:** editar la migración del SPEC 06. El cambio va en una migración nueva.

## Riesgos identificados

| Riesgo                                                          | Mitigación                                                                   |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Dos teclas entre pasos invierten la serpiente contra sí misma   | Validar cada giro contra el último giro encolado                             |
| El paso fijo se salta celdas tras un fotograma largo            | Acumulador con `dt` limitado a 0.05                                          |
| El cobro cuadrático dispara las puntuaciones y rompe la escala  | Constantes en `entities.ts`; revisar tras jugar                              |
| La semilla queda fuera de escala respecto a las partidas reales | Cambiar las filas semilla requiere confirmación                              |
| El navegador bloquea el audio sin una interacción previa        | Crear o reanudar el contexto en `keydown`; sin audio el juego funciona igual |
| El audio sigue sonando al pausar o salir                        | Suspender en `setPaused(true)` y cerrar en `destroy`                         |
| Con `cacheComponents` la página se oculta sin desmontarse       | `destroy` en la limpieza del efecto                                          |
| El modo estricto ejecuta los efectos dos veces                  | `destroy` cancela el `requestAnimationFrame` y quita los listeners           |
| `Espacio` activa el botón con foco                              | `blurOnClick` en `GamePlayer`                                                |
| Quedan giros pendientes tras pausar o perder el foco            | Vaciar la cola en `blur` y en `setPaused`                                    |
| Las capas CRT deforman el canvas                                | Comprobar a 1280 y 390 px                                                    |
| El cambio no aparece tras la migración por la caché             | Reiniciar `npm run dev` o recompilar                                         |
| Borrar `serpentina` pierde sus puntuaciones                     | Moverlas antes de borrar; la clave foránea impide borrar si queda alguna     |

## Lo que **no** está en este spec

- Sprites o archivos de imagen.
- Muros, portales, núcleos especiales y multiplicadores.
- Ratón, controles táctiles y gamepad.
- Música, volumen y silencio persistente.
- Nivel inicial a elegir.
- Cambios de esquema, RLS o `submit_score`.
- Otros juegos jugables.

Cada uno de estos, si llega, va en su propio spec.
