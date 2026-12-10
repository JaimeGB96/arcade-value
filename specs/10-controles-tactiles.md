# SPEC 10 — Controles táctiles para móvil

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 07, SPEC 08, SPEC 09
> **Fecha:** 2026-12-09
> **Objetivo:** Poder jugar ASTEROIDES, CORTOCIRCUITO, REACTOR y SNAKE en un móvil con pantalla táctil, mediante botones en pantalla bajo el canvas que solo aparecen en dispositivos táctiles.

## Por qué existe este spec

Los specs 05 a 09 dejaron el táctil fuera de alcance, y hoy `GamePlayer` muestra «NECESITAS UN TECLADO PARA JUGAR» en cualquier pantalla sin puntero fino.
Los cuatro motores leen `keydown` y `keyup` en `window` e ignoran las teclas cuando el foco está en un botón (`INTERACTIVE`), así que unos botones HTML normales no pueden mandarles teclas.
Por eso el contrato común gana un método `input`, y los botones táctiles hablan con el motor directamente.
La referencia visual es `references/templates/idea-canvas-controls.png`: HUD arriba, canvas debajo y, bajo el canvas, un grupo de botones de movimiento a la izquierda y otro de acciones a la derecha.

## Alcance

**Dentro:**

- Método `input(code, down)` en el contrato `GameEngine` y en `GameHandle`, implementado en los 4 motores.
- Panel de controles táctiles bajo la pantalla CRT: movimiento a la izquierda, acciones a la derecha.
- Disposición de botones de cada juego declarada en `components/games/registry.ts`.
- Varios botones pulsados a la vez (multitáctil), necesario en ASTEROIDES.
- Repetición al mantener pulsados los botones de mover de CORTOCIRCUITO.
- Iniciar la partida tocando la pantalla de inicio.
- Bloquear zoom por doble toque, scroll, selección de texto y menú contextual sobre el canvas y los controles.
- Mostrar todo lo anterior solo en dispositivos táctiles. En escritorio no cambia nada.
- Quitar el aviso «NECESITAS UN TECLADO PARA JUGAR», que deja de tener sentido.

**Fuera de alcance (para specs futuros):**

- Gestos (deslizar, pellizcar) y control por inclinación.
- Gamepad físico y ratón.
- Botón de sonido (`M`) y vibración. Ya existe el botón PAUSA en el HUD.
- Botón de giro contrario (`Z`) de CORTOCIRCUITO.
- Disposición distinta en horizontal. El panel va debajo en las dos orientaciones.
- Controles que tapen el canvas.
- Autenticación, cambios en el HUD, en las skins o en el ranking.
- Cambios en el esquema de la base de datos, en RLS o en `submit_score`.
- Hacer jugables otros juegos.
- Configurar un test runner.

## Modelo de datos

No hay datos nuevos en la base de datos. Cambian tipos del contrato y del registro.

### Contrato del motor

En `lib/games/types.ts`:

```ts
// Teclas que los botones táctiles pueden enviar, con el mismo `code` que el teclado
export type GameKey =
  "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Space";

export type GameEngine = {
  // ...los miembros actuales
  input: (key: GameKey, down: boolean) => void; // equivale a keydown/keyup sin `repeat`
};

export type GameHandle = Pick<
  GameEngine,
  "start" | "setPaused" | "end" | "input"
>;
```

Reglas de `input`:

- Hace lo mismo que el `keydown` o el `keyup` de esa tecla, con `repeat = false`.
- No comprueba el foco ni `INTERACTIVE`, porque el toque llega desde un botón.
- Crea o reanuda el audio igual que lo hace hoy el primer `keydown`.
- Con el juego en pausa, ignora las teclas de acción, igual que el teclado.
- Un motor refactoriza su manejador en una función `handleKey(code, down, repeat)` que usan los listeners del teclado y `input`, sin duplicar reglas.

### Disposición de botones

En `components/games/registry.ts`, cada `RealGame` añade `touch`:

```ts
export type TouchButton = {
  key: GameKey;
  label: string; // texto o símbolo visible
  aria: string; // etiqueta accesible, en español
  repeat?: boolean; // reenvía `input(key, true)` mientras se mantiene
};

export type TouchLayout = {
  move: TouchButton[]; // grupo izquierdo
  actions: TouchButton[]; // grupo derecho
};
```

