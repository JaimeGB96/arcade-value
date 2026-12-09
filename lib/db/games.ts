// Lectura del catálogo de juegos desde Supabase, con caché.
// Solo se exponen los juegos implementados por completo (`playable = true`);
// los simulados siguen en la base de datos pero no se muestran en la app.

import { cacheLife, cacheTag } from "next/cache";

import type { Category, Game } from "@/lib/data";
import { createPublicClient } from "@/lib/supabase/public";

const GAME_COLUMNS =
  "id, title, short_desc, long_desc, cat, cover, color, playable, position";

type GameRow = {
  id: string;
  title: string;
  short_desc: string;
  long_desc: string;
  cat: string;
  cover: string;
  color: string;
  playable: boolean;
};

type Stats = { best: number; plays: number };

// `cat` y `color` están acotados por un check en la base de datos.
function toGame(row: GameRow, stats: Stats | undefined): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short_desc,
    long: row.long_desc,
    cat: row.cat as Category,
    cover: row.cover,
    color: row.color as Game["color"],
    playable: row.playable,
    best: stats?.best ?? 0,
    plays: stats?.plays ?? 0,
  };
}

export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("games", "scores");

  const supabase = createPublicClient();
  const [games, stats] = await Promise.all([
    supabase
      .from("games")
      .select(GAME_COLUMNS)
      .eq("playable", true)
      .order("position"),
    supabase.from("game_stats").select("game_id, best, plays"),
  ]);
  if (games.error) throw new Error(`getGames: ${games.error.message}`);
  if (stats.error) throw new Error(`getGames: ${stats.error.message}`);

  const byGame = new Map<string, Stats>();
  for (const s of stats.data) {
    if (s.game_id) {
      byGame.set(s.game_id, { best: s.best ?? 0, plays: s.plays ?? 0 });
    }
  }

  return games.data.map((row) => toGame(row, byGame.get(row.id)));
}

export async function getGame(id: string): Promise<Game | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("games", "scores");

  const supabase = createPublicClient();
  const [game, stats] = await Promise.all([
    supabase
      .from("games")
      .select(GAME_COLUMNS)
      .eq("id", id)
      .eq("playable", true)
      .maybeSingle(),
    supabase
      .from("game_stats")
      .select("best, plays")
      .eq("game_id", id)
      .maybeSingle(),
  ]);
  if (game.error) throw new Error(`getGame: ${game.error.message}`);
  if (stats.error) throw new Error(`getGame: ${stats.error.message}`);
  if (!game.data) return null;

  return toGame(game.data, {
    best: stats.data?.best ?? 0,
    plays: stats.data?.plays ?? 0,
  });
}
