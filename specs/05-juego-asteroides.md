# SPEC 05 — Juego Asteroides jugable

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-05
> **Objetivo:** Añadir al catálogo ASTEROIDES, el primer juego jugable, portando `references/started-games/02-asteroids/` al reproductor de la plataforma.

## Por qué existe este spec

El reproductor solo simula partidas: el marcador sube solo y las vidas no bajan.
El juego ya existe como página estática con un canvas y un único `game.js`.
Este spec lo adapta a Next.js y deja el reproductor preparado para tener un juego real junto a los simulados.

## Alcance

**Dentro:**

- Entrada nueva `asteroides` en el catálogo, en primera posición, con portada CSS propia.
- Motor del juego portado a TypeScript, sin React.
- Misma jugabilidad que el original: 3 vidas, niveles, división de asteroides, invencibilidad al reaparecer, partículas y power-up de disparo triple (3x).
- Paleta neón del tema sobre las mismas formas.
- HUD (`drawHUD`) y "GAME OVER" (`drawOverlay`) del canvas, igual que en el original.
- Avisos del motor a React para actualizar el HUD de la plataforma y abrir el modal de fin de juego.
- Pantalla de inicio con los controles.
- Pausa con botón, con `P` o `Esc`, y automática al cambiar de pestaña.
- Canvas escalado al ancho de la pantalla CRT.
- Aviso de que se necesita teclado en dispositivos táctiles.
- Etiqueta de controles del detalle ajustada a "TECLADO" para este juego.

**Fuera de alcance (para specs futuros):**

- Guardar puntuaciones, en el navegador o en Supabase.
- Ranking y récords reales.
- Controles táctiles y gamepad.
- Sonido.
- OVNIs, hiperespacio u otras mecánicas que no estén en el original.
- Hacer jugables los otros 8 juegos, incluido ROCAS.
- Cambios en los textos de la Home.
- Configurar un test runner.

## Modelo de datos

### Entrada del catálogo

Primer elemento de `GAMES` en `lib/data.ts`. El tipo `Game` no cambia.

| Campo   | Valor                                                                                                                                                                       |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`    | `asteroides`                                                                                                                                                                |
| `title` | `ASTEROIDES`                                                                                                                                                                |
| `short` | `Destruye la lluvia de rocas con tu nave.`                                                                                                                                  |
| `long`  | `Gira, propulsa y dispara en un espacio sin bordes. Los asteroides grandes se parten en medianos y los medianos en pequeños. Atrapa el núcleo 3x para disparar en abanico.` |
| `cat`   | `SHOOTER`                                                                                                                                                                   |
| `cover` | `cover-asteroides`                                                                                                                                                          |
| `color` | `magenta`                                                                                                                                                                   |
| `best`  | `32500` (dato de ejemplo)                                                                                                                                                   |
| `plays` | `0.8K` (dato de ejemplo)                                                                                                                                                    |

### Contrato del motor

`lib/games/asteroids/engine.ts` no importa React.

```ts
export type Phase = "ready" | "playing" | "gameover";

export type AsteroidsStats = {
  score: number;
  lives: number;
  level: number;
};

export type AsteroidsCallbacks = {
  onStats: (stats: AsteroidsStats) => void; // solo cuando algún valor cambia
  onPhase: (phase: Phase) => void; // también al reiniciar con Espacio desde el canvas
  onPauseToggle: () => void; // tecla P o Esc durante la partida
};

export type AsteroidsEngine = {
  start: () => void; // partida nueva
  setPaused: (paused: boolean) => void;
  end: () => void; // fin forzado con los puntos actuales
  destroy: () => void; // cancela el bucle y quita los listeners
};

