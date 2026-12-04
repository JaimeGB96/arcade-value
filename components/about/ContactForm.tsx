"use client";

import { startTransition, useLayoutEffect, useRef, useState } from "react";
import { sendContactMessage } from "@/app/acerca/actions";
import { CONTACT_LIMITS, type ContactFields } from "@/lib/contact";

const EMPTY: ContactFields = { name: "", email: "", message: "" };

type Status =
  | { step: "editing" | "sending" | "error" }
  | { step: "sent"; name: string };

export function ContactForm() {
  const [fields, setFields] = useState(EMPTY);
  const [status, setStatus] = useState<Status>({ step: "editing" });
  const [shake, setShake] = useState(false);
  const shakeTimer = useRef<number | undefined>(undefined);
  const trap = useRef<HTMLInputElement>(null);
  // Envío en curso: evita duplicados y descarta respuestas que lleguen tarde.
  const pending = useRef<symbol | null>(null);

  // Next conserva la página oculta al navegar: al salir se reinicia el formulario.
  useLayoutEffect(
    () => () => {
      window.clearTimeout(shakeTimer.current);
      pending.current = null;
      if (trap.current) trap.current.value = "";
      setFields(EMPTY);
      setStatus({ step: "editing" });
      setShake(false);
    },
    [],
  );

  const update = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFields((current) => ({ ...current, [name]: value }));
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending.current) return;
    if (Object.values(fields).some((value) => !value.trim())) {
      window.clearTimeout(shakeTimer.current);
      setShake(true);
      shakeTimer.current = window.setTimeout(() => setShake(false), 400);
      return;
    }

    const request = Symbol();
    const payload = { ...fields, website: trap.current?.value ?? "" };
    pending.current = request;
    setStatus({ step: "sending" });

    startTransition(async () => {
      let ok = false;
      try {
        ({ ok } = await sendContactMessage(payload));
      } catch {
        // Fallo de red o del servidor: se muestra la terminal de error.
      }
      if (pending.current !== request) return;
      pending.current = null;
      setStatus(
        ok
          ? { step: "sent", name: payload.name.trim() }
          : { step: "error" },
      );
    });
  };

  const sendAnother = () => {
    setFields(EMPTY);
    setStatus({ step: "editing" });
  };

  const sending = status.step === "sending";

  return (
    <form
      className={shake ? "contact-form shake" : "contact-form"}
      onSubmit={submit}
    >
      {status.step === "sent" ? (
        <Terminal role="status">
          <div className="line dim">[OK] Conectando con servidor…</div>
          <div className="line dim">[OK] Validando contenido…</div>
          <div className="line dim">[OK] Transmitiendo paquete…</div>
          <div className="line success">
            &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS,{" "}
            {status.name.toUpperCase()}.<span className="caret">_</span>
          </div>
          <div className="mt-[18px]">
            <button className="btn ghost" type="button" onClick={sendAnother}>
              ENVIAR OTRO MENSAJE
            </button>
          </div>
        </Terminal>
      ) : status.step === "error" ? (
        <Terminal role="alert" failed>
          <div className="line dim">[OK] Conectando con servidor…</div>
          <div className="line">[ERROR] No se pudo transmitir el paquete.</div>
          <div className="line success">
            &gt; MENSAJE NO ENVIADO. INTÉNTALO DE NUEVO.
            <span className="caret">_</span>
          </div>
          <div className="mt-[18px]">
            {/* Conserva lo escrito */}
            <button
              className="btn ghost"
              type="button"
              onClick={() => setStatus({ step: "editing" })}
            >
              REINTENTAR
            </button>
          </div>
        </Terminal>
      ) : (
        <>
          <div className="field">
            <label htmlFor="contact-name">NOMBRE</label>
            <input
              id="contact-name"
              name="name"
              maxLength={CONTACT_LIMITS.name}
              value={fields.name}
              onChange={update}
              placeholder="px_kai"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-email">CORREO ELECTRÓNICO</label>
            <input
              id="contact-email"
              name="email"
              type="email"
              maxLength={CONTACT_LIMITS.email}
              value={fields.email}
              onChange={update}
              placeholder="jugador@vault.gg"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-message">MENSAJE</label>
            <textarea
              id="contact-message"
              name="message"
              rows={5}
              maxLength={CONTACT_LIMITS.message}
              value={fields.message}
              onChange={update}
              placeholder="Cuéntanos qué tienes en mente…"
            />
          </div>
          {/* Campo trampa: solo lo rellenan los bots */}
          <div className="contact-trap" aria-hidden="true">
            <label htmlFor="contact-website">Sitio web</label>
            <input
              ref={trap}
              id="contact-website"
              name="website"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>
          <button
            className="btn xl press w-full"
            type="submit"
            disabled={sending}
          >
            {sending ? "ENVIANDO…" : "▶ ENVIAR MENSAJE"}
          </button>
        </>
      )}
    </form>
  );
}

function Terminal({
  role,
  failed,
  children,
}: {
  role: "status" | "alert";
  failed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={failed ? "terminal-success failed" : "terminal-success"}
      role={role}
    >
      <div className="term-bar" aria-hidden="true">
        <span className="dot r" />
        <span className="dot y" />
        <span className="dot g" />
        <span className="term-title">{"VAULT-OS // TERMINAL"}</span>
      </div>
      <div className="term-body">
        <div className="line">
          <span className="prompt">vault@arcade:~$</span>
          ./send_message --to=team
        </div>
        {children}
      </div>
    </div>
  );
}
