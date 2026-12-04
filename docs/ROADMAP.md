# Roadmap & Suivi des Sprints — NutriFit

Ce document suit l'avancement réel du projet et détaille les sprints futurs, y compris les nouvelles fonctionnalités planifiées sans modifier les sprints terminés ni le périmètre des Sprints 3 et 4.

---

## 1. État réel d'avancement (au 29/11/2026)

| Sprint | Intitulé | Statut réel | Résumé livré / restant |
| :--- | :--- | :--- | :--- |
| **Sprint 0** | Audit du dépôt et plan technique | **Terminé & validé** | Audit complet, compatibilité stack, inventaire Stitch (47 fichiers). |
| **Sprint 1** | Fondations Next.js 16 & design system | **Terminé & validé** | Tailwind 4 Vitality Core, thèmes `.dark`, 10 composants UI, layout responsive, Dashboard démo, routes placeholder, Vitest + Playwright. |
| **Sprint 2** | Base de données & Prisma 7 (`@prisma/adapter-libsql`) | **Terminé & validé** | Schéma 12 modèles isolés par `userId`, migration initiale `20261129160216_init`, seed idempotent, repositories scopés, doc SQLite/Turso. |
| **Sprint 3** | Catalogue alimentaire & moteur nutritionnel | **Terminé & validé** | Moteur déterministe (`nutrition.ts`), `FoodDataSource` local, CRUD `/foods` + `/api/foods` + `/api/food-entries` (snapshots immuables). |
| **Sprint 4** | Journal des repas & Dashboard dynamique | **Terminé & validé** | `/meals` (ajout/édition/suppression, totaux repas & journée, date/timezone), `/goals` (cibles & fuseau horaire), Dashboard `/` connecté Prisma en direct. |
| **Sprint 5** | Entraînements & exercices | **Terminé & validé** | `/workouts`, `/workouts/new`, `/workouts/[id]`, `/workouts/exercises`, champs conditionnels par type, calculs volume/durée/distance, zéro calorie brûlée inventée. |
| **Sprint 6** | Hydratation, poids & statistiques | **Terminé & validé** | `/water`, `/weight`, `/stats` avec Recharts, conversions `ml`/`oz` et `kg`/`lb`, périodes `7j`/`30j`/`90j`, états sans données et garde-fou mesure unique. |
| **Sprint 7** | Authentification & protection des données | **Terminé & validé** | `bcryptjs` + sessions signées `jose` (`HttpOnly`, `SameSite=lax`, `Secure` HTTPS), `src/proxy.ts` + garde `401` sur toutes les API, 2FA TOTP `otplib`, écrans `/login`, `/register`, `/forgot-password`, `/settings`, isolation A/B testée. |
| **Sprint 8** | API Apple Shortcuts | **Terminé & validé** | 5 endpoints `/api/v1/shortcut/{food,workout,water,weight,today}`, tokens dédiés révocables (`nf_sc_*`, HMAC-SHA256), gestion dans `/settings`, idempotence (`Idempotency-Key`), rate limiting, documentation `docs/apple-shortcuts.md`. |
| **Sprint 9** | Déploiement Vercel & Turso | **Terminé & validé** | `vercel.json`, en-têtes HTTP de sécurité, `GET /api/health`, `validateServerEnv()`, `db:turso:migrate`, `db:backup`, `verify:deploy`, doc `docs/deployment-vercel-turso.md` (limites offres gratuites). Base Turso migrée et déployé en HTTPS sur `https://nutrify-fit.vercel.app` (API Shortcuts `200 OK` validée). |
| **Sprint 10** | **Scanner alimentaire (EAN/UPC & QR)** | **Terminé & validé** | Migration `20261129190000_sprint10_barcode_scanner` (`Food.barcode*` + `BarcodeCache` TTL 7j), validation EAN-13/EAN-8/UPC-A/QR GS1, lookup Catalogue → Cache → Open Food Facts v2 sans invention (`null` vs `0`), `/foods/scan` (caméra `BarcodeDetector` + `@zxing/browser` + fallback manuel + vues Figma `2001:3`, `2001:370`, `2001:877`), calcul & snapshot serveur. |
| **Sprint 11** | **Tracker de sports de combat** | **Terminé & validé** | Migration `20261204160000_sprint11_combat_tracker` (`CombatDiscipline`, `CombatTechnique`, `CombatSession`, `CombatSessionTechnique` avec snapshot historique), bootstrap automatique `Boxe anglaise` / `Kickboxing` / `Muay Thaï` + disciplines & techniques extensibles, 6 types de séances, rounds/durées/repos/RPE, Recharts par discipline, minuteur rounds/repos sans dérive (`/combat`, `/combat/new`, `/combat/[id]`, `/combat/timer`, `/combat/techniques`), zéro calorie brûlée inventée. |
| **Sprint 12** | **Challenges et parcours de progression** | **Terminé & validé** | Migration `20261204170000_sprint12_challenges_journeys` (`Challenge`, `ChallengeLog`, `Journey`, `JourneyStep`), objectifs mesurables bornés (1–90 j) adossés aux données NutriFit (`WATER_DAYS`, `MEAL_DAYS`, `WORKOUT_SESSIONS`, `COMBAT_SESSIONS`) ou compteur manuel, suivi jour par jour, statuts (`DRAFT`/`ACTIVE`/`PAUSED`/`COMPLETED`/`ABANDONED`), parcours multi-étapes ordonnés avec dates de complétion (`/challenges`, `/challenges/[id]`, `/journeys`, `/journeys/[id]`). |
| **Sprint 13** | *(ex-Sprint 10)* Finition, durcissement & fonctions optionnelles | **Terminé & validé** | Export JSON complet + CSV anti-injection (`/api/export`), rappels configurables + export calendrier `.ics` + Web Notifications (`ReminderPreference`, `/api/reminders*`), assistant saisie repas optionnel Gemini (`gemini-3.5-flash-lite` + table ANSES-CIQUAL déterministe, jamais source de vérité calorique), import contrôlé & guide Apple Santé (`/api/import/apple-health`, `docs/apple-health.md`), durcissement CSP/HSTS/rate-limit et audit WCAG 2.2 AA / sécurité (`docs/security-accessibility-audit.md`). |
| **Sprint 14** | **Onboarding, Diagnostic Nutritionnel & Plan Sportif** | **Terminé & validé** | Migration `20261204190000_sprint14_onboarding_diagnostic`, redirection `/register` → `/onboarding` (3 étapes), diagnostic déterministe Mifflin-St Jeor (BMR, TDEE, calories/macros/fibres/hydratation, répartition 4 repas, IMC & trajectoire poids), programme sportif hebdomadaire sur-mesure (avec adaptations genoux/dos/épaules) et création optionnelle du parcours 4 semaines. |

