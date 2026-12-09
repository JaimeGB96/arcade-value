# SPEC GJ — Juego Sobrecarga jugable

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-08
> **Objetivo:** Añadir al catálogo SOBRECARGA, un versus original contra la CPU en el que se lanzan pulsos de energía por cinco carriles para ganar el tira y afloja de cada uno, jugable en el reproductor y con ranking real.
> **Variante:** A — Pulsos. Disparos discretos con carga (1 a 3) que chocan y se anulan, medidor de energía, y rondas que se ganan capturando 3 carriles, sin límite de tiempo.

## Por qué existe este spec

Tema de la game jam: "Sobrecarga: tira y afloja de energía contra la CPU en cinco carriles".
El catálogo no tiene ningún VERSUS jugable ni ningún jugable en cian.
En SOBRECARGA el jugador (izquierda) y la CPU (derecha) se disparan pulsos por cinco carriles horizontales.
Cada carril tiene una tensión que el jugador y la CPU se disputan: los pulsos que llegan a la base rival la empujan hacia su lado, y los que se cruzan por el camino se anulan según su carga.
El tira y afloja se ve en cada carril como un frente que se desplaza hacia quien va perdiendo.
Depende del SPEC 07 porque usa sus tipos comunes y su registro de juegos reales.

## Alcance

**Dentro:**

- Entrada nueva `sobrecarga` al final del catálogo, con portada CSS propia.
- Motor del juego en TypeScript, sin React.
- Cinco carriles con tensión de −6 a +6 y un frente visible en cada uno.
- Pulsos del jugador con carga 1 a 3 (mantener `Espacio`) y medidor de energía.
- Choques entre pulsos que se anulan por carga.
- CPU con disparos avisados medio segundo antes y dificultad que sube por ronda.
- Captura de carriles, 3 escudos como vidas y rondas sin fin como niveles.
- Efectos de sonido generados con Web Audio, con la tecla `M` para silenciarlos.
- Migración con el juego y sus 12 puntuaciones de ejemplo.
- Puntuaciones reales guardadas con `saveScore`, sin cambios en la infraestructura del SPEC 06.

**Fuera de alcance (para specs futuros):**

- Partida a dos jugadores en el mismo teclado o en red.
- Pulsos especiales, escudos de carril u otros poderes.
- Ratón, controles táctiles y gamepad.
- Música, control de volumen y recordar el silencio entre sesiones.
- Elegir la ronda inicial o la dificultad de la CPU.
- Cambios en el esquema de la base de datos, en las políticas RLS o en `submit_score`.
- Hacer jugables otros juegos, incluido DUELO PIXEL, que sigue simulado.
- Configurar un test runner.

## Modelo de datos

### Entrada del catálogo

Fila nueva en `public.games`.

| Campo        | Valor                                                                                                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `sobrecarga`                                                                                                                                                                          |
| `title`      | `SOBRECARGA`                                                                                                                                                                          |
| `short_desc` | `Carga pulsos y gana el pulso en cinco carriles.`                                                                                                                                     |
| `long_desc`  | `Tú a la izquierda, la CPU a la derecha. Lanza pulsos de energía, cárgalos hasta tres veces y anula los suyos por el camino. Empuja el frente hasta su base y captura tres carriles.` |
| `cat`        | `VERSUS`                                                                                                                                                                              |
| `cover`      | `cover-sobrecarga`                                                                                                                                                                    |
| `color`      | `cyan`                                                                                                                                                                                |
| `position`   | siguiente libre (hoy `12`); se confirma contra la base antes de escribir la migración                                                                                                 |
| `playable`   | `true`                                                                                                                                                                                |

### Contrato del motor

Usa los tipos de `lib/games/types.ts`.

