import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/GamePlayer";
import { getGame, getGames } from "@/lib/db/games";

export async function generateStaticParams() {
  return (await getGames()).map(({ id }) => ({ id }));
}

// Igual que en el detalle: sin Suspense, para que notFound() muestre la 404 limpia.
export const instant = false;

export default async function PlayPage({
  params,
}: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
