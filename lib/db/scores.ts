// Lectura de puntuaciones desde Supabase, con caché. La escritura vive en la
// Server Action saveScore (app/juegos/[id]/jugar/actions.ts).

import { cacheLife, cacheTag } from "next/cache";

import type { ScoreRow } from "@/lib/data";
import { formatDate, timeAgo } from "@/lib/format";
import type { RecentScore, TopPlayer } from "@/lib/home";
import { createPublicClient } from "@/lib/supabase/public";

type LeaderboardRow = {
  rank: number | null;
  player_name: string | null;
  score: number | null;
  created_at: string | null;
};

function toScoreRow(row: LeaderboardRow): ScoreRow {
  return {
    rank: row.rank ?? 0,
    name: row.player_name ?? "",
    score: row.score ?? 0,
    date: row.created_at ? formatDate(row.created_at) : "",
  };
}

export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("scores");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select("rank, player_name, score, created_at")
    .eq("game_id", gameId)
    .lte("rank", limit)
    .order("rank");
  if (error) throw new Error(`getLeaderboard: ${error.message}`);

  return data.map(toScoreRow);
}

export async function getLeaderboards(
  limit: number,
): Promise<Record<string, ScoreRow[]>> {
  "use cache";
  cacheLife("minutes");
  cacheTag("scores");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select("game_id, rank, player_name, score, created_at")
    .lte("rank", limit)
    .order("game_id")
    .order("rank");
  if (error) throw new Error(`getLeaderboards: ${error.message}`);

  const byGame: Record<string, ScoreRow[]> = {};
  for (const row of data) {
    if (!row.game_id) continue;
    (byGame[row.game_id] ??= []).push(toScoreRow(row));
  }
  return byGame;
}

export async function getRecentScores(limit: number): Promise<RecentScore[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("scores");

  const { data, error } = await createPublicClient()
    .from("scores")
    .select("player_name, score, created_at, games(title, color)")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`getRecentScores: ${error.message}`);

  return data.map((row) => ({
    player: row.player_name,
    game: row.games?.title ?? "",
    score: row.score,
    ago: timeAgo(row.created_at),
    color: (row.games?.color ?? "cyan") as RecentScore["color"],
  }));
}

export async function getTopPlayers(limit: number): Promise<TopPlayer[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("scores");

  // Las 50 mayores puntuaciones; de cada alias se queda la mejor.
  const { data, error } = await createPublicClient()
    .from("scores")
    .select("player_name, score")
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(50);
  if (error) throw new Error(`getTopPlayers: ${error.message}`);

  const seen = new Set<string>();
  const top: TopPlayer[] = [];
  for (const row of data) {
    if (seen.has(row.player_name)) continue;
    seen.add(row.player_name);
    top.push({ rank: top.length + 1, player: row.player_name, score: row.score });
    if (top.length === limit) break;
  }
  return top;
}
