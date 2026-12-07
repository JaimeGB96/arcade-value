# SPEC 06 — Leaderboard y tabla de juegos en Supabase

> **Estado:** Borrador
> **Depende de:** SPEC 01, SPEC 02, SPEC 04, SPEC 05
> **Fecha:** 2026-12-06
> **Objetivo:** Mover el catálogo de juegos y las puntuaciones a Supabase (tablas `games` y `scores`), guardar las puntuaciones reales de ASTEROIDES y mostrar el ranking real en Salón de la Fama, detalle, Home y Biblioteca.

## Por qué existe este spec

Hoy el catálogo vive en `lib/data.ts` y las puntuaciones salen de `seededScores`, datos inventados que no cambian nunca.
El SPEC 04 dejó la conexión a Supabase lista con la base de datos vacía, y el SPEC 05 dejó un juego jugable cuyo botón "GUARDAR PUNTUACIÓN" es simulado.
Este spec cierra el circuito: jugar, guardar y ver la marca en el ranking.

## Alcance

**Dentro:**

- Migración con las tablas `games` y `scores`, las vistas `game_stats` y `leaderboard`, la función `submit_score` y las políticas RLS.
- Datos semilla: los 9 juegos del catálogo actual y 12 puntuaciones de ejemplo por juego, marcadas como semilla.
- Tipos generados de la base de datos y clientes de Supabase tipados con ellos.
- Capa de lectura con caché (`'use cache'`) para juegos, ranking y estadísticas.
- Server Action que valida y guarda la puntuación.
- "GUARDAR PUNTUACIÓN" real para ASTEROIDES, con estados de guardando, guardado y error.
- Salón de la Fama, detalle del juego, Home y Biblioteca leyendo de la base de datos.
- Retirar de `lib/data.ts` y `lib/home.ts` los datos que pasan a la base de datos.

**Fuera de alcance (para specs futuros):**

- Autenticación y perfiles. Las puntuaciones son anónimas: solo guardan un alias.
- Que "TU MEJOR MARCA" del Salón use datos reales. Sigue simulado.
- Puntuaciones reales para los otros 8 juegos, que siguen simulados.
- Anticheat, límite de peticiones y moderación de alias.
- Paginación del ranking, filtros por fecha y rankings semanales.
- Actualización en tiempo real (Supabase Realtime).
- Borrar o editar puntuaciones.
- Usar la clave `service_role`.
- Carpeta `supabase/` con la configuración del CLI y entorno local con Docker.

## Modelo de datos

### Tablas

```sql
-- games: catálogo. Sustituye a GAMES de lib/data.ts
create table public.games (
  id         text primary key,                 -- 'asteroides', 'bloque-buster', ...
  title      text not null,
  short_desc text not null,
  long_desc  text not null,
  cat        text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover      text not null,                    -- clase CSS: 'cover-asteroides', ...
  color      text not null check (color in ('cyan','magenta','yellow','green')),
  position   integer not null unique,          -- orden del catálogo (asteroides = 1)
  playable   boolean not null default false    -- true solo si acepta puntuaciones reales
);

-- scores: una fila por partida guardada
create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games(id),
  player_name text not null check (char_length(btrim(player_name)) between 1 and 10),
  score       integer not null check (score between 0 and 10000000),
  is_seed     boolean not null default false,  -- true = dato de ejemplo
  created_at  timestamptz not null default now()
);
create index scores_game_score_idx on public.scores (game_id, score desc, created_at, id);
```

`best` y `plays` desaparecen de `games`: se derivan de `scores`.

### Vistas

Las dos con `security_invoker = true`, para que respeten el RLS de `scores`.

| Vista         | Columnas                                                | Definición                                                                                     |
| ------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `game_stats`  | `game_id`, `best`, `plays`                              | `max(score)` y `count(*)` por juego; incluye las filas semilla                                 |
| `leaderboard` | `game_id`, `rank`, `player_name`, `score`, `created_at` | `row_number()` por juego, orden `score desc, created_at asc, id asc`; el desempate es la fecha |

### Función de escritura

```sql
create function public.submit_score(p_game_id text, p_player_name text, p_score integer)
returns void
language plpgsql security definer set search_path = '';
```

