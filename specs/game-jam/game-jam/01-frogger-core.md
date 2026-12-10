# SPEC — Frogger: integración core del juego

> **Estado:** Aprobado
> **Depende de:** SPEC 06 (tabla de juegos y leaderboard), SPEC 10 (controles táctiles)
> **Fecha:** 2026-05-20 (adaptada a la arquitectura actual el 2026-12-10)
> **Objetivo:** Integrar Frogger (canvas puro, construido desde cero) como juego jugable en Arcade Vault con ID `frogger`, con motor TypeScript sin React, integrado en el reproductor común y con leaderboard real.

---

## Scope

**In:**

- Migración en `supabase/migrations/` que añade la fila `frogger` a `games`.
- Motor en `lib/games/frogger/engine.ts` y `entities.ts` (`createFroggerEngine(canvas, callbacks): GameEngine`), según `lib/games/types.ts`.
- `components/games/FroggerGame.tsx` (canvas) y su entrada en `components/games/registry.ts`, con controles de teclado y táctiles.
- `.cover-frogger` y `.frogger-canvas` en `app/globals.css`.
- Cuadrícula de 16 columnas × 14 filas de 40 px (canvas 640 × 560). Filas, de 0 (arriba) a 13: bocas destino (0), río (1–6, 6 carriles), zona segura media (7), carretera (8–12, 5 carriles) y salida (13).
- Carretera: coches y camiones de 1–3 celdas, con velocidad y sentido por carril, en bucle continuo. El choque es letal.
- Río: troncos de 2–4 celdas y grupos de 2–3 tortugas. La rana solo sobrevive sobre un tronco o tortugas visibles, y se desplaza con ellos. Las tortugas alternan 3 s visibles y 1,5 s sumergidas.
- Rana: saltos de 1 celda en 4 direcciones con animación de 120 ms. No puede salir por los laterales saltando.
- 5 bocas destino de 2 columnas cada una (columnas 1–2, 4–5, 7–8, 10–11 y 13–14). Una boca ocupada no se reutiliza en la ronda. Al llenar las 5 empieza la ronda siguiente.
- Muerte: choque con vehículo, caída al agua, tortuga que se sumerge, arrastre fuera de los bordes en el río, llegar a la fila 0 fuera de una boca libre o agotar el tiempo.
- 3 vidas. Sin vidas, fin de partida.
- Puntuación: +10 por cada fila avanzada hacia arriba por primera vez en la ronda; +50 al ocupar una boca; +10 por cada segundo entero restante al ocuparla; +200 al completar la ronda.
- Temporizador: 15 s en el nivel 1, un segundo menos por nivel, con un mínimo de 8 s. Se reinicia al morir y al ocupar una boca.
- Cada nivel multiplica las velocidades por 1,15.
- HUD en el canvas (puntuación, nivel, vidas como ranas y barra de tiempo), además del HUD de la plataforma.

**Fuera de alcance:**

- Sprites bitmap: todo se dibuja con primitivas canvas.
- Animaciones de muerte elaboradas.
- Mosca bonus y cocodrilo disfrazado de tronco.
- Sonido.
- Supabase Auth y Realtime.

Las skins (`clasico`, `neon`, `retro`) las añade el agente `skin-designer` y la revisión móvil la hace `mobile-porter`, ambos después de esta spec (`/spec-impl-game`).

---

## Data model

### Fila en `games`

```sql
insert into public.games (id, title, short_desc, long_desc, cat, cover, color, position, playable)
select 'frogger', 'FROGGER',
       'Cruza la carretera y el río sin convertirte en papilla.',
       'Guía a tu rana a través de una carretera repleta de coches y un río de troncos y tortugas flotantes. Llena las cinco bocas del otro lado para completar la ronda; cada nivel acelera el tráfico y acorta el tiempo. Tres vidas y mucho asfalto por delante.',
       'ARCADE', 'cover-frogger', 'green', coalesce(max(position), 0) + 1, true
from public.games;
```

Sin puntuaciones de ejemplo y sin cambios de esquema.

### Contrato

