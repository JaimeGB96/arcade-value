"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/components/SessionProvider";
import { EmptyScores } from "@/components/EmptyScores";
import type { Game, ScoreRow } from "@/lib/data";

const fmt = (n: number) => n.toLocaleString("es-ES");

export function HallOfFame({
  games,
  leaderboards,
}: {
  games: Game[];
  leaderboards: Record<string, ScoreRow[]>;
}) {
  const { user } = useSession();
  const [tab, setTab] = useState(games[0]?.id ?? "");

  const game = games.find((g) => g.id === tab) ?? games[0];
  const rows = leaderboards[tab] ?? [];
  const [first, second, third] = rows;
  // Marca simulada del usuario a partir de las filas reales, con respaldo
  // si hay menos de 6.
  const yourRank = 8 + (tab.length % 4);
  const yourScore = rows[5] ? rows[5].score - 2400 || 9999 : 9999;

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`chip${tab === g.id ? " active" : ""}`}
            aria-pressed={tab === g.id}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      {rows.length === 0 && <EmptyScores />}

      {first && (
        <div className="podium">
          {second && (
            <div className="podium-slot silver">
              <div className="rank-num">02</div>
              <div className="name">{second.name}</div>
              <div className="score">{fmt(second.score)}</div>
              <div className="date">{second.date}</div>
            </div>
          )}
          <div className="podium-slot gold">
            <div className="pixel text-[9px] tracking-[0.18em] text-gold">
              CAMPEÓN
            </div>
            <div className="rank-num mt-1 text-[36px]">01</div>
            <div className="name">{first.name}</div>
            <div className="score text-[20px]">{fmt(first.score)}</div>
            <div className="date">{first.date}</div>
          </div>
          {third && (
            <div className="podium-slot bronze">
              <div className="rank-num">03</div>
              <div className="name">{third.name}</div>
              <div className="score">{fmt(third.score)}</div>
              <div className="date">{third.date}</div>
            </div>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="hall-table">
          <div className="th">
            <div>RANGO</div>
            <div>JUGADOR</div>
            <div>PUNTUACIÓN</div>
            <div>FECHA</div>
          </div>
          {rows.map((row, i) => (
            <div
              key={row.rank}
              className={`tr${i < 3 ? ` top${i + 1}` : ""}`}
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="rk">#{String(row.rank).padStart(2, "0")}</div>
              <div className="pl">{row.name}</div>
              <div className="sc">{fmt(row.score)}</div>
              <div className="dt">{row.date}</div>
            </div>
          ))}
          {user && game && (
            <>
              <div className="tr you-label">
                ▸ TU MEJOR MARCA EN {game.title}
              </div>
              <div
                className="tr you"
                style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
              >
                <div className="rk text-yellow">
                  #{String(yourRank).padStart(2, "0")}
                </div>
                <div className="pl text-yellow">{user.name}</div>
                <div className="sc text-yellow [text-shadow:0_0_6px_rgba(245,255,0,0.5)]">
                  {fmt(yourScore)}
                </div>
                <div className="dt">11/05/2026</div>
              </div>
            </>
          )}
        </div>
      )}

      <div className="mt-8 text-center">
        <Link href="/biblioteca" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