- Rechaza el juego si no existe o si `playable` es `false`.
- Aplica `btrim` al alias y respeta los `check` de la tabla.
- Inserta con `is_seed = false`.
- Se le quita `execute` a `public` y se le concede a `anon` y `authenticated`.

### Seguridad (RLS)

| Objeto           | `anon` / `authenticated`                  |
| ---------------- | ----------------------------------------- |
| `games`          | `select` (política pública)               |
| `scores`         | `select` (política pública); sin `insert` |
| `game_stats`     | `select`                                  |
| `leaderboard`    | `select`                                  |
| `submit_score()` | `execute`                                 |

RLS activado en `games` y `scores`. La única vía para escribir es `submit_score`.

### Semilla

- `games`: los 9 juegos actuales, con los mismos textos, portadas y colores. `position` sigue el orden actual. Solo `asteroides` tiene `playable = true`.
- `scores`: 12 filas por juego con `is_seed = true`. La primera iguala el `best` actual del juego y las demás bajan entre un 4 % y un 8 % cada una (mínimo 1). Los alias salen de la lista `PLAYERS` de `lib/data.ts`, sin repetirse dentro de un juego. Las fechas se reparten en los 30 días anteriores a la migración.

### Tipos TypeScript

```ts
// lib/data.ts (los tipos se quedan; GAMES, PLAYERS y seededScores se eliminan)
export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: "cyan" | "magenta" | "yellow" | "green";
  playable: boolean;
  best: number; // de game_stats; 0 si el juego no tiene puntuaciones
  plays: number; // de game_stats; antes era un texto como "12.4K"
};
export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string;
};
```

El mapeo `short_desc → short` y `long_desc → long` ocurre en la capa de lectura.

### Capa de lectura y escritura

```ts
// lib/supabase/public.ts — cliente sin cookies, solo para lecturas públicas
export function createPublicClient();

// lib/db/games.ts
export async function getGames(): Promise<Game[]>;
export async function getGame(id: string): Promise<Game | null>;

// lib/db/scores.ts
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]>;
export async function getLeaderboards(
  limit: number,
): Promise<Record<string, ScoreRow[]>>;
export async function getRecentScores(limit: number): Promise<RecentScore[]>;
export async function getTopPlayers(limit: number): Promise<TopPlayer[]>;

// app/juegos/[id]/jugar/actions.ts
export async function saveScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<{ ok: true } | { ok: false; error: string }>;
```

Convenciones:

- Las funciones de lectura llevan `'use cache'`, `cacheLife` corto y `cacheTag('scores')`. `getGames` y `getGame` usan además `cacheTag('games')`.
- Las lecturas usan `createPublicClient()`, porque `cookies()` obligaría a renderizado dinámico y a `Suspense` en cada página.
- `saveScore` usa el cliente de servidor de `lib/supabase/server.ts` y llama a `submit_score`.
- `saveScore` valida en servidor: `gameId` existente, alias recortado de 1 a 10 caracteres y puntuación entera entre 0 y 10 000 000. Tras guardar invalida la etiqueta `scores`.
- `getRecentScores` devuelve las últimas filas por `created_at`, con `ago` calculado como "hace N min/h/d".
- `getTopPlayers` toma las 50 mayores puntuaciones, deja la mejor de cada alias y devuelve las 5 primeras.
- Las fechas se formatean `dd/mm/aaaa` en UTC, para que servidor y cliente coincidan.

## Comportamiento

| Situación                                           | Resultado                                                                                |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Fin de partida en ASTEROIDES y "GUARDAR PUNTUACIÓN" | El botón queda deshabilitado mientras guarda; al terminar aparece "PUNTUACIÓN GUARDADA_" |
| Error al guardar                                    | Mensaje "NO SE PUDO GUARDAR. REINTÉNTALO." y el botón vuelve a estar activo              |
| Alias vacío                                         | El botón no envía nada; el alias por defecto sigue siendo `INVITADO` o el de la sesión   |
| Guardar y abrir el Salón o el detalle               | La puntuación aparece en el ranking sin esperar a que caduque la caché                   |
| Juegos distintos de ASTEROIDES                      | "GUARDAR PUNTUACIÓN" sigue simulado y no escribe en la base de datos                     |
| Juego sin puntuaciones                              | Salón y detalle muestran "AÚN NO HAY PUNTUACIONES"; `best` y `plays` valen 0             |
| Menos de 3 filas en un juego                        | El podio muestra solo los puestos ocupados                                               |
| Faltan las variables de Supabase                    | El error de `getSupabaseEnv` nombra la variable; el build falla de forma clara           |

