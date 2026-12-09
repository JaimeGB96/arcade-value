// Paletas de Reactor por skin. Solo afectan a lo que se dibuja.
// `clasico` conserva exactamente los colores y efectos originales del motor.

import type { Skin } from "../types";

export type ReactorPalette = {
  background: string;
  hud: string; // paleta, órbita y textos
  hudDim: string; // etiquetas del HUD
  orbit: string;
  core: string; // núcleo y cápsulas
  ball: string;
  plates: { normal: string; armored: string; explosive: string };
  armoredEdge: string; // segunda chapa de las blindadas
  crack: string;
  mark: string; // marca central de la paleta y punto de las explosivas
  capsuleText: string;
  lifeOff: string;
  effectBar: string; // fondo de la barra de efectos
  overlay: string; // velo del fin de partida
  glow: number; // multiplicador de shadowBlur (0 = sin brillo)
  fillAlpha: number; // opacidad del relleno de las placas
  outline: boolean; // placas con trazo fino de su color
  blocky: boolean; // puntos cuadrados en vez de redondos
  scanlines: boolean; // líneas de monitor antiguo
};

export const REACTOR_SKINS: Record<Skin, ReactorPalette> = {
  clasico: {
    background: "#000",
    hud: "#00f5ff",
    hudDim: "rgba(0,245,255,0.65)",
    orbit: "rgba(0,245,255,0.18)",
    core: "#00ff88",
    ball: "#ffffff",
    plates: { normal: "#ff006e", armored: "#8a8aa0", explosive: "#f5ff00" },
    armoredEdge: "rgba(0,0,0,0.6)",
    crack: "#fff",
    mark: "#000",
    capsuleText: "#000",
    lifeOff: "rgba(255,255,255,0.12)",
    effectBar: "rgba(0,255,136,0.2)",
    overlay: "rgba(0,0,0,0.72)",
    glow: 1,
    fillAlpha: 1,
    outline: false,
    blocky: false,
    scanlines: false,
  },
  // Fondo casi negro violáceo, colores saturados, brillo fuerte y placas de trazo fino
  neon: {
    background: "#05020f",
    hud: "#00f0ff",
    hudDim: "rgba(0,240,255,0.7)",
    orbit: "rgba(0,240,255,0.25)",
    core: "#39ff14",
    ball: "#ffffff",
    plates: { normal: "#ff2bd6", armored: "#a98bff", explosive: "#fff200" },
    armoredEdge: "rgba(255,255,255,0.55)",
    crack: "#ffffff",
    mark: "#05020f",
    capsuleText: "#05020f",
    lifeOff: "rgba(255,255,255,0.15)",
    effectBar: "rgba(57,255,20,0.2)",
    overlay: "rgba(5,2,15,0.78)",
    glow: 1.8,
    fillAlpha: 0.22,
    outline: true,
    blocky: false,
    scanlines: false,
  },
  // Fósforo verde: 5 colores (#0a1f0a, #1f4d1a, #4f8a2b, #8bd450, #e8ff9a), sin brillo
  retro: {
    background: "#0a1f0a",
    hud: "#8bd450",
    hudDim: "#4f8a2b",
    orbit: "#1f4d1a",
    core: "#e8ff9a",
    ball: "#e8ff9a",
    plates: { normal: "#8bd450", armored: "#4f8a2b", explosive: "#e8ff9a" },
    armoredEdge: "#0a1f0a",
    crack: "#e8ff9a",
    mark: "#0a1f0a",
    capsuleText: "#0a1f0a",
    lifeOff: "#1f4d1a",
    effectBar: "#1f4d1a",
    overlay: "rgba(10,31,10,0.8)",
    glow: 0,
    fillAlpha: 1,
    outline: false,
    blocky: true,
    scanlines: true,
  },
};
