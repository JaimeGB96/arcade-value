"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { createSnakeEngine } from "@/lib/games/snake/engine";
import type { GameCallbacks, GameEngine, GameHandle } from "@/lib/games/types";

type Props = GameCallbacks & {
  ref?: Ref<GameHandle>;
};

// Canvas del juego. El motor se crea en un efecto y se destruye al limpiar:
// con cacheComponents la página se oculta sin desmontarse y con el modo
// estricto los efectos se ejecutan dos veces, así no queda bucle ni audio vivo.
export function SnakeGame({ ref, onStats, onPhase, onPauseToggle }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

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
    const engine = createSnakeEngine(canvas, {
      onStats: (stats) => callbacksRef.current.onStats(stats),
      onPhase: (phase) => callbacksRef.current.onPhase(phase),
      onPauseToggle: () => callbacksRef.current.onPauseToggle(),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      start: () => engineRef.current?.start(),
      setPaused: (paused) => engineRef.current?.setPaused(paused),
      end: () => engineRef.current?.end(),
    }),
    [],
  );

  return (
    <canvas
      ref={canvasRef}
      className="snake-canvas"
      role="img"
      aria-label="Juego Snake"
    />
  );
}
