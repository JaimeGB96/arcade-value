# SPEC GJ — Juego Sobrecarga jugable

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-08
> **Objetivo:** Añadir al catálogo SOBRECARGA, un versus original contra la CPU en el que se sostiene un haz de energía por cinco carriles para ganar el tira y afloja de cada uno, jugable en el reproductor y con ranking real.
> **Variante:** B — Haz. Empuje continuo con un haz que se calienta, descarga si se suelta en la zona roja y se sobrecarga si se pasa; rondas de 40 segundos que se juzgan por territorio.

## Por qué existe este spec

Tema de la game jam: "Sobrecarga: tira y afloja de energía contra la CPU en cinco carriles".
El catálogo no tiene ningún VERSUS jugable ni ningún jugable en cian.
En SOBRECARGA el jugador (izquierda) y la CPU (derecha) empujan un frente en cada uno de cinco carriles horizontales, como una cuerda de energía.
El jugador solo puede reforzar un carril a la vez con su haz, mientras la CPU concentra su fuerza en otros; el que empuja más mueve el frente.
El título es literal: el haz se calienta, y soltarlo justo antes del límite da una descarga, pero pasarse lo sobrecarga y cede terreno.
Depende del SPEC 07 porque usa sus tipos comunes y su registro de juegos reales.

## Alcance

**Dentro:**

- Entrada nueva `sobrecarga` al final del catálogo, con portada CSS propia.
- Motor del juego en TypeScript, sin React.
- Cinco carriles con un frente continuo entre `x = 100` y `x = 700`.
- Haz del jugador (mantener `Espacio`) con calor, descarga en zona roja y sobrecarga.
- CPU que concentra fuerza en uno o dos carriles, avisando 1 segundo antes.
- Brechas, puntos por territorio cada segundo y rondas de 40 segundos.
- 3 escudos como vidas y rondas sin fin como niveles.
- Efectos de sonido generados con Web Audio, con la tecla `M` para silenciarlos.
- Migración con el juego y sus 12 puntuaciones de ejemplo.
- Puntuaciones reales guardadas con `saveScore`, sin cambios en la infraestructura del SPEC 06.

**Fuera de alcance (para specs futuros):**

- Partida a dos jugadores en el mismo teclado o en red.
- Disparos, poderes o carriles especiales.
- Ratón, controles táctiles y gamepad.
- Música, control de volumen y recordar el silencio entre sesiones.
- Elegir la ronda inicial, la duración de la ronda o la dificultad de la CPU.
- Cambios en el esquema de la base de datos, en las políticas RLS o en `submit_score`.
- Hacer jugables otros juegos, incluido DUELO PIXEL, que sigue simulado.
- Configurar un test runner.

## Modelo de datos

### Entrada del catálogo

Fila nueva en `public.games`.

| Campo        | Valor                                                                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `sobrecarga`                                                                                                                                                                                 |
| `title`      | `SOBRECARGA`                                                                                                                                                                                 |
| `short_desc` | `Sostén el haz y no cedas ni un carril.`                                                                                                                                                     |
| `long_desc`  | `Cinco cuerdas de energía entre tú y la CPU. Refuerza un carril con tu haz y suéltalo en rojo para descargar, pero si se sobrecarga cederás terreno. Al sonar los 40 segundos, domina tres.` |
| `cat`        | `VERSUS`                                                                                                                                                                                     |
| `cover`      | `cover-sobrecarga`                                                                                                                                                                           |
| `color`      | `cyan`                                                                                                                                                                                       |
| `position`   | siguiente libre (hoy `12`); se confirma contra la base antes de escribir la migración                                                                                                        |
| `playable`   | `true`                                                                                                                                                                                       |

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
| Franja inferior  | 800×40, de `y = 560` a `y = 600`: barra de calor con la zona roja de 80 a 99 marcada               |
| Base del jugador | `x` de 0 a 60; emisor en `x = 60`                                                                  |
| Base de la CPU   | `x` de 740 a 800; emisor en `x = 740`                                                              |
| Frente           | barra vertical de 6×80 en su `x`, entre 100 y 700, que empieza en 400                              |
| Línea central    | marca discontinua en `x = 400` en cada carril                                                      |

