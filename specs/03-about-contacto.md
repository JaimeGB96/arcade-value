# SPEC 03 — Página "Acerca de" y correo de contacto

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-04
> **Objetivo:** Implementar en `/acerca` la página de `references/templates/home-about/about.jsx` con un formulario de contacto que envía el correo mediante Resend.

## Por qué existe este spec

SPEC 02 dejó fuera la página "Acerca de", su formulario y su enlace en el menú.
La plantilla solo simula el envío; aquí el correo se envía de verdad.
Es la primera pieza de servidor de la aplicación.

## Alcance

**Dentro:**

- Página `/acerca` con las secciones de `about.jsx`, en este orden:
  - Hero "ACERCA DE ARCADE VAULT" con la misión y 3 destacados con iconos pixel.
  - Divisor animado de 24 píxeles.
  - "CONTÁCTANOS" con los 3 avisos y el formulario.
- Aparición del divisor y del contacto al hacer scroll.
- Envío del correo con Resend desde una Server Action.
- Temblor del formulario cuando hay campos vacíos.
- Estados de envío: enviando, éxito y error.
- Validación en servidor, longitud máxima por campo y campo trampa (honeypot).
- Enlace "Acerca de" en la barra superior y en el panel móvil.
- Enlaces del menú en una sola línea.
- Estilos de `ABOUT PAGE` portados a `app/globals.css`.
- Diseño responsive con los mismos puntos de corte que el template.

**Fuera de alcance (para specs futuros):**

- Gamepad y sus estilos.
- Correo de confirmación para quien escribe.
- Correo con formato HTML.
- Límite de envíos por IP y CAPTCHA.
- Dominio propio verificado en Resend.
- Guardar los mensajes en una base de datos.
- Tests automatizados.
- Metadatos SEO específicos de la página.

## Modelo de datos

Los tipos y límites que comparten el formulario y la Server Action viven en `lib/contact.ts`.

```ts
export type ContactFields = {
  name: string;
  email: string;
  message: string;
};

export type ContactResult = { ok: true } | { ok: false };

export const CONTACT_LIMITS = { name: 60, email: 254, message: 2000 };
```

La Server Action vive en `app/acerca/actions.ts`.

```ts
export async function sendContactMessage(
  fields: ContactFields & { website: string }, // website = campo trampa
): Promise<ContactResult>;
```

Variables de entorno, solo de servidor:

| Variable | Obligatoria | Contenido |
| --- | --- | --- |
| `RESEND_API_KEY` | Sí | API key de Resend |
| `CONTACT_TO_EMAIL` | Sí | Destinatario; debe ser el correo de la cuenta de Resend |
| `CONTACT_FROM_EMAIL` | No | Remitente; por defecto `Arcade Vault <onboarding@resend.dev>` |

Correo enviado:

- Asunto: `Contacto Arcade Vault · NOMBRE`.
- Responder a: el correo escrito en el formulario.
- Cuerpo en texto plano con nombre, correo y mensaje.

Convenciones:

- Los tres campos se recortan con `trim()` antes de validar y enviar.
- El nombre no admite saltos de línea.
- El retardo escalonado de los destacados es de 80 ms, y el de los píxeles del divisor también.

## Comportamiento del formulario

| Situación | Resultado |
| --- | --- |
| Algún campo vacío o solo con espacios | El formulario tiembla 400 ms y no se llama al servidor |
| Correo con formato inválido | Lo bloquea la validación nativa de `type="email"` |
| Envío en curso | Botón deshabilitado con "ENVIANDO…" |
| Resend acepta el correo | Terminal verde de la plantilla, con el nombre en mayúsculas |
| "ENVIAR OTRO MENSAJE" | Formulario vacío |
| Resend rechaza, falta configuración, validación de servidor o fallo de red | Terminal de error |
| "REINTENTAR" | Formulario con lo que se había escrito |
| Campo trampa relleno | Responde como éxito y no envía nada |
| Salir de `/acerca` | El formulario vuelve a su estado inicial |

La terminal de error reutiliza el marcado de la de éxito, en rojo, con este texto:

```
vault@arcade:~$ ./send_message --to=team
[OK] Conectando con servidor…
[ERROR] No se pudo transmitir el paquete.
> MENSAJE NO ENVIADO. INTÉNTALO DE NUEVO.
[ REINTENTAR ]
```

## Archivos

| Archivo | Contenido |
| --- | --- |
| `app/acerca/page.tsx` | Nuevo: página, Server Component |
| `app/acerca/actions.ts` | Nuevo: Server Action de envío |
| `components/about/HighlightIcon.tsx` | Nuevo: iconos pixel de los destacados |
| `components/about/ContactForm.tsx` | Nuevo: formulario y terminales, componente cliente |
| `lib/contact.ts` | Nuevo: tipos y límites |
| `components/home/Reveal.tsx` | Se reutiliza sin cambios |
| `components/Nav.tsx` | Se modifica: enlace "Acerca de" y sección activa |
| `app/globals.css` | Se modifica: estilos de la página y de la barra |
| `package.json`, `package-lock.json` | Se modifican: dependencia `resend` |
| `.env.example` | Nuevo: las tres variables, sin valores reales |
| `.gitignore` | Se modifica: excepción `!.env.example` |

## Plan de implementación

Antes de escribir código, leer las guías de Server Actions y variables de entorno de `node_modules/next/dist/docs/` y la documentación actual de Resend para Next.js.
Usar la skill `/frontend-design` para el trabajo de UI, respetando el diseño del template.
Cada paso deja la aplicación compilando.