```ts
export function createSobrecargaEngine(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

`lives` son los escudos que quedan y `level` es la ronda.

### Tablero

Coordenadas lógicas de 800×600.

| Elemento         | Medida                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| Franja del HUD   | 800×50, arriba                                                                                     |
| Carriles         | 5, de 800×100 cada uno, de `y = 60` a `y = 560`; el carril `i` (0 a 4) centrado en `110 + 100 × i` |
| Franja inferior  | 800×40, de `y = 560` a `y = 600`: medidor de energía del jugador                                   |
| Base del jugador | `x` de 0 a 60; emisor en `x = 60`                                                                  |
| Base de la CPU   | `x` de 740 a 800; emisor en `x = 740`                                                              |
| Frente           | barra vertical de 6×80 en `x = 400 + 50 × tensión` (de 100 a 700)                                  |
| Pulso            | círculo de radio `8 + 4 × carga` (12, 16 o 20 px)                                                  |

El HUD del canvas muestra puntuación, ronda, escudos, carriles capturados (`0/3` a `3/3`) y el aviso de sonido silenciado.
El emisor del carril seleccionado se resalta y muestra la carga que se está acumulando.
El frente se desplaza hasta su nueva posición en 0.15 segundos, como animación; las reglas usan siempre la tensión entera.

### Energía y carga

| Concepto            | Valor                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------- |
| Energía máxima      | 6, llena al empezar la partida y cada ronda                                           |
| Recarga             | 1.5 por segundo, también mientras se carga un pulso                                   |
| Carga al mantener   | `min(3, 1 + floor(t / 0.35), floor(energía))`, con `t` en segundos desde la pulsación |
| Coste de un pulso   | su carga                                                                              |
| Velocidad del pulso | 300 px por segundo hacia la derecha                                                   |

- Pulsar `Espacio` con menos de 1 de energía no hace nada (sonido seco) y hay que soltar y volver a pulsar.
- Al soltar `Espacio` sale un pulso desde `x = 60` en el carril seleccionado en ese momento.
- Se puede cambiar de carril mientras se carga.
- Soltar en un carril capturado no dispara ni gasta energía, y la carga se pierde.
- No hay límite de pulsos en vuelo; el límite real es la energía.

### Reglas

- La tensión de cada carril es un entero de −6 a +6 y empieza en 0.
- Un pulso del jugador que llega a `x ≥ 740` impacta en la base de la CPU, suma su carga a la tensión y desaparece.
- Un pulso de la CPU que llega a `x ≤ 60` impacta en la base del jugador, resta su carga a la tensión y desaparece.
- La tensión se limita a ±6; los puntos de impacto cuentan la carga completa.
- Los frentes no detienen pulsos: solo marcan la tensión.
- Dos pulsos rivales del mismo carril chocan cuando la distancia entre sus centros es menor o igual que la suma de sus radios.
- En un choque de cargas `a` (jugador) y `b` (CPU) se anulan `min(a, b)` cargas: el menor desaparece y el mayor sigue con carga `|a − b|` y su nuevo radio. Si son iguales, desaparecen los dos.
- Tensión `+6`: el carril queda **capturado**. Desaparecen sus pulsos y queda cerrado a los dos lados hasta el final de la ronda.
- Tensión `−6`: el jugador pierde un escudo, la tensión de ese carril vuelve a 0 y desaparecen sus pulsos. La ronda sigue.
- Con 3 carriles capturados se gana la ronda: 2 segundos de "RONDA SUPERADA", se borran los pulsos, todas las tensiones vuelven a 0, la energía se llena, los carriles se reabren y sube la ronda.
- Al empezar la partida y cada ronda, la CPU espera 1.5 segundos antes de su primer aviso. El jugador puede disparar desde el primer instante.
- La partida termina al perder el tercer escudo. Los escudos no se recuperan.
- La puntuación se limita a 10 000 000.

### CPU

| Concepto                 | Valor                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------- |
| Intervalo entre disparos | `max(0.6, 1.8 − 0.12 × (ronda − 1))` segundos                                                     |
| Aviso previo             | 0.5 segundos: su emisor en el carril elegido brilla y muestra la carga                            |
| Velocidad del pulso      | `min(300, 180 + 12 × (ronda − 1))` px por segundo hacia la izquierda                              |
| Probabilidad de carga 3  | 0 en rondas 1 y 2; `min(0.25, 0.05 × (ronda − 2))` desde la ronda 3                               |
| Probabilidad de carga 2  | `min(0.40, 0.10 × (ronda − 1))`                                                                   |
| Probabilidad de carga 1  | el resto                                                                                          |
| Elección de carril       | 50 %: el carril abierto con mayor tensión (empate: el de menor índice); 50 %: uno abierto al azar |

- La CPU no tiene energía: dispara siempre al cumplirse su intervalo.
- El carril y la carga se deciden al empezar el aviso y no cambian. Si el carril se captura durante el aviso, el disparo se cancela y el intervalo empieza de nuevo.
- La CPU nunca dispara a un carril capturado.

Valores de ejemplo: ronda 1, un disparo de carga 1 cada 1.8 s a 180 px/s; ronda 5, cada 1.32 s a 228 px/s, con 40 % de carga 2 y 15 % de carga 3; ronda 11 o más, cada 0.6 s a 300 px/s, con 40 % de carga 2 y 25 % de carga 3.

### Puntos

| Concepto                     | Valor                                                     |
| ---------------------------- | --------------------------------------------------------- |
| Anulación                    | `10 × min(a, b) × ronda`                                  |
| Impacto en la base de la CPU | `50 × carga × ronda`                                      |
| Carril capturado             | `300 × ronda`                                             |
| Ronda superada               | `1000 × ronda`                                            |
| Ronda limpia                 | `+500 × ronda` si en esa ronda no se perdió ningún escudo |

- La ronda que puntúa es la que está en curso; el bonus de ronda usa la ronda que se acaba de superar.
- Perder un escudo no resta puntos.
- Una ronda limpia con 6 cargas exactas por carril capturado y sin anulaciones suma `(18 × 50 + 3 × 300 + 1000 + 500) × ronda = 3300 × ronda`.

### Colores

| Elemento                                      | Color     |
| --------------------------------------------- | --------- |
| Fondo                                         | `#000`    |
| Jugador, sus pulsos, energía y textos del HUD | `#00f5ff` |
| CPU, sus pulsos y su aviso                    | `#ff006e` |
| Frentes                                       | `#f5ff00` |
| Carriles capturados y destello de anulación   | `#00ff88` |
| Separadores de carril                         | `#5a5a6e` |

