# SPEC 08 — Juego Reactor jugable

> **Estado:** Aprobado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-07
> **Objetivo:** Añadir al catálogo REACTOR, un arcade original de paleta orbital y pelota contra anillos giratorios, jugable en el reproductor y con ranking real.

## Por qué existe este spec

La idea partió de `references/started-games/04-arkanoid/`, que recrea un juego existente concreto y por eso no se porta.
REACTOR es un diseño propio, y la referencia sirve únicamente como ejemplo técnico de bucle, entrada y colisiones.
Depende del SPEC 07 porque usa sus tipos comunes y su registro de juegos reales.

## Alcance

**Dentro:**

- Entrada nueva `reactor` al final del catálogo, con portada CSS propia.
- Motor del juego en TypeScript, sin React.
- Tablero circular: paleta en arco que gira por el borde, anillos giratorios de placas y un núcleo central.
- Placas normales, blindadas y explosivas.
- Combo de placas rotas entre dos toques de paleta.
- Cápsulas de paleta ancha, pelota lenta y vida extra.
- 3 vidas y niveles sin fin que añaden anillos, giro y velocidad.
- Efectos de sonido generados con Web Audio, con la tecla `M` para silenciarlos.
- Migración con el juego y sus 12 puntuaciones de ejemplo.
- Puntuaciones reales guardadas con `saveScore`, sin cambios en la infraestructura del SPEC 06.

**Fuera de alcance (para specs futuros):**

- Ratón, controles táctiles y gamepad.
- Música y control de volumen.
- Recordar el silencio entre sesiones.
- Elegir el nivel inicial.
- Varias pelotas a la vez, disparos u otras cápsulas.
- Cambios en el esquema de la base de datos, en las políticas RLS o en `submit_score`.
- Hacer jugables otros juegos, incluido BLOQUE BUSTER, que sigue simulado.
- Configurar un test runner.

## Modelo de datos

### Entrada del catálogo

Fila nueva en `public.games`.

| Campo        | Valor                                                                                                                                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `reactor`                                                                                                                                                             |
| `title`      | `REACTOR`                                                                                                                                                             |
| `short_desc` | `Gira en órbita y revienta el núcleo.`                                                                                                                                |
| `long_desc`  | `Tu paleta recorre el borde del reactor. Rompe los anillos giratorios, alcanza el núcleo y no dejes escapar la pelota. Encadena placas sin tocarla para multiplicar.` |
| `cat`        | `ARCADE`                                                                                                                                                              |
| `cover`      | `cover-reactor`                                                                                                                                                       |
| `color`      | `green`                                                                                                                                                               |
| `position`   | siguiente libre (hoy `11`)                                                                                                                                            |
| `playable`   | `true`                                                                                                                                                                |

### Contrato del motor

Usa los tipos de `lib/games/types.ts`.

