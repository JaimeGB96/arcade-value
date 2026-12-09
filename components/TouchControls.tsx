"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { TouchButton, TouchLayout } from "@/components/games/registry";
import type { GameKey } from "@/lib/games/types";

// Repetición de los botones con `repeat`: primer reenvío y después cada intervalo
const REPEAT_DELAY_MS = 180;
const REPEAT_INTERVAL_MS = 60;

type Props = {
  layout: TouchLayout;
  // Los botones solo actúan durante la partida: pausa, fin e inicio los desactivan
  disabled: boolean;
  onInput: (key: GameKey, down: boolean) => void;
};

// Un dedo pulsando un botón. Se indexa por `pointerId`, así cada dedo manda el suyo.
type Held = {
  id: string;
  button: TouchButton;
  delay?: ReturnType<typeof setTimeout>;
  interval?: ReturnType<typeof setInterval>;
};

// Panel de botones bajo la pantalla CRT. El CSS decide si se ve (solo táctil);
// siempre está en el DOM para que servidor y cliente pinten lo mismo.
export function TouchControls({ layout, disabled, onInput }: Props) {
  const heldRef = useRef(new Map<number, Held>());
  const [pressed, setPressed] = useState<ReadonlySet<string>>(new Set());

  // El manejador siempre ve la última función, sin recrear los callbacks
  const onInputRef = useRef(onInput);
  useEffect(() => {
    onInputRef.current = onInput;
  });

  const release = useCallback((pointerId: number) => {
    const held = heldRef.current.get(pointerId);
    if (!held) return;
    clearTimeout(held.delay);
    clearInterval(held.interval);
    heldRef.current.delete(pointerId);
    onInputRef.current(held.button.key, false);
    setPressed((prev) => {
      const next = new Set(prev);
      next.delete(held.id);
      return next;
    });
  }, []);

  const releaseAll = useCallback(() => {
    for (const pointerId of [...heldRef.current.keys()]) release(pointerId);
  }, [release]);

  const press = (
    e: React.PointerEvent<HTMLButtonElement>,
    id: string,
    button: TouchButton,
  ) => {
    // Sin esto el navegador selecciona texto o toma el foco del botón
    e.preventDefault();
    if (disabled || heldRef.current.has(e.pointerId)) return;
    // Con la captura, soltar fuera del botón también llega aquí
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Sin captura el botón sigue funcionando; solo se pierde seguir al dedo fuera
    }

    const held: Held = { id, button };
    heldRef.current.set(e.pointerId, held);
    onInputRef.current(button.key, true);
    setPressed((prev) => new Set(prev).add(id));

    if (button.repeat) {
      held.delay = setTimeout(() => {
        held.interval = setInterval(
          () => onInputRef.current(button.key, true),
          REPEAT_INTERVAL_MS,
        );
      }, REPEAT_DELAY_MS);
    }
  };

  // Con la captura el puntero sigue llegando al botón aunque el dedo salga de él
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!heldRef.current.has(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const inside =
      e.clientX >= r.left &&
      e.clientX <= r.right &&
      e.clientY >= r.top &&
      e.clientY <= r.bottom;
    if (!inside) release(e.pointerId);
  };

  const end = (e: React.PointerEvent<HTMLButtonElement>) =>
    release(e.pointerId);

  // Pausa, fin de partida o pantalla de inicio: se sueltan todas las teclas
  useEffect(() => {
    if (disabled) releaseAll();
  }, [disabled, releaseAll]);

  // Pestaña oculta o ventana sin foco
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [releaseAll]);

  // Con cacheComponents la página se oculta sin desmontarse: al salir se suelta todo
  useLayoutEffect(() => releaseAll, [releaseAll]);

  const renderButton = (group: "move" | "actions", button: TouchButton) => {
    const id = `${group}-${button.key}`;
    return (
      <button
        key={id}
        type="button"
        className="touch-btn"
        data-key={button.key}
        data-pressed={pressed.has(id) || undefined}
        aria-label={button.aria}
        disabled={disabled}
        onPointerDown={(e) => press(e, id, button)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onContextMenu={(e) => e.preventDefault()}
      >
        {button.label}
      </button>
    );
  };

  return (
    <div
      className="touch-controls"
      role="group"
      aria-label="Controles táctiles"
    >
      <div
        className="touch-group move"
        data-shape={layout.move.length === 4 ? "cross" : "row"}
      >
        {layout.move.map((b) => renderButton("move", b))}
      </div>
      <div className="touch-group actions">
        {layout.actions.map((b) => renderButton("actions", b))}
      </div>
    </div>
  );
}
