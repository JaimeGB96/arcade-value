// Estado vacío compartido por el Salón de la Fama y el detalle del juego.
// Reutiliza el patrón visual de "NO HAY RESULTADOS" de la Biblioteca.
export function EmptyScores({ className = "" }: { className?: string }) {
  return (
    <div className={`p-10 text-center text-ink-faint ${className}`}>
      <div className="pixel mb-3 text-[14px] text-magenta">
        AÚN NO HAY PUNTUACIONES
      </div>
      <div>Juega una partida y sé el primero en el ranking.</div>
    </div>
  );
}
