# SPEC 07 — Juego Cortocircuito jugable

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-07
> **Objetivo:** Añadir al catálogo CORTOCIRCUITO, un puzzle original de fichas de cable que caen, jugable en el reproductor y con ranking real.

## Por qué existe este spec

Solo ASTEROIDES se juega de verdad y no hay ningún puzzle jugable.
La idea partió de `references/started-games/03-tetris/`, que recrea un juego existente concreto y por eso no se porta.
CORTOCIRCUITO es un diseño propio, y la referencia sirve únicamente como ejemplo técnico de bucle, entrada y colisiones.
Al ser el segundo juego real, el reproductor deja de estar atado a ASTEROIDES.

## Alcance

**Dentro:**

- Entrada nueva `cortocircuito` al final del catálogo, con portada CSS propia.
- Motor del juego en TypeScript, sin React.
- Fichas de una celda: recta, codo, T, cruz y aislante.
- Descarga de circuitos, caída de fichas y reacciones en cadena.
- Vista de la siguiente ficha.
- Aislantes a partir del nivel 3.
- 3 fusibles como vidas y niveles que aceleran la caída.
- Efectos de sonido generados con Web Audio, con la tecla `M` para silenciarlos.
- Registro de juegos reales para que `GamePlayer` no dependa del `id`.
- Tipos comunes del motor en `lib/games/types.ts`.
- Migración con el juego y sus 12 puntuaciones de ejemplo.
- Puntuaciones reales guardadas con `saveScore`, sin cambios en la infraestructura del SPEC 06.

**Fuera de alcance (para specs futuros):**

- Controles táctiles y gamepad.
- Música y control de volumen.
- Recordar el silencio entre sesiones.
- Elegir el nivel inicial.
- Temas o aspectos alternativos.
- Récords propios en `localStorage` y estadísticas de cadenas o circuitos.
- Cambios en el esquema de la base de datos, en las políticas RLS o en `submit_score`.
- Hacer jugables otros juegos, incluido CAÍDA, que sigue simulado.
- Configurar un test runner.

## Modelo de datos

### Entrada del catálogo

Fila nueva en `public.games`.

| Campo        | Valor                                                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `cortocircuito`                                                                                                                                                           |
| `title`      | `CORTOCIRCUITO`                                                                                                                                                           |
| `short_desc` | `Une los dos bornes y haz saltar la descarga.`                                                                                                                            |
| `long_desc`  | `Caen fichas de cable: muévelas y gíralas hasta unir el borne izquierdo con el derecho. El circuito se funde, lo de encima cae y puede provocar otra descarga en cadena.` |
| `cat`        | `PUZZLE`                                                                                                                                                                  |
| `cover`      | `cover-cortocircuito`                                                                                                                                                     |
| `color`      | `yellow`                                                                                                                                                                  |
| `position`   | siguiente libre (hoy `10`)                                                                                                                                                |
| `playable`   | `true`                                                                                                                                                                    |

### Contrato del motor

Los tipos `Phase`, `GameStats`, `GameCallbacks`, `GameEngine` y `GameHandle` van en `lib/games/types.ts`, según `.claude/skills/nuevo-juego/engine-contract.md`.
`lib/games/asteroids/engine.ts` los reexporta con sus nombres actuales.