| Juego           | `move`                 | `actions`                                 |
| --------------- | ---------------------- | ----------------------------------------- |
| `asteroides`    | `←` `→` (girar)        | `↑` PROPULSAR, `ESPACIO` DISPARAR         |
| `cortocircuito` | `←` `→` (con `repeat`) | `↑` GIRAR, `↓` ACELERAR, `ESPACIO` SOLTAR |
| `reactor`       | `←` `→` (girar)        | `ESPACIO` LANZAR                          |
| `snake`         | cruz `↑` `←` `↓` `→`   | `ESPACIO` MUDAR                           |

Constantes de repetición en `components/TouchControls.tsx`: primer reenvío a los 180 ms y después cada 60 ms.

### Detección táctil

Un dispositivo es táctil si cumple `(hover: none) and (pointer: coarse)`.
Un portátil con pantalla táctil y ratón no lo cumple y conserva el teclado.
El CSS decide qué se ve, para evitar diferencias entre servidor y cliente.
Los manejadores que solo deben actuar en táctil comprueban la misma consulta con `matchMedia`.

## Comportamiento del reproductor

Solo en dispositivos táctiles:

| Situación                                  | Resultado                                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Entrar en `/juegos/<id>/jugar`             | HUD, canvas y panel de controles, en ese orden. Se ve entero a 390 px, sin scroll horizontal      |
| Pantalla de inicio                         | Muestra «TOCA LA PANTALLA PARA JUGAR» en lugar de «PULSA ESPACIO PARA JUGAR» y la lista de teclas |
| Tocar la pantalla de inicio                | Empieza la partida, igual que `Espacio` en el teclado                                             |
| Mantener un botón                          | El motor recibe `input(key, true)`; al soltar, `input(key, false)`                                |
| Mantener un botón de mover con `repeat`    | Se reenvía cada 60 ms tras 180 ms                                                                 |
| Pulsar dos o más botones a la vez          | Todos actúan a la vez, cada uno con su dedo                                                       |
| Deslizar el dedo fuera del botón           | El botón se suelta                                                                                |
| Pausa, fin de partida o pantalla de inicio | Los botones se desactivan y se sueltan todas las teclas pulsadas                                  |
| Pestaña oculta, salir o navegar fuera      | Se sueltan todas las teclas y no queda ningún temporizador de repetición                          |
| Doble toque, pellizco o mantener pulsado   | No hace zoom, no selecciona texto ni abre el menú contextual sobre el canvas y los controles      |

En escritorio (puntero fino) no se ve el panel, el texto de inicio es el de hoy y tocar o hacer clic en la pantalla de inicio no empieza la partida.

## Archivos

| Archivo                                                                                           | Contenido                                                                                       |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `lib/games/types.ts`                                                                              | Se modifica: `GameKey`, `input` en `GameEngine` y `GameHandle`                                  |
| `lib/games/asteroids/engine.ts`                                                                   | Se modifica: `handleKey` compartido y `input`                                                   |
| `lib/games/cortocircuito/engine.ts`                                                               | Se modifica: ídem                                                                               |
| `lib/games/reactor/engine.ts`                                                                     | Se modifica: ídem                                                                               |
| `lib/games/snake/engine.ts`                                                                       | Se modifica: ídem                                                                               |
| `components/games/AsteroidsGame.tsx`, `CortocircuitoGame.tsx`, `ReactorGame.tsx`, `SnakeGame.tsx` | Se modifican: `input` en `useImperativeHandle`                                                  |
| `components/games/registry.ts`                                                                    | Se modifica: tipos `TouchButton` y `TouchLayout`, y `touch` en los 4 juegos                     |
| `components/TouchControls.tsx`                                                                    | Nuevo: panel de botones, eventos de puntero y repetición                                        |
| `components/GamePlayer.tsx`                                                                       | Se modifica: renderiza el panel, el inicio táctil y retira el aviso                             |
| `app/globals.css`                                                                                 | Se modifica: `.touch-controls`, textos solo táctil y `touch-action`; se elimina `.touch-notice` |

`app/juegos/[id]/page.tsx` no cambia.
`references/` no se modifica ni se importa.
`lib/supabase/database.types.ts` no se regenera, porque el esquema no cambia.
No hay migración.

## Plan de implementación

Cada paso deja la aplicación compilando y el teclado funcionando.

