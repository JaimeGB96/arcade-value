import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyScores } from "@/components/EmptyScores";
import { getGame, getGames } from "@/lib/db/games";
import { getLeaderboard } from "@/lib/db/scores";

export async function generateStaticParams() {
  return (await getGames()).map(({ id }) => ({ id }));
}

// La página espera a params sin Suspense: así notFound() responde con la 404 sin
// el error de React que provoca lanzarlo dentro de un boundary.
export const instant = false;

export default async function GameDetailPage({
  params,
}: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  const scores = await getLeaderboard(id, 10);

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={`cover-bg ${game.cover}`} aria-hidden="true" />
        </div>
        <div className="detail-info mt-5">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>
              {game.id === "asteroides" ? "TECLADO" : "TECLADO / TÁCTIL"}
            </span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{game.plays.toLocaleString("es-ES")}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div className="v text-magenta [text-shadow:0_0_6px_rgba(255,0,110,0.5)]">
                {game.best.toLocaleString("es-ES")}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div className="v text-yellow [text-shadow:0_0_6px_rgba(245,255,0,0.5)]">
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/juegos/${game.id}/jugar`} className="btn xl pulse">
              ▶ JUGAR AHORA
            </Link>
            <Link href="/biblioteca" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          {scores.length === 0 && <EmptyScores className="p-6" />}
          {scores.map((row, i) => (
            <div
              key={row.rank}
              className={`lb-row${i < 3 ? ` top${i + 1}` : ""}`}
            >
              <div className="rk">#{String(row.rank).padStart(2, "0")}</div>
              <div className="pl">
                {row.name}
                <div className="text-[10px] tracking-[0.1em] text-ink-faint">
                  {row.date}
                </div>
              </div>
              <div className="sc">{row.score.toLocaleString("es-ES")}</div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