### Sonido

Se genera con osciladores de Web Audio, sin archivos.
Hay un efecto distinto para disparar (más grave cuanto mayor es la carga), el intento sin energía, la anulación, el impacto en la base de la CPU, el impacto en la base propia, capturar un carril, perder un escudo, superar la ronda y terminar la partida.
El contexto de audio se crea o reanuda con la primera pulsación del jugador, se suspende en pausa y se cierra en `destroy`.

### Semilla

12 puntuaciones con `is_seed = true`, del bloque «juego nuevo» de `.claude/skills/nuevo-juego/migration-template.sql`.
La mejor es `45000`.
Es alcanzable: cinco rondas limpias con el mínimo de 6 cargas por carril suman `3300 × (1 + 2 + 3 + 4 + 5) = 49 500`.

## Comportamiento del reproductor

| Situación                              | Resultado                                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Entrar en `/juegos/sobrecarga/jugar`   | "PULSA ESPACIO PARA JUGAR" con los controles; HUD con 0 puntos, 3 vidas, nivel 01                        |
| `Espacio` en la pantalla de inicio     | Empieza la partida sin cargar ni disparar; para cargar hay que soltar y volver a pulsar                  |
| `↑` `↓` o `W` `S`                      | Cambian de carril, uno por pulsación, sin dar la vuelta en los extremos                                  |
| `Espacio` mantenido en partida         | Acumula carga de 1 a 3, limitada por la energía                                                          |
| Soltar `Espacio`                       | Dispara el pulso en el carril seleccionado y gasta su carga de energía                                   |
| `M`                                    | Silencia o reactiva el sonido; el canvas indica cuando está silenciado                                   |
| "PAUSA", `P`, `Esc` o pestaña oculta   | El juego, la energía, la CPU y el sonido se congelan, la carga en curso se descarta y aparece "EN PAUSA" |
| "REANUDAR", `P` o `Esc` en pausa       | La partida sigue donde estaba, sin teclas atascadas                                                      |
| Perder el tercer escudo o pulsar "FIN" | "GAME OVER" en el canvas y modal con la puntuación final                                                 |
| "JUGAR DE NUEVO"                       | Empieza una partida nueva directamente                                                                   |
| `Espacio` en "GAME OVER"               | Pasado 1 segundo, empieza una partida nueva y el modal se cierra                                         |
| "GUARDAR PUNTUACIÓN"                   | Guarda con `saveScore`, con los estados del SPEC 06                                                      |
| "SALIR" o navegar fuera                | El bucle y el audio se detienen; al volver aparece la pantalla de inicio                                 |

Controles de la pantalla de inicio: `↑ ↓ / W S` CARRIL, `ESPACIO` CARGAR Y SOLTAR, `M` SONIDO, `P / ESC` PAUSA.