- Home: "PUNTUACIONES RECIENTES" usa `getRecentScores(7)` y "TOP JUGADORES" usa `getTopPlayers(5)`. Las tarjetas muestran `best` de `game_stats`.
- Biblioteca y tarjetas: `plays` se muestra como número con formato `es-ES`.
- Salón de la Fama: las pestañas siguen el orden de `position`. Cada pestaña muestra el top 12 de su juego. "TU MEJOR MARCA" se mantiene simulada a partir de las filas reales (con un valor de respaldo si hay menos de 6).
- Detalle: "Partidas" y "Mejor global" salen de `game_stats` y el top 10 de `leaderboard`.

## Archivos

| Archivo                                                                                        | Contenido                                                                     |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `supabase/migrations/20261206000000_games_and_scores.sql`                                      | Nuevo: tablas, vistas, función, RLS y semilla (misma SQL que se aplica)       |
| `lib/supabase/database.types.ts`                                                               | Nuevo: tipos generados con el MCP de Supabase                                 |
| `lib/supabase/public.ts`                                                                       | Nuevo: cliente sin cookies para lecturas públicas                             |
| `lib/supabase/client.ts`, `lib/supabase/server.ts`                                             | Se modifican: tipados con `Database`                                          |
| `lib/db/games.ts`                                                                              | Nuevo: `getGames`, `getGame`                                                  |
| `lib/db/scores.ts`                                                                             | Nuevo: ranking, recientes y top jugadores                                     |
| `lib/format.ts`                                                                                | Nuevo: `formatDate` (UTC) y `timeAgo`                                         |
| `app/juegos/[id]/jugar/actions.ts`                                                             | Nuevo: Server Action `saveScore`                                              |
| `lib/data.ts`                                                                                  | Se modifica: sin `GAMES`, `PLAYERS` ni `seededScores`; `Game.plays` es número |
| `lib/home.ts`                                                                                  | Se modifica: sin `RECENT_SCORES` ni `TOP_PLAYERS` (y sus tipos se conservan)  |
| `components/GamePlayer.tsx`                                                                    | Se modifica: guardado real para juegos con `playable`                         |
| `components/HallOfFame.tsx`, `app/salon/page.tsx`                                              | Se modifican: reciben juegos y ranking por props                              |
| `app/juegos/[id]/page.tsx`, `app/juegos/[id]/jugar/page.tsx`                                   | Se modifican: leen de la capa `lib/db`                                        |
| `app/page.tsx`, `app/biblioteca/page.tsx`, `components/Library.tsx`, `components/GameCard.tsx` | Se modifican: leen de la capa `lib/db`                                        |
| `.env.example`                                                                                 | Se modifica: avisa de que el build ahora necesita las variables de Supabase   |

## Plan de implementación

Antes de escribir código, leer en `node_modules/next/dist/docs/` las guías de `use cache`, `cacheLife`, `cacheTag`, `updateTag`/`revalidateTag` y Server Actions, y la documentación actual de Supabase sobre RLS y vistas con `security_invoker`.
Usar la skill `/frontend-design` para los estados nuevos de la interfaz.
Cada paso deja la aplicación compilando.