```ts
export function createReactorEngine(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

### Tablero

Coordenadas lógicas de 800×600 con el centro del reactor en (400, 300).

| Elemento       | Medida                                                |
| -------------- | ----------------------------------------------------- |
| Órbita         | radio 270                                             |
| Paleta         | arco de 50°, 12 px de grosor, gira a 240° por segundo |
| Pelota         | radio 7                                               |
| Núcleo         | radio 30, resiste 3 golpes                            |
| Anillos        | radios interiores 60, 90, 120 y 150; 22 px de grosor  |
| Placas         | 8, 12, 16 y 20 por anillo, de dentro afuera           |
| Pelota perdida | su distancia al centro supera 290                     |

El panel izquierdo muestra puntuación, nivel y vidas.
El panel derecho muestra el combo, el efecto activo y el aviso de sonido silenciado.

### Placas

| Placa     | Golpes | Efecto al romperse                     | Aparición                                       |
| --------- | ------ | -------------------------------------- | ----------------------------------------------- |
| Normal    | 1      | ninguno                                | el resto                                        |
| Blindada  | 2      | ninguno                                | desde el nivel 3: 10 %, +3 por nivel, máx. 30 % |
| Explosiva | 1      | rompe sus dos vecinas del mismo anillo | desde el nivel 2: 6 %                           |

- El primer golpe a una blindada solo la agrieta.
- La explosión rompe las vecinas aunque sean blindadas.
- Una vecina explosiva explota también.

### Niveles

| Concepto            | Valor                                                                     |
| ------------------- | ------------------------------------------------------------------------- |
| Anillos             | 2 en niveles 1 y 2, 3 del 3 al 5, 4 desde 6                               |
| Giro de los anillos | `min(45, 12 + 3 × (nivel − 1))` grados por segundo, alternando el sentido |
| Velocidad de pelota | `min(440, 260 + 15 × (nivel − 1))` px por segundo                         |

- Un nivel se supera al destruir el núcleo, aunque queden placas.
- Tras 1.5 segundos de animación empieza el siguiente, con la pelota pegada a la paleta.
- Al cambiar de nivel desaparecen la cápsula en vuelo y los efectos, y el combo vuelve a cero.

### Reglas

- Al empezar la partida, cada nivel y cada vida, la pelota va pegada a la paleta y `Espacio` la lanza hacia el centro.
- El ángulo de salida depende del punto de contacto: recto al centro en el medio de la paleta y hasta 55° en los extremos.
- La pelota rebota en placas y núcleo.
- La velocidad de la pelota no cambia con los rebotes.
- Si la pelota se pierde, se quita una vida, el combo vuelve a cero y desaparecen cápsulas y efectos.
- Las placas rotas y los golpes al núcleo se conservan al perder una vida.
- La partida termina al perder la última vida.

### Puntos

| Concepto         | Valor                |
| ---------------- | -------------------- |
| Placa rota       | `10 × nivel × combo` |
| Núcleo destruido | `500 × nivel`        |

- `combo` cuenta las placas rotas desde el último toque de paleta, incluida la actual, con un máximo de 8 como multiplicador.
- Las placas rotas por una explosión cuentan para el combo.
- Agrietar una blindada, golpear el núcleo sin destruirlo y atrapar cápsulas no da puntos.
- La puntuación se limita a 10 000 000.

### Cápsulas

Cada placa rota suelta una cápsula con un 10 % de probabilidad, si no hay otra en vuelo.
La cápsula sale desde la placa en línea recta hacia fuera a 90 px por segundo.
Se atrapa si la paleta cubre su ángulo cuando llega a la órbita.

| Cápsula | Letra | Probabilidad | Efecto                              |
| ------- | ----- | ------------ | ----------------------------------- |
| Ancha   | `A`   | 45 %         | paleta de 80° durante 12 segundos   |
| Lenta   | `L`   | 40 %         | pelota a un 70 % durante 8 segundos |
| Vida    | `V`   | 15 %         | una vida más, con un máximo de 5    |

Atrapar una cápsula con el mismo efecto activo reinicia su duración.
Los efectos Ancha y Lenta pueden estar activos a la vez.

### Colores

| Elemento                        | Color     |
| ------------------------------- | --------- |
| Fondo                           | `#000`    |
| Paleta, órbita y textos del HUD | `#00f5ff` |
| Placas normales                 | `#ff006e` |
| Placas blindadas                | `#8a8aa0` |
| Placas explosivas               | `#f5ff00` |
| Núcleo y cápsulas               | `#00ff88` |
| Pelota                          | `#ffffff` |

### Sonido

Se genera con osciladores de Web Audio, sin archivos.
Hay un efecto distinto para el rebote en la paleta, romper una placa (más agudo con el combo), la explosión, atrapar una cápsula, destruir el núcleo, perder una vida y terminar la partida.
El contexto de audio se crea o reanuda con la primera pulsación del jugador, se suspende en pausa y se cierra en `destroy`.

### Semilla

12 puntuaciones con `is_seed = true`, de la variante A de `.claude/skills/nuevo-juego/migration-template.sql`.
La mejor es `24000`.

## Comportamiento del reproductor

| Situación                            | Resultado                                                                         |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| Entrar en `/juegos/reactor/jugar`    | "PULSA ESPACIO PARA JUGAR" con los controles; HUD con 0 puntos, 3 vidas, nivel 01 |
| `Espacio` en la pantalla de inicio   | Empieza la partida, sin lanzar la pelota                                          |
| `←` mantenida                        | La paleta gira en sentido antihorario                                             |
| `→` mantenida                        | La paleta gira en sentido horario                                                 |
| `Espacio` con la pelota pegada       | Lanza la pelota                                                                   |
| `M`                                  | Silencia o reactiva el sonido; el canvas indica cuando está silenciado            |
| "PAUSA", `P`, `Esc` o pestaña oculta | El juego y el sonido se congelan y aparece "EN PAUSA"                             |
| "REANUDAR", `P` o `Esc` en pausa     | La partida sigue donde estaba, sin teclas atascadas                               |
| Perder la última vida o pulsar "FIN" | "GAME OVER" en el canvas y modal con la puntuación final                          |
| "JUGAR DE NUEVO"                     | Empieza una partida nueva directamente                                            |
| `Espacio` en "GAME OVER"             | Pasado 1 segundo, empieza una partida nueva y el modal se cierra                  |
| "GUARDAR PUNTUACIÓN"                 | Guarda con `saveScore`, con los estados del SPEC 06                               |
| "SALIR" o navegar fuera              | El bucle y el audio se detienen; al volver aparece la pantalla de inicio          |