## Archivos

| Archivo                                                     | Contenido                                                               |
| ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| `lib/games/sobrecarga/entities.ts`                          | Nuevo: carriles, tensión, energía, carga, pulsos, choques, CPU y puntos |
| `lib/games/sobrecarga/engine.ts`                            | Nuevo: estado, entrada, dibujo, sonido y bucle                          |
| `components/games/SobrecargaGame.tsx`                       | Nuevo: canvas y ciclo de vida del motor                                 |
| `supabase/migrations/<YYYYMMDDHHMMSS>_juego_sobrecarga.sql` | Nuevo: fila del juego y semilla                                         |
| `components/games/registry.ts`                              | Se modifica: entrada `sobrecarga`                                       |
| `app/globals.css`                                           | Se modifica: `cover-sobrecarga` y `sobrecarga-canvas`                   |

`components/GamePlayer.tsx` y `app/juegos/[id]/page.tsx` no cambian.
`references/` no se modifica ni se importa.
`lib/supabase/database.types.ts` no se regenera, porque el esquema no cambia.

## Plan de implementación

Cada paso deja la aplicación compilando.

1. Leer las guías relevantes de `node_modules/next/dist/docs/` y usar `/frontend-design` para la portada y el dibujo del juego.
2. Crear `lib/games/sobrecarga/entities.ts` con tensión, energía, carga, choques, elección de la CPU y puntos, como funciones sin canvas y con el azar inyectable. Comprobar los casos de los criterios con un script temporal fuera del repositorio.
3. Crear `lib/games/sobrecarga/engine.ts` con entrada, bucle con subpasos, CPU con aviso, escudos, rondas y dibujo.
4. Añadir el sonido y la tecla `M` al motor.
5. Crear `components/games/SobrecargaGame.tsx`, registrarlo en `components/games/registry.ts` con sus 4 controles y añadir `cover-sobrecarga` y `sobrecarga-canvas` a `app/globals.css`, según `.claude/skills/nuevo-juego/integration.md`.
6. Confirmar con `execute_sql` la siguiente `position` libre. Escribir la migración a partir del bloque «juego nuevo» de `.claude/skills/nuevo-juego/migration-template.sql` con `best = 45000`, enseñar el SQL, pedir confirmación, aplicarla con `apply_migration` y ejecutar las comprobaciones y `get_advisors`. Reiniciar `npm run dev` para refrescar la caché.

## Criterios de aceptación

Se comprueban en el navegador con Playwright, con capturas en `.playwright-screenshots/`.

**Código**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Catálogo, detalle y reproductor no muestran errores ni avisos de hidratación en la consola.
- [ ] No hay nada importado ni copiado desde `references/`, ni claves secretas en el código o en el SQL.
- [ ] `GamePlayer` no compara `game.id` con ningún juego concreto.

**Catálogo**

- [ ] SOBRECARGA aparece la última en la Biblioteca (12 tarjetas), con categoría VERSUS, y en el Salón de la Fama.
- [ ] `/juegos/sobrecarga` muestra su portada propia y la etiqueta "TECLADO".
- [ ] `scores` tiene 12 filas semilla de `sobrecarga` y la mayor es `45000`.

**Juego**

