"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { useSession } from "@/components/SessionProvider";

type Section = "inicio" | "biblioteca" | "salon" | "acerca" | "acceso";

function sectionOf(pathname: string): Section | null {
  if (pathname === "/") return "inicio";
  if (pathname === "/biblioteca" || pathname.startsWith("/juegos/")) {
    return "biblioteca";
  }
  if (pathname === "/salon") return "salon";
  if (pathname === "/acerca") return "acerca";
  if (pathname === "/acceso") return "acceso";
  return null;
}

export function Nav() {
  // usePathname se suspende al prerenderizar rutas con params desconocidos:
  // mientras tanto se muestra la barra sin enlace activo.
  return (
    <Suspense fallback={<NavBar active={null} />}>
      <NavWithPathname />
    </Suspense>
  );
}

function NavWithPathname() {
  return <NavBar active={sectionOf(usePathname())} />;
}

function NavBar({ active }: { active: Section | null }) {
  const { user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const linkProps = (section: Section) => ({
    className: active === section ? "active" : undefined,
    "aria-current": active === section ? ("page" as const) : undefined,
    onClick: close,
  });

  return (
    <>
      <nav className="av-nav">
        <Link href="/" className="logo" onClick={close}>
          <div className="logo-mark" aria-hidden="true" />
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>
        <div className="links">
          <Link href="/" {...linkProps("inicio")}>
            Inicio
          </Link>
          <Link href="/biblioteca" {...linkProps("biblioteca")}>
            Biblioteca
          </Link>
          <Link href="/salon" {...linkProps("salon")}>
            Salón de la Fama
          </Link>
          <Link href="/acerca" {...linkProps("acerca")}>
            Acerca de
          </Link>
        </div>
        <div className="spacer" />
        <div className="coin-counter">
          <span className="coin" aria-hidden="true" />
          <span>CRÉDITOS · 03</span>
        </div>
        {user ? (
          <button type="button" className="btn ghost auth-btn" onClick={signOut}>
            {user.name} ▾
          </button>
        ) : (
          <Link href="/acceso" className="btn auth-btn" onClick={close}>
            Iniciar Sesión
          </Link>
        )}
        <button
          type="button"
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label="Menú"
          aria-expanded={open}
        >
          ≡
        </button>
      </nav>

      <div
        className={`av-mobile-backdrop${open ? " open" : ""}`}
        onClick={close}
        aria-hidden="true"
      />
      {/* inert: el panel cerrado queda fuera de pantalla y no debe recibir foco */}
      <aside className={`av-mobile-panel${open ? " open" : ""}`} inert={!open}>
        <div className="pixel neon-cyan mb-4 text-[11px]">MENÚ</div>
        <Link href="/" {...linkProps("inicio")}>
          Inicio
        </Link>
        <Link href="/biblioteca" {...linkProps("biblioteca")}>
          Biblioteca
        </Link>
        <Link href="/salon" {...linkProps("salon")}>
          Salón de la Fama
        </Link>
        <Link href="/acerca" {...linkProps("acerca")}>
          Acerca de
        </Link>
        <Link href="/acceso" {...linkProps("acceso")}>
          {user ? "Cuenta" : "Iniciar Sesión"}
        </Link>
        <div className="flex-1" />
        <div className="pixel text-[9px] tracking-[0.16em] text-ink-faint">
          CRÉDITOS · 03
        </div>
      </aside>
    </>
  );
}
