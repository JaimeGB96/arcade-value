"use client";

import Link from "next/link";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { saveScore } from "@/app/juegos/[id]/jugar/actions";
import { REAL_GAMES } from "@/components/games/registry";
import { useSession } from "@/components/SessionProvider";
import { TouchControls } from "@/components/TouchControls";
import type { Game } from "@/lib/data";
import type { GameHandle, GameKey, GameStats, Phase } from "@/lib/games/types";

type SaveStatus = "idle" | "saving" | "saved" | "error";

// Misma consulta que usa el CSS para mostrar los controles táctiles
const TOUCH_QUERY = "(hover: none) and (pointer: coarse)";

// En las partidas simuladas las vidas no bajan; en el juego real las manda el motor.
const START: GameStats = { score: 0, lives: 3, level: 1 };

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const entry = REAL_GAMES[game.id];
  const real = Boolean(entry);
  // Solo los juegos con `playable` guardan la puntuación en la base de datos
  const persist = game.playable;
  const gameRef = useRef<GameHandle>(null);
  const [progress, setProgress] = useState(START);
  const [paused, setPaused] = useState(false);
  // El juego real arranca en la pantalla de inicio; los simulados juegan desde el principio
  const [phase, setPhase] = useState<Phase>(real ? "ready" : "playing");
  const [over, setOver] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("idle");
  // Bloquea el doble clic antes de que React pinte "saving"
  const savingRef = useRef(false);
  // Cambia en cada partida: una respuesta tardía no marca la partida siguiente
  const roundRef = useRef(0);
  // null = sin editar: sigue al usuario de la sesión
  const [alias, setAlias] = useState<string | null>(null);
  const name = alias ?? user?.name ?? "INVITADO";

  const resetRound = () => {
    roundRef.current += 1;
    savingRef.current = false;
    setProgress(START);
    setPaused(false);
    setOver(false);
    setStatus("idle");
  };

  const handleSave = async () => {
    if (!persist) {
      // Guardado simulado: no se persiste nada
      setStatus("saved");
      return;
    }
    const alias = name.trim();
    if (!alias || savingRef.current) return;

    savingRef.current = true;
    const round = roundRef.current;
    setStatus("saving");
    let ok = false;
    try {
      ok = (
        await saveScore({ gameId: game.id, name: alias, score: progress.score })
      ).ok;
    } catch {
      // Sin red o error del servidor
    }
    if (round !== roundRef.current) return; // la partida ya terminó o se reinició
    savingRef.current = false;
    setStatus(ok ? "saved" : "error");
  };

  const restart = () => {
    // En el juego real el motor avisa con onPhase("playing") y ahí se reinicia todo
    if (real) gameRef.current?.start();
    else resetRound();
  };

  // El modal y el HUD siguen siempre a la fase del motor
  const handlePhase = (next: Phase) => {
    setPhase(next);
    if (next === "gameover") {
      setPaused(false);
      setOver(true);
    } else {
      resetRound();
    }
  };

  // Pausa automática al cambiar de pestaña durante la partida
  useEffect(() => {
    if (!real || phase !== "playing") return;
    const onVisibility = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [real, phase]);

  // La pausa la decide React y el motor la recibe
  useEffect(() => {
    if (real) gameRef.current?.setPaused(paused);
  }, [real, paused]);

  // Quita el foco para que Espacio no vuelva a activar el botón pulsado
  const blurOnClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (real) e.currentTarget.blur();
  };

  useEffect(() => {
    if (real || over || paused) return;
    const timer = setInterval(() => {
      const points = Math.floor(10 + Math.random() * 90);
      setProgress(({ score, level, lives }) => {
        const next = score + points;
        return {
          score: next,
          level: next % 2500 < 100 ? level + 1 : level,
          lives,
        };
      });
    }, 220);
    return () => clearInterval(timer);
  }, [real, over, paused]);

  // Next conserva la página oculta al navegar: al salir se descarta la partida
  // para que la siguiente visita empiece de cero.
  useLayoutEffect(
    () => () => {
      roundRef.current += 1;
      savingRef.current = false;
      setProgress(START);
      setPaused(false);
      setOver(false);
      setStatus("idle");
      setAlias(null);
      setPhase(real ? "ready" : "playing");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `real` no cambia durante la vida del componente
    [],
  );

  const idle = real && phase === "ready"; // sin partida: nada que pausar ni terminar
  // Los botones táctiles solo actúan con la partida en marcha
  const touchDisabled = phase !== "playing" || paused || over;

  const sendInput = (key: GameKey, down: boolean) =>
    gameRef.current?.input(key, down);

  // Solo en táctil: tocar la pantalla de inicio empieza la partida. Se manda
  // Espacio (pulsar y soltar) en vez de `start()` para que el motor cree el
  // audio con este gesto y la partida empiece sin ejecutar ninguna acción.
  const startByTouch = () => {
    if (!window.matchMedia(TOUCH_QUERY).matches) return;
    sendInput("Space", true);
    sendInput("Space", false);
  };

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
            <div className="v">{"♥ ".repeat(progress.lives).trim()}</div>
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
            disabled={idle}
            onClick={(e) => {
              blurOnClick(e);
              setPaused((p) => !p);
            }}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            type="button"
            className="btn magenta"
            disabled={idle}
            onClick={(e) => {
              blurOnClick(e);
              if (real) gameRef.current?.end();
              else setOver(true);
            }}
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
          {entry ? (
            <entry.Component
              ref={gameRef}
              onStats={setProgress}
              onPhase={handlePhase}
              onPauseToggle={() => setPaused((p) => !p)}
            />
          ) : (
            <div className="game-arena" aria-hidden="true">
              <div className="grid-floor" />
              <div className="enemy e1" />
              <div className="enemy e2" />
              <div className="enemy e3" />
              <div className="player-ship" />
            </div>
          )}
          {entry && idle && (
            <div
              className="crt-content z-[5] bg-[rgba(0,0,0,0.6)]"
              onClick={startByTouch}
            >
              <div>
                <div className="pixel neon-cyan text-[22px]">
                  <span className="fine-only">PULSA ESPACIO PARA JUGAR</span>
                  <span className="touch-only">
                    TOCA LA PANTALLA PARA JUGAR
                  </span>
                </div>
                <dl className="fine-only mono mx-auto mt-5 grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-1.5 text-left text-[11px] tracking-[0.16em] text-ink-dim">
                  {entry.controls.map(([keys, action]) => (
                    <Fragment key={keys}>
                      <dt className="text-ink">{keys}</dt>
                      <dd>{action}</dd>
                    </Fragment>
                  ))}
                </dl>
              </div>
            </div>
          )}
          {paused && (
            <div className="crt-content z-[5] bg-[rgba(0,0,0,0.6)]">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  {real ? (
                    <>
                      <span className="fine-only">
                        PULSA P O ESC PARA CONTINUAR
                      </span>
                      <span className="touch-only">
                        PULSA REANUDAR PARA CONTINUAR
                      </span>
                    </>
                  ) : (
                    "PULSA REANUDAR PARA CONTINUAR"
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        {entry && (
          <TouchControls
            layout={entry.touch}
            disabled={touchDisabled}
            onInput={sendInput}
          />
        )}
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
            {status === "saved" ? (
              <div className="toast-saved" role="status">
                ▸ PUNTUACIÓN GUARDADA_
              </div>
            ) : (
              <div className="input-row">
                <input
                  // En el juego real no toma el foco solo, para que Espacio reinicie
                  autoFocus={!real}
                  value={name}
                  onChange={(e) =>
                    setAlias(e.target.value.toUpperCase().slice(0, 10))
                  }
                  placeholder="TUS INICIALES"
                  aria-label="Tus iniciales"
                />
                <button
                  type="button"
                  className="btn yellow"
                  disabled={status === "saving" || (persist && !name.trim())}
                  onClick={handleSave}
                >
                  {status === "saving" ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
                </button>
              </div>
            )}
            {status === "error" && (
              <div
                className="pixel mt-3 text-[11px] text-[#ff5f56]"
                role="alert"
              >
                NO SE PUDO GUARDAR. REINTÉNTALO.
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
