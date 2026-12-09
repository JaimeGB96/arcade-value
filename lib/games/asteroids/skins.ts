// Paletas de Asteroides por skin. Solo afectan a lo que se dibuja.
// `clasico` conserva exactamente los colores y efectos originales del motor.

import type { Skin } from "../types";

export type AsteroidsPalette = {
  background: string;
  hud: string; // textos, vidas y partículas de explosión
  hudDim: string; // subtítulo del fin de partida
  ship: string;
  flame: string; // llama del propulsor
  asteroid: string;
  bullet: string;
  powerUp: string; // power-up y su contador
  glow: number; // radio de shadowBlur (0 = sin brillo)
  lineScale: number; // multiplicador del grosor de trazo
  blocky: boolean; // esquinas rectas y balas/partículas cuadradas
  scanlines: boolean; // líneas de monitor antiguo
};

export const ASTEROIDS_SKINS: Record<Skin, AsteroidsPalette> = {
  clasico: {
    background: "#000",
    hud: "#00f5ff",
    hudDim: "rgba(0,245,255,0.65)",
    ship: "#00f5ff",
    flame: "#f5ff00",
    asteroid: "#ff006e",
    bullet: "#f5ff00",
    powerUp: "#00ff88",
    glow: 0,
    lineScale: 1,
    blocky: false,
    scanlines: false,
  },
  // Fondo casi negro violáceo, colores saturados, brillo fuerte y trazos finos
  neon: {
    background: "#05020f",
    hud: "#00f0ff",
    hudDim: "rgba(0,240,255,0.7)",
    ship: "#00f0ff",
    flame: "#fff200",
    asteroid: "#ff2bd6",
    bullet: "#fff200",
    powerUp: "#39ff14",
    glow: 14,
    lineScale: 0.7,
    blocky: false,
    scanlines: false,
  },
  // Fósforo verde: 5 colores (#0a1f0a, #1f4d1a, #4f8a2b, #8bd450, #e8ff9a), sin brillo
  retro: {
    background: "#0a1f0a",
    hud: "#8bd450",
    hudDim: "#4f8a2b",
    ship: "#e8ff9a",
    flame: "#8bd450",
    asteroid: "#8bd450",
    bullet: "#e8ff9a",
    powerUp: "#e8ff9a",
    glow: 0,
    lineScale: 2,
    blocky: true,
    scanlines: true,
  },
};
