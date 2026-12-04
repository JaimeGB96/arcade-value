# SPEC 02 — Home page de Arcade Vault

> **Estado:** Aprobado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-03
> **Objetivo:** Implementar en `/` la landing de `references/templates/home-about/home.jsx` y mover la Biblioteca a `/biblioteca`.

## Por qué existe este spec

Hoy la puerta de entrada de la aplicación es la Biblioteca.
La plantilla `references/templates/home-about/` añade una Home delante de ella.
Esto cambia las rutas decididas en SPEC 01.

## Alcance

**Dentro:**

- Home en `/` con las secciones de `home.jsx`, en este orden:
  - Hero con siluetas flotantes, título, CTAs e indicador "DESLIZA".
  - "¿POR QUÉ ARCADE VAULT?" con 4 tarjetas e iconos pixel.
  - "JUEGOS DISPONIBLES AHORA" con 6 mini tarjetas.
  - Banda de estadísticas.
  - "ACTIVIDAD EN VIVO" con ticker de puntuaciones y top de jugadores.
  - "PRECIOS" con la tarjeta del plan y 3 preguntas frecuentes.
  - CTA final "¿LISTO PARA JUGAR?".
- Aparición de las secciones al hacer scroll.
- Biblioteca movida a `/biblioteca`, sin cambios visuales ni de comportamiento.
- Enlace "Inicio" en la barra superior y en el panel móvil.
- Actualización de los enlaces que hoy apuntan a `/` para ir a la Biblioteca.
- Estilos de la Home portados a `app/globals.css`.
- Diseño responsive con los mismos puntos de corte que el template.

**Fuera de alcance (para specs futuros):**

- Página "Acerca de" y formulario de contacto (`about.jsx`), incluido su enlace en el menú.
- Estilos de `styles.css` para "Acerca de" y para el gamepad.
- Datos reales de actividad, ranking o estadísticas.
- Persistencia, backend o autenticación real.
- Redirección o variante de la Home para usuarios con sesión.
- Metadatos SEO específicos de la Home.

## Modelo de datos

La mini rejilla usa `GAMES.slice(0, 6)` de `lib/data.ts`.
El resto del contenido es estático y vive en `lib/home.ts`, copiado literalmente de `home.jsx`.

```ts
type Color = Game["color"]; // "cyan" | "magenta" | "yellow" | "green"

export type Feature = {
  icon: "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET";
  title: string;
  desc: string;
  color: Color;
};

export type Stat = { value: string; unit: string; sub: string };

export type RecentScore = {
  player: string;
  game: string;
  score: number;
  ago: string; // "hace 2 min"
  color: Color;
};

export type TopPlayer = { rank: number; player: string; score: number };

export type Faq = { question: string; answer: string };

export const FEATURES: Feature[]; // 4
export const STATS: Stat[]; // 3
export const RECENT_SCORES: RecentScore[]; // 7
export const TOP_PLAYERS: TopPlayer[]; // 5
export const PLAN_PERKS: string[]; // 6
export const FAQS: Faq[]; // 3
```

Convenciones:

- Las puntuaciones se formatean con `toLocaleString("es-ES")`.
- El ancho de la barra del top es `100 - índice * 16` por ciento.
- El retardo escalonado es de 80 ms en las tarjetas, 90 ms en las estadísticas y 60 ms en el ticker.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `app/page.tsx` | Se modifica: Home |
| `app/biblioteca/page.tsx` | Nuevo: el contenido actual de `app/page.tsx` |
| `lib/home.ts` | Nuevo: tipos y contenido estático |
| `components/home/FloatingSilhouettes.tsx` | Nuevo: 8 siluetas SVG decorativas |
| `components/home/FeatureIcon.tsx` | Nuevo: iconos pixel de las tarjetas |
| `components/home/MiniCard.tsx` | Nuevo: mini tarjeta de juego |
| `components/home/Reveal.tsx` | Nuevo: componente cliente de aparición al hacer scroll |
| `components/Nav.tsx` | Se modifica: enlace "Inicio" y secciones activas |
| `components/AuthForm.tsx` | Se modifica: destino tras entrar |
| `components/GamePlayer.tsx` | Se modifica: "VOLVER AL VAULT" |
| `components/HallOfFame.tsx` | Se modifica: "VOLVER A LA BIBLIOTECA" |
| `app/juegos/[id]/page.tsx` | Se modifica: "VOLVER AL VAULT" |
| `app/not-found.tsx` | Se modifica: "VOLVER AL VAULT" |
| `app/globals.css` | Se modifica: estilos de la Home |

## Enlaces de la Home

| Elemento | Destino |
| --- | --- |
| "EXPLORAR JUEGOS" | `/biblioteca` |
| "CREAR CUENTA" | `/acceso` |
| Mini tarjeta | `/juegos/[id]` |
| "VER TODOS LOS JUEGOS →" | `/biblioteca` |
| "VER SALÓN →" | `/salon` |
| "EMPEZAR GRATIS →" | `/acceso` |
| "INSERTAR MONEDA →" | `/biblioteca` |

## Plan de implementación