> **Pourquoi placer les Sprints 10, 11 et 12 après le Sprint 9 ?**
> 1. Ne pas retarder ni surcharger le MVP socle (Sprints 4 à 9).
> 2. Garantir l'authentification réelle (`Sprint 7`) et les graphiques Recharts (`Sprint 6`) avant les modules combat et challenges.
> 3. Disposer d'un environnement **HTTPS déployé (`Sprint 9`)**, indispensable sur iPhone Safari pour autoriser l'accès caméra (`getUserMedia`) du **Scanner alimentaire (`Sprint 10`)**.

---

## 2. Spécification détaillée des nouveaux sprints

---

### Sprint 10 — Scanner alimentaire (EAN/UPC & QR)

#### Objectif
Permettre de scanner un code-barres produit (EAN-13, EAN-8, UPC-A) ou un QR code pertinent (ex. GS1 Digital Link contenant un GTIN) pour consulter les données nutritionnelles avant confirmation, choisir une quantité et enregistrer un `FoodEntry` calculé côté serveur avec snapshot immuable.

#### Fonctionnalités incluses
- Lecture caméra des codes-barres EAN-13, EAN-8, UPC-A (et extraction GTIN depuis un QR code GS1 si applicable) + champ de saisie manuelle du code-barres.
- Recherche produit côté serveur via une implémentation dédiée de l'interface `FoodDataSource` (déjà préparée au Sprint 3) + cache local avec TTL pour limiter les appels externes.
- Écran/modale d'aperçu nutritionnel avant confirmation : nom, marque, quantité de référence, calories et macros trouvées, signalement explicite de toute valeur manquante (`Non renseigné` / `null` — jamais remplacée par `0` ni inventée).
- Choix de la quantité consommée, de l'unité compatible et du repas cible, puis calcul déterministe des calories/macros **côté serveur** (`calculateFoodNutrition` + `buildFoodEntrySnapshot`).
- Gestion explicite des cas limites : produit introuvable, données partielles/incomplètes (possibilité de compléter manuellement avant ajout), refus d'accès caméra / appareil sans caméra → saisie manuelle du code ou création manuelle d'aliment.
- Option d'enregistrer le produit scanné dans le catalogue personnel `Food` avec son `barcode`.

