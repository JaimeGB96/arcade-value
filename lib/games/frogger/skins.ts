// Paletas de Frogger por skin. Solo afectan a lo que se dibuja.
// `clasico` conserva exactamente los colores originales del motor.

import type { Skin } from "../types";

export type FroggerPalette = {
  road: string;
  roadLine: string;
  river: string;
  safe: string;
  goalRow: string;
  goal: string;
  goalBorder: string;
  frog: string;
  frogDark: string; // patas
  frogEdge: string | null; // borde de la rana para separarla de los apoyos
  eye: string;
  pupil: string;
  cars: [string, string, string];
  truck: string;
  cab: string;
  glass: string; // parabrisas
  wheel: string;
  wheelHub: string;
  log: string;
  logLine: string;
  logEnd: string;
  turtle: string;
  shell: string;
  sunk: string; // tortuga sumergida
  hud: string;
  hudDim: string;
  timeOk: string;
  timeLow: string;
  timeOut: string;
  overlay: string; // velo del fin de partida
  glow: number; // radio de shadowBlur (0 = sin brillo)
  outline: boolean; // vehículos y apoyos con relleno tenue y trazo fino
  blocky: boolean; // formas de bloque en vez de curvas
  scanlines: boolean; // líneas de monitor antiguo
};

// Retro: 8 colores planos de ordenador de 8 bits
const INK = "#0d0d14";
const NAVY = "#12205c";
const MOSS = "#1c5c2e";
const TEAL = "#1fa38a";
const LIME = "#7be33b";
const AMBER = "#b0701f";
const RED = "#e0482f";
const CREAM = "#f2e9c0";

export const FROGGER_SKINS: Record<Skin, FroggerPalette> = {
  clasico: {
    road: "#000",
    roadLine: "rgba(255,255,255,0.18)",
    river: "#04174a",
    safe: "#0b3d1e",
    goalRow: "#1f7a3a",
    goal: "#062912",
    goalBorder: "#ffd447",
    frog: "#39ff6a",
    frogDark: "#15993c",
    frogEdge: null,
    eye: "#fff",
    pupil: "#000",
    cars: ["#ff3b3b", "#f5ff00", "#2e8bff"],
    truck: "#8d96a8",
    cab: "#d7dce6",
    glass: "#222",
    wheel: "#222",
    wheelHub: "#999",
    log: "#7a4a22",
    logLine: "#4e2d12",
    logEnd: "#b98752",
    turtle: "#1fae6b",
    shell: "#0f6b40",
    sunk: "rgba(120,220,180,0.35)",
    hud: "#fff",
    hudDim: "rgba(255,255,255,0.65)",
    timeOk: "#00ff88",
    timeLow: "#f5ff00",
    timeOut: "#ff3b3b",
    overlay: "rgba(0,0,0,0.72)",
    glow: 0,
    outline: false,
    blocky: false,
    scanlines: false,
  },
  // Fondo casi negro, colores saturados, brillo y trazos finos. Apoyos en
  // naranja y cian, vehículos en rojo, amarillo, magenta y violeta; la rana
  // es lo único verde lima y va rellena.
  neon: {
    road: "#05020f",
    roadLine: "rgba(0,240,255,0.35)",
    river: "#020a33",
    safe: "#1a0636",
    goalRow: "#2a0a4d",
    goal: "#05020f",
    goalBorder: "#fff200",
    frog: "#39ff14",
    frogDark: "#2bd60f",
    frogEdge: null,
    eye: "#ffffff",
    pupil: "#05020f",
    cars: ["#ff2b4e", "#fff200", "#ff2bd6"],
    truck: "#b45cff",
    cab: "#e6ccff",
    glass: "#00f0ff",
    wheel: "#12304a",
    wheelHub: "#00f0ff",
    log: "#ff8a1f",
    logLine: "#ffc27a",
    logEnd: "#ffd9a8",
    turtle: "#00c8ff",
    shell: "#9feaff",
    sunk: "rgba(0,200,255,0.4)",
    hud: "#ffffff",
    hudDim: "rgba(0,240,255,0.8)",
    timeOk: "#00ffc8",
    timeLow: "#fff200",
    timeOut: "#ff2b4e",
    overlay: "rgba(5,2,15,0.78)",
    glow: 10,
    outline: true,
    blocky: false,
    scanlines: false,
  },
  retro: {
    road: INK,
    roadLine: CREAM,
    river: NAVY,
    safe: MOSS,
    goalRow: MOSS,
    goal: INK,
    goalBorder: CREAM,
    frog: LIME,
    frogDark: LIME,
    frogEdge: INK,
    eye: CREAM,
    pupil: INK,
    cars: [RED, CREAM, AMBER],
    truck: TEAL,
    cab: CREAM,
    glass: INK,
    wheel: CREAM,
    wheelHub: INK,
    log: AMBER,
    logLine: INK,
    logEnd: CREAM,
    turtle: TEAL,
    shell: MOSS,
    sunk: TEAL,
    hud: CREAM,
    hudDim: TEAL,
    timeOk: LIME,
    timeLow: CREAM,
    timeOut: RED,
    overlay: "rgba(13,13,20,0.82)",
    glow: 0,
    outline: false,
    blocky: true,
    scanlines: true,
  },
};
