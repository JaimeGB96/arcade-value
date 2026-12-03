# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault: a platform to play games online and compete for the highest score. The README states the project follows spec-driven development (`/spec` and `/spec-impl`, skills from `Klerith/fernando-skills`, installed with `npx skills@latest add Klerith/fernando-skills`).

Currently the app is just the Create Next App scaffold (`app/layout.tsx`, `app/page.tsx`). The UI design to implement lives in `resources/templates/` as a static prototype (`Arcade Vault.html` plus JSX files: `nav`, `auth`, `biblioteca`, `detalle`, `reproductor`, `salon`, `data`, `app`, and `styles.css`). Treat it as the visual/functional reference (library, game detail, player, leaderboard, auth screens), not as code to import.


## Skills
Utiliza /frontend-design siempre para los diseños de UI (plugin oficial `frontend-design@claude-plugins-official`, habilitado en `.claude/settings.json`).

## Commands

```bash
npm run dev     # next dev
npm run build   # next build
npm run start   # next start
npm run lint    # eslint (flat config, eslint.config.mjs)
```

No test runner is configured.

## Next.js version caveat

Next 16.4.2 / React 19.3 — APIs differ from older versions (AGENTS.md insists on this). Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code, and heed deprecation notices.

`next.config.ts` enables `cacheComponents`, `partialPrefetching` and `experimental.agentFeedback`, so data-fetching/caching/dynamic-rendering rules follow the Cache Components model. Tailwind v4 is wired through a custom Turbopack rule (`@tailwindcss/turbopack` loader for `*.css`) instead of PostCSS.

## Conventions

- App Router in `app/`; path alias `@/*` maps to the repo root.
- TypeScript strict mode.