export function createAsteroidsEngine(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsEngine;
```

La pausa la decide React y el motor la recibe con `setPaused`.
La reaparición tras perder una vida (`dead` en el original) es un estado interno del motor.

### Colores

| Elemento                                                | Color     |
| ------------------------------------------------------- | --------- |
| Fondo                                                   | `#000`    |
| Nave, iconos, partículas y textos del HUD y "GAME OVER" | `#00f5ff` |
| Asteroides                                              | `#ff006e` |
| Balas y llama del propulsor                             | `#f5ff00` |
| Power-up y contador 3x                                  | `#00ff88` |

Convenciones:

- Coordenadas lógicas de 800×600 con origen arriba a la izquierda; solo se escala con CSS.
- Se conservan las constantes del original (velocidades, radios, puntos y duraciones).
- El rozamiento de la nave se aplica como `0.987 ** (dt * 60)`, para que no dependa de los Hz del monitor.
- No quedan variables globales de juego: el estado vive dentro de cada instancia del motor.

## Comportamiento del reproductor

| Situación                            | Resultado                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| Entrar en `/juegos/asteroides/jugar` | "PULSA ESPACIO PARA JUGAR" con los controles; HUD con 0 puntos, 3 vidas y nivel 01 |
| `Espacio` en la pantalla de inicio   | Empieza la partida, sin disparar                                                   |
| `←` `→` / `↑` / `Espacio` en partida | Girar / propulsar / un disparo por pulsación                                       |
| "PAUSA", `P`, `Esc` o pestaña oculta | El juego se congela y aparece "EN PAUSA"                                           |
| "REANUDAR", `P` o `Esc` en pausa     | La partida sigue donde estaba, sin teclas atascadas                                |
| Perder la última vida                | "GAME OVER" en el canvas y modal con la puntuación final                           |
| "FIN" durante la partida             | "GAME OVER" en el canvas y modal con los puntos actuales                           |
| "FIN" en la pantalla de inicio       | Botón deshabilitado, igual que "PAUSA"                                             |
| "JUGAR DE NUEVO"                     | Empieza una partida nueva directamente                                             |
| `Espacio` en "GAME OVER"             | Empieza una partida nueva y el modal se cierra                                     |
| "GUARDAR PUNTUACIÓN"                 | Simulado, como hoy                                                                 |
| "SALIR" o navegar fuera              | El bucle se detiene; al volver aparece la pantalla de inicio                       |

- El canvas conserva su HUD (puntuación, nivel, vidas y 3x) y su "GAME OVER".
- El HUD de la plataforma muestra los mismos valores, recibidos del motor.
- El juego solo bloquea el scroll de flechas y `Espacio` en la pantalla de inicio y en partida.
- Con el foco en el campo de iniciales o en un botón del modal, las teclas actúan sobre él y no reinician.
- Para este juego el campo de iniciales no toma el foco solo, así `Espacio` puede reiniciar.
- `Espacio` no reinicia durante el primer segundo de "GAME OVER", para no saltarse el modal sin querer.
- En dispositivos sin puntero fino, la pantalla CRT muestra "NECESITAS UN TECLADO PARA JUGAR".

## Archivos

| Archivo                              | Contenido                                                               |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `lib/games/asteroids/entities.ts`    | Nuevo: `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle` y utilidades |
| `lib/games/asteroids/engine.ts`      | Nuevo: estado, entrada, colisiones, dibujo y bucle                      |
| `components/games/AsteroidsGame.tsx` | Nuevo: canvas, pantalla de inicio y ciclo de vida del motor             |
| `components/GamePlayer.tsx`          | Se modifica: juego real para `asteroides`, simulación para el resto     |
| `lib/data.ts`                        | Se modifica: entrada `asteroides`                                       |
| `app/juegos/[id]/page.tsx`           | Se modifica: etiqueta de controles                                      |
| `app/globals.css`                    | Se modifica: `cover-asteroides`, canvas y aviso táctil                  |

`references/started-games/02-asteroids/` no se modifica ni se importa.

## Plan de implementación

Antes de escribir código, leer las guías relevantes de `node_modules/next/dist/docs/`.
Usar la skill `/frontend-design` para el trabajo de UI.
Cada paso deja la aplicación compilando.

1. Añadir la entrada `asteroides` a `lib/data.ts`, su portada en `app/globals.css` y la etiqueta de controles del detalle. El reproductor sigue simulado.
2. Crear `lib/games/asteroids/entities.ts` con las clases tipadas, que reciben el contexto del canvas y los colores nuevos.
3. Crear `lib/games/asteroids/engine.ts` con el contrato definido, conservando `drawHUD` y `drawOverlay`.
4. Crear `components/games/AsteroidsGame.tsx`, que crea el motor en un efecto y lo destruye al limpiar.
5. Conectar `GamePlayer` para `asteroides`: HUD sincronizado, "FIN", modal y los dos reinicios.
6. Añadir la pantalla de inicio, la pausa por teclado y la pausa automática.
7. Añadir el escalado del canvas y el aviso para dispositivos táctiles.

## Criterios de aceptación

**Generales**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Catálogo, detalle y reproductor de `asteroides` no muestran errores ni avisos de hidratación en la consola.

**Catálogo**

- [ ] La Biblioteca muestra 9 tarjetas y ASTEROIDES es la primera.
- [ ] ASTEROIDES aparece en la Home y como primera pestaña del Salón de la Fama.
- [ ] `/juegos/asteroides` muestra su portada, distinta de la de ROCAS, y la etiqueta "TECLADO".

**Juego**

- [ ] Al entrar no hay partida en marcha hasta pulsar `Espacio`.
- [ ] La nave gira, propulsa y dispara con las teclas definidas, y todo cruza los bordes.
- [ ] Un asteroide grande suma 20 puntos, uno mediano 50 y uno pequeño 100.
- [ ] Los grandes y medianos se parten en dos; los pequeños desaparecen.
- [ ] Chocar quita una vida y la nave reaparece parpadeando e invencible.
- [ ] Al eliminar todos los asteroides sube el nivel y aparecen más.
- [ ] El power-up 3x aparece, y al recogerlo la nave dispara tres balas durante 5 segundos.
- [ ] Los colores coinciden con la tabla de colores.

**Reproductor**

- [ ] Puntuación, vidas y nivel del HUD cambian a la vez que en la partida.
- [ ] El canvas muestra su puntuación, nivel, vidas y contador 3x.
- [ ] Al terminar, el canvas muestra "GAME OVER" con la misma puntuación que el modal.
- [ ] `Espacio` en "GAME OVER" reinicia la partida, cierra el modal y reinicia el HUD de la plataforma.
- [ ] `Espacio` pulsado durante el primer segundo de "GAME OVER" no reinicia.
- [ ] "PAUSA", `P`, `Esc` y cambiar de pestaña congelan el juego.
- [ ] El modal se abre al perder la última vida y al pulsar "FIN", con la puntuación correcta.
- [ ] En el campo de iniciales se pueden escribir `P` y espacios.
- [ ] "JUGAR DE NUEVO" empieza con 0 puntos, 3 vidas y nivel 01.
- [ ] Pulsar `Espacio` tras hacer clic en "PAUSA" o "REANUDAR" no activa el botón.
- [ ] La página no hace scroll con flechas ni `Espacio` durante la partida.
- [ ] Tras salir y volver aparece la pantalla de inicio y la nave no va al doble de velocidad.
- [ ] Fuera del reproductor, las flechas y `Espacio` funcionan con normalidad.
- [ ] A 390 px de ancho el canvas se ve entero, sin scroll horizontal.
- [ ] En un dispositivo táctil aparece el aviso de teclado.
- [ ] Los otros 8 juegos mantienen la partida simulada.

## Decisiones tomadas y descartadas

- **Sí:** entrada nueva `asteroides`, la primera del catálogo.
- **No:** reutilizar o renombrar ROCAS. Se queda como juego simulado, aunque el tema coincida.
- **Sí:** portar a TypeScript con el motor separado de React.
- **No:** `iframe` con `postMessage`. Es más frágil y queda fuera de la plataforma.
- **Sí:** conservar el HUD y el "GAME OVER" del canvas. El juego mantiene su interfaz propia.
- **Sí:** avisar a React para el HUD y el modal de la plataforma, aunque la información se vea duplicada.
- **No:** quitar `drawHUD` o `drawOverlay`.
- **Sí:** puntuaciones simuladas.
- **No:** `localStorage` ni Supabase en este spec.
- **Sí:** paleta neón.
- **No:** blanco sobre negro del original.
- **Sí:** solo teclado, con aviso en táctil.
- **No:** botones táctiles todavía.
- **Sí:** pantalla de inicio y pausa automática. La partida no empieza ni sigue sin que el jugador mire.
- **Sí:** "JUGAR DE NUEVO" arranca directamente.
- **Sí:** conservar el power-up 3x, aunque el README original no lo mencione.
- **Sí:** rozamiento independiente de los fotogramas. Igual que el original a 60 Hz y la única corrección de física.

## Riesgos identificados

| Riesgo                                                                                    | Mitigación                                                               |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Con `cacheComponents`, Next oculta la página sin desmontarla y puede quedar el bucle vivo | Crear el motor en un efecto y llamar a `destroy` en su limpieza          |
| El modo estricto ejecuta los efectos dos veces y duplica bucle y listeners                | `destroy` cancela el `requestAnimationFrame` y quita todos los listeners |
| `Espacio` activa el botón que conserva el foco                                            | Quitar el foco de los botones del HUD al pulsarlos                       |
| Perder el foco con una tecla pulsada deja la nave girando                                 | Vaciar las teclas al pausar y al perder el foco                          |
| Las capas del efecto CRT tapan o deforman el canvas                                       | Canvas 4:3 al 100 % de `.crt-screen`, comprobado a 1280 y 390 px         |
| Un dispositivo híbrido se detecta como táctil                                             | El aviso no impide jugar con teclado                                     |
| El canvas y el modal reinician por separado y quedan desincronizados                      | El modal se abre y se cierra según `onPhase`                             |

## Lo que **no** está en este spec

- Guardado de puntuaciones y ranking real.
- Controles táctiles y gamepad.
- Sonido.
- Mecánicas nuevas.
- Otros juegos jugables.

Cada uno de estos, si llega, va en su propio spec.