Cada carril dibuja dos haces que se encuentran en el frente: el del jugador desde `x = 60` y el de la CPU desde `x = 740`.
El grosor de cada haz es `4 × potencia` px.
El HUD del canvas muestra puntuación, ronda, escudos, los segundos que quedan de ronda, los carriles por delante (`x > 400`) y el aviso de sonido silenciado.

### Empuje

| Concepto                  | Valor                                                         |
| ------------------------- | ------------------------------------------------------------- |
| Velocidad del frente      | `20 × (Pj − Pc)` px por segundo; positiva hacia la CPU        |
| Potencia del jugador `Pj` | 3 en el carril seleccionado con el haz activo; 1 en los demás |
| Potencia de la CPU `Pc`   | `1 + F` en sus carriles de foco; 1 en los demás               |
| Fuerza de foco `F`        | `min(3, 1.5 + 0.15 × (ronda − 1))`                            |

- El haz está activo mientras se mantiene `Espacio`, salvo durante una sobrecarga.
- El haz sigue al carril seleccionado: cambiar de carril con `Espacio` pulsado lo mueve sin soltarlo.
- En un carril sin haz ni foco las potencias son 1 y 1, y el frente no se mueve.

Valores de ejemplo en la ronda 1 (`F = 1.5`): haz en un carril sin foco, +40 px/s; foco sin haz, −30 px/s; haz contra foco, +10 px/s.

### Calor, descarga y sobrecarga

| Concepto   | Valor                                                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Calor      | de 0 a 100; empieza en 0 en cada ronda                                                                                              |
| Calentar   | +25 por segundo con el haz activo                                                                                                   |
| Enfriar    | −35 por segundo sin el haz activo, sin bajar de 0                                                                                   |
| Descarga   | soltar `Espacio` con calor de 80 a menos de 100: frente del carril seleccionado +50 px, calor a 0                                   |
| Sobrecarga | el calor llega a 100: haz apagado 2 s, frente del carril seleccionado −60 px; el calor queda en 100 esos 2 s y pasa a 0 al terminar |

- Desde 0, el calor llega a 80 a los 3.2 s y a 100 a los 4.0 s: la ventana de descarga dura 0.8 s.
- Soltar con menos de 80 apaga el haz sin efecto, y el calor empieza a bajar.
- Durante la sobrecarga `Espacio` no hace nada; al terminar hay que soltar y volver a pulsar para encender el haz.
- La descarga y la sobrecarga respetan los límites del frente y pueden provocar una brecha o la pérdida de un escudo.

### CPU

| Concepto              | Valor                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Carriles de foco      | 1 en las rondas 1 a 3; 2 distintos desde la ronda 4                                                                            |
| Duración de cada foco | `T = max(2.5, 5 − 0.25 × (ronda − 1))` segundos                                                                                |
| Aviso                 | el siguiente foco parpadea en magenta durante el último segundo del foco actual                                                |
| Primer foco           | aviso desde 0.5 s y foco activo desde 1.5 s de cada ronda                                                                      |
| Elección de cada foco | 60 %: el carril con el frente más cerca de la CPU (mayor `x`; empate: menor índice) que no esté ya elegido; 40 %: otro al azar |

- La elección se hace al empezar el aviso y no cambia.
- Puede repetir carril de un foco al siguiente.

Valores de ejemplo: ronda 1, `F = 1.5` y `T = 5`; ronda 4, `F = 1.95`, `T = 4.25` y dos focos; ronda 11 o más, `F = 3` y `T = 2.5`.

### Rondas, brechas y escudos

- Cada ronda dura 40 segundos de juego, con la cuenta atrás en el HUD.
- **Brecha:** un frente llega a `x = 700`. Suma puntos y ese frente vuelve a `x = 400`.
- Un frente llega a `x = 100`: el jugador pierde un escudo, ese frente vuelve a `x = 400` y la ronda sigue.
- Al llegar a 0 la cuenta atrás, se cuentan los **carriles ganados** (`x > 400`):
  - Con 3 o más, la ronda se supera: suma sus puntos y sube la ronda.
  - Con 2 o menos, el jugador pierde un escudo y repite la misma ronda sin bonus.
