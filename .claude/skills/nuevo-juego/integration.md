# Integración en la plataforma

Los números de línea son orientativos: localiza cada punto con `Grep`.

## 1. `components/GamePlayer.tsx`

Mientras ASTEROIDES sea el único juego real, el archivo está atado a él: `const real = game.id === "asteroides"`, importa `AsteroidsGame`, y la lista de controles de la pantalla de inicio está escrita en el JSX.

Con el segundo juego, sustitúyelo por un registro. No añadas otro `if` por id.

`components/games/registry.ts`:

```ts
import type { ComponentType, Ref } from "react";
import type { GameCallbacks, GameHandle } from "@/lib/games/types";
import { AsteroidsGame } from "./AsteroidsGame";

export type RealGame = {
  Component: ComponentType<GameCallbacks & { ref?: Ref<GameHandle> }>;
  controls: [keys: string, action: string][];
};

export const REAL_GAMES: Record<string, RealGame> = {
  asteroides: {
    Component: AsteroidsGame,
    controls: [
      ["← →", "GIRAR"],
      ["↑", "PROPULSAR"],
      ["ESPACIO", "DISPARAR"],
      ["P / ESC", "PAUSA"],
    ],
  },
  // <id>: { Component: <Nombre>Game, controls: [...] },
};
```

En `GamePlayer`:

- `const entry = REAL_GAMES[game.id]; const real = Boolean(entry);`
- `gameRef` pasa a `useRef<GameHandle>(null)`; `START` y `Phase` usan los tipos comunes.
- Render: `<entry.Component ref={gameRef} onStats={setProgress} onPhase={handlePhase} onPauseToggle={...} />`.
- El `<dl>` de la pantalla de inicio recorre `entry.controls`, con las mismas clases.
- Si las vidas iniciales no son 3, `START` sale del registro.

No cambies lo demás: `persist = game.playable`, `handleSave` (con `savingRef` y `roundRef`), `handlePhase`, la pausa por `visibilitychange`, `blurOnClick`, `autoFocus={!real}`, el aviso `touch-notice` y el `useLayoutEffect` que reinicia al salir.

## 2. `app/juegos/[id]/page.tsx`

Hoy: `game.id === "asteroides" ? "TECLADO" : "TECLADO / TÁCTIL"`.

Pasa a `game.playable ? "TECLADO" : "TECLADO / TÁCTIL"`.

## 3. `app/globals.css`

- Portada `.cover-<slug>` con `::after` y `::before`, junto a `.cover-asteroides` (~l. 901). Solo CSS, distinta de las demás. Si activas un juego simulado, puedes conservar o rediseñar su portada.
- `.<slug>-canvas` junto a `.asteroids-canvas` (~l. 1233), con las mismas reglas (`position: absolute; inset: 0; width: 100%; height: 100%`).
- `.crt-screen` es 4:3. Si el juego usa otra proporción, centra con `object-fit: contain` en el canvas en lugar de cambiar `.crt-screen`.

## 4. Sin cambios

Ya son genéricos:

- `app/juegos/[id]/jugar/actions.ts` (`saveScore`)
- `app/juegos/[id]/jugar/page.tsx`
- `lib/db/games.ts` y `lib/db/scores.ts`
- La función `submit_score`
- Biblioteca, Home y Salón de la Fama, que leen de la base

## Caché

El catálogo usa `'use cache'`. Un `insert` hecho por migración no invalida la caché: reinicia `npm run dev` (o recompila) antes de comprobar que el juego aparece.
