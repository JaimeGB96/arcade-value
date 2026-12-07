import Link from "next/link";
import { FeatureIcon } from "@/components/home/FeatureIcon";
import { FloatingSilhouettes } from "@/components/home/FloatingSilhouettes";
import { MiniCard } from "@/components/home/MiniCard";
import { Reveal } from "@/components/home/Reveal";
import { getGames } from "@/lib/db/games";
import { getRecentScores, getTopPlayers } from "@/lib/db/scores";
import { FAQS, FEATURES, PLAN_PERKS, STATS } from "@/lib/home";

export default async function Home() {
  const [games, recentScores, topPlayers] = await Promise.all([
    getGames(),
    getRecentScores(7),
    getTopPlayers(5),
  ]);

  return (
    <div className="home fade-in">
      <section className="home-hero">
        <FloatingSilhouettes />
        <div className="home-hero-inner">
          <div className="hero-eyebrow pixel neon-yellow">
            ▸ INSERTA UNA MONEDA<span className="blink">_</span>
          </div>
          <h1 className="home-title">
            <span className="line-1">EL ARCADE</span>
            <span className="line-2">CLÁSICO ESTÁ</span>
            <span className="line-3">DE VUELTA</span>
          </h1>
          <p className="home-sub">
            Juega los mejores clásicos directamente en tu navegador.
            <br />
            Sin descargas. Sin costo. Solo diversión.
          </p>
          <div className="home-ctas">
            <Link href="/biblioteca" className="btn xl pulse">
              ▶ EXPLORAR JUEGOS
            </Link>
            <Link href="/acceso" className="btn xl magenta">
              ✦ CREAR CUENTA
            </Link>
          </div>
          <div className="hero-scroll" aria-hidden="true">
            <span>DESLIZA</span>
            <span className="arrow">▼</span>
          </div>
        </div>
      </section>

      <Reveal>
        <section className="home-section">
          <div className="section-head">
            <div className="kicker pixel neon-magenta">{"// 01"}</div>
            <h2 className="section-title">¿POR QUÉ ARCADE VAULT?</h2>
            <div className="section-rule" />
          </div>
          <div className="feature-grid">
            {FEATURES.map((f, i) => (
              <div
                key={f.title}
                className={`feature-card ${f.color}`}
                style={{ transitionDelay: `${i * 80}ms` }}
              >
                <FeatureIcon kind={f.icon} />
                <div className="ft-title pixel">{f.title}</div>
                <div className="ft-desc">{f.desc}</div>
              </div>
            ))}
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="home-section">
          <div className="section-head">
            <div className="kicker pixel neon-cyan">{"// 02"}</div>
            <h2 className="section-title">JUEGOS DISPONIBLES AHORA</h2>
            <div className="section-rule" />
          </div>
          <div className="mini-rail">
            {games.slice(0, 6).map((g) => (
              <MiniCard key={g.id} game={g} />
            ))}
          </div>
          <div className="mt-6 text-center">
            <Link href="/biblioteca" className="btn lg">
              VER TODOS LOS JUEGOS →
            </Link>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="home-stats">
          <div className="stats-inner">
            {STATS.map((s, i) => (
              <div
                key={s.unit}
                className="stat-block"
                style={{ transitionDelay: `${i * 90}ms` }}
              >
                <div className="stat-n neon-yellow">{s.value}</div>
                <div className="stat-u pixel">{s.unit}</div>
                <div className="stat-s">{s.sub}</div>
              </div>
            ))}
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="home-section">
          <div className="section-head">
            <div className="kicker pixel neon-yellow">{"// 03"}</div>
            <h2 className="section-title">ACTIVIDAD EN VIVO</h2>
            <div className="section-rule" />
          </div>
          <div className="activity-grid">
            <div className="activity-card">
              <div className="ac-head">
                <div className="ac-title pixel">▸ ÚLTIMAS PUNTUACIONES</div>
              </div>
              <div className="ticker">
                {recentScores.map((r, i) => (
                  <div
                    key={`${r.player}-${i}`}
                    className="tick-row"
                    style={{ animationDelay: `${i * 60}ms` }}
                  >
                    <span className={`tk-p neon-${r.color}`}>{r.player}</span>
                    <span className="tk-mid">▸ {r.game}</span>
                    <span className="tk-s">+{r.score.toLocaleString("es-ES")}</span>
                    <span className="tk-t">{r.ago}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="activity-card">
              <div className="ac-head">
                <div className="ac-title pixel neon-magenta">
                  ▸ TOP JUGADORES · HOY
                </div>
                <Link href="/salon" className="lb-link">
                  VER SALÓN →
                </Link>
              </div>
              <div className="top-list">
                {topPlayers.map((p, i) => (
                  <div
                    key={p.player}
                    className={i < 3 ? `top-row top${i + 1}` : "top-row"}
                  >
                    <span className="tp-rk">
                      #{String(p.rank).padStart(2, "0")}
                    </span>
                    <span className="tp-bar">
                      <span
                        className="tp-fill"
                        style={{ width: `${100 - i * 16}%` }}
                      />
                    </span>
                    <span className="tp-p">{p.player}</span>
                    <span className="tp-s">
                      {p.score.toLocaleString("es-ES")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="home-section">
          <div className="section-head">
            <div className="kicker pixel neon-green">{"// 04"}</div>
            <h2 className="section-title">PRECIOS</h2>
            <div className="section-rule" />
          </div>
          <div className="pricing-grid">
            <div className="price-card">
              <div className="pc-label pixel">PLAN ÚNICO</div>
              <div className="pc-name pixel">JUGADOR VAULT</div>
              <div className="pc-amount">
                <span className="pc-amount-n">$0</span>
                <span className="pc-amount-u">/ SIEMPRE</span>
              </div>
              <div className="pc-tag">SIN TRUCOS · SIN LETRA PEQUEÑA</div>
              <ul className="pc-list">
                {PLAN_PERKS.map((perk) => (
                  <li key={perk}>✔ {perk}</li>
                ))}
              </ul>
              <Link href="/acceso" className="btn xl pulse w-full">
                EMPEZAR GRATIS →
              </Link>
              <div className="pc-foot">No pedimos tarjeta. Nunca lo haremos.</div>
              <div className="pc-stamp pixel">
                FREE
                <br />
                PLAY
              </div>
            </div>

            <div className="pricing-faq">
              {FAQS.map((faq) => (
                <div key={faq.question} className="faq-item">
                  <div className="faq-q pixel">{faq.question}</div>
                  <div className="faq-a">{faq.answer}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="home-final">
          <h2 className="final-title pixel">¿LISTO PARA JUGAR?</h2>
          <Link href="/biblioteca" className="btn xl pulse final-cta">
            INSERTAR MONEDA →
          </Link>
          <div className="final-tag">
            Gratis. Sin registro obligatorio. Empieza en segundos.
          </div>
        </section>
      </Reveal>
    </div>
  );
}