1. Leer las guías relevantes de `node_modules/next/dist/docs/` y usar `/frontend-design` para el panel de controles, tomando como referencia `references/templates/idea-canvas-controls.png`.
2. Añadir `GameKey` e `input` a `lib/games/types.ts` y a los 4 componentes de juego, con un `input` vacío en los motores para que compile.
3. Implementar `handleKey` e `input` en SNAKE y comprobar en el navegador que `gameRef.current.input("ArrowUp", true)` gira la serpiente.
4. Hacer lo mismo en REACTOR, CORTOCIRCUITO y ASTEROIDES, un motor por commit, comprobando que el teclado sigue igual.
5. Añadir `touch` y sus tipos al registro de los 4 juegos.
6. Crear `components/TouchControls.tsx` con eventos de puntero, captura, repetición y liberación de teclas.
7. Integrarlo en `GamePlayer.tsx`: panel bajo la pantalla CRT, desactivado en pausa, fin y pantalla de inicio, inicio al tocar y textos de inicio según el dispositivo.
8. Añadir los estilos a `app/globals.css`, ocultar todo fuera de táctil, aplicar `touch-action` y quitar `.touch-notice` y su elemento.

## Criterios de aceptación

Se comprueban en el navegador con Playwright, con capturas en `.playwright-screenshots/`, usando un contexto que emule móvil (`isMobile`, `hasTouch`, 390×844) y otro de escritorio a 1280 px.
La prueba en un móvil real por la red local es un extra, no un requisito.

**Código**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] El reproductor no muestra errores ni avisos de hidratación en la consola, en móvil ni en escritorio.
- [ ] No hay nada importado ni copiado desde `references/`, ni claves secretas en el código.

**Contrato**

- [ ] Los 4 motores implementan `input` y los 4 componentes lo exponen en su `GameHandle`.
- [ ] El teclado se comporta como antes en los 4 juegos, incluidas pausa, `M` y reinicio con `Espacio`.
- [ ] `input` funciona aunque el foco esté en un botón.

**Móvil**

- [ ] El panel de controles aparece bajo la pantalla CRT, con movimiento a la izquierda y acciones a la derecha.
- [ ] Con 390 px de ancho se ve el HUD, el canvas entero y el panel, sin scroll horizontal.
- [ ] La pantalla de inicio dice «TOCA LA PANTALLA PARA JUGAR», sin la lista de teclas.
- [ ] Tocar la pantalla de inicio empieza la partida sin ejecutar ninguna acción del juego.
- [ ] No aparece «NECESITAS UN TECLADO PARA JUGAR» en ningún dispositivo.
- [ ] Doble toque, pellizco y mantener pulsado sobre el canvas y los botones no hacen zoom, selección ni menú.
- [ ] La página no hace scroll al arrastrar el dedo sobre el canvas ni sobre los botones.

**Juegos**

- [ ] ASTEROIDES: `←` o `→` gira la nave, `↑` la propulsa y `ESPACIO` dispara, y se pueden usar tres botones a la vez.
- [ ] CORTOCIRCUITO: `←` y `→` mueven la pieza y siguen moviéndola al mantener pulsado, `↑` gira, `↓` acelera mientras se mantiene y `ESPACIO` suelta.
- [ ] REACTOR: `←` y `→` giran la paleta mientras se mantienen y `ESPACIO` lanza la pelota.
- [ ] SNAKE: la cruz cambia la dirección sin permitir invertirla y `ESPACIO` muda con 8 segmentos o más.
- [ ] Cada botón tiene un `aria-label` en español.

**Reproductor**

- [ ] En pausa, en la pantalla de inicio y en «GAME OVER» los botones no responden.
- [ ] Al pausar con un botón pulsado, la tecla se suelta y no queda nada girando o moviéndose al reanudar.
- [ ] Deslizar el dedo fuera de un botón lo suelta.
- [ ] Cambiar de pestaña o salir con un botón pulsado no deja temporizadores ni teclas atascadas, y al volver la pantalla de inicio es la táctil.
- [ ] El modal de fin de partida se maneja con toques: se escriben las iniciales, «GUARDAR PUNTUACIÓN» y «JUGAR DE NUEVO» funcionan.

**Escritorio**

- [ ] A 1280 px con puntero fino no se ve el panel y el texto de inicio es «PULSA ESPACIO PARA JUGAR» con la lista de teclas.
- [ ] Hacer clic en la pantalla de inicio no empieza la partida.
- [ ] Con emulación táctil más ratón (`any-pointer: fine`) y `pointer: fine`, no se ve el panel.

**Regresión**

- [ ] Guardar una puntuación sigue funcionando en los 4 juegos y los simulados siguen igual, sin panel táctil.
- [ ] Las skins `clasico`, `neon` y `retro` se siguen pudiendo cambiar.

## Decisiones tomadas y descartadas