El de `lib/games/types.ts`: `onStats({ score, lives, level })`, `onPhase`, `onPauseToggle`; y `start`, `setPaused`, `end`, `input`, `destroy`. La partida arranca con `score = 0`, `lives = 3`, `level = 1`.

### Controles

| Tecla / botón | Acción                          |
| ------------- | ------------------------------- |
| ← ↑ ↓ →       | Saltar una celda                |
| Espacio       | Empezar o reiniciar la partida  |
| P / Esc       | Pausa (la decide la plataforma) |

En táctil, las cuatro flechas.

---

## Implementation plan

1. **Migración** con la fila `frogger`. Se aplica a la base remota cuando el juego ya está en el registro, previa confirmación.
2. **`entities.ts`:** constantes, tipos y `buildLanes(level)`. Velocidades base en px por fotograma a 60 Hz: carretera 1,5–4 y río 1–3, con sentidos alternos y huecos atravesables.
3. **`engine.ts`, bucle y dibujo:** movimiento en función de `dt` (limitado a 0,05 s), carriles en bucle, salto de la rana, arrastre en el río, temporizador, entrada y dibujo.
4. **`engine.ts`, reglas:** colisiones, soporte, bocas, puntuación, muerte, ronda completada y fin de partida.
5. **Canvas e integración:** `FroggerGame.tsx`, `registry.ts`, `.cover-frogger` y `.frogger-canvas` (`object-fit: contain`).
6. **Aplicar la migración** y reiniciar `npm run dev`.
7. **Verificación:** `lint`, `build` y Playwright.

---

## Acceptance criteria

- [ ] La fila `frogger` existe en `games` con los valores del data model.
- [ ] La tarjeta aparece en `/biblioteca` con portada propia y color `green`.
- [ ] `/juegos/frogger/jugar` carga sin errores en consola.
- [ ] No hay partida hasta pulsar Espacio; la pantalla de inicio muestra los controles.
- [ ] El canvas se ve entero, con carretera, río, zonas seguras y bocas diferenciadas.
- [ ] La rana aparece centrada en la fila de salida.
- [ ] Cada pulsación salta exactamente una celda con animación de 120 ms, sin salir por los laterales.
- [ ] Vehículos, troncos y tortugas se mueven en bucle.
- [ ] Las tortugas alternan 3 s visibles y 1,5 s sumergidas.
- [ ] La rana muere por choque, agua, tortuga sumergida, arrastre fuera del borde y tiempo agotado.
- [ ] Al morir resta una vida y vuelve a la salida.
- [ ] Una boca libre queda marcada y suma sus puntos; una ocupada o fallar la boca mata.
- [ ] Las 5 bocas completan la ronda, suben el nivel, aceleran el tráfico y acortan el tiempo.
- [ ] El HUD del canvas y el de la plataforma coinciden en todo momento.
- [ ] "PAUSA", P, Esc y cambiar de pestaña congelan el juego.
- [ ] Al perder la tercera vida o pulsar "FIN" se abre el modal con la puntuación.
- [ ] Guardar crea una sola fila con `saveScore` y aparece en `/juegos/frogger` y `/salon`.
- [ ] "JUGAR DE NUEVO" empieza de cero.
- [ ] Los demás juegos siguen igual.
- [ ] `npm run lint` y `npm run build` sin errores.

---

## Decisions

- **Se mantiene el nombre «Frogger».** Es una excepción, aceptada por el usuario, a la regla de originalidad de `CLAUDE.md`.
- **Arquitectura común:** motor sin React, registro y ruta `/juegos/[id]/jugar`, en lugar de una página propia.
- **Puntuaciones solo con `saveScore` → `submit_score`.** El modal es el de la plataforma.
- **Color `green`:** `lime` no está permitido por la tabla.
- **Primitivas canvas sin sprites:** no hay assets y así no se carga ninguna imagen.
- **Movimiento discreto de 40 px:** simplifica colisiones y soporte en el río.
- **Tortugas sumergibles, temporizador y 5 bocas:** dan riesgo, urgencia y un objetivo por ronda.
- **`ranaria` sin cambios:** la entrada simulada parecida sigue oculta.