- Entre rondas hay 2 segundos de "RONDA SUPERADA" o "RONDA PERDIDA"; después todos los frentes vuelven a `x = 400`, el calor a 0, cualquier sobrecarga termina y la cuenta atrás vuelve a 40.
- "Ronda limpia" se mide en cada intento: repetir una ronda empieza la cuenta de escudos perdidos desde cero.
- La partida termina al perder el tercer escudo, también si ocurre en el recuento. Los escudos no se recuperan.
- La puntuación se limita a 10 000 000.

### Puntos

| Concepto       | Valor                                                                                               |
| -------------- | --------------------------------------------------------------------------------------------------- |
| Territorio     | en cada segundo completo de ronda (40 recuentos), por carril: `floor(max(0, x − 400) / 30) × ronda` |
| Descarga       | `25 × ronda`                                                                                        |
| Brecha         | `200 × ronda`                                                                                       |
| Ronda superada | `300 × ronda × carriles ganados`                                                                    |
| Ronda limpia   | `+500 × ronda` si se supera sin haber perdido ningún escudo en ese intento                          |

- El territorio de un carril vale de 0 a 9 por recuento, porque al llegar a 700 hay brecha.
- Perder un escudo no resta puntos.

### Colores

| Elemento                                         | Color     |
| ------------------------------------------------ | --------- |
| Fondo                                            | `#000`    |
| Jugador, su haz, barra de calor y textos del HUD | `#00f5ff` |
| CPU, su haz y el aviso de foco                   | `#ff006e` |
| Frentes y zona roja de la barra de calor         | `#f5ff00` |
| Descarga, brecha y carriles ganados al recuento  | `#00ff88` |
| Separadores de carril y línea central            | `#5a5a6e` |

### Sonido

Se genera con osciladores de Web Audio, sin archivos.
Mientras el haz está activo suena un zumbido continuo cuyo tono sube con el calor.
Hay un efecto distinto para la descarga, la sobrecarga, la brecha, el aviso de foco, perder un escudo, superar o perder la ronda y terminar la partida.
El contexto de audio se crea o reanuda con la primera pulsación del jugador, se suspende en pausa (también el zumbido) y se cierra en `destroy`.

### Semilla

12 puntuaciones con `is_seed = true`, del bloque «juego nuevo» de `.claude/skills/nuevo-juego/migration-template.sql`.
La mejor es `30000`.
Es alcanzable: una ronda limpia con 3 carriles ganados (`1400 × ronda`), 8 descargas (`200 × ronda`) y 30 segundos con 3 carriles a 5 de territorio (`450 × ronda`) suma `2050 × ronda`; cinco rondas así dan `2050 × 15 = 30 750`.

## Comportamiento del reproductor

| Situación                              | Resultado                                                                                       |
| -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Entrar en `/juegos/sobrecarga/jugar`   | "PULSA ESPACIO PARA JUGAR" con los controles; HUD con 0 puntos, 3 vidas, nivel 01               |
| `Espacio` en la pantalla de inicio     | Empieza la partida sin encender el haz; para encenderlo hay que soltar y volver a pulsar        |
| `↑` `↓` o `W` `S`                      | Cambian de carril, uno por pulsación, sin dar la vuelta en los extremos                         |
| `Espacio` mantenido en partida         | Enciende el haz en el carril seleccionado y sube el calor                                       |
| Soltar `Espacio` con calor de 80 a 99  | Descarga: el frente avanza 50 px y el calor vuelve a 0                                          |
| El calor llega a 100                   | "SOBRECARGA": el haz se apaga 2 s y el frente retrocede 60 px                                   |
| `M`                                    | Silencia o reactiva el sonido; el canvas indica cuando está silenciado                          |
| "PAUSA", `P`, `Esc` o pestaña oculta   | El juego, la cuenta atrás, la CPU y el sonido se congelan, el haz se apaga y aparece "EN PAUSA" |
| "REANUDAR", `P` o `Esc` en pausa       | La partida sigue donde estaba, con el haz apagado y sin teclas atascadas                        |
| Perder el tercer escudo o pulsar "FIN" | "GAME OVER" en el canvas y modal con la puntuación final                                        |
| "JUGAR DE NUEVO"                       | Empieza una partida nueva directamente                                                          |
| `Espacio` en "GAME OVER"               | Pasado 1 segundo, empieza una partida nueva y el modal se cierra                                |
| "GUARDAR PUNTUACIÓN"                   | Guarda con `saveScore`, con los estados del SPEC 06                                             |
| "SALIR" o navegar fuera                | El bucle y el audio se detienen; al volver aparece la pantalla de inicio                        |

