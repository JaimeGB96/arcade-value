---
description: Crea un git worktree aislado en .trees/[nombre] y ejecuta ahí las instrucciones dadas
argument-hint: <requerimiento a implementar en el worktree>
---

Requerimiento del usuario: $ARGUMENTS

Sigue estos pasos en orden:

1. **Validar**: si `$ARGUMENTS` está vacío, pregunta al usuario qué quiere implementar y detente.

2. **Elegir el nombre**: deduce un nombre corto en kebab-case (minúsculas, sin acentos ni espacios, 2-4 palabras) que describa el requerimiento, p. ej. `modo-oscuro` o `power-up-bomba`. Si `.trees/<nombre>` o la rama `<nombre>` ya existen, añade un sufijo (`-2`, `-3`).

3. **Ignorar `.trees/`**: si `.gitignore` no contiene `.trees/`, añádelo para que los worktrees no ensucien el repo principal.

4. **Crear el worktree** desde la raíz del repo:

   ```
   git worktree add .trees/<nombre>
   ```

   (Git crea automáticamente la rama `<nombre>` a partir del HEAD actual.) Si falla, informa el error y detente.

5. **Ejecutar el requerimiento de forma aislada**:
   - Todo el trabajo (leer, editar, crear archivos, ejecutar comandos) ocurre **dentro de `.trees/<nombre>`**, usando rutas absolutas a esa carpeta. No toques los archivos del directorio principal.
   - Respeta el `CLAUDE.md` del proyecto (arquitectura, ids del DOM, etc.); el worktree contiene su propia copia.
   - Haz commits en la rama del worktree cuando el trabajo esté completo y verificado (`git -C .trees/<nombre> ...`). No hagas merge ni push a menos que el usuario lo pida.

6. **Reportar** en español: nombre del worktree, ruta, rama, resumen de cambios, y cómo integrarlo (`git merge <nombre>`) o eliminarlo (`git worktree remove .trees/<nombre>`).
