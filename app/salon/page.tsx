import { HallOfFame } from "@/components/HallOfFame";
import { getGames } from "@/lib/db/games";
import { getLeaderboards } from "@/lib/db/scores";

export default async function HallPage() {
  const [games, leaderboards] = await Promise.all([
    getGames(),
    getLeaderboards(12),
  ]);

  return <HallOfFame games={games} leaderboards={leaderboards} />;
}
