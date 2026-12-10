---
name: spec-impl-game
description: Igual que /spec-impl (implementa una spec aprobada paso a paso en su rama) pero para juegos; al terminar el último paso lanza el agente skin-designer y después mobile-porter sobre el juego implementado.
disable-model-invocation: true
argument-hint: <NN-spec-name>
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*)
---

# /spec-impl-game — Implementar la spec de un juego

## Contexto de sesión

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "No existe la carpeta specs/"`

Configuración del flujo:
!`cat specs/.spec-config.yml 2>/dev/null || echo "Sin archivo de configuración — valores por defecto: AutoCreateBranch: true, AutoCommitSteps: false"`

---

## Fases 1 a 4 — las de `/spec-impl`

El argumento recibido es: `$ARGUMENTS`

Lee `.claude/skills/spec-impl/SKILL.md` y sigue sus fases 1 a 4 al pie de la letra con ese argumento. Donde ese archivo diga `$ARGUMENTS` o «session context», usa el argumento y el contexto de arriba.

Todas sus paradas y errores siguen vigentes (estado distinto de `Aprobado`, cambios sin confirmar, pausas entre pasos). Si la implementación se detiene antes de terminar el último paso, **no lances ningún agente**.

---

## Fase 5 — Agentes posteriores a la implementación

Cuando el usuario haya revisado el último paso, y antes del mensaje final de `/spec-impl`:

1. **Identifica el juego.** El id sale del nombre de la spec (`NN-juego-<id>`) o, si no, de la entrada nueva en `components/games/registry.ts`. Si hay duda, pregunta.
2. Avisa: `Implementación terminada. Lanzo skin-designer y luego mobile-porter sobre <id>.`
3. **Skins.** Lanza el agente `skin-designer` (herramienta Agent, `subagent_type: skin-designer`). En el encargo indica el id, la rama activa y la spec, y pídele que verifique o añada las 3 skins, las registre en `references/juegos-con-temas.md` y devuelva la lista de archivos que tocó.
4. **Espera a que termine** y resume al usuario lo que hizo. No lances los dos en paralelo: ambos editan `components/games/` y `app/globals.css`, y `mobile-porter` también debe revisar el selector de skins.
5. **Móvil.** `mobile-porter` necesita la app levantada. Si `npm run dev` no está corriendo, pide al usuario que lo arranque y espera su respuesta. Después lanza el agente `mobile-porter` (`subagent_type: mobile-porter`) con el id, la rama y la spec, pidiéndole que revise a 390 y 360 px en vertical y en horizontal, corrija lo que falle, lo registre en `references/juegos-moviles.md` y devuelva la lista de archivos que tocó.
6. Resume al usuario lo que hizo.

**Commits:** respeta `AutoCommitSteps`. Con `false` (por defecto) no confirmes nada de lo que hicieron los agentes. Con `true`, haz un commit `spec-NN-skins` tras el primero y otro `spec-NN-mobile` tras el segundo, añadiendo solo los archivos que tocó cada uno.

Si un agente falla o no puede completar su trabajo, dilo tal cual, con el motivo, y pregunta si se reintenta o se sigue sin él.

---

## Cierre

Ejecuta `npm run lint` y `npm run build`, informa del resultado y muestra el mensaje final de `/spec-impl`: verificar los criterios de aceptación uno por uno y, si todos pasan, cambiar el estado de la spec a `Implementado` antes de fusionar la rama.

---

## Resumen del comportamiento

```
/spec-impl-game 12-juego-ejemplo

  Fases 1-3  →  Valida la spec (Aprobado) y crea la rama spec-12-juego-ejemplo
  Fase 4     →  Implementa paso a paso con pausas
  Fase 5     →  skin-designer → mobile-porter
  Cierre     →  lint, build y criterios de aceptación

/spec-impl-game <spec en Borrador>

  Fase 2     →  ❌ se detiene: no crea rama, no toca código, no lanza agentes
```
