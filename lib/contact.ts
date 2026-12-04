// Compartido entre el formulario de contacto y la Server Action.

export type ContactFields = {
  name: string;
  email: string;
  message: string;
};

export type ContactResult = { ok: true } | { ok: false };

export const CONTACT_LIMITS = { name: 60, email: 254, message: 2000 };
