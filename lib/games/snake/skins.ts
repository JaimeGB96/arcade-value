// Paletas de Snake por skin. Solo afectan a lo que se dibuja.
// `clasico` conserva exactamente los colores y efectos originales del motor.
// Nota: no confundir con la "piel" de la muda (mecánica), que vive en entities.ts.

import type { Skin } from "../types";

export type SnakePalette = {
  background: string;
  hud: string; // borde y textos
  hudDim: string;
  body: string;
  head: string;
  core: string;
  remains: string;
  overlay: string; // velo del fin de partida
  glow: number; // multiplicador de shadowBlur (0 = sin brillo)
  outline: boolean; // cuerpo y núcleo con relleno tenue y trazo fino
  blocky: boolean; // núcleo cuadrado en vez de rombo
  scanlines: boolean; // líneas de monitor antiguo
};

export const SNAKE_SKINS: Record<Skin, SnakePalette> = {
  clasico: {
    background: "#000",
    hud: "#00f5ff",
    hudDim: "rgba(0,245,255,0.65)",
    body: "#00ff88",
    head: "#ffffff",
    core: "#ff006e",
    remains: "#f5ff00",
    overlay: "rgba(0,0,0,0.72)",
    glow: 1,
    outline: false,
    blocky: false,
    scanlines: false,
  },
  // Fondo casi negro violáceo, colores saturados, brillo fuerte y trazos finos
  neon: {
    background: "#05020f",
    hud: "#00f0ff",
    hudDim: "rgba(0,240,255,0.7)",
    body: "#39ff14",
    head: "#ffffff",
    core: "#ff2bd6",
    remains: "#fff200",
    overlay: "rgba(5,2,15,0.78)",
    glow: 1.8,
    outline: true,
    blocky: false,
    scanlines: false,
  },
  // Fósforo verde: 5 colores (#0a1f0a, #1f4d1a, #4f8a2b, #8bd450, #e8ff9a), sin brillo
  retro: {
    background: "#0a1f0a",
    hud: "#8bd450",
    hudDim: "#4f8a2b",
    body: "#8bd450",
    head: "#e8ff9a",
    core: "#e8ff9a",
    remains: "#4f8a2b",
    overlay: "rgba(10,31,10,0.8)",
    glow: 0,
    outline: false,
    blocky: true,
    scanlines: true,
  },
};
