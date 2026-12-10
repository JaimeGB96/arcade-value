# SPEC 11 — Mando táctil MK-II

> **Estado:** Borrador
> **Depende de:** SPEC 10
> **Fecha:** 2026-12-10
> **Objetivo:** Sustituir el panel de botones táctiles del reproductor por el mando neón de `references/gamepad-assets`: cruz de cuatro direcciones y botones A y B.

## Por qué existe este spec

El panel del SPEC 10 cambia de forma en cada juego: filas de flechas, una cruz en SNAKE y botones con texto.
El diseño nuevo es un único mando, igual en todos los juegos.
La referencia visual es `references/gamepad-assets/gamepad-neon.png` y `references/gamepad-assets/gamepad.html`.

## Alcance

**Dentro:**

- Rediseñar `components/TouchControls.tsx` como el mando MK-II: carcasa, cruz con gema central a la izquierda, B y A redondos a la derecha.
- Mapear los controles de los 4 juegos reales a la cruz, A y B.
- Botones sin función en un juego: visibles, atenuados y sin respuesta.
- Ajustar el CSS en táctil para que el mando quepa a 360 px de ancho.

**Fuera de alcance (para specs futuros):**

- Mostrar el mando en escritorio o iluminarlo con el teclado.
- Teclas nuevas (`Z`, `X`, `J`, `K`) que trae `gamepad.html`.
- Gamepad físico, gestos, vibración y sonido de los botones.
- Deslizar el dedo de una dirección de la cruz a otra sin levantarlo.
- Cambios en los motores, en `GameEngine` o en `GameKey`.
- Cambios en el HUD, la pantalla de inicio, el modal, las skins o la base de datos.

## Modelo de datos

No hay datos nuevos en la base de datos.
Cambian los tipos del registro, en `components/games/registry.ts`:

```ts
export type PadSlot = "up" | "down" | "left" | "right" | "a" | "b";

export type TouchButton = {
  key: GameKey;
  aria: string; // etiqueta accesible, en español
  repeat?: boolean; // reenvía `input(key, true)` mientras se mantiene
};

// Una posición ausente se dibuja atenuada y no responde
export type TouchLayout = Partial<Record<PadSlot, TouchButton>>;
```

Desaparecen `move`, `actions` y `label`.

### Mapa de botones

A envía la acción principal (`Space`). B envía `ArrowUp` donde hay una segunda acción.

| Juego           | `up`      | `down`      | `left` / `right`   | `a`             | `b`       |
| --------------- | --------- | ----------- | ------------------ | --------------- | --------- |
| `asteroides`    | `ArrowUp` | —           | girar              | `Space` dispara | `ArrowUp` |
| `cortocircuito` | `ArrowUp` | `ArrowDown` | mover con `repeat` | `Space` suelta  | `ArrowUp` |
| `reactor`       | —         | —           | girar              | `Space` lanza   | —         |
| `snake`         | `ArrowUp` | `ArrowDown` | dirección          | `Space` muda    | —         |

En ASTEROIDES, B propulsa; en CORTOCIRCUITO, B gira la pieza.
Los textos `aria` describen la acción del juego («Disparar», «Girar la pieza»).

## Diseño

Se reescriben los estilos de `gamepad.html` en `app/globals.css`, usando las variables del tema (`--cyan`, `--magenta`, `--pixel`).
No se importa ningún archivo de `references/`.

| Elemento    | Aspecto                                                                  |
| ----------- | ------------------------------------------------------------------------ |
| Carcasa     | Degradado oscuro, borde cian tenue, borde interior, trama de puntos      |
| Cruz        | 4 teclas con triángulos SVG y gema cian pulsante en el centro            |
| B y A       | Redondos, B cian a la izquierda y A magenta a la derecha, con su letra   |
| Pulsado     | La tecla se hunde y se ilumina; A y B muestran el anillo discontinuo     |
| Sin función | Atenuado, sin brillo ni hundimiento                                      |
| Desactivado | En inicio, pausa y fin de partida, todo el mando se atenúa y no responde |

No hay texto bajo A y B.
No se usan estados `:hover` ni `:active`: el estado pulsado lo marca `data-pressed`.
La gema no parpadea con `prefers-reduced-motion: reduce`.

### Medidas

| Elemento         | A 360 px | A 390 px o más |
| ---------------- | -------- | -------------- |
| Tecla de la cruz | 48 px    | 48 px          |
| Botones A y B    | 56 px    | 64 px          |

El mando tiene un ancho máximo de 760 px y va centrado bajo la pantalla, igual en vertical y en horizontal.
En táctil se reduce el padding lateral de `.crt` para que quepa.

## Comportamiento

Se mantiene todo el comportamiento del SPEC 10: multitáctil, captura del puntero, soltar al salir del botón, repetición de 180 ms y 60 ms, y liberación en pausa, fin, pestaña oculta o navegación.

Regla nueva: dos botones pueden enviar la misma tecla (cruz `↑` y B).
`input(key, false)` solo se envía cuando no queda ningún dedo sobre un botón de esa tecla.