Antes de escribir código, leer las guías relevantes de `node_modules/next/dist/docs/`.
Usar la skill `/frontend-design` para el trabajo de UI, respetando el diseño del template.
Cada paso deja la aplicación compilando.
Los enlaces a `/acceso`, `/salon` y `/juegos/[id]` ya existen por SPEC 01.

1. Crear `app/biblioteca/page.tsx` con el contenido actual de `app/page.tsx`. La biblioteca responde en las dos rutas.
2. Apuntar a `/biblioteca` los enlaces "VOLVER AL VAULT" y "VOLVER A LA BIBLIOTECA", y el `router.push` de `AuthForm`.
3. Portar a `app/globals.css`, desde `references/templates/home-about/styles.css`, los bloques `HOME PAGE`, `ACTIVITY` y `PRICING`, con sus media queries y animaciones.
4. Crear `lib/home.ts` con los tipos y el contenido estático.
5. Sustituir `app/page.tsx` por el hero de la Home, con `FloatingSilhouettes` y sus CTAs.
6. Añadir las secciones "¿POR QUÉ ARCADE VAULT?" (con `FeatureIcon`) y "JUEGOS DISPONIBLES AHORA" (con `MiniCard`).
7. Añadir la banda de estadísticas y "ACTIVIDAD EN VIVO".
8. Añadir "PRECIOS" y el CTA final.
9. Crear `Reveal` y envolver con él las secciones posteriores al hero.
10. En `Nav`, añadir "Inicio", hacer que el logo siga yendo a `/`, apuntar "Biblioteca" a `/biblioteca` y marcar activa cada sección.

## Criterios de aceptación

**Generales**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `/` y `/biblioteca` no muestran errores ni avisos de hidratación en la consola.
- [ ] La Home se ve igual que en `references/templates/home-about/arcade-vault-standalone.html` a 1280 px y a 390 px de ancho.
- [ ] A 390 px no hay scroll horizontal.
- [ ] No hay ninguna llamada a `localStorage`, `sessionStorage` ni APIs de red propias.

**Home**

- [ ] `/` muestra las 7 secciones en el orden del alcance.
- [ ] Los textos y cifras coinciden con los de `home.jsx`.
- [ ] Hay 4 tarjetas de ventajas, 6 mini tarjetas, 3 estadísticas, 7 filas de ticker, 5 filas de top y 3 preguntas.
- [ ] Cada elemento de la tabla "Enlaces de la Home" lleva a su destino.
- [ ] Las secciones aparecen al entrar en pantalla y siguen visibles al volver a `/` desde otra ruta.
- [ ] Las siluetas no reciben clics ni las anuncia un lector de pantalla.
- [ ] Todos los CTAs y mini tarjetas son enlaces con `href` y se pueden usar con teclado.
- [ ] Con sesión iniciada, "CREAR CUENTA" y "EMPEZAR GRATIS" siguen visibles.

**Biblioteca y navegación**

- [ ] `/biblioteca` muestra el hero, el buscador, los chips y las 8 tarjetas como antes en `/`.
- [ ] "Inicio" aparece activo solo en `/`.
- [ ] "Biblioteca" aparece activa en `/biblioteca`, en detalle y en reproductor.
- [ ] "Inicio" está en la barra superior y en el panel móvil.
- [ ] El logo lleva a `/`.
- [ ] Todos los "VOLVER AL VAULT" y "VOLVER A LA BIBLIOTECA" llevan a `/biblioteca`.
- [ ] Enviar el formulario de acceso o jugar como invitado lleva a `/biblioteca`.

## Decisiones tomadas y descartadas

- **Sí:** Home en `/` y Biblioteca en `/biblioteca`. Es el comportamiento de la plantilla.
- **No:** Home en `/inicio`. La landing dejaría de ser la puerta de entrada.
- **No:** incluir "Acerca de". Tiene formulario propio y va en otro spec.
- **Sí:** copiar textos y cifras de la plantilla, aunque sean inventados ("12+ JUEGOS", actividad, "Guarda tus puntuaciones"). Es un MVP visual, igual que SPEC 01.
- **No:** ajustar el contenido a lo que la app hace hoy.
- **Sí:** CTAs de registro visibles también con sesión, como en la plantilla.
- **Sí:** tras entrar se va a `/biblioteca`, para llegar directo a jugar.
- **Sí:** Home como Server Component; solo `Reveal` necesita ser cliente.
- **Sí:** `MiniCard` propia. `GameCard` tiene otro marcado y efecto de inclinación.

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| Con `cacheComponents`, Next conserva la página oculta al navegar y los efectos se vuelven a ejecutar | `Reveal` limpia su `IntersectionObserver` y no oculta lo ya revelado |
| `.reveal` deja las secciones invisibles si el observador no llega a conectarse | `Reveal` es el único que aplica la clase, siempre junto con el observador |
| Las clases portadas chocan con las de `app/globals.css` | Portar solo las reglas que falten y revisar las pantallas de SPEC 01 |
| Sin preflight de Tailwind, enlaces y listas traen estilos del navegador | Restablecerlos solo en las clases afectadas |

## Lo que **no** está en este spec

- Página "Acerca de" y contacto.
- Gamepad.
- Datos reales.
- Persistencia, backend o autenticación real.

Cada uno de estos, si llega, va en su propio spec.