#### Fonctionnalités exclues
- Reconnaissance photo d'assiette par IA (hors périmètre, strictement interdit comme source de vérité nutritionnelle).
- Import massif / synchronisation complète hors ligne d'une base tierce complète.
- Invention ou extrapolation de nutriments manquants.

#### Dépendances
- **Sprint 3** : moteur nutritionnel (`nutrition.ts`), `FoodDataSource`, snapshots `FoodEntry`.
- **Sprint 4** : Journal des repas (`/meals`) et Dashboard dynamique.
- **Sprint 7** : Authentification & isolation utilisateur.
- **Sprint 9** (fortement recommandé) : HTTPS pour validation caméra réelle sur iPhone Safari.
- **Décision utilisateur préalable** : choix de la source externe (Open Food Facts / CIQUAL / local) et de la bibliothèque client de lecture code-barres.

#### Impacts techniques & Stitch
- **Modèle de données (migration Prisma dédiée)** :
  - Ajout sur `Food` : `barcode String?`, `barcodeFormat String?`, `externalSource String?`, `externalSourceId String?`, `@@index([userId, barcode])`.
  - Table optionnelle `BarcodeCache` (`barcode @unique`, `source`, `rawNormalizedJson`, `fetchedAt`, `expiresAt`) sans donnée utilisateur personnelle.
- **API Route Handlers** :
  - `GET /api/foods/barcode/[code]` (validation format EAN/UPC/QR, recherche d'abord dans le catalogue de l'utilisateur puis dans la source externe configurée, normalisation stricte `null` vs `0`, rate-limit et timeout).
  - Réutilisation de `POST /api/foods` et `POST /api/food-entries` (calcul et snapshot côté serveur).
- **UI & références Design (Figma + Stitch)** :
  - **Figma officiel (`M4QNNUna1Ti3B0ZI8rKPFU`)** — 3 écrans dédiés (Mobile `390px`) :
    - `2001:3` — *Scanner un aliment — Viseur Caméra & États*
    - `2001:370` — *Résultat du scan — Skyr Nature Bio* (aperçu avant confirmation, choix quantité & repas)
    - `2001:877` — *Scanner — Produit Introuvable & Création* (gestion introuvable + saisie manuelle)
  - Complété par l'icône code-barres Stitch (`ajouter_un_aliment/screen.png`), adapté aux composants et tokens *Vitality Core* (`Dialog`, `Card`, `Badge`, `Input`, `Button`, `EmptyState`, `Toast`).

#### Tâches
1. Valider le choix de source alimentaire et de librairie de décodage navigateur.
2. Ajouter la migration Prisma (`barcode` sur `Food` + cache optionnel).
3. Implémenter le validateur/parseur de codes EAN-8 / EAN-13 / UPC-A / GS1 QR et le normaliseur de réponse externe (sans jamais inventer de nutriments).
4. Implémenter le connecteur `FoodDataSource` externe + `GET /api/foods/barcode/[code]`.
5. Construire l'interface scanner (caméra + fallback manuel + aperçu avant confirmation + sélection quantité/repas + bascule création manuelle).
6. Brancher le bouton code-barres depuis `/foods` et `/meals`.
7. Écrire tests unitaires, d'intégration (mocks HTTP) et Playwright E2E.

#### Tests automatisés
- **Vitest (unitaires)** : validation checksum EAN-13/EAN-8/UPC-A, extraction GTIN depuis QR GS1, normalisation de payloads externes (valeurs complètes, partielles `null`, `0`, valeurs négatives/corrompues rejetées).
- **Vitest (intégration API/DB)** : `GET /api/foods/barcode/[code]` avec réponses mockées (trouvé, incomplet, 404 introuvable, timeout/503), enregistrement dans `Food` + `FoodEntry` avec calcul serveur et isolation User A/B.
- **Playwright E2E (desktop & mobile)** : saisie manuelle de code-barres (et simulation de détection scanner), affichage de l'aperçu avant confirmation, ajustement quantité, enregistrement dans un repas, gestion produit introuvable → bascule saisie manuelle.

