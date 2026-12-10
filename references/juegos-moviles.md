# Juegos revisados en móvil

Registro que mantiene el agente `mobile-porter`. Criterios en `specs/10-controles-tactiles.md`.

✅ comprobado y correcto · ❌ falla · ⚠️ parcial o sin verificar

| Juego   | Layout 390 | Layout 360 | Horizontal | Controles | Gestos | Modal | Revisión   |
| ------- | ---------- | ---------- | ---------- | --------- | ------ | ----- | ---------- |
| frogger | ✅         | ✅         | ❌         | ✅        | ⚠️     | ✅    | 2026-12-10 |

Nota (frogger): en horizontal (844×390 y 740×360) el tablero y el panel no caben a la vez; la disposición propia en horizontal está fuera del SPEC 10. Gestos: `touch-action` comprobado, pero doble toque, pellizco y pulsación larga reales, multitáctil y Safari en iOS no están verificados. El modal se probó sin guardar puntuación. Los demás juegos no se han auditado todavía.