Controles de la pantalla de inicio: `↑ ↓ / W S` CARRIL, `ESPACIO` HAZ (SUELTA EN ROJO), `M` SONIDO, `P / ESC` PAUSA.

## Archivos

| Archivo                                                     | Contenido                                                                    |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `lib/games/sobrecarga/entities.ts`                          | Nuevo: carriles, frentes, potencias, calor, focos de la CPU, rondas y puntos |
| `lib/games/sobrecarga/engine.ts`                            | Nuevo: estado, entrada, dibujo, sonido y bucle                               |
| `components/games/SobrecargaGame.tsx`                       | Nuevo: canvas y ciclo de vida del motor                                      |
| `supabase/migrations/<YYYYMMDDHHMMSS>_juego_sobrecarga.sql` | Nuevo: fila del juego y semilla                                              |
| `components/games/registry.ts`                              | Se modifica: entrada `sobrecarga`                                            |
| `app/globals.css`                                           | Se modifica: `cover-sobrecarga` y `sobrecarga-canvas`                        |

`components/GamePlayer.tsx` y `app/juegos/[id]/page.tsx` no cambian.
`references/` no se modifica ni se importa.
`lib/supabase/database.types.ts` no se regenera, porque el esquema no cambia.

## Plan de implementación

Cada paso deja la aplicación compilando.

1. Leer las guías relevantes de `node_modules/next/dist/docs/` y usar `/frontend-design` para la portada y el dibujo del juego.
2. Crear `lib/games/sobrecarga/entities.ts` con empuje, calor, descarga, sobrecarga, focos de la CPU, recuentos de territorio, rondas y puntos, como funciones sin canvas y con el azar inyectable. Comprobar los casos de los criterios con un script temporal fuera del repositorio.
3. Crear `lib/games/sobrecarga/engine.ts` con entrada, bucle, cuenta atrás, escudos, rondas y dibujo.
4. Añadir el sonido, el zumbido del haz y la tecla `M` al motor.
5. Crear `components/games/SobrecargaGame.tsx`, registrarlo en `components/games/registry.ts` con sus 4 controles y añadir `cover-sobrecarga` y `sobrecarga-canvas` a `app/globals.css`, según `.claude/skills/nuevo-juego/integration.md`.
6. Confirmar con `execute_sql` la siguiente `position` libre. Escribir la migración a partir del bloque «juego nuevo» de `.claude/skills/nuevo-juego/migration-template.sql` con `best = 30000`, enseñar el SQL, pedir confirmación, aplicarla con `apply_migration` y ejecutar las comprobaciones y `get_advisors`. Reiniciar `npm run dev` para refrescar la caché.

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
- [ ] `scores` tiene 12 filas semilla de `sobrecarga` y la mayor es `30000`.

**Juego**

