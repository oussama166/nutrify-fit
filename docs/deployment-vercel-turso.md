# Guide de déploiement — Vercel & Turso (libSQL)

Ce guide couvre la mise en production HTTPS de **NutriFit** sur **Vercel** avec **Turso (libSQL)**, les procédures de migration, de sauvegarde/restauration, les vérifications post-déploiement, ainsi que les **limites réelles des offres gratuites**.

> **Important** : aucun compte cloud, aucune base Turso et aucun déploiement Vercel ne sont créés automatiquement sans votre accord explicite et vos identifiants. Ne commitez jamais de secrets dans Git.

---

## 1. Variables d'environnement de production

Configurez ces variables dans **Vercel → Project Settings → Environment Variables** (Production & Preview) :

| Variable | Obligatoire (Vercel) | Exemple / Génération | Exposée au navigateur ? |
| :--- | :---: | :--- | :---: |
| `DATABASE_URL` | **Oui** | `libsql://nutrifit-<org>.turso.io` | Non (serveur uniquement) |
| `DATABASE_AUTH_TOKEN` | **Oui** | Généré par `turso db tokens create` | Non (serveur uniquement) |
| `SESSION_SECRET` | **Oui** | `openssl rand -base64 32` (`>= 32` car.) | Non (serveur uniquement) |
| `SHORTCUT_TOKEN_PEPPER` | **Oui** | `openssl rand -base64 32` (`>= 16` car.) | Non (serveur uniquement) |
| `SESSION_MAX_AGE_SECONDS` | Non | `604800` (7 jours par défaut) | Non |
| `DEFAULT_TIMEZONE` | Non | `Europe/Paris` | Non |
| `NEXT_PUBLIC_APP_URL` | Recommandé | `https://<votre-domaine>.vercel.app` | Oui (URL publique uniquement) |

> **Règles de sécurité**
> - Ne préfixez **jamais** un secret ou un token par `NEXT_PUBLIC_`.
> - N'utilisez **jamais** `DATABASE_URL="file:./dev.db"` sur Vercel : le système de fichiers serverless est éphémère.
> - Sur Vercel (`VERCEL=1`), les cookies de session `nf_session` sont automatiquement forcés en `HttpOnly`, `SameSite=lax` et `Secure` (HTTPS uniquement), et l'encart d'aide du compte démo sur `/login` est automatiquement masqué.

---

## 2. Créer et migrer la base Turso (libSQL)

### Option A — Via Turso CLI (recommandé pour la création initiale)

```bash
# 1. Installer et s'authentifier sur Turso
brew install tursodatabase/tap/turso
turso auth login

# 2. Créer la base dans la région la plus proche (ex. Paris / Francfort)
turso db create nutrifit-prod --location cdg

# 3. Récupérer l'URL libSQL et créer un token serveur
turso db show nutrifit-prod --url
turso db tokens create nutrifit-prod
```

### Appliquer les migrations NutriFit sur Turso (idempotent)

NutriFit fournit un script dédié basé sur `@libsql/client` (`scripts/turso-migrate.ts`) qui applique toutes les migrations SQL de `prisma/migrations/*/migration.sql` dans l'ordre et enregistre leur empreinte SHA-256 dans `_nutrifit_migrations` :

```bash
DATABASE_URL="libsql://nutrifit-prod-<org>.turso.io" \
DATABASE_AUTH_TOKEN="<votre-token-turso>" \
npm run db:turso:migrate
```

- Rejouer la commande sur une base déjà à jour ignore les migrations déjà appliquées (`0 appliquée, N déjà à jour`).
- Ne modifiez **jamais** un fichier `migration.sql` déjà appliqué : créez toujours une nouvelle migration locale via `npm run db:migrate -- --name <nom>`, puis exécutez `npm run db:turso:migrate` avant le déploiement.

> **Base de production vierge vs seed démo** : en production personnelle, créez votre vrai compte via `/register` plutôt que d'exécuter `npm run db:seed` (qui crée le compte démo fictif `demo@nutrifit.local`).

---

## 3. Déployer sur Vercel