- [ ] No hay partida hasta pulsar `Espacio`, y la pantalla de inicio muestra los 4 controles.
- [ ] El `Espacio` que inicia la partida no dispara ningún pulso.
- [ ] `↑` en el carril 0 y `↓` en el carril 4 no cambian de carril.
- [ ] Con energía llena, soltar `Espacio` a los 0.2 s dispara carga 1 y deja 5 de energía.
- [ ] Con energía llena, mantener 0.7 s y soltar dispara carga 3 y deja 3 de energía.
- [ ] Con 1.2 de energía, mantener 0.35 s da carga 1 (la energía sube a 1.725) y mantener 0.7 s da carga 2 (sube a 2.25).
- [ ] Con menos de 1 de energía, `Espacio` no dispara aunque se mantenga.
- [ ] La energía pasa de 0 a 6 en 4 segundos.
- [ ] En la ronda 1, un pulso de carga 2 contra uno de carga 1 suma 10 y sigue con carga 1 y radio 12; al llegar a la base suma 50 y el frente pasa de `x = 400` a `x = 450`.
- [ ] En la ronda 3, dos pulsos de carga 2 que chocan suman 60 y desaparecen los dos.
- [ ] En la ronda 2, un impacto de carga 3 suma 300 y sube la tensión 3.
- [ ] Con tensión +5, un impacto de carga 3 deja la tensión en +6, suma `150 × ronda` por el impacto y `300 × ronda` por la captura, y el carril se cierra.
- [ ] Soltar `Espacio` en un carril capturado no dispara ni gasta energía.
- [ ] La CPU no dispara a carriles capturados y su emisor avisa 0.5 s antes de cada disparo.
- [ ] En la ronda 1 la CPU dispara solo carga 1, cada 1.8 s, a 180 px/s; en la ronda 5, cada 1.32 s a 228 px/s; desde la ronda 11, cada 0.6 s a 300 px/s.
- [ ] Un impacto de la CPU que deja la tensión en −6 quita un escudo, devuelve ese frente a `x = 400` y la ronda sigue.
- [ ] Al capturar el tercer carril en la ronda 1 sin perder escudos se suman 1000 + 500, la ronda pasa a 2 y todos los frentes vuelven a `x = 400`.
- [ ] Una ronda 1 limpia con 6 cargas exactas por carril y sin anulaciones termina con 3300 puntos.
- [ ] Una ronda en la que se perdió un escudo no suma los 500 × ronda de ronda limpia.
- [ ] Al perder el tercer escudo termina la partida.
- [ ] Dos pulsos que se cruzan a máxima velocidad (300 + 300 px/s) chocan siempre y no se atraviesan.
- [ ] `M` silencia y reactiva el sonido, y en pausa no suena nada.
- [ ] Los colores coinciden con la tabla de colores.
- [ ] La velocidad y los tiempos de la CPU no dependen de los Hz del monitor.

**Reproductor**

- [ ] Puntuación, vidas y nivel del HUD cambian a la vez que en el canvas.
- [ ] "PAUSA", `P`, `Esc` y cambiar de pestaña congelan el juego, la energía y la CPU, y reanudar no deja teclas atascadas ni carga a medias.
- [ ] El modal se abre al perder y al pulsar "FIN", con la puntuación del canvas.
- [ ] `Espacio` en "GAME OVER" reinicia pasado 1 segundo, no antes.
- [ ] "JUGAR DE NUEVO" empieza con 0 puntos, 3 vidas, nivel 01, energía llena y frentes en el centro.
- [ ] En las iniciales se pueden escribir `P`, `M`, `W`, `S` y espacios.
- [ ] `Espacio` tras hacer clic en "PAUSA" no activa el botón.
- [ ] La página no hace scroll con flechas ni `Espacio` en partida, y fuera del reproductor sí funcionan.
- [ ] Salir y volver muestra la pantalla de inicio y la velocidad no se duplica.
- [ ] A 390 px el canvas se ve entero, sin scroll horizontal, y se distinguen los pulsos de carga 1, 2 y 3.
- [ ] En táctil aparece "NECESITAS UN TECLADO PARA JUGAR".

**Leaderboard**

Se pide confirmación antes de guardar la partida de prueba, porque escribe en la base remota.

- [ ] Guardar con alias `PRUEBA` crea una fila con `is_seed = false` y la puntuación del modal.
- [ ] El botón se deshabilita mientras guarda y un doble clic no crea dos filas.
- [ ] La marca aparece en el Salón, en el top 10 del detalle y en las recientes de la Home si entra en cada lista.
- [ ] La fila de prueba se borra por su `id`, con confirmación.

**Regresión**

- [ ] ASTEROIDES, CORTOCIRCUITO, REACTOR y SNAKE se siguen jugando y guardando.
- [ ] Los juegos simulados siguen igual y no escriben en la base.

## Decisiones tomadas y descartadas

