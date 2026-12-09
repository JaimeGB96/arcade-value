// Contrato común de los motores de juego. La plataforma solo conoce estos tipos.

export type Phase = "ready" | "playing" | "gameover";

export type GameStats = { score: number; lives: number; level: number };

export type GameCallbacks = {
  onStats: (stats: GameStats) => void; // solo cuando algún valor cambia
  onPhase: (phase: Phase) => void; // también al reiniciar con Espacio desde el canvas
  onPauseToggle: () => void; // tecla P o Esc durante la partida
};

// Teclas que los botones táctiles pueden enviar, con el mismo `code` que el teclado
export type GameKey =
  "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Space";

export type GameEngine = {
  start: () => void; // partida nueva
  setPaused: (paused: boolean) => void;
  end: () => void; // fin forzado con los puntos actuales
  input: (key: GameKey, down: boolean) => void; // equivale a keydown/keyup sin `repeat`
  destroy: () => void; // cancela el bucle y quita los listeners
};

// Skins (temas visuales). Solo cambian lo que se dibuja, nunca reglas ni puntuación.
export type Skin = "clasico" | "neon" | "retro";

export const DEFAULT_SKIN: Skin = "clasico";

export const SKIN_OPTIONS: { id: Skin; label: string }[] = [
  { id: "clasico", label: "CLÁSICO" },
  { id: "neon", label: "NEÓN" },
  { id: "retro", label: "RETRO" },
];

export type SkinOptions = { skin?: Skin };

export type GameHandle = Pick<
  GameEngine,
  "start" | "setPaused" | "end" | "input"
>;
