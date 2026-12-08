// Registro de los juegos reales. GamePlayer busca aquí por id; el resto se simula.

import type { ComponentType, Ref } from "react";
import type { GameCallbacks, GameHandle } from "@/lib/games/types";
import { AsteroidsGame } from "./AsteroidsGame";
import { CortocircuitoGame } from "./CortocircuitoGame";
import { ReactorGame } from "./ReactorGame";
import { SnakeGame } from "./SnakeGame";

export type RealGame = {
  Component: ComponentType<GameCallbacks & { ref?: Ref<GameHandle> }>;
  controls: [keys: string, action: string][]; // pantalla de inicio
};

export const REAL_GAMES: Record<string, RealGame> = {
  asteroides: {
    Component: AsteroidsGame,
    controls: [
      ["← →", "GIRAR"],
      ["↑", "PROPULSAR"],
      ["ESPACIO", "DISPARAR"],
      ["P / ESC", "PAUSA"],
    ],
  },
  cortocircuito: {
    Component: CortocircuitoGame,
    controls: [
      ["← →", "MOVER"],
      ["↑ / Z", "GIRAR"],
      ["↓", "ACELERAR"],
      ["ESPACIO", "SOLTAR"],
      ["M", "SONIDO"],
      ["P / ESC", "PAUSA"],
    ],
  },
  reactor: {
    Component: ReactorGame,
    controls: [
      ["← →", "GIRAR"],
      ["ESPACIO", "LANZAR"],
      ["M", "SONIDO"],
      ["P / ESC", "PAUSA"],
    ],
  },
  snake: {
    Component: SnakeGame,
    controls: [
      ["← ↑ ↓ → / WASD", "MOVER"],
      ["ESPACIO", "MUDAR"],
      ["M", "SONIDO"],
      ["P / ESC", "PAUSA"],
    ],
  },
};