- **Sí:** botones en pantalla. ASTEROIDES necesita girar, propulsar y disparar a la vez, y los gestos no lo cubren.
- **No:** gestos de deslizar y tocar, ni botones y gestos combinados. Duplican pruebas y alcance.
- **Sí:** panel bajo el canvas, tal como indica la referencia visual. No tapa el tablero.
- **No:** botones translúcidos sobre el canvas. En vertical el canvas mide unos 290 px de alto y los dedos lo cubrirían.
- **Sí:** misma disposición en vertical y en horizontal. Una sola maquetación que mantener.
- **Sí:** método `input(key, down)` en el contrato. Es explícito, no depende de `INTERACTIVE` ni del foco, y deja los listeners del teclado intactos.
- **No:** `KeyboardEvent` sintéticos. Los motores los ignoran con el foco en un botón y obligarían a saltarse esa protección.
- **No:** capa de entrada común que reescriba los 4 motores. Es más limpia, pero amplía el cambio.
- **Sí:** `handleKey` compartido entre teclado y `input`, para no duplicar reglas.
- **Sí:** la disposición de botones vive en el registro, junto a los controles de teclado, y `GamePlayer` no lleva condicionales por `id`.
- **Sí:** eventos de puntero con captura (`setPointerCapture`), para que cada dedo mande su botón y soltar fuera suelte el botón.
- **Sí:** `(hover: none) and (pointer: coarse)` como definición de móvil. Un portátil táctil con ratón sigue con teclado.
- **Sí:** el CSS decide qué se ve y el panel siempre está en el DOM. Evita diferencias de hidratación entre servidor y cliente.
- **Sí:** tocar la pantalla de inicio para empezar. «JUGAR DE NUEVO» del modal ya sirve para reiniciar.
- **No:** botón de sonido, vibración ni botón `Z`. No se pidieron y se pueden añadir después.
- **Sí:** retirar «NECESITAS UN TECLADO PARA JUGAR». Este spec lo vuelve falso.
- **No:** `maximum-scale` en el viewport para evitar el zoom. Perjudica la accesibilidad en toda la web. Se usa `touch-action` solo en el reproductor.
- **Sí:** repetición de 180 ms y 60 ms en los botones de mover de CORTOCIRCUITO, que mueve una casilla por tecla. Ajustar tras jugar.

## Riesgos identificados

| Riesgo                                                       | Mitigación                                                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Un dedo se levanta fuera del botón y la tecla queda atascada | `setPointerCapture` y liberar en `pointerup`, `pointercancel` y `lostpointercapture`                   |
| El navegador cancela el toque por un gesto del sistema       | Mismo manejo de `pointercancel`; soltar todas las teclas en `blur` y en pausa                          |
| El audio queda bloqueado sin interacción previa              | `input` crea o reanuda el audio igual que el primer `keydown`; el tocar para empezar cuenta            |
| El temporizador de repetición sigue vivo tras pausar o salir | Limpiarlo al soltar, al desactivar el panel y en la limpieza del efecto                                |
| Con `cacheComponents` la página se oculta sin desmontarse    | Soltar teclas y limpiar temporizadores en `useLayoutEffect`, como `GamePlayer`                         |
| El modo estricto ejecuta los efectos dos veces               | Limpieza simétrica de listeners y temporizadores                                                       |
| `touch-action: none` bloquea el scroll en zonas que no deben | Aplicarlo solo al canvas y al panel, nunca a la página                                                 |
| Los botones quedan pequeños o los dedos tapan el canvas      | Tamaño mínimo de 48 px y panel fuera del canvas; revisar a 360 px                                      |
| La skin y las capas CRT cambian el layout a 390 px           | Comprobar a 390 y 360 px de ancho                                                                      |
| Playwright no reproduce el multitáctil real                  | Probar varios botones con eventos de puntero con distinto `pointerId` y, si se puede, en un móvil real |
| El móvil no llega al servidor de desarrollo por la red local | Revisar `allowedDevOrigins` en `next.config.ts` antes de probar en un móvil real                       |
| Un cambio en un motor rompe el teclado                       | Un commit por motor y comprobar el teclado tras cada uno                                               |

## Lo que **no** está en este spec

- Gestos y control por inclinación.
- Gamepad y ratón.
- Botón de sonido y vibración.
- Botón de giro contrario de CORTOCIRCUITO.
- Disposición propia en horizontal.
- Controles sobre el canvas.
- Cambios de esquema, RLS o `submit_score`.
- Otros juegos jugables.

Cada uno de estos, si llega, va en su propio spec.
