# SPEC 04 — Integración de Supabase

> **Estado:** Aprobado
> **Depende de:** SPEC 03
> **Fecha:** 2026-12-05
> **Objetivo:** Conectar la aplicación con el proyecto remoto de Supabase mediante un cliente de navegador y otro de servidor, sin cambios visibles.

## Por qué existe este spec

La aplicación simula en memoria la sesión y las puntuaciones.
El proyecto de Supabase ya está configurado en `.mcp.json`, pero el código no se conecta a él y la base de datos está vacía.
Este spec deja solo la conexión, para que los specs siguientes la usen.

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Cliente de Supabase para componentes de cliente.
- Cliente de Supabase para código de servidor, con acceso a las cookies.
- Variables de entorno de la URL y la clave publicable, documentadas en `.env.example`.
- Error claro si se crea un cliente sin las variables.
- Comprobación puntual de la conexión, que no se queda en el repositorio.

**Fuera de alcance (para specs futuros):**

- Autenticación: registro, inicio y cierre de sesión, y proveedores sociales.
- `proxy.ts` para refrescar la sesión.
- Tablas, políticas RLS, migraciones y carpeta `supabase/`.
- Tipos generados de la base de datos.
- Guardado de puntuaciones y Salón de la Fama real.
- Clave secreta o `service_role`.
- Entorno local de Supabase con Docker o CLI.
- Ruta o script permanente de comprobación.
- Cambios en las pantallas, en `SessionProvider` o en `lib/data.ts`.
- Guardar los mensajes de contacto.

## Modelo de datos

Este spec no introduce tablas ni estructuras de datos.

Variables de entorno, en `.env.local`:

| Variable                               | Obligatoria | Contenido                             |
| -------------------------------------- | ----------- | ------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Sí          | URL del proyecto                      |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí          | Clave publicable (`sb_publishable_…`) |

Las dos son públicas: llegan al navegador cuando se usa el cliente de cliente.

Funciones que se exportan:

```ts
// lib/supabase/env.ts
export function getSupabaseEnv(): { url: string; publishableKey: string };

// lib/supabase/client.ts
export function createClient(); // createBrowserClient

// lib/supabase/server.ts
export async function createClient(); // createServerClient con cookies()
```

Convenciones:

- `getSupabaseEnv` lanza un error que nombra la variable que falta.
- Las variables se leen escritas literalmente (`process.env.NEXT_PUBLIC_…`), para que Next las incluya en el JavaScript del navegador.
- Las variables se leen al llamar a la función, nunca al importar el módulo.
- El cliente de servidor se crea en cada petición y no se guarda en una variable global.
- Sin `proxy.ts`, un Server Component no puede escribir cookies: ese fallo se captura en `setAll`.

## Archivos

| Archivo                             | Contenido                                                      |
| ----------------------------------- | -------------------------------------------------------------- |
| `lib/supabase/env.ts`               | Nuevo: lectura y validación de las variables                   |
| `lib/supabase/client.ts`            | Nuevo: cliente de navegador                                    |
| `lib/supabase/server.ts`            | Nuevo: cliente de servidor                                     |
| `.env.example`                      | Se modifica: las dos variables y el aviso sobre `NEXT_PUBLIC_` |
| `package.json`, `package-lock.json` | Se modifican: las dos dependencias                             |

El aviso actual de `.env.example` dice que no se use el prefijo `NEXT_PUBLIC_`.
Debe quedar limitado a las variables de Resend.

## Plan de implementación

Antes de escribir código, leer las guías de variables de entorno y de `cookies()` de `node_modules/next/dist/docs/` y la documentación actual de Supabase SSR para Next.js.
Cada paso deja la aplicación compilando.