Controles de la pantalla de inicio: `← →` GIRAR, `ESPACIO` LANZAR, `M` SONIDO, `P / ESC` PAUSA.

## Archivos

| Archivo                                                  | Contenido                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------- |
| `lib/games/reactor/entities.ts`                          | Nuevo: anillos, placas, colisiones polares, cápsulas y puntos |
| `lib/games/reactor/engine.ts`                            | Nuevo: estado, entrada, dibujo, sonido y bucle                |
| `components/games/ReactorGame.tsx`                       | Nuevo: canvas y ciclo de vida del motor                       |
| `supabase/migrations/<YYYYMMDDHHMMSS>_juego_reactor.sql` | Nuevo: fila del juego y semilla                               |
| `components/games/registry.ts`                           | Se modifica: entrada `reactor`                                |
| `app/globals.css`                                        | Se modifica: `cover-reactor` y `reactor-canvas`               |

`components/GamePlayer.tsx` y `app/juegos/[id]/page.tsx` no cambian.
`references/` no se modifica ni se importa.
`lib/supabase/database.types.ts` no se regenera, porque el esquema no cambia.

## Plan de implementación

Cada paso deja la aplicación compilando.

1. Leer las guías relevantes de `node_modules/next/dist/docs/` y usar `/frontend-design` para la portada y el dibujo del juego.
2. Crear `lib/games/reactor/entities.ts` con anillos, placas, colisiones, explosiones, cápsulas y puntos, como funciones sin canvas. Comprobar los casos de las reglas con un script temporal fuera del repositorio.
3. Crear `lib/games/reactor/engine.ts` con entrada, bucle, vidas, niveles y dibujo.
4. Añadir el sonido y la tecla `M` al motor.
5. Crear `components/games/ReactorGame.tsx`, registrarlo y añadir `cover-reactor` y `reactor-canvas` a `app/globals.css`.
6. Escribir la migración, enseñar el SQL, pedir confirmación, aplicarla con `apply_migration` y ejecutar las comprobaciones y `get_advisors`. Reiniciar `npm run dev` para refrescar la caché.

## Criterios de aceptación

Se comprueban en el navegador con Playwright, con capturas en `.playwright-screenshots/`.

**Código**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Catálogo, detalle y reproductor no muestran errores ni avisos de hidratación en la consola.
- [ ] No hay nada importado desde `references/` ni claves secretas en el código o en el SQL.

**Catálogo**

- [ ] REACTOR aparece el último en la Biblioteca (11 tarjetas) y en el Salón de la Fama.
- [ ] `/juegos/reactor` muestra su portada propia y la etiqueta "TECLADO".
- [ ] `scores` tiene 12 filas semilla de `reactor` y la mayor es `24000`.

**Juego**

- [ ] No hay partida hasta pulsar `Espacio`, y la pantalla de inicio muestra los 4 controles.
- [ ] La pelota empieza pegada a la paleta y sigue su giro hasta lanzarla.
- [ ] La paleta da la vuelta completa en los dos sentidos, también al cruzar los 0°.
- [ ] El ángulo de rebote cambia según el punto de la paleta.
- [ ] La pelota no atraviesa placas, paleta ni núcleo, tampoco en el nivel 10.
- [ ] En el nivel 1, la primera placa suma 10 y la segunda sin tocar la paleta suma 20.
- [ ] Tocar la paleta devuelve el combo a cero.
- [ ] El multiplicador no pasa de 8.
- [ ] Una blindada necesita dos golpes y solo puntúa en el segundo.
- [ ] Una explosiva rompe sus dos vecinas, también las que cruzan los 0°.
- [ ] Al tercer golpe al núcleo suma `500 × nivel` y empieza el nivel siguiente.
- [ ] El nivel 1 tiene 2 anillos sin blindadas ni explosivas, el 3 tiene 3 y el 6 tiene 4.
- [ ] Las tres cápsulas aplican su efecto y las vidas no pasan de 5.
- [ ] Perder la pelota quita una vida y conserva las placas rotas.
- [ ] Al perder la última vida termina la partida.
- [ ] `M` silencia y reactiva el sonido, y en pausa no suena nada.
- [ ] Los colores coinciden con la tabla de colores.
- [ ] La velocidad no depende de los Hz del monitor.

**Reproductor**

