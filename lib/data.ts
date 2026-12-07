// Tipos del catálogo y de las puntuaciones. Los datos viven en Supabase (lib/db).

export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: "cyan" | "magenta" | "yellow" | "green";
  playable: boolean;
  best: number; // de game_stats; 0 si el juego no tiene puntuaciones
  plays: number; // de game_stats
};

export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string;
};

export const CATS: ("TODOS" | Category)[] = [
  "TODOS",
  "ARCADE",
  "PUZZLE",
  "SHOOTER",
  "VERSUS",
];
