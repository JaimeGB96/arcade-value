# SPEC 01 — MVP visual de Arcade Vault

> **Estado:** Implementando
> **Depende de:** —
> **Fecha:** 2026-12-03
> **Objetivo:** Implementar en Next.js todas las pantallas de `references/templates/` con datos de ejemplo e interacción en memoria, sin persistencia ni backend.

## Por qué existe este spec

El tema visual ya está portado en `app/globals.css`, y las fuentes y el fondo en `app/layout.tsx`.
`app/page.tsx` solo muestra el hero.
Falta convertir el prototipo estático en pantallas reales de la aplicación.

## Alcance

**Dentro:**

- Navegación superior, panel móvil y footer, presentes en todas las pantallas.
- Biblioteca (`/`): hero, buscador, chips de categoría, rejilla de tarjetas con efecto de inclinación y estado "sin resultados".
- Detalle (`/juegos/[id]`): portada, etiquetas, descripción, estadísticas, acciones y tabla de mejores puntuaciones.
- Reproductor (`/juegos/[id]/jugar`): HUD, pantalla CRT, marcador simulado, pausa, fin del juego, modal y reinicio.
- Acceso (`/acceso`): pestañas de iniciar sesión y crear cuenta, formulario, modo invitado y botones sociales.
- Salón de la Fama (`/salon`): pestañas por juego, podio, tabla y fila del usuario cuando hay sesión.
- Sesión falsa en memoria, que se pierde al recargar.
- Página 404 con estética arcade.
- Diseño responsive con los mismos puntos de corte que el template.

**Fuera de alcance (para specs futuros):**

- Juegos reales jugables.
- Autenticación real, incluida la de Google y GitHub.
- Guardado de sesión o puntuaciones (`localStorage`, base de datos o API).
- Backend, rutas de API y Server Actions.
- Validación de formularios.
- Sistema de créditos: el contador muestra siempre "CRÉDITOS · 03".
- Configurar un test runner.
- Los estilos "tweaks" (`.tw-section`, `.tw-label`) no usados por ninguna pantalla.

## Modelo de datos

Los datos viven en `lib/data.ts`, portados de `references/templates/data.jsx`.

```ts
export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

export type Game = {
  id: string; // "bloque-buster", usado en la URL
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string; // clase CSS, p. ej. "cover-bricks"
  color: "cyan" | "magenta" | "yellow" | "green";
  best: number;
  plays: string; // "12.4K"
};

export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/2026"
};

export const GAMES: Game[]; // los 8 juegos del template
export const CATS: ("TODOS" | Category)[];
export function seededScores(seed: number, count?: number): ScoreRow[];
```

La sesión vive en un contexto de React en `components/SessionProvider.tsx`.

```ts
type User = { name: string }; // mayúsculas, máximo 10 caracteres

type Session = {
  user: User | null; // null = sin sesión o invitado
  signIn: (user: User | null) => void;
  signOut: () => void;
};
```

Convenciones:

- `seededScores` es determinista: la misma semilla produce las mismas filas en servidor y cliente.
- Semilla en detalle: `id.length * 17 + 3`, con 10 filas.
- Semilla en el salón: `id.length * 23 + 7`, con 12 filas.
- Los números se formatean con `toLocaleString("es-ES")`.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `lib/data.ts` | Tipos y datos de ejemplo |
| `components/SessionProvider.tsx` | Sesión en memoria |
| `components/Nav.tsx` | Barra superior y panel móvil |
| `components/Footer.tsx` | Footer |
| `components/GameCard.tsx` | Tarjeta de juego |
| `components/Library.tsx` | Buscador, chips y rejilla |
| `components/GamePlayer.tsx` | Reproductor y modal |
| `components/AuthForm.tsx` | Tarjeta de acceso |
| `components/HallOfFame.tsx` | Pestañas, podio y tabla |
| `app/layout.tsx` | Se modifica: proveedor, nav, `<main>` y footer |
| `app/page.tsx` | Se modifica: biblioteca |
| `app/juegos/[id]/page.tsx` | Detalle |
| `app/juegos/[id]/jugar/page.tsx` | Reproductor |
| `app/acceso/page.tsx` | Acceso |
| `app/salon/page.tsx` | Salón de la Fama |
| `app/not-found.tsx` | 404 arcade |
| `app/globals.css` | Se modifica solo si falta alguna clase |

## Plan de implementación

Antes de escribir código, leer las guías relevantes de `node_modules/next/dist/docs/`.
Usar la skill `/frontend-design` para el trabajo de UI, respetando el diseño del template.
Cada paso deja la aplicación compilando.
Los enlaces a rutas aún no creadas darán 404 hasta su paso.

1. Crear `lib/data.ts` con los tipos, `GAMES`, `CATS` y `seededScores`.
2. Crear `SessionProvider`, `Nav` y `Footer`, montarlos en `app/layout.tsx` y mover `<main className="av-main">` al layout.
3. Crear `GameCard` y `Library`, y mostrar la biblioteca en `app/page.tsx`.
4. Crear el detalle en `app/juegos/[id]/page.tsx`, con `generateStaticParams` y `notFound()` para ids desconocidos.
5. Crear `app/not-found.tsx` con la estética arcade y un enlace a la biblioteca.
6. Crear `GamePlayer` con HUD, CRT, marcador simulado y pausa, y su ruta `/juegos/[id]/jugar`.
7. Añadir a `GamePlayer` el modal de fin del juego, el guardado simulado y el reinicio.
8. Crear `AuthForm` y la ruta `/acceso`, conectados a la sesión.
9. Crear `HallOfFame` y la ruta `/salon`.