- [ ] Puntuación, vidas y nivel del HUD cambian a la vez que en el canvas.
- [ ] "PAUSA", `P`, `Esc` y cambiar de pestaña congelan el juego, y reanudar no deja teclas atascadas.
- [ ] El modal se abre al perder y al pulsar "FIN", con la puntuación del canvas.
- [ ] `Espacio` en "GAME OVER" reinicia pasado 1 segundo, no antes.
- [ ] "JUGAR DE NUEVO" empieza con 0 puntos, 3 vidas y nivel 01.
- [ ] En las iniciales se pueden escribir `P`, `M` y espacios.
- [ ] `Espacio` tras hacer clic en "PAUSA" no activa el botón.
- [ ] La página no hace scroll con flechas ni `Espacio` en partida, y fuera del reproductor sí funcionan.
- [ ] Salir y volver muestra la pantalla de inicio y la velocidad no se duplica.
- [ ] A 390 px el canvas se ve entero, sin scroll horizontal, y el HUD admite 5 vidas.
- [ ] En táctil aparece "NECESITAS UN TECLADO PARA JUGAR".

**Leaderboard**

Se pide confirmación antes de guardar la partida de prueba, porque escribe en la base remota.

- [ ] Guardar con alias `PRUEBA` crea una fila con `is_seed = false` y la puntuación del modal.
- [ ] El botón se deshabilita mientras guarda y un doble clic no crea dos filas.
- [ ] La marca aparece en el Salón, en el top 10 del detalle y en las recientes de la Home si entra en cada lista.
- [ ] La fila de prueba se borra por su `id`, con confirmación.

**Regresión**

- [ ] ASTEROIDES y CORTOCIRCUITO se siguen jugando y guardando.
- [ ] Los juegos simulados siguen igual y no escriben en la base.

## Decisiones tomadas y descartadas

- **No:** portar `references/started-games/04-arkanoid`. Recrea un juego concreto, y no se reutilizan sus sprites, sonidos, niveles, puntos ni disposición.
- **Sí:** diseño propio de tablero circular, con paleta orbital, anillos giratorios y núcleo.
- **No:** POLARIDAD (pelota con dos cargas) ni MAREA (muro que baja), las otras propuestas.
- **Sí:** entrada nueva al final del catálogo.
- **No:** activar BLOQUE BUSTER. Sigue simulado.
- **Sí:** solo teclado. Todos compiten en el ranking con el mismo control.
- **No:** ratón.
- **Sí:** niveles sin fin con 3 vidas. Alarga el ranking sin diseñar niveles a mano.
- **No:** 8 niveles con victoria.
- **Sí:** combo entre toques de paleta. Premia dejar la pelota atrapada entre anillos.
- **No:** bonificación por tiempo.
- **Sí:** sonido generado, placas especiales y cápsulas en la primera versión.
- **Sí:** superar el nivel con el núcleo, no limpiando todas las placas. Evita buscar la última placa.
- **Sí:** lógica de colisiones y puntos separada del dibujo, para comprobar las reglas sin depender del azar.

## Riesgos identificados

| Riesgo                                                            | Mitigación                                                                   |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| La pelota atraviesa placas o paleta a velocidad alta              | Dividir cada fotograma en subpasos de 4 px como máximo                       |
| Los ángulos fallan al cruzar los 0°                               | Normalizar todos los ángulos en una sola función y probar ese caso           |
| Un anillo que gira atrapa la pelota dentro de una placa           | Sacar la pelota de la placa antes de reflejar su velocidad                   |
| Seguir la pelota en un tablero circular resulta demasiado difícil | Arco, giro y velocidades como constantes; ajustar tras jugar                 |
| La semilla queda fuera de escala respecto a las partidas reales   | Revisar `24000` tras jugar; cambiar las filas semilla requiere confirmación  |
| El navegador bloquea el audio sin una interacción previa          | Crear o reanudar el contexto en `keydown`; sin audio el juego funciona igual |
| El audio sigue sonando al pausar o salir                          | Suspender en `setPaused(true)` y cerrar en `destroy`                         |
| Con `cacheComponents` la página se oculta sin desmontarse         | `destroy` en la limpieza del efecto                                          |
| El modo estricto ejecuta los efectos dos veces                    | `destroy` cancela el `requestAnimationFrame` y quita los listeners           |
| `Espacio` activa el botón con foco                                | `blurOnClick` en `GamePlayer`                                                |
| Perder el foco con una flecha pulsada deja la paleta girando      | Vaciar las teclas en `blur` y en `setPaused`                                 |
| Las capas CRT deforman el círculo                                 | Comprobar a 1280 y 390 px                                                    |
| El juego no aparece tras la migración por la caché                | Reiniciar `npm run dev` o recompilar                                         |

## Lo que **no** está en este spec

- Ratón, controles táctiles y gamepad.
- Música, volumen y silencio persistente.
- Nivel inicial a elegir.
- Varias pelotas, disparos u otras cápsulas.
- Cambios de esquema, RLS o `submit_score`.
- Otros juegos jugables.

Cada uno de estos, si llega, va en su propio spec.
