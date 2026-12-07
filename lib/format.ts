// Formatos compartidos entre servidor y cliente. Todo en UTC para que ambos
// produzcan el mismo texto y no haya errores de hidratación.

/** "dd/mm/aaaa" en UTC a partir de una fecha ISO. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getUTCFullYear()}`;
}

/** "hace N min/h/d" respecto a `now` (por defecto, el momento actual). */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const minutes = Math.max(
    0,
    Math.floor((now - new Date(iso).getTime()) / 60_000),
  );

  if (minutes < 1) return "hace 1 min";
  if (minutes < 60) return `hace ${minutes} min`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;

  return `hace ${Math.floor(hours / 24)} d`;
}