#### Tests manuels
1. Scanner un vrai produit du commerce (EAN-13) sur mobile HTTPS et vérifier l'exactitude face à l'étiquette.
2. Refuser la permission caméra et vérifier que le fallback saisie manuelle reste fluide.
3. Tester un code inexistant (`0000000000000`) et un produit aux macros incomplètes.
4. Vérifier la cohérence du calcul dans le journal des repas et le Dashboard.

#### Critères d'acceptation
- Aucun nutriment manquant n'est inventé ni converti silencieusement en `0`.
- L'utilisateur voit et confirme toujours les informations nutritionnelles et la quantité avant persistance.
- Tous les calculs nutritionnels persistés dans `FoodEntry` sont exécutés côté serveur en snapshot immuable.
- Le flux reste 100 % utilisable sans caméra via saisie manuelle.

#### Gate de validation utilisateur
Tests automatisés (lint, typecheck, Vitest, build, Playwright) verts + rapport Sprint 10 + validation manuelle scanner par l'utilisateur avant de démarrer le Sprint 11.

---

### Sprint 11 — Tracker de sports de combat

#### Objectif
Offrir un suivi spécialisé pour les sports de combat (boxe anglaise, kickboxing, Muay Thaï et disciplines extensibles) incluant types de séances, rounds/durées/repos, intensité perçue, catalogue extensible de techniques, minuteur intégré et statistiques par discipline.

#### Fonctionnalités incluses
- **Disciplines extensibles** : pré-remplissage `Boxe anglaise`, `Kickboxing`, `Muay Thaï` + possibilité d'ajouter des disciplines personnalisées (ex. MMA, Jiu-Jitsu, Karaté).
- **Types de séances dédiés** : `TECHNIQUE`, `SAC`, `PAOS`, `SHADOW_BOXING`, `SPARRING`, `CONDITIONNEMENT`.
- **Structure de séance combat** : nombre de rounds, durée des rounds, temps de repos, intensité perçue (échelle RPE 1–10), date/heure (cohérente avec `Profile.timezone`) et notes libres.
- **Catalogue extensible de techniques** : CRUD de techniques rattachables à une discipline et à une ou plusieurs séances (ex. jab-cross, low kick, teep, esquive rotative, clinch).
- **Historique & statistiques par discipline** : volume total de rounds, durée cumulée de travail, répartition par type de séance et par discipline (graphiques Recharts), filtres par période.
- **Minuteur de rounds/repos intégré** : configuration nombre de rounds / durée round / durée repos, contrôles Démarrer / Pause / Reprendre / Réinitialiser, signaux visuels accessibles (et option audio activable), avec possibilité de pré-remplir le formulaire de séance à la fin du minuteur.
- **Honnêteté métrique** : aucune estimation de calories brûlées présentée comme une mesure exacte.

#### Fonctionnalités exclues
- Analyse vidéo ou capteur connecté (gants intelligents, montre cardio).
- Calories brûlées fabriquées ou affichées sans méthode validée.
- Classement social / compétition entre utilisateurs.

#### Dépendances
- **Sprint 5** : Module Entraînements & exercices (cohérence de navigation et de modèle sportif).
- **Sprint 6** : Recharts installé et configuré pour les graphiques.
- **Sprint 7** : Authentification et isolation stricte par `userId`.