- **Sí:** diseño propio de pulsos que se anulan en carriles con un frente de tensión. Es un versus de género "carriles", sin personajes, arte ni reglas de ningún juego concreto.
- **Sí (lo que distingue a esta variante):** pulsos discretos con carga y choque. El jugador decide en cada disparo entre atacar un carril o interceptar lo que viene, y la carga se ve venir.
- **No:** haz continuo con calor y rondas de 40 segundos. Es la variante B.
- **Sí:** el frente es un indicador de tensión y no una barrera física. Si los pulsos se detuvieran en el frente, los del jugador y los de la CPU nunca se cruzarían y no habría anulación.
- **Sí:** medidor de energía (6, recarga 1.5/s) con coste igual a la carga. Evita ganar pulsando `Espacio` sin parar, como se avisó en la sugerencia del `game-planner`.
- **No:** prohibir disparar mientras se carga en otro carril. Cambiar de carril cargando permite fintas y no hace falta otra regla.
- **Sí:** aviso de 0.5 s de cada disparo de la CPU con su carga. Hace la IA legible y premia reaccionar.
- **Sí:** CPU sin energía y con reglas de intervalo y probabilidad fijas por ronda. Es fácil de comprobar y de ajustar.
- **No:** CPU que lee los pulsos del jugador y busca interceptarlos. Más difícil de equilibrar en la primera versión.
- **Sí:** ganar la ronda con 3 de 5 carriles. Obliga a atacar en varios carriles a la vez y deja 2 libres para que la CPU presione.
- **No:** límite de tiempo por ronda. La ronda acaba por capturas o por escudos.
- **Sí:** 3 escudos, sin recuperación, con `lives` = escudos y `level` = ronda.
- **Sí:** entrada nueva al final del catálogo en cian. **No:** activar DUELO PIXEL, que es otro juego y sigue simulado.
- **Sí:** solo teclado, con `W` `S` como alternativa a las flechas.
- **Sí:** sonido generado por código, como en los otros juegos reales.
- **Sí:** semilla de `45000`, por debajo de las 49 500 de cinco rondas limpias mínimas.
- **Sí:** lógica de choques, CPU y puntos separada del dibujo, con azar inyectable, para comprobar las reglas sin depender de la suerte.

## Riesgos identificados

| Riesgo                                                            | Mitigación                                                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Dos pulsos rápidos se atraviesan sin chocar en un fotograma largo | Subpasos de 8 px como máximo de movimiento relativo, con `dt` limitado a 0.05              |
| La CPU resulta injusta o demasiado fácil                          | Intervalo, velocidad y probabilidades como constantes en `entities.ts`; ajustar tras jugar |
| No se entiende qué va a disparar la CPU                           | Aviso de 0.5 s con carril y carga en su emisor                                             |
| Los pulsos de carga 1, 2 y 3 no se distinguen a 390 px            | Radio distinto y número de anillos según la carga; comprobar a 390 px                      |
| El `Espacio` que inicia la partida dispara un pulso al soltarlo   | Ignorar la suelta de una pulsación que no empezó en partida                                |
| Una carga a medias se queda al pausar                             | Descartar la carga en `setPaused(true)` y en `blur`                                        |
| La semilla queda fuera de escala respecto a las partidas reales   | Revisar `45000` tras jugar; cambiar las filas semilla requiere confirmación                |
| El navegador bloquea el audio sin una interacción previa          | Crear o reanudar el contexto en `keydown`; sin audio el juego funciona igual               |
| El audio sigue sonando al pausar o salir                          | Suspender en `setPaused(true)` y cerrar en `destroy`                                       |
| Con `cacheComponents` la página se oculta sin desmontarse         | `destroy` en la limpieza del efecto                                                        |
| El modo estricto ejecuta los efectos dos veces                    | `destroy` cancela el `requestAnimationFrame` y quita los listeners                         |
| `Espacio` activa el botón con foco                                | `blurOnClick` en `GamePlayer`                                                              |
| Perder el foco con una tecla pulsada la deja activa               | Vaciar las teclas en `blur` y en `setPaused`                                               |
| Las capas CRT deforman el canvas                                  | Comprobar a 1280 y 390 px                                                                  |
| La `position` 12 ya está ocupada al migrar                        | Confirmarla con `execute_sql`; la plantilla usa `max(position) + 1`                        |
| El juego no aparece tras la migración por la caché                | Reiniciar `npm run dev` o recompilar                                                       |

## Lo que **no** está en este spec

- Dos jugadores, en local o en red.
- Pulsos especiales, escudos de carril u otros poderes.
- Ratón, controles táctiles y gamepad.
- Música, volumen y silencio persistente.
- Ronda inicial o dificultad a elegir.
- Cambios de esquema, RLS o `submit_score`.
- Otros juegos jugables.

Cada uno de estos, si llega, va en su propio spec.