```ts
export function createCortocircuitoEngine(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

`lives` son los fusibles que quedan.

### Tablero y fichas

- Tablero de 8 columnas por 10 filas.
- Cada ficha ocupa una celda y abre cable por algunos de sus cuatro lados.
- La ficha nueva aparece en la fila superior, en la cuarta columna, con un giro al azar.

| Ficha    | Lados abiertos | Probabilidad entre las de cable |
| -------- | -------------- | ------------------------------- |
| Recta    | 2 opuestos     | 35 %                            |
| Codo     | 2 contiguos    | 40 %                            |
| T        | 3              | 20 %                            |
| Cruz     | 4              | 5 %                             |
| Aislante | ninguno        | ver abajo                       |

La probabilidad de aislante es 0 en los niveles 1 y 2, 8 % en el nivel 3 y sube 2 puntos por nivel hasta un máximo de 20 %.
Se sortea antes que el tipo de cable.

### Reglas

- Dos celdas vecinas están unidas solo si las dos abren cable en el lado que comparten.
- Un **circuito** es un grupo unido que toca el borne izquierdo (primera columna, lado izquierdo abierto) y el derecho (última columna, lado derecho abierto).
- La ficha que cae no cuenta hasta que se fija.
- Al descargar desaparece el grupo entero, incluidas sus ramas sin salida.
- Los aislantes pegados por un lado a una celda descargada desaparecen también.
- Después, las fichas sueltas caen en su columna y se vuelve a buscar circuitos.
- Cada nueva descarga de la misma caída suma 1 a la cadena.
- Si hay una ficha en la celda de aparición, se quema un fusible.
- Al quemarse un fusible con otros disponibles, se vacían las 5 filas superiores sin puntos.
- La partida termina al quemarse el tercer fusible.

### Puntos, niveles y velocidad

| Concepto               | Valor                                                        |
| ---------------------- | ------------------------------------------------------------ |
| Circuito de `n` celdas | `(10 × n + 25 × max(0, n − 8)) × nivel × cadena`             |
| Aislante eliminado     | `50 × nivel × cadena`                                        |
| Subida de nivel        | cada 5 circuitos descargados; empieza en 1                   |
| Caída normal           | una fila cada `max(0.12, 0.8 × 0.85 ^ (nivel − 1))` segundos |
| Caída con `↓`          | una fila cada 0.05 segundos                                  |
| Animación de descarga  | 0.4 segundos, sin ficha en caída ni entrada de movimiento    |

- El nivel que puntúa es el que había al empezar la descarga.
- Dos circuitos separados en la misma descarga puntúan por separado con la misma cadena.
- Soltar o acelerar no da puntos.
- La puntuación se limita a 10 000 000.

### Dibujo y colores

Coordenadas lógicas de 800×600.
El tablero va centrado con celdas de 56 px y un borne vertical a cada lado.
A la izquierda van puntuación, nivel y fusibles; a la derecha, la siguiente ficha.

| Elemento                                     | Color     |
| -------------------------------------------- | --------- |
| Fondo                                        | `#000`    |
| Cables sin conexión, textos del HUD          | `#00f5ff` |
| Borne izquierdo y cables unidos a él         | `#f5ff00` |
| Borne derecho, cables unidos a él y fusibles | `#ff006e` |
| Destello de descarga                         | `#00ff88` |
| Aislantes                                    | `#5a5a6e` |

### Sonido

Se genera con osciladores de Web Audio, sin archivos.
Hay un efecto distinto para fijar una ficha, descargar (más agudo en cada cadena), quemar un fusible y terminar la partida.
El contexto de audio se crea o reanuda con la primera pulsación del jugador, se suspende en pausa y se cierra en `destroy`.

### Semilla

12 puntuaciones con `is_seed = true`, de la variante A de `.claude/skills/nuevo-juego/migration-template.sql`.
La mejor es `12500`.

## Comportamiento del reproductor

| Situación                               | Resultado                                                                         |
| --------------------------------------- | --------------------------------------------------------------------------------- |
| Entrar en `/juegos/cortocircuito/jugar` | "PULSA ESPACIO PARA JUGAR" con los controles; HUD con 0 puntos, 3 vidas, nivel 01 |
| `Espacio` en la pantalla de inicio      | Empieza la partida, sin soltar ninguna ficha                                      |
| `←` `→` en partida                      | Mueve la ficha una celda si está libre                                            |
| `↑` / `Z`                               | Gira a la derecha / a la izquierda, una vez por pulsación                         |
| `↓` mantenida                           | La ficha cae más deprisa                                                          |
| `Espacio` en partida                    | La ficha baja de golpe y se fija, una vez por pulsación                           |
| `M`                                     | Silencia o reactiva el sonido; el canvas indica cuando está silenciado            |
| "PAUSA", `P`, `Esc` o pestaña oculta    | El juego y el sonido se congelan y aparece "EN PAUSA"                             |
| "REANUDAR", `P` o `Esc` en pausa        | La partida sigue donde estaba, sin teclas atascadas                               |
| Quemar el tercer fusible o pulsar "FIN" | "GAME OVER" en el canvas y modal con la puntuación final                          |
| "JUGAR DE NUEVO"                        | Empieza una partida nueva directamente                                            |
| `Espacio` en "GAME OVER"                | Pasado 1 segundo, empieza una partida nueva y el modal se cierra                  |
| "GUARDAR PUNTUACIÓN"                    | Guarda con `saveScore`, con los estados del SPEC 06                               |
| "SALIR" o navegar fuera                 | El bucle y el audio se detienen; al volver aparece la pantalla de inicio          |