1. Crear `app/acerca/page.tsx` con el hero, la misión y los destacados (con `HighlightIcon`), y portar sus estilos.
2. Añadir el divisor animado, envuelto en `Reveal`, con sus estilos.
3. Crear `ContactForm` con la sección de contacto, el temblor y la terminal de éxito aún simulada, y portar sus estilos.
4. En `Nav`, añadir "Acerca de", marcarlo activo en `/acerca` y mantener los enlaces en una línea.
5. Instalar `resend`, crear `.env.example` y añadir su excepción en `.gitignore`.
6. Crear `lib/contact.ts` y `app/acerca/actions.ts` con validación, honeypot y envío.
7. Conectar `ContactForm` con la Server Action y añadir los estados "ENVIANDO…" y error.
8. Prueba real: el usuario crea `.env.local` con su API key y comprueba que el correo llega.

## Criterios de aceptación

**Generales**

- [ ] `npm run lint` y `npm run build` terminan sin errores, también sin las variables de entorno.
- [ ] `/acerca` no muestra errores ni avisos de hidratación en la consola.
- [ ] `/acerca` se ve igual que "Acerca de" en `references/templates/home-about/arcade-vault-standalone.html` a 1280 px y a 390 px de ancho.
- [ ] A 390 px no hay scroll horizontal.

**Página y navegación**

- [ ] Se muestran las 3 secciones en el orden del alcance, con los textos de `about.jsx`.
- [ ] Hay 3 destacados, 24 píxeles en el divisor y 3 avisos de contacto.
- [ ] El divisor y el contacto aparecen al entrar en pantalla y siguen visibles al volver a la ruta.
- [ ] "Acerca de" está en la barra superior y en el panel móvil, y aparece activo solo en `/acerca`.
- [ ] A 841, 1024 y 1280 px ningún enlace del menú se parte en dos líneas y no hay scroll horizontal.

**Formulario**

- [ ] Cada campo tiene un `label` asociado y respeta su longitud máxima.
- [ ] Con un campo vacío o solo con espacios, el formulario tiembla y no hay petición al servidor.
- [ ] Mientras se envía, el botón está deshabilitado y un doble clic produce un solo correo.
- [ ] Con configuración válida llega un correo a `CONTACT_TO_EMAIL` con el asunto, el cuerpo y el "Responder a" definidos.
- [ ] La terminal verde solo aparece después de que Resend acepte el correo.
- [ ] Sin `RESEND_API_KEY` o con una inválida aparece la terminal de error y el motivo queda en el log del servidor.
- [ ] "REINTENTAR" conserva lo escrito y "ENVIAR OTRO MENSAJE" vacía el formulario.
- [ ] La Server Action rechaza campos vacíos, correos sin formato válido y textos que superen los límites.
- [ ] Con el campo trampa relleno no se envía ningún correo.
- [ ] El campo trampa no se ve, no recibe foco con el teclado y no lo anuncia un lector de pantalla.
- [ ] La API key no aparece en el repositorio ni en el JavaScript que recibe el navegador.

## Decisiones tomadas y descartadas

- **Sí:** `/acerca`, en español como el resto de rutas.
- **No:** `/about` ni `/acerca-de`.
- **Sí:** Server Action. Menos código y no hay otro cliente que consuma el envío.
- **No:** Route Handler.
- **Sí:** remitente `onboarding@resend.dev`, porque no hay dominio verificado.
- **No:** correo de confirmación. Sin dominio verificado Resend no entrega a terceros.
- **Sí:** destinatario y remitente en variables de entorno.
- **Sí:** terminal de error con reintento. La plantilla no define el fallo y no se debe mostrar un éxito falso.
- **No:** mensaje de error en línea.
- **Sí:** honeypot, validación en servidor y límites de 60, 254 y 2000 caracteres.
- **No:** límite por IP. En memoria no es fiable en un entorno serverless.
- **Sí:** texto plano. Evita inyectar HTML desde el formulario.
- **Sí:** menú en una sola línea, aunque la plantilla parta los textos.
- **Sí:** copiar los textos de la plantilla, incluido "RESPUESTA EN 24-48H".
- **Sí:** reutilizar `Reveal` de la Home.

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| Con `onboarding@resend.dev`, Resend rechaza destinatarios distintos del correo de la cuenta | Documentarlo en `.env.example`; el rechazo muestra la terminal de error |
| Resend devuelve `{ data, error }` y un error puede pasar por éxito | Comprobar `error` y capturar excepciones |
| Crear el cliente de Resend sin API key puede romper el build | Crearlo dentro de la Server Action, tras comprobar las variables |
| Una Server Action se puede llamar sin pasar por el formulario | Validar todo en el servidor |
| El honeypot no detiene envíos automatizados dirigidos y se puede agotar la cuota | Aceptado en este spec; límite por IP o CAPTCHA en otro |
| Con `cacheComponents`, Next conserva la página oculta al navegar | Reiniciar el formulario al salir, como en `AuthForm`; ids con prefijo `contact-` |
| El cuarto enlace no cabe en la barra en pantallas medianas | Compactar huecos y comprobar a 841, 1024 y 1280 px |

## Lo que **no** está en este spec

- Gamepad.
- Correo de confirmación o con HTML.
- Límite por IP o CAPTCHA.
- Base de datos de mensajes.
- Autenticación real.

Cada uno de estos, si llega, va en su propio spec.
