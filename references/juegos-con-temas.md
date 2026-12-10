# Juegos con temas (skins)

Registro mantenido por el agente `skin-designer`. Cada vez que se aplica o se audita un juego con skins, se añade o actualiza aquí su fila.

Skins obligatorias: `clasico` (por defecto), `neon`, `retro`.

| Juego                     | Tipo    | `clasico` | `neon` | `retro` | Defecto correcto | Última revisión |
| ------------------------- | ------- | --------- | ------ | ------- | ---------------- | --------------- |
| Reactor (`reactor`)       | jugable | ✅        | ✅     | ✅      | Sí (`clasico`)   | 2026-12-09      |
| Asteroides (`asteroides`) | jugable | ✅        | ✅     | ✅      | Sí (`clasico`)   | 2026-12-09      |
| Snake (`snake`)           | jugable | ✅        | ✅     | ✅      | Sí (`clasico`)   | 2026-12-09      |
| Frogger (`frogger`)       | jugable | ✅        | ✅     | ✅      | Sí (`clasico`)   | 2026-12-10      |

_Reactor, Asteroides, Snake y Frogger tienen skins (verificado en `lib/games/reactor/skins.ts`, `lib/games/asteroids/skins.ts`, `lib/games/snake/skins.ts` y `lib/games/frogger/skins.ts`). El mecanismo común es el tipo `Skin` de `lib/games/types.ts` (el `skin` de `lib/games/snake/engine.ts` incluye además la piel de la mecánica de muda, que no es un tema visual). Reactor, Asteroides y Snake: verificados con lint y build, no probados en navegador. Frogger: verificado con lint, build y Chrome sin interfaz a 1280 px y 390 px (emulado)._