## Criterios de aceptación

**Generales**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Ninguna pantalla muestra errores ni avisos de hidratación en la consola.
- [ ] Cada pantalla se ve igual que en `references/templates/Arcade Vault.html` a 1280 px y a 390 px de ancho.
- [ ] El footer muestra "© 2026 ARCADE VAULT · HECHO CON PIXELES Y NEÓN · v2.6.0".
- [ ] No hay ninguna llamada a `localStorage`, `sessionStorage` ni APIs de red propias.

**Navegación y accesibilidad**

- [ ] Los enlaces de navegación son enlaces con `href` y se pueden usar con teclado.
- [ ] "Biblioteca" aparece activa en `/`, en detalle y en reproductor; "Salón de la Fama" en `/salon`.
- [ ] Por debajo de 840 px aparece el botón de menú, que abre el panel lateral.
- [ ] El panel móvil se cierra al elegir una opción o al pulsar el fondo, y cerrado no recibe foco.
- [ ] Cada campo de formulario tiene un `label` o un nombre accesible.

**Biblioteca**

- [ ] Se muestran 8 tarjetas al cargar.
- [ ] El buscador filtra por título sin distinguir mayúsculas.
- [ ] Cada chip filtra por su categoría y se combina con el buscador.
- [ ] Sin coincidencias aparece "NO HAY RESULTADOS".
- [ ] La tarjeta y su botón "JUGAR" llevan a `/juegos/[id]`.

**Detalle**

- [ ] Muestra los datos del juego y 10 filas de puntuación, con las 3 primeras destacadas.
- [ ] "JUGAR AHORA" lleva al reproductor y "VOLVER AL VAULT" a `/`.
- [ ] `/juegos/no-existe` y `/juegos/no-existe/jugar` muestran la 404 arcade.

**Reproductor**

- [ ] La puntuación sube sola mientras no haya pausa ni fin del juego.
- [ ] "PAUSA" detiene el marcador, muestra "EN PAUSA" y cambia a "REANUDAR".
- [ ] "FIN" abre el modal con la puntuación final.
- [ ] "GUARDAR PUNTUACIÓN" muestra "PUNTUACIÓN GUARDADA" sin guardar nada.
- [ ] "JUGAR DE NUEVO" reinicia puntuación, nivel, vidas y modal.
- [ ] "SALIR" vuelve al detalle.

**Acceso y sesión**

- [ ] La pestaña "CREAR CUENTA" añade el campo de correo.
- [ ] Enviar el formulario vuelve a `/` y la barra muestra el nombre en mayúsculas (máximo 10 caracteres, "PLAYER1" si está vacío).
- [ ] "JUGAR COMO INVITADO" vuelve a `/` sin sesión.
- [ ] Pulsar el nombre en la barra cierra la sesión.
- [ ] La sesión se mantiene al navegar entre pantallas y se pierde al recargar.
- [ ] Los botones de Google y GitHub se ven y no hacen nada.

**Salón de la Fama**

- [ ] Hay una pestaña por cada uno de los 8 juegos, y cambiarla actualiza podio y tabla.
- [ ] Se muestran el podio de 3 puestos y 12 filas.
- [ ] La fila "TU MEJOR MARCA" aparece solo con sesión iniciada.

## Decisiones tomadas y descartadas

- **Sí:** interacción en memoria. El MVP es visual, pero la UI debe responder.
- **No:** `localStorage` como en el template. La persistencia va en otro spec.
- **No:** maquetas totalmente estáticas.
- **Sí:** rutas reales en español. Dan URLs compartibles y coinciden con el idioma de la interfaz.
- **No:** navegación por hash en una sola página.
- **Sí:** reutilizar las clases de `app/globals.css`; Tailwind solo para sustituir estilos inline del template.
- **No:** reescribir el CSS con utilidades de Tailwind. Mucho trabajo y riesgo de diferencias visuales.
- **Sí:** un solo spec. El CSS ya está portado y el plan avanza pantalla a pantalla.
- **Sí:** `components/` y `lib/` en la raíz.
- **No:** carpetas privadas dentro de `app/`.
- **Sí:** 404 propia para ids inválidos. El template deja la pantalla en blanco.
- **Sí:** visual idéntico con HTML correcto (`Link`, `button`, `label`).
- **No:** copia literal del marcado ni rediseño.
- **Sí:** el contenido del template manda, incluidos textos y comportamiento simulado (las vidas no bajan).

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| Con `cacheComponents`, leer `params` o usar `usePathname` en rutas dinámicas puede romper el build por falta de `Suspense` | `generateStaticParams` con los 8 ids; añadir `Suspense` donde el build lo pida, incluido el caso de ids desconocidos |
| Una recarga o un `<a>` sin `Link` pierde la sesión en memoria | Navegar siempre con `Link` o `router.push` |
| Los elementos cambian de aspecto al pasar de `div`/`a` a `Link`/`button` | Comparar con el template y ajustar en `app/globals.css` |
| Sin preflight de Tailwind, los elementos nuevos traen estilos del navegador | Restablecerlos solo en las clases afectadas |

## Lo que **no** está en este spec

- Juegos reales.
- Autenticación real.
- Persistencia de ningún tipo.
- Backend o API.
- Sistema de créditos.
- Tests automatizados.

Cada uno de estos, si llega, va en su propio spec.
