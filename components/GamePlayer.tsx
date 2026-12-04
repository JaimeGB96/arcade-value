"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";
import { useSession } from "@/components/SessionProvider";
import type { Game } from "@/lib/data";

const LIVES = 3; // la partida es simulada: las vidas no bajan
const START = { score: 0, level: 1 };

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const [progress, setProgress] = useState(START);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saved, setSaved] = useState(false);
  // null = sin editar: sigue al usuario de la sesión
  const [alias, setAlias] = useState<string | null>(null);
  const name = alias ?? user?.name ?? "INVITADO";

  const restart = () => {
    setProgress(START);
    setPaused(false);
    setOver(false);
    setSaved(false);
  };

  useEffect(() => {
    if (over || paused) return;
    const timer = setInterval(() => {
      const points = Math.floor(10 + Math.random() * 90);
      setProgress(({ score, level }) => {
        const next = score + points;
        return { score: next, level: next % 2500 < 100 ? level + 1 : level };
      });
    }, 220);
    return () => clearInterval(timer);
  }, [over, paused]);

  // Next conserva la página oculta al navegar: al salir se descarta la partida
  // para que la siguiente visita empiece de cero.
  useLayoutEffect(
    () => () => {
      setProgress(START);
      setPaused(false);
      setOver(false);
      setSaved(false);
      setAlias(null);
    },
    [],
  );

  return (
    <div className="av-player fade-in">
      <div className="player-hud" inert={over}>
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v text-ink">{name}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{progress.score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(LIVES).trim()}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(progress.level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            type="button"
            className="btn magenta"
            onClick={() => setOver(true)}
          >
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          <div className="game-arena" aria-hidden="true">
            <div className="grid-floor" />
            <div className="enemy e1" />
            <div className="enemy e2" />
            <div className="enemy e3" />
            <div className="player-ship" />
          </div>
          {paused && (
            <div className="crt-content z-[5] bg-[rgba(0,0,0,0.6)]">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {over && (
        <div className="modal-bd">
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-over-title"
          >
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">
              {progress.score.toLocaleString("es-ES")}
            </div>
            {saved ? (
              <div className="toast-saved" role="status">
                ▸ PUNTUACIÓN GUARDADA_
              </div>
            ) : (
              <div className="input-row">
                <input
                  autoFocus
                  value={name}
                  onChange={(e) =>
                    setAlias(e.target.value.toUpperCase().slice(0, 10))
                  }
                  placeholder="TUS INICIALES"
                  aria-label="Tus iniciales"
                />
                {/* Guardado simulado: no se persiste nada */}
                <button
                  type="button"
                  className="btn yellow"
                  onClick={() => setSaved(true)}
                >
                  GUARDAR PUNTUACIÓN
                </button>
              </div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/biblioteca" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
