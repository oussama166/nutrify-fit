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

## Tracker de sports de combat (Sprint 11)

- Écrans dédiés `/combat`, `/combat/new`, `/combat/[id]`, `/combat/timer` et `/combat/techniques` (accessibles depuis la barre latérale desktop et depuis `/workouts`).
- Disciplines par défaut (`Boxe anglaise`, `Kickboxing`, `Muay Thaï`) + ajout de disciplines et techniques personnalisées isolées par utilisateur, avec préservation par snapshot (`techniqueNameSnapshot`) dans l'historique des séances.
- 6 types de séances (`Technique`, `Sac`, `Paos`, `Shadow boxing`, `Sparring`, `Conditionnement`), suivi des rounds, durée d'effort, temps de repos, intensité perçue (RPE 1–10), statistiques Recharts par discipline et minuteur rounds/repos basé sur horodatage réel (`Date.now()`). Aucune dépense calorique n'est inventée.

## Challenges & parcours de progression (Sprint 12)

- Écrans dédiés `/challenges`, `/challenges/[id]`, `/journeys` et `/journeys/[id]` (accessibles depuis la barre latérale desktop et depuis `/goals`).
- Challenges personnels configurables sur 1 à 90 jours (garde-fous de modération) liés aux vraies données NutriFit (`WATER_DAYS`, `MEAL_DAYS`, `WORKOUT_SESSIONS`, `COMBAT_SESSIONS`) ou au compteur manuel (`MANUAL_COUNT`), avec suivi jour par jour, cycle de vie complet (`DRAFT`, `ACTIVE`, `PAUSED`, `COMPLETED`, `ABANDONED`) et journal des validations.
- Parcours structurés en étapes ordonnées (`TODO`, `IN_PROGRESS`, `COMPLETED`, `SKIPPED`) avec notes, dates de complétion réelles et passage automatique au statut `Terminé` lorsque toutes les étapes actives sont validées.

## Fonctions optionnelles & durcissement (Sprint 13)

- **Export des données** (`/api/export`, `/settings`) : téléchargement JSON complet (sans aucun secret) et exports CSV sécurisés (anti-CSV-injection, UTF-8 BOM) par tableau (`meals`, `water`, `weight`, `workouts`, `combat`).
- **Rappels configurables** (`/api/reminders`, `/api/reminders/ics`, `/settings`) : préférences hydratation/repas/pesée/séance, test de notifications navigateur et export calendrier iPhone/macOS `.ics` (RFC 5545).
- **Assistant repas Gemini optionnel** (`/api/ai/meal-assist`, modale « Décrire un repas » sur `/meals`) : utilise Vercel AI SDK (`ai` + `@ai-sdk/google`, `gemini-3.5-flash-lite`) uniquement si `GOOGLE_GENERATIVE_AI_API_KEY` est configurée, puis calcule les calories et macros de façon déterministe depuis le catalogue utilisateur ou la table locale ANSES-CIQUAL (jamais inventées par l'IA).
- **Apple Santé (web honnête)** (`/api/import/apple-health`, `/settings`, `docs/apple-health.md`) : import contrôlé avec aperçu et déduplication d'extraits XML/JSON Apple Santé + guide de synchronisation automatisée via Raccourcis iOS.
- **Durcissement & Audit** : en-têtes `Content-Security-Policy`, `Strict-Transport-Security`, rate-limiting étendu et rapport complet dans `docs/security-accessibility-audit.md`.

## Onboarding, Diagnostic Nutritionnel & Plan Sportif (Sprint 14)

- Dès la création d'un compte (`/register`), redirection automatique vers l'assistant en 3 étapes `/onboarding` (morphologie, objectif & rythme quotidien, discipline/matériel/précautions), modifiable à tout moment depuis **Mon bilan & plan**.
- Calcul déterministe transparent (estimation Mifflin-St Jeor + garde-fous physiologiques stricts) : BMR, TDEE, apport calorique quotidien, protéines/glucides/lipides/fibres, hydratation, répartition indicative sur 4 repas, projection de poids cible, plan d'entraînement hebdomadaire sur-mesure (avec adaptations genoux/dos/épaules) et création optionnelle d'un parcours 4 semaines dans `/journeys`.

## Architecture & Modules livrés (Sprints 1 à 14)

- `src/app/globals.css` : tokens Vitality Core Tailwind CSS v4 (`@theme inline`) + mode sombre `.dark`.
- `src/components/ui/` : composants UI de base accessibles (`Button`, `Input`, `Select`, `Card`, `Badge`, `Dialog`, `Toast`, `Progress`, `EmptyState`, `Skeleton`).
- `src/components/layout/` : `AppShell`, `Sidebar` (desktop + utilisateur connecté + déconnexion), `TopBar`, `MobileNav` (mobile), `ThemeProvider` & `ThemeToggle`.
- `src/app/(app)/` : écrans connectés Prisma et isolés par utilisateur (`/`, `/meals`, `/foods`, `/foods/scan`, `/workouts`, `/workouts/new`, `/workouts/[id]`, `/workouts/exercises`, `/combat`, `/combat/new`, `/combat/[id]`, `/combat/timer`, `/combat/techniques`, `/challenges`, `/challenges/[id]`, `/journeys`, `/journeys/[id]`, `/water`, `/weight`, `/goals`, `/stats`, `/settings`).
- `src/app/(auth)/` : écrans d'authentification (`/login`, `/register`, `/forgot-password`).
- `e2e/` : tests d'interface Playwright (desktop 1280×800 et mobile 390×844).
