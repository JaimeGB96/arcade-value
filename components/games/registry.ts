// Registro de los juegos reales. GamePlayer busca aquí por id; el resto se simula.

import type { ComponentType, Ref } from "react";
import type { GameCallbacks, GameHandle, GameKey } from "@/lib/games/types";
import { AsteroidsGame } from "./AsteroidsGame";
import { CortocircuitoGame } from "./CortocircuitoGame";
import { FroggerGame } from "./FroggerGame";
import { ReactorGame } from "./ReactorGame";
import { SnakeGame } from "./SnakeGame";

export type TouchButton = {
  key: GameKey;
  label: string; // texto o símbolo visible
  aria: string; // etiqueta accesible, en español
  repeat?: boolean; // reenvía `input(key, true)` mientras se mantiene
};

export type TouchLayout = {
  move: TouchButton[]; // grupo izquierdo
  actions: TouchButton[]; // grupo derecho
};

export type RealGame = {
  Component: ComponentType<GameCallbacks & { ref?: Ref<GameHandle> }>;
  controls: [keys: string, action: string][]; // pantalla de inicio
  touch: TouchLayout; // botones en pantalla de los dispositivos táctiles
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
    touch: {
      move: [
        { key: "ArrowLeft", label: "←", aria: "Girar a la izquierda" },
        { key: "ArrowRight", label: "→", aria: "Girar a la derecha" },
      ],
      actions: [
        { key: "ArrowUp", label: "↑", aria: "Propulsar" },
        { key: "Space", label: "DISPARAR", aria: "Disparar" },
      ],
    },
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
    touch: {
      move: [
        {
          key: "ArrowLeft",
          label: "←",
          aria: "Mover a la izquierda",
          repeat: true,
        },
        {
          key: "ArrowRight",
          label: "→",
          aria: "Mover a la derecha",
          repeat: true,
        },
      ],
      actions: [
        { key: "ArrowUp", label: "↑", aria: "Girar la pieza" },
        { key: "ArrowDown", label: "↓", aria: "Acelerar la caída" },
        { key: "Space", label: "SOLTAR", aria: "Soltar la pieza" },
      ],
    },
  },
  reactor: {
    Component: ReactorGame,
    controls: [
      ["← →", "GIRAR"],
      ["ESPACIO", "LANZAR"],
      ["M", "SONIDO"],
      ["P / ESC", "PAUSA"],
    ],
    touch: {
      move: [
        { key: "ArrowLeft", label: "←", aria: "Girar a la izquierda" },
        { key: "ArrowRight", label: "→", aria: "Girar a la derecha" },
      ],
      actions: [{ key: "Space", label: "LANZAR", aria: "Lanzar la pelota" }],
    },
  },
  snake: {
    Component: SnakeGame,
    controls: [
      ["← ↑ ↓ → / WASD", "MOVER"],
      ["ESPACIO", "MUDAR"],
      ["M", "SONIDO"],
      ["P / ESC", "PAUSA"],
    ],
    touch: {
      move: [
        { key: "ArrowUp", label: "↑", aria: "Ir hacia arriba" },
        { key: "ArrowLeft", label: "←", aria: "Ir hacia la izquierda" },
        { key: "ArrowDown", label: "↓", aria: "Ir hacia abajo" },
        { key: "ArrowRight", label: "→", aria: "Ir hacia la derecha" },
      ],
      actions: [{ key: "Space", label: "MUDAR", aria: "Mudar la piel" }],
    },
  },
  frogger: {
    Component: FroggerGame,
    controls: [
      ["← ↑ ↓ →", "SALTAR"],
      ["P / ESC", "PAUSA"],
    ],
    touch: {
      move: [
        { key: "ArrowUp", label: "↑", aria: "Saltar hacia arriba" },
        { key: "ArrowLeft", label: "←", aria: "Saltar a la izquierda" },
        { key: "ArrowDown", label: "↓", aria: "Saltar hacia abajo" },
        { key: "ArrowRight", label: "→", aria: "Saltar a la derecha" },
      ],
      actions: [],
    },
  },
};