Le dépôt inclut [`vercel.json`](../vercel.json) configuré pour Next.js 16 + Prisma 7 :
- `buildCommand` : `npx prisma generate && next build` (génère automatiquement le client Prisma 7 avant la compilation Turbopack) ;
- `regions` : `["cdg1"]` (Paris) ;
- En-têtes de sécurité configurés dans [`next.config.ts`](../next.config.ts) (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`).

### Méthode 1 — Import GitHub (recommandée)
1. Poussez le dépôt sur GitHub (vérifiez que `.env`, `.env.local`, `dev.db` et `backups/` sont ignorés par Git).
2. Importez le dépôt dans [vercel.com/new](https://vercel.com/new).
3. Ajoutez les variables d'environnement du § 1.
4. Lancez le déploiement : Vercel exécute `npx prisma generate && next build` et publie l'application en HTTPS.

### Méthode 2 — Via Vercel CLI
```bash
npx vercel login
npx vercel link
npx vercel --prod
```

---

## 4. Procédure de sauvegarde et de restauration

### A. Sauvegarde SQL native (Turso CLI)
```bash
# Export SQL complet horodaté (stocker dans un emplacement chiffré hors Git)
mkdir -p backups
turso db shell nutrifit-prod .dump > "backups/nutrifit-turso-$(date +%Y%m%d-%H%M%S).sql"
```

### B. Sauvegarde logique JSON portable (script NutriFit)
Fonctionne aussi bien sur SQLite local que sur Turso distant sans nécessiter le binaire `turso` :
```bash
DATABASE_URL="libsql://nutrifit-prod-<org>.turso.io" \
DATABASE_AUTH_TOKEN="<votre-token-turso>" \
npm run db:backup
```
Le fichier généré dans `backups/nutrifit-backup-<timestamp>.json` (permissions `0600`, ignoré par Git) contient un export vérifié des 12 tables avec compteurs de lignes.

### C. Restauration et vérification (test à blanc obligatoire)
Ne faites jamais confiance à une sauvegarde non testée. Pour restaurer sur une nouvelle base SQLite locale ou une base Turso de secours :
```bash
# 1. Créer une base cible vierge (ex. test local ou nouvelle DB Turso)
turso db create nutrifit-restore-test --location cdg

# 2. Réinjecter le dump SQL
turso db shell nutrifit-restore-test < backups/nutrifit-turso-<date>.sql

# 3. Vérifier les tables et le comptage
turso db shell nutrifit-restore-test "SELECT COUNT(*) AS users FROM User; SELECT COUNT(*) AS meals FROM Meal;"
```
Sur Turso, la restauration ponctuelle (Point-in-Time Recovery / PITR) est également disponible selon votre plan (1 jour sur l'offre gratuite au moment de la rédaction).

---

## 5. Vérifications HTTPS post-déploiement

Exécutez le script de smoke test fourni contre votre URL HTTPS Vercel :

```bash
npm run verify:deploy -- https://<votre-domaine>.vercel.app
```

Avec un token Apple Shortcuts généré dans `/settings` (test complet incluant l'API Shortcuts HTTPS) :

```bash
SMOKE_SHORTCUT_TOKEN="nf_sc_..." \
npm run verify:deploy -- https://<votre-domaine>.vercel.app
```

Contrôles manuels complémentaires après le premier déploiement :
1. `GET https://<domaine>/api/health` retourne `200` avec `"database": "connected"` et `"mode": "turso"`.
2. Inscription sur `/register` → création d'un aliment, d'un repas, d'une prise d'eau, d'une pesée et d'une séance → vérification de la persistance après rechargement.
3. Inspection des cookies dans DevTools : `nf_session` porte bien `HttpOnly`, `Secure` et `SameSite=Lax`.
4. Test réel sur iPhone dans **Raccourcis** (« Obtenir le contenu de l’URL ») vers `https://<domaine>/api/v1/shortcut/water` et `https://<domaine>/api/v1/shortcut/today`, puis révocation du token dans `/settings` (`401 TOKEN_REVOKED`).

---

## 6. Limites et conditions des offres gratuites (à vérifier régulièrement)

> **Avertissement honnête** : **aucun hébergement gratuit illimité n'est promis**. Les quotas et conditions ci-dessous correspondent aux offres publiques de Vercel et Turso à titre indicatif et peuvent évoluer à tout moment à la discrétion des fournisseurs.

### Vercel — Plan Hobby (gratuit)
- **Usage autorisé** : projets personnels et **non commerciaux uniquement** (un usage commercial impose un passage au plan Pro payant).
- **Quotas mensuels indicatifs** :
  - Transfert de données rapide (Fast Data Transfer) : **100 Go / mois** ;
  - Transfert d'origine : **10 Go / mois** ;
  - Invocations de fonctions serverless : **1 000 000 / mois** (4 h CPU actif / 360 Go-h mémoire provisionnée) ;
  - Déploiements : jusqu'à 100 / jour, 1 build concurrent à la fois ;
  - Cron jobs : max 2 par projet (précision limitée).
- **En cas de dépassement** : pas de facturation automatique sur Hobby, mais le service peut être **temporairement bloqué ou mis en pause** jusqu'au cycle suivant ou passage au plan Pro.
- Référence officielle : [vercel.com/docs/limits](https://vercel.com/docs/limits).

### Turso — Plan Free / Starter (gratuit)
- **Quotas mensuels indicatifs** :
  - Stockage total : **5 Go** ;
  - Lignes lues : **500 millions / mois** (mesuré au niveau SQLite, incluant les scans complets) ;
  - Lignes écrites : **10 millions / mois** ;
  - Rétention Point-in-Time Recovery (PITR) : **1 jour** seulement (d'où l'importance des sauvegardes externes régulières).
- **En cas de dépassement** : les requêtes peuvent être bloquées jusqu'au renouvellement du quota ou passage sur un forfait payant.
- Référence officielle : [turso.tech/pricing](https://turso.tech/pricing).

Pour un usage MVP personnel (1 utilisateur), ces quotas sont confortables sous réserve d'effectuer des sauvegardes régulières et de surveiller la consommation dans les tableaux de bord Vercel et Turso.
