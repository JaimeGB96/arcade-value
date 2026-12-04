"use client";

import { useEffect, useRef } from "react";

// Hace aparecer su contenido al entrar en pantalla. La clase `reveal` (que lo
// oculta) se pone aquí y no en el marcado: sin observador, nada queda invisible.
export function Reveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    // Con cacheComponents el efecto se repite al volver a la página:
    // lo que ya se reveló no se vuelve a ocultar.
    if (!el || el.classList.contains("in")) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.classList.add("in");
        observer.disconnect();
      },
      { threshold: 0.12 },
    );
    el.classList.add("reveal");
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return <div ref={ref}>{children}</div>;
}
