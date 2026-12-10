"use client";

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import {
  createFroggerEngine,
  type FroggerEngine,
} from "@/lib/games/frogger/engine";
import {
  DEFAULT_SKIN,
  SKIN_OPTIONS,
  type GameCallbacks,
  type GameHandle,
  type Skin,
} from "@/lib/games/types";

type Props = GameCallbacks & {
  ref?: Ref<GameHandle>;
};

// Canvas del juego. El motor se crea en un efecto y se destruye al limpiar:
// con cacheComponents la página se oculta sin desmontarse y con el modo
// estricto los efectos se ejecutan dos veces, así no queda ningún bucle vivo.
export function FroggerGame({ ref, onStats, onPhase, onPauseToggle }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [skin, setSkin] = useState<Skin>(DEFAULT_SKIN);
  const skinRef = useRef<Skin>(skin);
  const engineRef = useRef<FroggerEngine | null>(null);

  // El motor se crea una sola vez; los callbacks se leen siempre frescos.
  const callbacksRef = useRef<GameCallbacks>({
    onStats,
    onPhase,
    onPauseToggle,
  });
  useEffect(() => {
    callbacksRef.current = { onStats, onPhase, onPauseToggle };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createFroggerEngine(
      canvas,
      {
        onStats: (stats) => callbacksRef.current.onStats(stats),
        onPhase: (phase) => callbacksRef.current.onPhase(phase),
        onPauseToggle: () => callbacksRef.current.onPauseToggle(),
      },
      { skin: skinRef.current },
    );
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // La skin se cambia en caliente, sin reiniciar la partida
  useEffect(() => {
    skinRef.current = skin;
    engineRef.current?.setSkin(skin);
  }, [skin]);

  useImperativeHandle(
    ref,
    () => ({
      start: () => engineRef.current?.start(),
      setPaused: (paused) => engineRef.current?.setPaused(paused),
      end: () => engineRef.current?.end(),
      input: (key, down) => engineRef.current?.input(key, down),
    }),
    [],
  );

  return (
    <>
      <canvas
        ref={canvasRef}
        className="frogger-canvas"
        role="img"
        aria-label="Juego Frogger"
      />
      {/* Sin foco de teclado ni de ratón: Espacio y flechas siguen siendo del juego */}
      <div className="skin-picker" role="group" aria-label="Skin">
        {SKIN_OPTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            tabIndex={-1}
            className={`skin-chip${skin === id ? " active" : ""}`}
            aria-pressed={skin === id}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setSkin(id)}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
