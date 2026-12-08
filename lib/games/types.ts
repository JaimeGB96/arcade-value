// Contrato común de los motores de juego. La plataforma solo conoce estos tipos.

export type Phase = "ready" | "playing" | "gameover";

export type GameStats = { score: number; lives: number; level: number };

export type GameCallbacks = {
  onStats: (stats: GameStats) => void; // solo cuando algún valor cambia
  onPhase: (phase: Phase) => void; // también al reiniciar con Espacio desde el canvas
  onPauseToggle: () => void; // tecla P o Esc durante la partida
};

export type GameEngine = {
  start: () => void; // partida nueva
  setPaused: (paused: boolean) => void;
  end: () => void; // fin forzado con los puntos actuales
  destroy: () => void; // cancela el bucle y quita los listeners
};

export type GameHandle = Pick<GameEngine, "start" | "setPaused" | "end">;