1. Escribir la migración y aplicarla con el MCP de Supabase (`apply_migration`). Comprobar con `list_tables` y `execute_sql` que hay 9 juegos y 108 puntuaciones. Guardar el mismo SQL en `supabase/migrations/`.
2. Ejecutar `get_advisors` de seguridad y corregir cualquier aviso sobre RLS o vistas.
3. Generar los tipos con `generate_typescript_types` a `lib/supabase/database.types.ts` y tipar `client.ts` y `server.ts`.
4. Crear `lib/supabase/public.ts` y `lib/format.ts`.
5. Crear `lib/db/games.ts` y `lib/db/scores.ts` con `'use cache'` y etiquetas. Cambiar `Game.plays` a número.
6. Migrar Biblioteca, `GameCard` y el detalle a `lib/db` (`generateStaticParams` incluido). Las páginas de juego siguen funcionando.
7. Migrar el Salón de la Fama a datos reales por props, con estado vacío y "TU MEJOR MARCA" simulada.
8. Migrar la Home (recientes, top jugadores y tarjetas).
9. Crear la Server Action `saveScore` y conectar "GUARDAR PUNTUACIÓN" de `GamePlayer` con sus tres estados.
10. Eliminar `GAMES`, `PLAYERS`, `seededScores`, `RECENT_SCORES` y `TOP_PLAYERS`, y actualizar `.env.example`. Ejecutar `npm run lint` y `npm run build`.

## Criterios de aceptación

**Base de datos**

- [ ] `games` tiene 9 filas y solo `asteroides` tiene `playable = true`.
- [ ] `scores` tiene 108 filas semilla, 12 por juego, todas con `is_seed = true`.
- [ ] RLS está activado en `games` y `scores`.
- [ ] `get_advisors` de seguridad no reporta avisos de RLS ni de vistas.
- [ ] Con la clave publicable, un `insert` directo en `scores` falla.
- [ ] `submit_score('rocas', 'TEST', 100)` falla porque el juego no es `playable`.
- [ ] `submit_score('asteroides', '', 100)` y `submit_score('asteroides', 'ABCDEFGHIJK', 100)` fallan.
- [ ] `submit_score('asteroides', 'TEST', -1)` falla.

**Guardado**

- [ ] Tras guardar una partida de ASTEROIDES con alias `PRUEBA`, hay una fila nueva con `is_seed = false` y la puntuación del modal.
- [ ] El botón se deshabilita mientras guarda y luego aparece "PUNTUACIÓN GUARDADA_".
- [ ] Con la red cortada aparece el mensaje de error y el botón vuelve a estar activo.
- [ ] Guardar dos veces seguidas desde el mismo modal no crea dos filas.
- [ ] En un juego simulado, "GUARDAR PUNTUACIÓN" no crea ninguna fila.

**Pantallas**

- [ ] La puntuación guardada aparece en el Salón de la Fama, en la pestaña ASTEROIDES, en su posición correcta.
- [ ] La misma puntuación aparece en el top 10 del detalle y en "PUNTUACIONES RECIENTES" de la Home.
- [ ] "Mejor global" de ASTEROIDES sube si la puntuación supera a `32 500`, y "Partidas" aumenta en 1.
- [ ] La Biblioteca muestra 9 tarjetas en el orden de `position` con su `best` real.
- [ ] El Salón muestra 9 pestañas, cada una con 12 filas, podio y tabla.
- [ ] Un juego sin filas muestra "AÚN NO HAY PUNTUACIONES" (comprobado con una consulta temporal, sin dejar datos).
- [ ] `/juegos/no-existe` sigue respondiendo 404.
- [ ] Ninguna página muestra errores ni avisos de hidratación en la consola.

**Código**

- [ ] `GAMES`, `seededScores`, `RECENT_SCORES` y `TOP_PLAYERS` no existen en el repositorio.
- [ ] `npm run lint` y `npm run build` terminan sin errores con las variables de Supabase definidas.
- [ ] No hay claves secretas ni `service_role` en el código, en la migración ni en `.env.example`.
- [ ] Un juego nuevo añadido solo con un `insert` en `games` aparece en la Biblioteca y el Salón sin tocar el código.

## Decisiones tomadas y descartadas