1. Instalar `@supabase/supabase-js` y `@supabase/ssr`.
2. Añadir las dos variables a `.env.example` y ajustar el aviso de las de Resend.
3. Crear `lib/supabase/env.ts`.
4. Crear `lib/supabase/client.ts`.
5. Crear `lib/supabase/server.ts`.
6. Añadir las dos variables a `.env.local`, con los valores del proyecto de `.mcp.json` obtenidos por el MCP de Supabase, sin tocar las demás.
7. Comprobar la conexión con una ruta temporal `app/supabase-check/` que use los dos clientes (ver "Comprobación de la conexión").
8. Borrar la ruta temporal y ejecutar `npm run lint` y `npm run build`.

## Comprobación de la conexión

La base de datos está vacía, así que cada cliente consulta una tabla que no existe, por ejemplo `supabase_check`.

| Respuesta                              | Significado                       |
| -------------------------------------- | --------------------------------- |
| Error `PGRST205` (tabla no encontrada) | Conexión y clave correctas        |
| Error 401 o de clave inválida          | Clave incorrecta                  |
| Fallo de red                           | URL incorrecta o proyecto pausado |

En la ruta temporal, la parte que usa el cliente de servidor va dentro de `Suspense`, porque lee cookies y el proyecto usa `cacheComponents`.

## Criterios de aceptación

- [ ] `package.json` incluye `@supabase/supabase-js` y `@supabase/ssr`.
- [ ] Existen `lib/supabase/env.ts`, `client.ts` y `server.ts`.
- [ ] El cliente de servidor obtuvo `PGRST205` contra el proyecto remoto.
- [ ] El cliente de navegador obtuvo `PGRST205` contra el proyecto remoto.
- [ ] Al crear un cliente sin alguna variable, el error la nombra.
- [ ] `npm run lint` y `npm run build` terminan sin errores, con y sin las variables.
- [ ] `.env.example` lista las dos variables sin valores reales.
- [ ] `.env.local` no está en el repositorio y conserva las variables que ya tenía.
- [ ] No hay ninguna clave secreta ni `service_role` en el código ni en `.env.example`.
- [ ] La ruta `app/supabase-check/` no existe al terminar.
- [ ] No cambia ningún archivo de `app/` ni de `components/`.

## Decisiones tomadas y descartadas

- **Sí:** solo la integración. Autenticación y datos van en sus propios specs.
- **No:** incluir autenticación o puntuaciones. El spec sería demasiado grande.
- **Sí:** `@supabase/ssr`. Prepara las cookies de sesión para el spec de autenticación.
- **No:** usar solo `@supabase/supabase-js`.
- **No:** `proxy.ts` todavía. No hay sesión que refrescar.
- **Sí:** comprobación puntual. No deja superficie pública ni código sin uso.
- **No:** ruta `/api/health/supabase` ni script `check:supabase`.
- **No:** preparar migraciones o tipos vacíos. Llegan con la primera tabla.
- **Sí:** clave publicable.
- **No:** clave `anon` heredada.
- **Sí:** proyecto remoto, el mismo de `.mcp.json`.
- **No:** entorno local con Docker.
- **Sí:** validar las variables al crear el cliente, para que el build pase sin ellas.

## Riesgos identificados

| Riesgo                                                                         | Mitigación                                                                                    |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| La API de `@supabase/ssr` o de `cookies()` difiere de la que se recuerda       | Leer la documentación actual antes de escribir código                                         |
| Leer cookies fuera de `Suspense` rompe el build con `cacheComponents`          | Usar `Suspense` en la ruta temporal y recordarlo en los specs que usen el cliente de servidor |
| Leer `process.env` de forma dinámica deja las variables vacías en el navegador | Escribir cada nombre literalmente                                                             |
| La ruta temporal acaba en un commit                                            | Borrarla en el paso 8; hay un criterio que lo comprueba                                       |
| Con la base de datos vacía, un proyecto equivocado también responde `PGRST205` | Tomar URL y clave del proyecto de `.mcp.json`                                                 |

## Lo que **no** está en este spec

- Autenticación y `proxy.ts`.
- Tablas, RLS, migraciones y tipos.
- Puntuaciones reales.
- Entorno local de Supabase.

Cada uno de estos, si llega, va en su propio spec.
