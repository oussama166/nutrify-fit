# Stratégie Base de Données — SQLite local & Turso (libSQL) avec Prisma 7

Ce document décrit la configuration retenue au **Sprint 2** pour NutriFit : développement local reproductible sur SQLite (`dev.db`) et chemin de migration propre vers **Turso / libSQL** (sans déploiement anticipé — le déploiement est prévu au Sprint 9).

---

## 1. Architecture Prisma 7 + `@prisma/adapter-libsql`

- **`prisma.config.ts`** : point d'entrée Prisma 7 déclarant le schéma (`prisma/schema.prisma`), le dossier des migrations (`prisma/migrations`) et l'URL de connexion via `DATABASE_URL` (`file:./dev.db` par défaut en local).
- **`prisma/schema.prisma`** : utilise `generator client { provider = "prisma-client", output = "../src/generated/prisma" }` et `datasource db { provider = "sqlite" }` (sans URL en dur).
- **`src/lib/db/prisma.ts`** : instancie `PrismaClient` avec le driver adapter officiel `PrismaLibSql` (`@prisma/adapter-libsql`), compatible de manière transparente avec :
  - un fichier SQLite local (`DATABASE_URL="file:./dev.db"`),
  - une base Turso distante (`DATABASE_URL="libsql://<db>.turso.io"` + `DATABASE_AUTH_TOKEN="<token>"`).

---

## 2. Règles de modélisation et d'unités

| Principe | Implémentation dans le schéma |
| :--- | :--- |
| **Isolation multi-utilisateur** | Toutes les tables métier portent un `userId` indexé (`onDelete: Cascade` sur `User`). La couche `src/lib/db/repositories.ts` filtre chaque lecture, mise à jour et suppression par `userId`. |
| **Aucune dérive historique nutritionnelle** | `Meal` **ne stocke pas** de totaux calculés comme source de vérité. Chaque `FoodEntry` enregistre un **snapshot** (`foodNameSnapshot`, `caloriesSnapshot`, `proteinGSnapshot`, `carbsGSnapshot`, `fatGSnapshot`, `fiberGSnapshot`) au moment de la saisie ; `foodId` utilise `onDelete: SetNull` pour préserver l'historique même si un aliment est modifié ou supprimé. |
| **Inconnu vs Zéro** | Les champs nutritionnels (`calories`, `proteinG`, `carbsG`, `fatG`, `fiberG` et leurs snapshots) sont **nullables** : `null` signifie « valeur inconnue / non renseignée », distinct de `0`. |
| **Unités canoniques** | Hydratation stockée en millilitres entiers (`WaterEntry.amountMl`), poids stocké en kilogrammes (`WeightEntry.weightKg` + `inputUnit` pour l'affichage), aliments stockés avec quantité et unité explicites (`FoodUnit`). |
| **Journée nutritionnelle & fuseau horaire** | `Profile.timezone` (défaut `Europe/Paris`) définit le fuseau de l'utilisateur. Les entités journalières (`Meal`, `Workout`, `WaterEntry`, `WeightEntry`) stockent à la fois l'horodatage UTC exact (`eatenAt` / `startedAt` / `loggedAt` / `measuredAt`) et la date calendaire locale `dayDate` (`YYYY-MM-DD`) indexée avec `userId`. |
| **Idempotence Apple Shortcuts (Sprint 8)** | `FoodEntry`, `Workout`, `WaterEntry` et `WeightEntry` disposent d'une contrainte unique `@@unique([userId, idempotencyKey])` optionnelle, et `ShortcutToken` stocke uniquement `tokenHash` + `tokenPrefix` (jamais le secret en clair). |

---

## 3. Workflow de développement local (SQLite `dev.db`)

```bash
# 1. Générer le client Prisma 7
npm run db:generate

# 2. Créer et appliquer une nouvelle migration sur dev.db
npm run db:migrate -- --name <nom_migration>

# 3. Rejouer les migrations existantes sur une base vierge (CI / tests)
DATABASE_URL="file:./test.db" npm run db:deploy

# 4. Peupler les données de démonstration fictives (idempotent)
npm run db:seed
```

---

## 4. Stratégie de migration vers Turso (préparation Sprint 9 — non déployé)

Prisma Migrate génère des fichiers SQL standard SQLite dans `prisma/migrations/<timestamp>_<name>/migration.sql`.

### Procédure prévue pour Turso (Sprint 9)
1. **Ne jamais éditer un fichier `migration.sql` déjà appliqué** : créer une nouvelle migration locale via `npm run db:migrate`.
2. **Avant d'appliquer sur Turso**, sauvegarder la base distante (dump ou snapshot Turso).
3. **Appliquer le SQL sur Turso** via Turso CLI ou un script dédié lisant les migrations en attente :
   - Option A (Turso CLI) :
     ```bash
     turso db shell <nom-base> < prisma/migrations/<timestamp>_<name>/migration.sql
     ```
   - Option B (vérification de diff avant déploiement) :
     ```bash
     npx prisma migrate diff \
       --from-migrations prisma/migrations \
       --to-schema prisma/schema.prisma \
       --script
     ```
4. **Variables d'environnement en production (Vercel)** :
   - `DATABASE_URL="libsql://<db>-<org>.turso.io"`
   - `DATABASE_AUTH_TOKEN="<token-turso-serveur>"` (jamais préfixé par `NEXT_PUBLIC_`).

> **Important** : aucune base Turso n'a été créée ni déployée au Sprint 2. Cette étape ne sera exécutée qu'au Sprint 9 avec votre accord explicite et vos identifiants.