- **Sí:** tabla `games` en Supabase como única fuente del catálogo. Evita duplicar datos entre `lib/data.ts` y la base de datos, y da una clave foránea real a `scores`.
- **No:** dejar `games` solo como referencia mientras las pantallas leen el archivo local.
- **Sí:** puntuaciones anónimas con alias, sin autenticación. La autenticación irá en su propio spec y añadirá `user_id` a `scores`.
- **No:** incluir login ahora. Haría el spec demasiado grande.
- **Sí:** guardar solo las puntuaciones de ASTEROIDES. Es el único juego real; las partidas simuladas inventan puntos.
- **Sí:** columna `playable` en `games`, comprobada dentro de `submit_score`. La regla "solo juegos reales" se aplica en la base de datos, no solo en la interfaz.
- **Sí:** Server Action que valida y llama a la función `submit_score`.
- **No:** `insert` directo desde el navegador con política RLS pública. Con la clave publicable cualquiera podría saltarse la validación.
- **Sí:** `security definer` en `submit_score` con `search_path` vacío. Es la única vía de escritura y no necesita `service_role`.
- **No:** `service_role`. Queda excluida del proyecto, igual que en el SPEC 04.
- **Sí:** puntuaciones semilla para los 9 juegos, marcadas con `is_seed`. Sin ellas el Salón, la Home y la Biblioteca quedan vacíos y la `best` de cada tarjeta se pierde.
- **No:** estado vacío para los 8 juegos simulados.
- **Sí:** `best` y `plays` derivados de `scores` mediante `game_stats`. Una sola fuente de verdad.
- **No:** columnas fijas en `games`, porque no reflejarían las partidas guardadas.
- **Sí:** `plays` pasa a ser un número real. Las tarjetas bajan de cifras como "12.4K" a 12 hasta que haya partidas reales; es el coste de no inventar datos.
- **Sí:** lecturas con `'use cache'` y un cliente sin cookies. Encaja con `cacheComponents` y evita `Suspense` en cada página.
- **No:** usar el cliente de servidor con cookies para leer. Haría dinámicas las páginas públicas.
- **Sí:** invalidar la etiqueta `scores` al guardar. El jugador ve su marca de inmediato.
- **Sí:** vista `leaderboard` con `row_number()`. El `rank` y el desempate viven en un solo lugar.
- **Sí:** "TU MEJOR MARCA" simulada hasta que exista autenticación.
- **No:** quitarla ni calcularla por alias, porque un alias no identifica a nadie.
- **Sí:** guardar el SQL en `supabase/migrations/`, además de aplicarlo con el MCP. Deja la historia del esquema en el repositorio.
- **No:** configurar el CLI de Supabase ni un entorno local.
- **Sí:** el build necesita ahora las variables de Supabase, porque `generateStaticParams` lee de la base de datos. El SPEC 04 permitía build sin ellas.

## Riesgos identificados

| Riesgo                                                                                    | Mitigación                                                                                             |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Cualquiera puede llamar a `submit_score` con la clave publicable y falsear una puntuación | Es un riesgo aceptado hasta el spec de anticheat y autenticación; la función valida rangos y juego     |
| Alias ofensivos o spam en el ranking público                                              | Fuera de alcance; las filas reales se distinguen de la semilla con `is_seed` y se pueden borrar a mano |
| Vistas sin `security_invoker` saltan el RLS de `scores`                                   | Crearlas con `security_invoker = true` y revisar con `get_advisors`                                    |
| `'use cache'` sirve datos viejos tras guardar                                             | `cacheTag('scores')` y su invalidación en la Server Action; hay un criterio que lo comprueba           |
| La API de `use cache`, `cacheTag` o `updateTag` difiere de la que se recuerda             | Leer las guías de `node_modules/next/dist/docs/` antes de escribir código                              |
| El build falla si la base de datos no responde (`generateStaticParams`)                   | Error claro desde `getSupabaseEnv`; el proyecto remoto debe estar activo al compilar                   |
| Doble clic en "GUARDAR PUNTUACIÓN" crea dos filas                                         | Deshabilitar el botón desde el primer clic y un estado `saved` por partida                             |
| Las cifras de `plays` caen de miles a decenas                                             | Decisión explícita; se recuperan con partidas reales                                                   |
| Fechas con zona horaria distinta entre servidor y cliente causan errores de hidratación   | Formatear siempre en UTC con `lib/format.ts`                                                           |

## Lo que **no** está en este spec

- Autenticación, perfiles y `user_id` en las puntuaciones.
- "TU MEJOR MARCA" real.
- Puntuaciones reales de los otros 8 juegos.
- Anticheat, límite de peticiones y moderación.
- Paginación, filtros por fecha y rankings semanales.
- Tiempo real con Supabase Realtime.
- Entorno local de Supabase y `service_role`.

Cada uno de estos, si llega, va en su propio spec.
