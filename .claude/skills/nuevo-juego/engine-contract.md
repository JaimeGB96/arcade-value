# Contrato del motor y del canvas

Implementación de ejemplo: `lib/games/asteroids/engine.ts`, `lib/games/asteroids/entities.ts` y `components/games/AsteroidsGame.tsx`. Léelos antes de escribir.

## Tipos

Con el segundo juego, mueve los tipos comunes a `lib/games/types.ts` y haz que `asteroids/engine.ts` los reexporte:

```ts
export type Phase = "ready" | "playing" | "gameover";

export type GameStats = { score: number; lives: number; level: number };

export type GameCallbacks = {
  onStats: (stats: GameStats) => void; // solo cuando algún valor cambia
  onPhase: (phase: Phase) => void; // también al reiniciar con Espacio desde el canvas
  onPauseToggle: () => void; // tecla P o Esc durante la partida
};

export type GameEngine = {
  start: () => void; // partida nueva
  setPaused: (paused: boolean) => void;
  end: () => void; // fin forzado con los puntos actuales
  destroy: () => void; // cancela el bucle y quita los listeners
};

export type GameHandle = Pick<GameEngine, "start" | "setPaused" | "end">;
```

Cada motor exporta `create<Nombre>Engine(canvas, callbacks): GameEngine`.

El HUD de la plataforma muestra `score`, `lives` y `level`. Si el juego no tiene vidas o niveles, envía un valor fijo (1) y dilo en el resumen.

`score` es un entero entre 0 y 10 000 000 (límite de `saveScore` y de la tabla).

## Reglas del motor

- Sin React y sin variables globales de juego: todo el estado vive en la instancia.
- Coordenadas lógicas fijas (preferible 800×600); el motor pone `canvas.width/height` y solo se escala con CSS.
- Movimiento en función de `dt` en segundos, con `dt` limitado a 0.05. Los factores por fotograma se aplican como `k ** (dt * 60)`.
- Estados internos extra (reaparición, animaciones) no salen del motor.
- El canvas dibuja su propio HUD y su "GAME OVER" con la misma puntuación que recibe React.
- Paleta neón: fondo `#000`, cian `#00f5ff`, magenta `#ff006e`, amarillo `#f5ff00`, verde `#00ff88`.
- `onPhase("ready")` al crear; `startGame` emite `onPhase("playing")` y luego las estadísticas.
- `end()` solo actúa durante la partida.

## Entrada

- Listeners en `window`: `keydown`, `keyup`, `blur`. `destroy` quita todos.
- Si el foco está en `input, textarea, select, button, [contenteditable="true"]`, ignora la tecla.
- `preventDefault` en flechas y `Espacio` solo en la pantalla de inicio y en partida.
- `Espacio` inicia desde "ready" sin ejecutar además la acción del juego.
- `Espacio` reinicia desde "gameover" solo pasado 1 segundo.
- `P` o `Esc` en partida llaman a `onPauseToggle` (sin `e.repeat`); la pausa la decide React.
- Vacía las teclas al pausar y al perder el foco.

## Componente

Copia el patrón de `AsteroidsGame.tsx`:

- `"use client"`; props `GameCallbacks & { ref?: Ref<GameHandle> }`.
- El motor se crea en un `useEffect([])` y se destruye al limpiar.
- Los callbacks se leen de un `callbacksRef`.
- `useImperativeHandle` expone `start`, `setPaused` y `end`.
- `<canvas className="<slug>-canvas" role="img" aria-label="Juego <Nombre>" />`.

## Sonido y assets

Solo assets propios del usuario o creados para este juego, en `public/games/<slug>/`. Cárgalos dentro del motor, no bloquees el arranque y detén el audio en `setPaused(true)` y en `destroy`.

## Riesgos que hay que cubrir

| Riesgo                                                    | Solución                                     |
| --------------------------------------------------------- | -------------------------------------------- |
| Con `cacheComponents` la página se oculta sin desmontarse | `destroy` en la limpieza del efecto          |
| El modo estricto ejecuta los efectos dos veces            | `destroy` cancela el `requestAnimationFrame` |
| `Espacio` activa el botón con foco                        | `blurOnClick` en `GamePlayer`                |
| Perder el foco con una tecla pulsada la deja activa       | `clearKeys` en `blur` y en `setPaused`       |
| Las capas CRT deforman el canvas                          | Comprobar a 1280 y 390 px                    |