Controles de la pantalla de inicio: `← →` MOVER, `↑ / Z` GIRAR, `↓` ACELERAR, `ESPACIO` SOLTAR, `M` SONIDO, `P / ESC` PAUSA.

## Archivos

| Archivo                                                        | Contenido                                                           |
| -------------------------------------------------------------- | ------------------------------------------------------------------- |
| `lib/games/types.ts`                                           | Nuevo: tipos comunes del motor                                      |
| `lib/games/cortocircuito/entities.ts`                          | Nuevo: fichas, giro, tablero, búsqueda de circuitos, caída y puntos |
| `lib/games/cortocircuito/engine.ts`                            | Nuevo: estado, entrada, dibujo, sonido y bucle                      |
| `components/games/CortocircuitoGame.tsx`                       | Nuevo: canvas y ciclo de vida del motor                             |
| `components/games/registry.ts`                                 | Nuevo: `REAL_GAMES` con componente y controles de cada juego real   |
| `supabase/migrations/<YYYYMMDDHHMMSS>_juego_cortocircuito.sql` | Nuevo: fila del juego y semilla                                     |
| `components/GamePlayer.tsx`                                    | Se modifica: usa el registro                                        |
| `lib/games/asteroids/engine.ts`                                | Se modifica: reexporta los tipos comunes                            |
| `app/juegos/[id]/page.tsx`                                     | Se modifica: etiqueta "TECLADO" según `game.playable`               |
| `app/globals.css`                                              | Se modifica: `cover-cortocircuito` y `cortocircuito-canvas`         |

`components/games/AsteroidsGame.tsx` solo cambia si lo exigen los tipos comunes.
`references/` no se modifica ni se importa.
`lib/supabase/database.types.ts` no se regenera, porque el esquema no cambia.

## Plan de implementación

Cada paso deja la aplicación compilando.

1. Leer las guías relevantes de `node_modules/next/dist/docs/` y usar `/frontend-design` para la portada y el dibujo del juego.
2. Crear `lib/games/types.ts` y `components/games/registry.ts` solo con ASTEROIDES, y pasar `GamePlayer` y la etiqueta del detalle a usarlos. ASTEROIDES se juega igual que antes.
3. Crear `lib/games/cortocircuito/entities.ts` con fichas, tablero, circuitos, caída y puntos, como funciones sin canvas. Comprobar los casos de las reglas con un script temporal fuera del repositorio.
4. Crear `lib/games/cortocircuito/engine.ts` con entrada, bucle, fusibles, niveles y dibujo.
5. Añadir el sonido y la tecla `M` al motor.
6. Crear `components/games/CortocircuitoGame.tsx`, registrarlo y añadir `cover-cortocircuito` y `cortocircuito-canvas` a `app/globals.css`.
7. Escribir la migración, enseñar el SQL, pedir confirmación, aplicarla con `apply_migration` y ejecutar las comprobaciones y `get_advisors`. Reiniciar `npm run dev` para refrescar la caché.

## Criterios de aceptación

Se comprueban en el navegador con Playwright, con capturas en `.playwright-screenshots/`.

**Código**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Catálogo, detalle y reproductor no muestran errores ni avisos de hidratación en la consola.
- [ ] No hay nada importado desde `references/` ni claves secretas en el código o en el SQL.
- [ ] `GamePlayer` no compara `game.id` con ningún juego concreto.

**Catálogo**

- [ ] CORTOCIRCUITO aparece el último en la Biblioteca (10 tarjetas) y en el Salón de la Fama.
- [ ] `/juegos/cortocircuito` muestra su portada propia y la etiqueta "TECLADO".
- [ ] `scores` tiene 12 filas semilla de `cortocircuito` y la mayor es `12500`.

**Juego**

- [ ] No hay partida hasta pulsar `Espacio`, y la pantalla de inicio muestra los 6 controles.
- [ ] Un circuito de 8 celdas en el nivel 1 suma 80 puntos y uno de 10 celdas suma 150.
- [ ] Un grupo que toca un solo borne no se descarga.
- [ ] Las ramas unidas al circuito desaparecen con él.
- [ ] Un aislante pegado a la descarga desaparece y suma 50 × nivel × cadena.
- [ ] Una segunda descarga provocada por la caída puntúa con cadena 2.
- [ ] No salen aislantes en los niveles 1 y 2.
- [ ] La siguiente ficha mostrada es la que aparece a continuación.
- [ ] Tras 5 circuitos sube a nivel 2 y la caída es más rápida.
- [ ] Bloquear la celda de aparición quita un fusible y vacía las 5 filas superiores.
- [ ] Al quemar el tercer fusible termina la partida.
- [ ] `M` silencia y reactiva el sonido, y en pausa no suena nada.
- [ ] Los colores coinciden con la tabla de colores.
- [ ] La velocidad no depende de los Hz del monitor.