## Archivos

| Archivo                        | Contenido                                                           |
| ------------------------------ | ------------------------------------------------------------------- |
| `components/TouchControls.tsx` | Se modifica: marcado del mando, posiciones fijas y tecla compartida |
| `components/games/registry.ts` | Se modifica: tipos y mapa de los 4 juegos                           |
| `app/globals.css`              | Se modifica: se sustituyen los estilos `.touch-*`                   |

`components/GamePlayer.tsx` no cambia, salvo que cambien las props de `TouchControls`.
Los motores no cambian.

## Plan de implementación

Cada paso deja la aplicación compilando.

1. Leer las guías relevantes de `node_modules/next/dist/docs/` y usar `/frontend-design` con `references/gamepad-assets` como referencia.
2. Cambiar los tipos y el mapa en `registry.ts` y, en el mismo paso, adaptar `TouchControls.tsx` para pintar las 6 posiciones con los estilos actuales.
3. Aplicar la regla de tecla compartida en `TouchControls.tsx`.
4. Sustituir los estilos `.touch-*` de `app/globals.css` por los del mando, con los SVG de la cruz y los anillos de A y B.
5. Ajustar medidas y padding de `.crt` en táctil y comprobar a 360 y 390 px, en vertical y horizontal.
6. Pasar el agente `mobile-porter` por los 4 juegos para registrar la revisión en `references/juegos-moviles.md`.

## Criterios de aceptación

Se comprueban con Playwright, con capturas en `.playwright-screenshots/`, en un contexto móvil (`isMobile`, `hasTouch`) y otro de escritorio a 1280 px.

**Código**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] El reproductor no muestra errores ni avisos de hidratación en la consola.
- [ ] No hay nada importado desde `references/`.

**Aspecto**

- [ ] Los 4 juegos muestran el mismo mando: cruz con gema, B cian y A magenta, como en `gamepad-neon.png`.
- [ ] Al pulsar, cada botón se hunde y se ilumina.
- [ ] Los botones sin función de la tabla se ven atenuados y no cambian al tocarlos.
- [ ] A 360 y 390 px el mando se ve entero, sin scroll horizontal ni solapes.
- [ ] Las teclas de la cruz miden al menos 48 px y A y B al menos 56 px.
- [ ] Cada botón activo tiene un `aria-label` en español.

**Juegos**

- [ ] ASTEROIDES: `←` `→` giran, `↑` y B propulsan, A dispara, y se pueden girar, propulsar y disparar a la vez.
- [ ] CORTOCIRCUITO: `←` `→` mueven y repiten, `↑` y B giran, `↓` acelera mientras se mantiene y A suelta.
- [ ] REACTOR: `←` `→` giran la paleta y A lanza la pelota.
- [ ] SNAKE: la cruz cambia la dirección y A muda.
- [ ] En ASTEROIDES, con `↑` y B pulsados, soltar uno mantiene la propulsión.

**Reproductor y regresión**

- [ ] En inicio, pausa y «GAME OVER» el mando no responde y no queda ninguna tecla pulsada.
- [ ] Deslizar el dedo fuera de un botón lo suelta.
- [ ] Tocar la pantalla de inicio sigue empezando la partida.
- [ ] A 1280 px con puntero fino no se ve el mando y el teclado funciona como antes.
- [ ] Los juegos simulados no muestran mando.

## Decisiones tomadas y descartadas

- **Sí:** A es la acción principal y B repite `ArrowUp`. Permite girar y propulsar con dos pulgares.
- **No:** A = `Space` y B sin función. En ASTEROIDES obligaría a girar y propulsar con un pulgar.
- **No:** B como acción principal.
- **Sí:** botones sin función visibles y atenuados. El mando no cambia de forma entre juegos.
- **No:** ocultarlos o encenderlos sin efecto.
- **Sí:** solo las letras A y B, como en el diseño. **No:** rótulos con la acción. El jugador la descubre al probar.
- **Sí:** mando solo en dispositivos táctiles, como en el SPEC 10.
- **Sí:** teclas de 48 px en la cruz, frente a los 46 px del diseño en móvil, para mantener el mínimo del SPEC 10.
- **Sí:** reducir el padding de `.crt` en táctil. Con los 24 px actuales el mando no cabe a 360 px.
- **No:** deslizar entre direcciones de la cruz. Se conserva el comportamiento actual.

## Riesgos identificados

| Riesgo                                                     | Mitigación                                                        |
| ---------------------------------------------------------- | ----------------------------------------------------------------- |
| El mando no cabe a 360 px                                  | Medidas de la tabla, padding reducido y comprobación en navegador |
| Soltar B corta la propulsión que mantiene `↑`              | Regla de tecla compartida                                         |
| Sin rótulos no se sabe qué hace A o B                      | Botones sin función atenuados; revisar tras probar en móvil       |
| Las sombras y la trama empeoran el rendimiento en el móvil | Animar solo la gema, `transform` y brillos al pulsar              |
