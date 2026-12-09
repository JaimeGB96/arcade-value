# Juegos con temas (skins)

Registro mantenido por el agente `skin-designer`. Cada vez que se aplica o se audita un juego con skins, se añade o actualiza aquí su fila.

Skins obligatorias: `clasico` (por defecto), `neon`, `retro`.

| Juego                     | Tipo    | `clasico` | `neon` | `retro` | Defecto correcto | Última revisión |
| ------------------------- | ------- | --------- | ------ | ------- | ---------------- | --------------- |
| Reactor (`reactor`)       | jugable | ✅        | ✅     | ✅      | Sí (`clasico`)   | 2026-12-09      |
| Asteroides (`asteroides`) | jugable | ✅        | ✅     | ✅      | Sí (`clasico`)   | 2026-12-09      |
| Snake (`snake`)           | jugable | ✅        | ✅     | ✅      | Sí (`clasico`)   | 2026-12-09      |

_Solo Reactor, Asteroides y Snake tienen skins (verificado en `lib/games/reactor/skins.ts`, `lib/games/asteroids/skins.ts` y `lib/games/snake/skins.ts`). El mecanismo común (tipo `Skin` en `lib/games/types.ts`) existe, pero los otros juegos aún no lo usan (el `skin` de `lib/games/snake/engine.ts` es la piel de la mecánica de muda, no un tema visual). Verificado con lint y build; no probado en navegador._
