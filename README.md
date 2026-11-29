# NutriFit — Application personnelle de fitness & nutrition

Application web responsive construite avec **Next.js 16 (App Router, Turbopack)**, **React 19**, **TypeScript** et **Tailwind CSS 4** (design system *Vitality Core*).

## Prérequis

- **Node.js 22 LTS** recommandé (`.nvmrc` : `22.14.0`, minimum `>= 20.19.0`)
- **npm** (`>= 10`)

## Installation

```bash
nvm use
npm install
cp .env.example .env.local
```

> Ne jamais commiter de secrets dans `.env` ou `.env.local`.

## Scripts disponibles

| Commande | Description |
| :--- | :--- |
| `npm run dev` | Démarre le serveur de développement Next.js avec Turbopack |
| `npm run build` | Compile le bundle de production Next.js |
| `npm run start` | Lance le serveur de production compilé |
| `npm run lint` | Exécute ESLint (`eslint-config-next`) |
| `npm run typecheck` | Vérifie les types TypeScript (`tsc --noEmit`) |
| `npm run test` | Exécute les tests unitaires / composants & intégration DB (Vitest) |
| `npm run test:e2e` | Exécute les tests d'interface desktop & mobile (Playwright) |
| `npm run db:generate` | Génère le client Prisma 7 dans `src/generated/prisma` |
| `npm run db:migrate` | Crée/applique les migrations sur la base SQLite locale (`dev.db`) |
| `npm run db:deploy` | Rejoue les migrations existantes sur une base vierge |
| `npm run db:seed` | Peuple les données de démonstration fictives (idempotent) |

## Base de données (Sprint 2)

- Prisma 7 + `@prisma/adapter-libsql` (`PrismaLibSql`) configurés via `prisma.config.ts` et `src/lib/db/prisma.ts`.
- Schéma complet isolé par `userId` dans `prisma/schema.prisma`, repositories scopés dans `src/lib/db/repositories.ts`.
- Documentation détaillée SQLite local / stratégie Turso : voir `docs/database-turso.md`.

## Architecture actuelle (Sprint 1)

- `src/app/globals.css` : tokens Vitality Core Tailwind CSS v4 (`@theme inline`) + mode sombre `.dark`.
- `src/components/ui/` : composants UI de base accessibles (`Button`, `Input`, `Select`, `Card`, `Badge`, `Dialog`, `Toast`, `Progress`, `EmptyState`, `Skeleton`).
- `src/components/layout/` : `AppShell`, `Sidebar` (desktop), `TopBar`, `MobileNav` (mobile), `ThemeProvider` & `ThemeToggle`.
- `src/app/(app)/` : Dashboard (données de démonstration fictives et cohérentes) + routes placeholder (`/meals`, `/workouts`, `/water`, `/weight`, `/goals`, `/stats`, `/settings`).
- `src/app/(auth)/` : routes placeholder d'authentification (`/login`, `/register`, `/forgot-password`).
- `e2e/` : tests d'interface Playwright (desktop 1280×800 et mobile 390×844).
