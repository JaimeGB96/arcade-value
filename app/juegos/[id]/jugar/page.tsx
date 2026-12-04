import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/GamePlayer";
import { GAMES } from "@/lib/data";

export function generateStaticParams() {
  return GAMES.map(({ id }) => ({ id }));
}

// Igual que en el detalle: sin Suspense, para que notFound() muestre la 404 limpia.
export const instant = false;

export default async function PlayPage({
  params,
}: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