- [ ] No hay partida hasta pulsar `Espacio`, y la pantalla de inicio muestra los 4 controles.
- [ ] El `Espacio` que inicia la partida no enciende el haz.
- [ ] `↑` en el carril 0 y `↓` en el carril 4 no cambian de carril.
- [ ] En la ronda 1, con el haz 2 s en un carril sin foco, el frente pasa de `x = 400` a `x = 480`.
- [ ] En la ronda 1, un foco de la CPU sin haz mueve el frente 30 px/s hacia el jugador, y con el haz en contra lo mueve 10 px/s hacia la CPU.
- [ ] Un carril sin haz ni foco no se mueve.
- [ ] El carril del siguiente foco parpadea 1 s antes de activarse; el primero empieza a 1.5 s de la ronda.
- [ ] Desde la ronda 4 hay dos focos a la vez, en carriles distintos.
- [ ] Desde calor 0, mantener 3.2 s lleva el calor a 80.
- [ ] Soltar con calor 85 en la ronda 1 suma 25, avanza el frente 50 px y deja el calor en 0.
- [ ] Soltar con calor 70 no suma puntos ni mueve el frente, y el calor llega a 0 a los 2 s (35 por segundo).
- [ ] Mantener 4.0 s desde calor 0 provoca la sobrecarga: el frente retrocede 60 px y el haz no se enciende durante 2 s aunque se pulse `Espacio`.
- [ ] En la ronda 1, un carril en `x = 520` suma 4 puntos por segundo; en la ronda 3, suma 12.
- [ ] Un frente que llega a `x = 700` en la ronda 1 suma 200 y vuelve a `x = 400`.
- [ ] Un frente que llega a `x = 100` quita un escudo, vuelve a `x = 400` y la ronda sigue.
- [ ] Al terminar la ronda 2 con 4 carriles por delante y sin perder escudos se suman `300 × 2 × 4 + 500 × 2 = 3400` y la ronda pasa a 3.
- [ ] Al terminar una ronda con 2 carriles por delante se pierde un escudo y la ronda no cambia.
- [ ] Un carril en exactamente `x = 400` no cuenta como ganado.
- [ ] La CPU usa `F = 1.5` y `T = 5` en la ronda 1, `F = 1.95` y `T = 4.25` en la ronda 4, y `F = 3` y `T = 2.5` desde la ronda 11.
- [ ] Al perder el tercer escudo termina la partida, también si se pierde en el recuento.
- [ ] `M` silencia y reactiva el sonido, y en pausa no suena nada, tampoco el zumbido.
- [ ] Los colores coinciden con la tabla de colores.
- [ ] La velocidad, el calor y la cuenta atrás no dependen de los Hz del monitor.

**Reproductor**

- [ ] Puntuación, vidas y nivel del HUD cambian a la vez que en el canvas.
- [ ] "PAUSA", `P`, `Esc` y cambiar de pestaña congelan el juego y la cuenta atrás, y reanudar no deja el haz encendido ni teclas atascadas.
- [ ] El modal se abre al perder y al pulsar "FIN", con la puntuación del canvas.
- [ ] `Espacio` en "GAME OVER" reinicia pasado 1 segundo, no antes.
- [ ] "JUGAR DE NUEVO" empieza con 0 puntos, 3 vidas, nivel 01, calor 0, 40 segundos y frentes en el centro.
- [ ] En las iniciales se pueden escribir `P`, `M`, `W`, `S` y espacios.
- [ ] `Espacio` tras hacer clic en "PAUSA" no activa el botón.
- [ ] La página no hace scroll con flechas ni `Espacio` en partida, y fuera del reproductor sí funcionan.
- [ ] Salir y volver muestra la pantalla de inicio y la velocidad no se duplica.
- [ ] A 390 px el canvas se ve entero, sin scroll horizontal, y la zona roja de la barra de calor se distingue.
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

