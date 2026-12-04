"use server";

import { Resend } from "resend";
import {
  CONTACT_LIMITS,
  type ContactFields,
  type ContactResult,
} from "@/lib/contact";

const DEFAULT_FROM = "Arcade Vault <onboarding@resend.dev>";

// Una sola dirección: sin espacios ni separadores que admitan una lista.
const EMAIL_PATTERN = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

// La acción se puede llamar sin pasar por el formulario: nada se da por bueno.
function parse(input: unknown): ContactFields | null {
  const raw = (input ?? {}) as Record<string, unknown>;
  const fields = { name: "", email: "", message: "" };

  for (const key of ["name", "email", "message"] as const) {
    const value = raw[key];
    if (typeof value !== "string") return null;
    fields[key] = value.trim();
    if (!fields[key] || fields[key].length > CONTACT_LIMITS[key]) return null;
  }

  if (/[\r\n\u2028\u2029]/.test(fields.name)) return null;
  if (!EMAIL_PATTERN.test(fields.email)) return null;

  return fields;
}

export async function sendContactMessage(
  fields: ContactFields & { website: string }, // website = campo trampa
): Promise<ContactResult> {
  // Campo trampa relleno: se responde como éxito y no se envía nada.
  if (fields?.website) return { ok: true };

  const data = parse(fields);
  if (!data) {
    console.error("[contacto] Datos no válidos.");
    return { ok: false };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) {
    console.error("[contacto] Falta RESEND_API_KEY o CONTACT_TO_EMAIL.");
    return { ok: false };
  }

  try {
    // El cliente se crea aquí: sin API key, el constructor lanza una excepción.
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM,
      to,
      replyTo: data.email,
      subject: `Contacto Arcade Vault · ${data.name}`,
      text: `Nombre: ${data.name}\nCorreo: ${data.email}\n\n${data.message}`,
    });

    if (error) {
      console.error(
        `[contacto] Resend rechazó el envío: ${error.name}: ${error.message}`,
      );
      return { ok: false };
    }
  } catch (cause) {
    console.error("[contacto] No se pudo contactar con Resend:", cause);
    return { ok: false };
  }

  return { ok: true };
}
