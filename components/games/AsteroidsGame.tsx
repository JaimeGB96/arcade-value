"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import {
  createAsteroidsEngine,
  type AsteroidsCallbacks,
  type AsteroidsEngine,
} from "@/lib/games/asteroids/engine";

export type AsteroidsGameHandle = Pick<
  AsteroidsEngine,
  "start" | "setPaused" | "end"
>;

type Props = AsteroidsCallbacks & {
  ref?: Ref<AsteroidsGameHandle>;
};

// Canvas del juego. El motor se crea en un efecto y se destruye al limpiar:
// con cacheComponents la página se oculta sin desmontarse y con el modo
// estricto los efectos se ejecutan dos veces, así nunca queda un bucle vivo.
export function AsteroidsGame({ ref, onStats, onPhase, onPauseToggle }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsteroidsEngine | null>(null);

  // El motor se crea una sola vez; los callbacks se leen siempre frescos.
  const callbacksRef = useRef<AsteroidsCallbacks>({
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
    const engine = createAsteroidsEngine(canvas, {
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
      className="asteroids-canvas"
      role="img"
      aria-label="Juego Asteroides"
    />
  );
}
