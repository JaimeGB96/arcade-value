# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault: a platform to play games online and compete for the highest score. UI texts, code comments and specs are written in Spanish.

What works today:

| Route                | Content                                                                   |
| -------------------- | ------------------------------------------------------------------------- |
| `/`                  | Landing page, with recent scores and top players from Supabase            |
| `/biblioteca`        | Game library with category filter                                         |
| `/juegos/[id]`       | Game detail with its top 10                                               |
| `/juegos/[id]/jugar` | Player: real canvas game or simulated match                               |
| `/salon`             | Hall of Fame, leaderboard per game                                        |
| `/acceso`            | Sign in / sign up screen. **Fake**: in-memory session (`SessionProvider`) |
| `/acerca`            | About page with a contact form that sends real email through Resend       |

The `games` table has 11 rows, but the app only shows the four real ones (`playable = true`): `asteroides`, `cortocircuito`, `reactor`, `snake`. `lib/db/games.ts` filters on `playable`, so the other seven (simulated: the score goes up by itself and nothing is saved) stay in the database but are hidden from every screen, and their `/juegos/[id]` routes return 404.

Para la lista de juegos, revisa también `references/templates/juegos-implementados.md` (copia de la tabla `games` de Supabase).

Not built yet: real authentication (no Supabase Auth, no `proxy.ts`; the Google/GitHub buttons are decorative), touch/gamepad controls, tests.

## Spec-driven development

Every feature starts as a spec in `specs/NN-slug.md` (01–09 so far); read the relevant ones before changing a feature. Skills `/spec` and `/spec-impl` come from `Klerith/fernando-skills` (`npx skills@latest add Klerith/fernando-skills`). No code is written until the spec is approved (`Estado: Aprobado`), and each spec is implemented on its own `spec-NN-slug` branch (`specs/.spec-config.yml`), merged by pull request.

New games use the project skill `/nuevo-juego` (`.claude/skills/nuevo-juego/`), which holds the engine contract, integration steps, migration template and acceptance checklist.

To implement an approved game spec use `/spec-impl-game <NN-slug>` (`.claude/skills/spec-impl-game/`): same flow as `/spec-impl`, then it runs the `skin-designer` agent and after it `mobile-porter` on that game.

## Agents

`game-planner` (`.claude/agents/game-planner.md`) decides which game fits the platform next. It records every suggestion in `references/sugerencias-por-hacer.md` and keeps its memory in `.claude/agent-memory/game-planner/`. It writes no specs or code: take the chosen idea to `/nuevo-juego`.

`game-jam` (`.claude/agents/game-jam.md`) takes a theme, designs one game and writes at least two alternative specs (`Estado: Borrador`) in `specs/game-jam/<game-id>/`. Copy the chosen one to `specs/NN-juego-<id>.md` and approve it before implementing.

`mobile-porter` (`.claude/agents/mobile-porter.md`) checks that the playable games look and play well on a phone (layout and touch controls from spec 10) and fixes what fails directly, without a spec. It records each review in `references/juegos-moviles.md`.

## Skills

Utiliza /frontend-design siempre para los diseños de UI (plugin oficial `frontend-design@claude-plugins-official`, habilitado en `.claude/settings.json`).

## Commands

```bash
npm run dev     # next dev
npm run build   # next build (needs the Supabase project active)
npm run start   # next start
npm run lint    # eslint (flat config, eslint.config.mjs)
```

No test runner is configured. Verify changes with `lint`, `build` and Playwright in the browser; screenshots always go in `.playwright-screenshots/`.

A `PostToolUse` hook (`.claude/hooks/prettier-format.mjs`) runs Prettier on every file written or edited.

## Environment