#### Impacts techniques & Stitch
- **Modèle de données (migration Prisma dédiée)** :
  - `CombatDiscipline` (`id`, `userId`, `name`, `slug`, `isDefault`, `createdAt`, `updatedAt`, `@@unique([userId, name])`).
  - `CombatTechnique` (`id`, `userId`, `disciplineId`, `name`, `category`, `notes`, `@@unique([userId, disciplineId, name])`).
  - `CombatSession` (`id`, `userId`, `disciplineId`, `sessionType`, `title`, `dayDate`, `startedAt`, `roundCount`, `roundDurationSec`, `restDurationSec`, `perceivedIntensity`, `notes`, `createdAt`, `updatedAt`, `@@index([userId, dayDate])`, `@@index([userId, disciplineId])`).
  - `CombatSessionTechnique` (table de jointure `sessionId`, `techniqueId`, `techniqueNameSnapshot`, `notes`, `onDelete: SetNull` sur `techniqueId` pour préserver l'historique).
- **API Route Handlers** :
  - `GET / POST / PATCH / DELETE` `/api/combat/disciplines` et `/api/combat/techniques`.
  - `GET / POST` `/api/combat/sessions`, `GET / PATCH / DELETE` `/api/combat/sessions/[id]`.
  - `GET` `/api/combat/stats?period=30d&disciplineId=...`.
- **UI & références Design (Figma)** :
  - **Figma officiel (`M4QNNUna1Ti3B0ZI8rKPFU`)** — 4 écrans dédiés (2 Desktop `1280px` + 2 Mobile `390px`) :
    - `2001:2154` — *Sports de combat — Dashboard Desktop* (`/combat`)
    - `2001:1584` — *Détail & Création de Séance — Sports de combat* (`/combat/new` & `/combat/[id]`)
    - `2001:2704` — *Minuteur de Rounds — Haute Lisibilité* (`/combat/timer`)
    - `2001:2863` — *Historique des combats — NutriFit Mobile* (`/combat` mobile)
  - Implémentés avec les composants et tokens *Vitality Core* (et sans jamais présenter d'estimation calorique comme mesure exacte).

#### Tâches
1. Concevoir et appliquer la migration Prisma (modèles combat + index `userId`).
2. Implémenter les calculs déterministes (durée totale de travail, temps de repos total, agrégations par discipline et par type de séance).
3. Créer les repositories isolés par `userId`, schémas Zod et Route Handlers API.
4. Développer les écrans `/combat`, formulaire séance, catalogue techniques et statistiques Recharts.
5. Implémenter le minuteur rounds/repos (état robuste basé sur horodatage réel `Date.now()` pour éviter la dérive de `setInterval`, accessible clavier et mobile).
6. Ajouter les tests unitaires, d'intégration et Playwright E2E.

#### Tests automatisés
- **Vitest (unitaires)** : calculs de durée totale (travail/repos), validations RPE (`1–10`) et rounds (`>= 1`), agrégations par discipline et période, logique de transition du minuteur (round → repos → round suivant → terminé).
- **Vitest (intégration DB/API)** : CRUD disciplines extensibles, techniques, séances combat, snapshot de nom de technique à la suppression, isolation stricte User A/B.
- **Playwright E2E (desktop & mobile)** : création d'une discipline personnalisée, ajout d'une technique, création d'une séance Muay Thaï (5 rounds × 3 min, 1 min repos, RPE 8), vérification de l'historique et des stats, test du minuteur (démarrer, pause, reset).

#### Tests manuels
1. Créer une séance de chaque type (technique, sac, paos, shadow boxing, sparring, conditionnement) sur mobile.
2. Lancer le minuteur sur un cycle court (ex. 2 rounds × 10 s / 5 s repos) et vérifier les transitions et le pré-remplissage de séance.
3. Vérifier l'affichage clair/sombre des graphiques par discipline avec 0, 1 puis plusieurs séances.

#### Critères d'acceptation
- Boxe, kickboxing et Muay Thaï disponibles immédiatement, et ajout de nouvelles disciplines fonctionnel.
- Tous les champs demandés (type, rounds, durée, repos, intensité perçue, notes, techniques associées) sont validés et persistés par utilisateur.
- Statistiques par discipline cohérentes avec l'historique et sans aucune fausse calorie brûlée.
- Minuteur fluide, lisible sur mobile et utilisable sans blocage.

#### Gate de validation utilisateur
Tests automatisés (lint, typecheck, Vitest, build, Playwright) verts + rapport Sprint 11 + validation manuelle mobile/desktop par l'utilisateur avant de démarrer le Sprint 12.

---

### Sprint 12 — Challenges et parcours de progression

#### Objectif
Permettre à l'utilisateur de définir et suivre des challenges mesurables (avec durée et objectifs raisonnables et configurables) ainsi que des parcours de progression organisés en étapes, avec suivi fiable des statuts, dates et étapes terminées.

#### Fonctionnalités incluses
- **Challenges mesurables** :
  - Création et configuration de challenges avec titre, description, type d'objectif (lié aux données NutriFit existantes — ex. jours d'hydratation atteints, séances hebdomadaires, séances combat, suivi repas — ou compteur manuel), cible numérique raisonnable et configurable, unité, date de début et durée / date de fin.
  - Garde-fous de modération (bornes raisonnables sur durée et cibles, aucune injonction extrême ou perte de poids dangereuse).
  - Suivi de progression (pourcentage, avancement jour par jour ou cumulé), gestion des statuts (`DRAFT`, `ACTIVE`, `PAUSED`, `COMPLETED`, `ABANDONED`) et journal des validations.
- **Parcours de progression en étapes** :
  - Création/utilisation de parcours structurés en étapes ordonnées (ex. « Régularité hydratation 14 jours », « Bases Boxe sur 4 semaines », parcours personnalisés).
  - Statut par étape (`TODO`, `IN_PROGRESS`, `COMPLETED`, `SKIPPED`), date de complétion, notes et calcul automatique de l'avancement global du parcours.
  - Historique des challenges et parcours terminés avec dates réelles de début et fin.

#### Fonctionnalités exclues
- Classements publics, partage social ou compétition multi-joueurs.
- Coaching médical ou génération automatique de programmes restrictifs par IA.
- Notifications push natives (réservées au Sprint 13 si retenues).

#### Dépendances
- **Sprints 4, 5, 6** : Repas, entraînements, hydratation et poids en base Prisma (pour les challenges adossés aux métriques réelles).
- **Sprint 7** : Authentification et isolation utilisateur.
- **Sprint 11** (optionnel) : Permet aussi d'adosser un challenge aux séances de sports de combat.

#### Impacts techniques & Stitch
- **Modèle de données (migration Prisma dédiée)** :
  - `Challenge` (`id`, `userId`, `title`, `description`, `metricType`, `targetValue`, `unit`, `startDate`, `endDate`, `status`, `createdAt`, `updatedAt`, `@@index([userId, status])`).
  - `ChallengeLog` (`id`, `userId`, `challengeId`, `dayDate`, `value`, `notes`, `loggedAt`, `@@index([userId, challengeId, dayDate])`).
  - `Journey` (`id`, `userId`, `title`, `description`, `category`, `status`, `startedAt`, `completedAt`, `createdAt`, `updatedAt`, `@@index([userId, status])`).
  - `JourneyStep` (`id`, `userId`, `journeyId`, `orderIndex`, `title`, `description`, `status`, `completedAt`, `notes`, `@@index([userId, journeyId, orderIndex])`).
- **API Route Handlers** :
  - `GET / POST` `/api/challenges`, `GET / PATCH / DELETE` `/api/challenges/[id]`, `POST` `/api/challenges/[id]/logs`.
  - `GET / POST` `/api/journeys`, `GET / PATCH / DELETE` `/api/journeys/[id]`, `PATCH` `/api/journeys/[id]/steps/[stepId]`.
- **UI & références Design (Figma)** :
  - **Figma officiel (`M4QNNUna1Ti3B0ZI8rKPFU`)** — 3 écrans dédiés (1 Desktop `1280px` + 2 Mobile `390px`) :
    - `2001:1095` — *Challenges & Parcours — NutriFit* (`/challenges` & `/journeys` Desktop)
    - `2001:110` — *Challenges & Défis Mobile* (`/challenges` Mobile)
    - `2001:641` — *Détail du Challenge — Hydratation* (`/challenges/[id]` Mobile/Desktop)
  - Implémentés avec les composants et tokens *Vitality Core* (`Progress`, `Badge`, `Card`, `Dialog`, `EmptyState`).

#### Tâches
1. Ajouter la migration Prisma (`Challenge`, `ChallengeLog`, `Journey`, `JourneyStep`).
2. Implémenter la logique métier déterministe de calcul de progression (auto depuis les données existantes ou via `ChallengeLog`, détection de complétion, transitions de statuts et dates).
3. Implémenter validations serveur Zod (durées cohérentes `endDate >= startDate`, objectifs configurables dans des bornes raisonnables).
4. Créer les repositories isolés par `userId` et les Route Handlers API.
5. Construire les écrans `/challenges` et `/journeys` (desktop & mobile, clair/sombre, états vides/loading/erreur).
6. Écrire tests unitaires, d'intégration DB/API et Playwright E2E.

#### Tests automatisés
- **Vitest (unitaires)** : calcul du pourcentage de progression (borné 0–100 %), validation `endDate >= startDate`, transitions de statut challenge et parcours, calcul d'avancement des étapes et date de complétion automatique quand toutes les étapes sont terminées.
- **Vitest (intégration DB/API)** : CRUD challenges/logs/parcours/étapes, persistance des statuts et dates, cascade de suppression, isolation stricte User A/B.
- **Playwright E2E (desktop & mobile)** : création d'un challenge configurable, enregistrement d'une progression, vérification de la barre de progression ; création d'un parcours en 3 étapes, validation successive des étapes jusqu'au statut `COMPLETED`.

#### Tests manuels
1. Créer un challenge d'hydratation sur 7 jours et un challenge manuel, puis mettre en pause et reprendre un challenge.
2. Créer un parcours personnalisé en plusieurs étapes, cocher/décocher une étape et vérifier la mise à jour des dates et du statut global.
3. Tester les états vides, le thème clair/sombre et le responsive mobile.

#### Critères d'acceptation
- Les challenges possèdent des objectifs mesurables, raisonnables, configurables et des dates validées.
- Les parcours gèrent correctement l'ordre des étapes, leur statut individuel, leur date de complétion et l'avancement global.
- Toutes les données sont strictement isolées par utilisateur et testées (Vitest + Playwright).

#### Gate de validation utilisateur
Tests automatisés (lint, typecheck, Vitest, build, Playwright) verts + rapport Sprint 12 + validation utilisateur avant de démarrer le Sprint 13 (ex-Sprint 10).

---

## 3. Décisions produit ouvertes (réponse utilisateur attendue)

1. **Source de données alimentaires pour le Scanner (Sprint 10)** :
   - *Option A (recommandée)* : **Open Food Facts API** (gratuite, couverture EAN/UPC forte en France/Europe) + cache local + confirmation utilisateur obligatoire (valeurs manquantes laissées à `null`).
   - *Option B* : **Open Food Facts + table CIQUAL locale** (pour compléter sur les aliments bruts).
   - *Option C* : **Catalogue local uniquement** (recherche code-barres uniquement parmi tes aliments déjà enregistrés + saisie manuelle).
2. **QR codes dans le Scanner (Sprint 10)** : souhaites-tu limiter le support QR aux **QR GS1 Digital Link** (contenant un code GTIN/EAN produit), ou aussi un format QR interne NutriFit ?
3. **Bibliothèque caméra navigateur (Sprint 10)** : accord de principe pour une librairie légère type `html5-qrcode` ou `@zxing/browser` (avec utilisation prioritaire de l'API native `BarcodeDetector` si disponible + fallback saisie manuelle) — à confirmer au démarrage du Sprint 10.
4. **Placement dans la roadmap** : confirmer l'ordre **Sprints 4→9 inchangés, puis 10 (Scanner), 11 (Sports de combat), 12 (Challenges & parcours), 13 (ex-Sprint 10 : IA/options/durcissement)**, ou indiquer si tu souhaites avancer l'un des 3 modules avant le déploiement (Sprint 9).

---

## 4. Historique des révisions de la roadmap

- **29/11/2026 (v2)** : Intégration de la référence Figma officielle (`https://www.figma.com/design/M4QNNUna1Ti3B0ZI8rKPFU/Nutrifit`) avec inventaire des 10 nouveaux écrans mappés aux Sprints 10 (3 écrans Scanner), 11 (4 écrans Sports de combat) et 12 (3 écrans Challenges & parcours).
- **29/11/2026** : Ajout des Sprints 10 (Scanner alimentaire), 11 (Tracker sports de combat) et 12 (Challenges & parcours). Renumérotation de l'ancien Sprint 10 (Fonctions optionnelles et durcissement) en **Sprint 13** sans modification de son contenu. Aucune modification des Sprints 0 à 9 ni du code applicatif.
