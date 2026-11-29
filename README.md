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
| `npm run db:turso:migrate` | Applique les migrations SQL de façon idempotente sur SQLite ou Turso (`@libsql/client`) |
| `npm run db:backup` | Crée une sauvegarde logique JSON vérifiée dans `backups/` |
| `npm run db:seed` | Peuple les données de démonstration fictives (idempotent) |
| `npm run verify:deploy -- <URL>` | Exécute les vérifications de sécurité et de santé sur un déploiement HTTPS/local |

## Base de données (Sprint 2)

- Prisma 7 + `@prisma/adapter-libsql` (`PrismaLibSql`) configurés via `prisma.config.ts` et `src/lib/db/prisma.ts`.
- Schéma complet isolé par `userId` dans `prisma/schema.prisma`, repositories scopés dans `src/lib/db/repositories.ts`.
- Documentation détaillée SQLite local / stratégie Turso : voir `docs/database-turso.md`.

## Authentification & Sécurité (Sprint 7)

- Hachage des mots de passe via `bcryptjs` (`src/lib/auth/password.ts`) — aucun mot de passe en clair stocké ou journalisé.
- Sessions JWT signées HS256 via `jose` (`src/lib/auth/session.ts`) dans un cookie `HttpOnly`, `SameSite=lax` (`Secure` en production HTTPS / Vercel).
- Protection des routes privées et des endpoints `/api/*` via `src/proxy.ts` + vérification serveur systématique (`requirePageUser` / `requireApiUserId` -> `401`).
- Double authentification **2FA TOTP** via `otplib` (`src/lib/auth/totp.ts`), configurable sur `/settings`.
- Écrans dédiés : `/login`, `/register`, `/forgot-password` (honnête : aucun service SMTP branché dans le MVP) et `/settings`.
- **Compte de démonstration local uniquement** (créé par `npm run db:seed`) : `demo@nutrifit.local` / `DemoNutriFit2026!`.

## API Apple Shortcuts (Sprint 8)

- 5 endpoints sécurisés par token dédié révocable (`Authorization: Bearer nf_sc_...`, haché HMAC-SHA256 avec `SHORTCUT_TOKEN_PEPPER`) :
  - `POST /api/v1/shortcut/food`
  - `POST /api/v1/shortcut/workout`
  - `POST /api/v1/shortcut/water`
  - `POST /api/v1/shortcut/weight`
  - `GET /api/v1/shortcut/today`
- Création, affichage unique et révocation immédiate des tokens dans `/settings`.
- Protection anti-doublon via en-tête `Idempotency-Key` (ou champ JSON `idempotencyKey`) et rate limiting (`60 req / min`).
- Guide complet iPhone (« Obtenir le contenu de l’URL ») et exemples `curl` : voir `docs/apple-shortcuts.md`.

## Déploiement Vercel & Turso (Sprint 9)

- Configuration prête pour Vercel (`vercel.json`, en-têtes HTTP de sécurité dans `next.config.ts`, endpoint de santé public `GET /api/health`).
- Scripts opérationnels : `npm run db:turso:migrate` (migrations SQL idempotentes via `@libsql/client`), `npm run db:backup` (sauvegarde logique JSON vérifiée dans `backups/`), `npm run verify:deploy -- <URL>` (smoke tests HTTPS).
- Guide complet, procédures de sauvegarde/restauration et **limites des offres gratuites** Vercel Hobby & Turso Free : voir `docs/deployment-vercel-turso.md`.

## Scanner alimentaire EAN/UPC & QR (Sprint 10)

- Page `/foods/scan` accessible depuis `/foods` et `/meals` : viseur caméra (`BarcodeDetector` natif + fallback `@zxing/browser` pour Safari iOS/Firefox) et saisie manuelle EAN-13, EAN-8, UPC-A et QR codes GS1.
- Lookup hiérarchique côté serveur (`GET /api/foods/barcode/[code]`) : catalogue personnel utilisateur → cache serveur `BarcodeCache` (TTL 7 jours) → **Open Food Facts API v2**, sans jamais inventer ni remplacer une valeur manquante par `0`.
- Confirmation déterministe côté serveur (`POST /api/foods/barcode/confirm`) avec snapshot nutritionnel immuable sur `FoodEntry` et fallback complet « Produit introuvable → Créer et associer ».

## Architecture & Modules livrés (Sprints 1 à 10)

- `src/app/globals.css` : tokens Vitality Core Tailwind CSS v4 (`@theme inline`) + mode sombre `.dark`.
- `src/components/ui/` : composants UI de base accessibles (`Button`, `Input`, `Select`, `Card`, `Badge`, `Dialog`, `Toast`, `Progress`, `EmptyState`, `Skeleton`).
- `src/components/layout/` : `AppShell`, `Sidebar` (desktop + utilisateur connecté + déconnexion), `TopBar`, `MobileNav` (mobile), `ThemeProvider` & `ThemeToggle`.
- `src/app/(app)/` : écrans connectés Prisma et isolés par utilisateur (`/`, `/meals`, `/foods`, `/workouts`, `/workouts/new`, `/workouts/[id]`, `/workouts/exercises`, `/water`, `/weight`, `/goals`, `/stats`, `/settings`).
- `src/app/(auth)/` : écrans d'authentification (`/login`, `/register`, `/forgot-password`).
- `e2e/` : tests d'interface Playwright (desktop 1280×800 et mobile 390×844).