Copy `.env.example` to `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (required, also at build time). Never use the secret or `service_role` key.
- `RESEND_API_KEY`, `CONTACT_TO_EMAIL` (required for the contact form), `CONTACT_FROM_EMAIL` (optional).

## Next.js version caveat

Next 16.4.2 / React 19.3 — APIs differ from older versions (AGENTS.md insists on this). Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code, and heed deprecation notices.

`next.config.ts` enables `cacheComponents`, `partialPrefetching` and `experimental.agentFeedback`, so data-fetching/caching/dynamic-rendering rules follow the Cache Components model. Tailwind v4 is wired through a custom Turbopack rule (`@tailwindcss/turbopack` loader for `*.css`) instead of PostCSS.

With `cacheComponents`, navigating away hides a page without unmounting it. Client components reset their state in a `useLayoutEffect` cleanup (see `GamePlayer`, `AuthForm`), and effects must clean up loops, listeners and audio.

## Architecture

- `app/` — routes. Server Actions live next to their route: `app/juegos/[id]/jugar/actions.ts` (`saveScore`), `app/acerca/actions.ts` (contact email). Both validate all input again, since they can be called with a direct POST.
- `components/` — UI; `components/games/` holds one canvas component per real game plus `registry.ts`.
- `lib/games/` — `types.ts` (common engine contract) and one folder per game with `engine.ts` and `entities.ts`, TypeScript without React.
- `lib/db/` — cached Supabase reads (`games.ts`, `scores.ts`).
- `lib/supabase/` — three clients: `client.ts` (browser), `server.ts` (cookies, per request), `public.ts` (no cookies, the one to use inside `'use cache'`).
- `lib/data.ts` — shared types and categories only; the data lives in Supabase.
- `app/globals.css` — the whole theme: CSS variables, Tailwind theme mapping and component classes (including game covers `.cover-*` and `.<slug>-canvas`). Tailwind preflight is left out on purpose.

### Games

`GamePlayer` looks up `REAL_GAMES[game.id]` in the registry; without an entry it simulates the match. Each engine exports `create<Name>Engine(canvas, callbacks): GameEngine`, reports `score`/`lives`/`level` and phase through callbacks, and React decides the pause. To add a game: engine, canvas component, registry entry, CSS cover and canvas class, and a migration. Do not add per-id conditionals to `GamePlayer`.

Skins: `clasico` (default), `neon` and `retro`. The `Skin` type and `DEFAULT_SKIN` live in `lib/games/types.ts`; each game has its palettes in `lib/games/<game>/skins.ts` (the Asteroids folder is `asteroids`), its engine takes `{ skin }` and exposes `setSkin`, and its canvas component renders the `.skin-picker` selector. Done so far: `reactor`, `asteroides`, `snake`; `cortocircuito` is missing. The `skin-designer` agent adds them directly, without a spec, and records them in `references/juegos-con-temas.md`.

Games must be original: genre mechanics are fine, recreating a specific existing game (name, art, sounds, levels) is not.

### Data (Supabase)

- Tables `games` and `scores`; views `game_stats` and `leaderboard`. RLS allows only public `select`.
- Scores are written only through `saveScore` → `submit_score` (RPC, `security definer`), which rejects non-playable games. Do not add insert policies.
- Schema and catalog changes go in `supabase/migrations/`; the remote project is configured in `.mcp.json`. Ask before applying a migration or deleting rows. Regenerate `lib/supabase/database.types.ts` only if the schema changes.
- Reads use `'use cache'` with tags `games` / `scores`; `saveScore` calls `updateTag("scores")`. A migration does not invalidate the cache: restart `npm run dev`.

## References

`references/` is read-only material: never import from it or modify it. The exceptions are the files maintained by agents: `references/sugerencias-por-hacer.md` (`game-planner`), `references/juegos-con-temas.md` (`skin-designer`) and `references/juegos-moviles.md` (`mobile-porter`).

- `references/templates/` — static prototype (`Arcade Vault.html`, JSX, `styles.css`, and `home-about/`), the visual/functional reference for the screens.
- `references/started-games/` — standalone vanilla JS games used as technical examples.
- `references/source-assets/` — third-party art; do not use it.

## Conventions

- App Router in `app/`; path alias `@/*` maps to the repo root.
- TypeScript strict mode.
