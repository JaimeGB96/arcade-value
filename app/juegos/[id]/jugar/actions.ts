"use server";

import { updateTag } from "next/cache";

import { createClient } from "@/lib/supabase/server";

const MAX_SCORE = 10_000_000;

type SaveScoreResult = { ok: true } | { ok: false; error: string };

// Las Server Actions se pueden invocar con un POST directo: se valida todo aquí
// y, además, submit_score vuelve a validar en la base de datos.
export async function saveScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SaveScoreResult> {
  const gameId = typeof input?.gameId === "string" ? input.gameId : "";
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const score = input?.score;

  // Array.from cuenta caracteres como char_length de Postgres, no unidades UTF-16.
  const nameLength = Array.from(name).length;
  if (nameLength < 1 || nameLength > 10) {
    return { ok: false, error: "El alias debe tener entre 1 y 10 caracteres." };
  }
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) {
    return { ok: false, error: "La puntuación no es válida." };
  }
  if (!gameId) {
    return { ok: false, error: "El juego no existe." };
  }

  const supabase = await createClient();

  const { data: game, error: gameError } = await supabase
    .from("games")
    .select("id")
    .eq("id", gameId)
    .maybeSingle();
  if (gameError) {
    return { ok: false, error: "No se pudo guardar la puntuación." };
  }
  if (!game) {
    return { ok: false, error: "El juego no existe." };
  }

  const { error } = await supabase.rpc("submit_score", {
    p_game_id: gameId,
    p_player_name: name,
    p_score: score,
  });
  if (error) {
    return { ok: false, error: "No se pudo guardar la puntuación." };
  }

  // Lectura propia: la siguiente petición ya ve la marca nueva.
  updateTag("scores");
  return { ok: true };
}