- **Sí:** diseño propio de cuerdas de energía con un frente continuo por carril. Es un versus de tira y afloja, sin personajes, arte ni reglas de ningún juego concreto.
- **Sí (lo que distingue a esta variante):** empuje continuo con un solo haz y calor. La decisión constante es en qué carril empujar y cuándo soltar, y el título se juega: descargar en la zona roja o sobrecargarse.
- **No:** pulsos discretos que chocan y se anulan, con medidor de energía. Es la variante A.
- **Sí:** rondas de 40 segundos juzgadas por carriles ganados. Dan un final claro a cada ronda y una segunda forma de perder escudos.
- **No:** rondas sin límite que se ganan capturando carriles. Con empuje continuo, el jugador podría atascar la ronda defendiendo sin fin.
- **Sí:** puntos de territorio cada segundo. Premian mantener los frentes lejos, no solo rematar.
- **Sí:** la brecha devuelve el frente al centro. Obliga a elegir entre cobrar 200 × ronda ahora o seguir cobrando territorio y asegurar el recuento.
- **Sí:** ventana de descarga de 0.8 s (calor de 80 a 100). Es corta para exigir ritmo pero se ve en la barra.
- **No:** que la sobrecarga quite un escudo directamente. Retroceder 60 px y perder 2 s ya castiga, y el escudo solo se pierde si el frente llega a la base.
- **Sí:** CPU por focos avisados 1 s antes, con fuerza y frecuencia fijas por ronda. Es legible y fácil de ajustar.
- **No:** CPU que reacciona al carril del jugador al instante. Haría imposible defender y atacar a la vez.
- **Sí:** 3 escudos, sin recuperación, con `lives` = escudos y `level` = ronda.
- **Sí:** entrada nueva al final del catálogo en cian. **No:** activar DUELO PIXEL, que es otro juego y sigue simulado.
- **Sí:** solo teclado, con `W` `S` como alternativa a las flechas.
- **Sí:** sonido generado por código, con un zumbido que anticipa la sobrecarga.
- **Sí:** semilla de `30000`, por debajo de las 30 750 del ejemplo de cinco rondas.
- **Sí:** lógica de empuje, calor, CPU y puntos separada del dibujo, con azar inyectable, para comprobar las reglas sin depender de la suerte.

## Riesgos identificados

| Riesgo                                                                        | Mitigación                                                                              |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Mantener `Espacio` sin pensar basta para ganar                                | La sobrecarga a los 4 s obliga a soltar; ajustar calentamiento y castigo tras jugar     |
| Dos focos desde la ronda 4 resultan imposibles de contener                    | `F`, `T` y la ronda de los dos focos como constantes en `entities.ts`                   |
| No se ve a tiempo qué carril va a atacar la CPU                               | Aviso de 1 s con parpadeo y sonido                                                      |
| La zona roja no se distingue a 390 px                                         | Barra de 40 px de alto con la zona roja en amarillo; comprobar a 390 px                 |
| El recuento de territorio se salta o duplica segundos tras un fotograma largo | Acumulador de tiempo de ronda con `dt` limitado a 0.05; un recuento por segundo cruzado |
| El `Espacio` que inicia la partida enciende el haz                            | Ignorar una pulsación que no empezó en partida hasta soltarla                           |
| El zumbido sigue sonando al pausar o salir                                    | Detener el oscilador en `setPaused(true)`, en `blur` y en `destroy`                     |
| La semilla queda fuera de escala respecto a las partidas reales               | Revisar `30000` tras jugar; cambiar las filas semilla requiere confirmación             |
| El navegador bloquea el audio sin una interacción previa                      | Crear o reanudar el contexto en `keydown`; sin audio el juego funciona igual            |
| Con `cacheComponents` la página se oculta sin desmontarse                     | `destroy` en la limpieza del efecto                                                     |
| El modo estricto ejecuta los efectos dos veces                                | `destroy` cancela el `requestAnimationFrame` y quita los listeners                      |
| `Espacio` activa el botón con foco                                            | `blurOnClick` en `GamePlayer`                                                           |
| Perder el foco con `Espacio` pulsado deja el haz encendido                    | Vaciar las teclas y apagar el haz en `blur` y en `setPaused`                            |
| Las capas CRT deforman el canvas                                              | Comprobar a 1280 y 390 px                                                               |
| La `position` 12 ya está ocupada al migrar                                    | Confirmarla con `execute_sql`; la plantilla usa `max(position) + 1`                     |
| El juego no aparece tras la migración por la caché                            | Reiniciar `npm run dev` o recompilar                                                    |

## Lo que **no** está en este spec

- Dos jugadores, en local o en red.
- Disparos, poderes o carriles especiales.
- Ratón, controles táctiles y gamepad.
- Música, volumen y silencio persistente.
- Ronda inicial, duración o dificultad a elegir.
- Cambios de esquema, RLS o `submit_score`.
- Otros juegos jugables.

Cada uno de estos, si llega, va en su propio spec.
