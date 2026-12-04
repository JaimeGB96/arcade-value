import Link from "next/link";

export default function NotFound() {
  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">404</h1>
        <div className="sub">
          PANTALLA NO ENCONTRADA <span className="blink">_</span>
        </div>
        <p className="mt-6 mb-8 text-ink-dim">
          Esta partida no existe en el vault. Elige otro juego en la biblioteca.
        </p>
        <Link href="/biblioteca" className="btn lg pulse">
          VOLVER AL VAULT
        </Link>
      </section>
    </div>
  );
}