**Reproductor**

- [ ] Puntuación, vidas y nivel del HUD cambian a la vez que en el canvas.
- [ ] "PAUSA", `P`, `Esc` y cambiar de pestaña congelan el juego, y reanudar no deja teclas atascadas.
- [ ] El modal se abre al perder y al pulsar "FIN", con la puntuación del canvas.
- [ ] `Espacio` en "GAME OVER" reinicia pasado 1 segundo, no antes.
- [ ] "JUGAR DE NUEVO" empieza con 0 puntos, 3 vidas, nivel 01 y tablero vacío.
- [ ] En las iniciales se pueden escribir `P`, `M`, `Z` y espacios.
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

- [ ] ASTEROIDES se sigue jugando y guardando.
- [ ] Los juegos simulados siguen igual y no escriben en la base.

## Decisiones tomadas y descartadas

- **No:** portar `references/started-games/03-tetris`. Recrea un juego concreto, y no se reutilizan sus piezas, puntos, niveles, disposición ni power-up.
- **Sí:** diseño propio basado en conectar cables, con reglas, aspecto, nombre y niveles nuevos.
- **No:** FUNDICIÓN (sumar 10) ni CONTRAPESO (balanza), las otras propuestas.
- **Sí:** entrada nueva al final del catálogo.
- **No:** sustituir CAÍDA. Sigue simulado.
- **Sí:** 3 fusibles que vacían la mitad superior. Aprovecha las vidas del HUD y perdona un error.
- **No:** fin al primer bloqueo.
- **Sí:** giro en los dos sentidos y soltar de golpe.
- **Sí:** siguiente ficha, aislantes, ficha cruz y sonido en la primera versión.
- **Sí:** sonido generado por código. No hay assets que mantener ni licencias.
- **Sí:** tecla `M` sin guardar la preferencia. Un juego con sonido necesita poder callarlo.
- **Sí:** colorear los cables según el borne al que están unidos. Permite ver qué falta para cerrar el circuito.
- **Sí:** un registro de juegos reales en lugar de otro `if` por `id`.
- **Sí:** lógica del tablero separada del dibujo, para poder comprobar las reglas sin depender del azar.

## Riesgos identificados

| Riesgo                                                                 | Mitigación                                                                   |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Con fichas al azar, cerrar circuitos resulta demasiado difícil o fácil | Probabilidades, tamaño y velocidad como constantes; ajustar tras jugar       |
| La semilla queda fuera de escala respecto a las partidas reales        | Revisar `12500` tras jugar; cambiar las filas semilla requiere confirmación  |
| El navegador bloquea el audio sin una interacción previa               | Crear o reanudar el contexto en `keydown`; sin audio el juego funciona igual |
| El audio sigue sonando al pausar o salir                               | Suspender en `setPaused(true)` y cerrar en `destroy`                         |
| Con `cacheComponents` la página se oculta sin desmontarse              | `destroy` en la limpieza del efecto                                          |
| El modo estricto ejecuta los efectos dos veces                         | `destroy` cancela el `requestAnimationFrame` y quita los listeners           |
| `Espacio` activa el botón con foco                                     | `blurOnClick` en `GamePlayer`                                                |
| Perder el foco con `↓` pulsada la deja activa                          | Vaciar las teclas en `blur` y en `setPaused`                                 |
| Las capas CRT deforman el canvas                                       | Comprobar a 1280 y 390 px                                                    |
| Pasar al registro rompe ASTEROIDES                                     | Hacerlo en un paso propio y verificarlo antes de añadir el juego nuevo       |
| El juego no aparece tras la migración por la caché                     | Reiniciar `npm run dev` o recompilar                                         |

## Lo que **no** está en este spec

- Controles táctiles y gamepad.
- Música, volumen y silencio persistente.
- Nivel inicial a elegir y temas alternativos.
- Récords en `localStorage` y estadísticas propias.
- Cambios de esquema, RLS o `submit_score`.
- Otros juegos jugables.

Cada uno de estos, si llega, va en su propio spec.
