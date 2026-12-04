"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import type { Game } from "@/lib/data";

const BUTTON_COLOR: Record<Game["color"], string> = {
  cyan: "",
  magenta: "magenta",
  yellow: "yellow",
  green: "",
};

export function GameCard({ game }: { game: Game }) {
  const ref = useRef<HTMLAnchorElement>(null);

  const tilt = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.transform = `translateY(-6px) rotateX(${-py * 6}deg) rotateY(${px * 8}deg)`;
  };

  // Next conserva la página oculta al navegar: sin esto, la tarjeta pulsada
  // seguiría inclinada al volver (no llega a dispararse mouseleave).
  useLayoutEffect(() => {
    const el = ref.current;
    return () => {
      if (el) el.style.transform = "";
    };
  }, []);

  return (
    <Link
      ref={ref}
      href={`/juegos/${game.id}`}
      className="card"
      onMouseMove={tilt}
      onMouseLeave={(e) => (e.currentTarget.style.transform = "")}
    >
      <div className="cover">
        <div className={`cover-bg ${game.cover}`} aria-hidden="true" />
        <div className="label">{game.cat}</div>
      </div>
      <div className="meta">
        <div className="title">{game.title}</div>
        <div className="desc">{game.short}</div>
        <div className="row">
          <div className="score-badge">
            <span>MEJOR PUNTUACIÓN</span>
            <b>{game.best.toLocaleString("es-ES")}</b>
          </div>
          {/* Toda la tarjeta es el enlace: un botón dentro sería HTML inválido */}
          <span className={`btn ${BUTTON_COLOR[game.color]}`}>JUGAR</span>
        </div>
      </div>
    </Link>
  );
}
