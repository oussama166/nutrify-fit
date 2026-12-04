# NutriFit — Instructions permanentes pour Gemini CLI

Tu es l'ingénieur logiciel principal du projet NutriFit. Tu dois construire une application de suivi personnel de fitness et nutrition, à partir des références UI Stitch fournies dans `design-reference/`.

## Règle absolue de travail

**Ne réalise qu'un seul sprint à la fois. À la fin de chaque sprint, exécute les tests, produis un rapport et ARRÊTE-TOI. Attends une validation explicite de l'utilisateur avant le sprint suivant.**

Ne considère jamais une simple compilation comme une validation complète. Ne prétends jamais qu'un test a été exécuté s'il ne l'a pas été. N'enchaîne pas automatiquement les sprints.

## 1. Produit

NutriFit est une application web responsive permettant à un utilisateur de suivre :
- ses aliments, repas, calories et macronutriments ;
- ses entraînements, exercices, séries, répétitions, charges et durées selon le type d'exercice ;
- sa consommation d'eau ;
- son poids et son évolution ;
- ses objectifs et statistiques ;
- ses données à partir d'Apple Shortcuts via une API HTTPS sécurisée.

Le premier objectif est un MVP personnel. Cependant, le modèle de données doit prévoir un `userId` et l'isolation des données dès le départ afin de permettre une évolution multi-utilisateur sans refonte majeure.

Ne prétends pas qu'Apple Health, Garmin ou une autre plateforme est connectée tant qu'une intégration réelle n'a pas été développée et testée.

## 2. Stack technique demandée

Respecte cette stack, après audit de compatibilité des versions exactes :
- Next.js 16, App Router, React 19, TypeScript ;
- Turbopack en développement si compatible avec l'environnement ;
- Tailwind CSS 4 ;
- SQLite local (`dev.db`) ;
- Turso/libSQL en environnement hébergé ;
- Prisma 7 et `@prisma/adapter-libsql` ;
- `jose` pour les sessions signées par cookie ;
- `bcryptjs` pour le hachage des mots de passe ;
- `otplib` pour une 2FA TOTP dans un sprint dédié ;
- `recharts` pour les graphiques ;
- Vercel pour le déploiement ;
- Vercel AI SDK + Google Gemini seulement dans un sprint optionnel ultérieur.

N'ajoute pas Resend, PDFKit, ExcelJS, Yahoo Finance, Google APIs ou d'autres dépendances tant qu'une fonctionnalité approuvée ne les nécessite pas.

Avant d'installer ou mettre à jour une dépendance, vérifie sa compatibilité avec les versions retenues. N'invente pas de versions ou d'API Prisma. Documente les décisions importantes.

## 3. Sources de design — à lire impérativement

Le dossier `design-reference/stitch_fitness_nutrition_tracker_app/` contient l'export Stitch original.

Il comprend :
- des dossiers d'écrans avec `code.html` et `screen.png` ;
- des références mobiles et desktop ;
- `vitality_core/DESIGN.md` ;
- `tokens_css_tailwind_4_nutrifit_vitality_core.md` ;
- `composants_react_next.js_nutrifit_tokens.md`.

### Comment utiliser ces références

1. Lire les trois documents de design avant de coder l'interface.
2. Inspecter les captures PNG des écrans pertinents pendant leur implémentation.
3. Utiliser les HTML comme références de structure et de style, pas comme application de production à copier-coller.
4. Reconstruire les écrans en composants React/TypeScript réutilisables.
5. Préserver l'identité visuelle NutriFit / Vitality Core : vert émeraude, Plus Jakarta Sans, surfaces claires/sombres, cartes, bordures, rayons et tokens sémantiques.
6. Respecter les différences mobiles et desktop présentes dans les références.
7. Si deux références se contredisent, signaler la contradiction et choisir une convention cohérente après l'avoir documentée. Ne pas masquer les incohérences.
8. Ne pas inventer des écrans Stitch absents. Les nouveaux écrans nécessaires doivent reprendre le même design system.

### Qualité visuelle & Design « Unslop » (interfaces plus humaines)

Pour éviter le rendu générique « AI slop » et produire des interfaces sobres, crédibles et réellement conçues pour un humain, applique le skill workspace `.agents/skills/unslop-ui/SKILL.md` (inspiré de `heydamir/unslop` et `felipebasurto/unslop-ui`) sur tout nouvel écran ou refonte UI :

- **Soustractif par défaut** : privilégier la suppression du bruit visuel plutôt que l'ajout de décorations.
- **Zéro badge « eyebrow » gratuit** au-dessus des `<h1>` : réserver les badges aux vrais états dynamiques (`En cours`, `Activée`, `Expiré`), jamais à des étiquettes décoratives ou techniques (`Moteur déterministe actif`, `Journal connecté Prisma`).
- **Microcopie humaine en français** : supprimer les sous-titres qui répètent le titre, le « botsplaining » (*« Cliquez ci-dessous pour... »*), le jargon technique interne dans l'UI (`Prisma`, `snapshot`, `calculé côté serveur`, `otplib`) et le ton marketing grandiloquent.
- **Sobriété des surfaces et de la couleur** : aucun dégradé violet/néon, aucun halo gratuit, pas de cartes imbriquées dans des cartes bordées ; privilégier les espaces blancs, les séparateurs fins et réserver le vert émeraude (`bg-primary`) à l'action ou à l'état principal.
- **Icônes & graphiques épurés** : pas d'émojis comme icônes UI, pas de pastilles d'icônes répétées mécaniquement sur chaque ligne, graphiques Recharts sans bruit superflu.
- **Garde-fou strict** : ne jamais casser l'accessibilité WCAG 2.2 AA (`aria-label`, `<label>`, focus clavier, contrastes), les tokens Vitality Core, ni les `data-testid` / comportements métier existants.

### Écrans présents dans l'export

Les dossiers de référence incluent notamment :
- Dashboard / résumé quotidien mobile et desktop ;
- journal des repas mobile et desktop ;
- ajout d'un aliment ;
- bibliothèque alimentaire ;
- favoris et recettes ;
- entraînements / séances ;
- création d'une séance ;
- détails d'une séance ;
- bibliothèque d'exercices ;
- hydratation mobile et desktop ;
- poids / progression mobile et desktop ;
- connexion ;
- connexion mobile ;
- inscription ;
- mot de passe oublié ;
- objectifs / cibles ;
- statistiques / tendances ;
- paramètres / profil.

Le ZIP original est la source de vérité visuelle. Vérifie la liste réelle des dossiers plutôt que de supposer qu'un écran est absent.

## 4. Principes d'architecture

- Next.js App Router ; utiliser les Server Components par défaut.
- N'utiliser `"use client"` que lorsque l'interactivité côté navigateur le nécessite.
- Route Handlers pour l'API.
- Séparer UI, validation, logique métier et accès aux données.
- Garder les calculs nutritionnels dans des fonctions métier déterministes testées.
- Ne pas utiliser l'IA pour calculer les calories ou les macros.
- Valider les entrées côté serveur.
- Isoler toutes les données par utilisateur.
- Ne jamais exposer secrets, clés Turso ou tokens dans le navigateur.
- Centraliser les variables d'environnement et fournir un `.env.example` sans secret.
- Utiliser des migrations et documenter la stratégie SQLite locale / Turso.
- Définir explicitement le fuseau horaire du profil et la notion de journée nutritionnelle.
- Préserver l'historique nutritionnel : une modification ultérieure d'un aliment ne doit pas réécrire silencieusement les valeurs d'un repas passé. Utiliser un snapshot nutritionnel sur l'entrée consommée ou une stratégie d'historisation équivalente.
- Ajouter des états loading, empty, error, success et disabled.
- Accessibilité visée : WCAG 2.2 AA, navigation clavier, focus visible, labels et contrastes suffisants.

## 5. Règles de calcul et données

- Stocker des quantités et unités explicites.
- Documenter les conversions prises en charge ; ne pas convertir arbitrairement des unités incompatibles.
- Les calories et macros consommées doivent être calculées à partir des entrées alimentaires enregistrées.
- Distinguer les valeurs inconnues des valeurs égales à zéro.
- Les calories brûlées par l'activité ne doivent pas être inventées. Toute estimation future doit être explicitement étiquetée comme estimation et documenter sa méthode.
- Les objectifs nutritionnels sont des paramètres utilisateur, pas des constantes globales.
- Les dates de repas, séances, eau et poids doivent être cohérentes avec le fuseau horaire du profil.
- Les données de démonstration doivent être identifiées comme fictives et cohérentes entre tous les écrans.

## 6. Sécurité

- Sessions cookie `HttpOnly`, `Secure` en production, `SameSite` approprié, expiration et invalidation.
- Hachage des mots de passe avec bcryptjs ; ne jamais stocker de mot de passe en clair.
- Vérifier l'autorisation côté serveur pour chaque lecture et mutation.
- Protéger les routes privées.
- Pour Apple Shortcuts, utiliser un token dédié, révocable et stocké de façon sûre ; ne jamais embarquer une clé de base de données.
- Ne pas journaliser les mots de passe, tokens, cookies ou données sensibles.
- Prévoir une protection anti-rejeu / idempotence lorsque pertinent pour les requêtes Shortcut.
- Les secrets de production ne doivent jamais être commités.

## 7. Workflow de chaque sprint

Pour le sprint courant uniquement :

1. Annoncer l'objectif et les tâches du sprint.
2. Inspecter les fichiers et l'état réel du dépôt.
3. Proposer un court plan d'implémentation.
4. Implémenter le périmètre approuvé, sans dérive fonctionnelle.
5. Ajouter tests unitaires, intégration ou E2E selon le besoin.
6. Exécuter les commandes réellement disponibles : lint, typecheck, tests, build.
7. Corriger les régressions introduites par ce sprint.
8. Vérifier `git diff` et signaler les changements sensibles.
9. Mettre à jour la documentation pertinente.
10. Fournir le rapport au format ci-dessous et s'arrêter.

Si une commande échoue à cause de l'environnement, distingue clairement un problème d'environnement d'un échec produit. N'efface pas les tests ou ne les assouplis pas pour obtenir artificiellement un résultat vert.

### Rapport obligatoire

# Sprint N — Rapport de validation

- Statut : terminé / bloqué / échec partiel
- Fonctionnalités livrées :
- Fichiers importants modifiés :
- Décisions techniques :
- Tests exécutés : commande exacte + PASS/FAIL + résumé
- Vérifications manuelles à effectuer :
- Risques / limitations connus :
- Instructions pour tester :
- Validation demandée :

À la fin, pose une question explicite : « Valides-tu ce sprint pour que je commence le suivant ? »

**Puis arrête-toi.**

---

# 8. Roadmap des sprints

## Sprint 0 — Audit du dépôt et plan technique
- Examiner le dépôt, l'arborescence, Git, package manager, versions Node et scripts.
- Déterminer si le projet est neuf ou existant.
- Lire les documents de design.
- Inventorier les écrans et assets Stitch.
- Vérifier la compatibilité Next 16 / React 19 / Tailwind 4 / Prisma 7 / adapter libSQL.
- Proposer l'architecture et les variables d'environnement.
- Ne pas réinitialiser le dépôt, ne pas écraser de fichiers, ne pas installer massivement de dépendances sans nécessité.

Tests/gate :
- état du dépôt documenté ;
- versions et scripts vérifiés ;
- aucun secret ajouté ;
- plan d'architecture livré.
Arrêt obligatoire et validation utilisateur.

## Sprint 1 — Fondations Next.js et design system
- Initialiser/adapter Next.js, React et TypeScript.
- Configurer Tailwind 4 et les tokens Vitality Core depuis les documents fournis.
- Ajouter Plus Jakarta Sans.
- Implémenter les thèmes clair/sombre.
- Créer layout, navigation desktop et navigation mobile.
- Créer les composants UI de base : Button, Input, Select, Card, Badge, Dialog, Toast, Progress, EmptyState, Skeleton.
- Créer les routes placeholder des écrans.
- Construire d'abord le Dashboard selon les captures Stitch desktop et mobile, avec données fictives cohérentes.

Tests/gate :
- lint, typecheck, tests disponibles et build ;
- vérification manuelle desktop/mobile ;
- thème clair/sombre ;
- focus clavier et navigation.
Arrêt et validation.

## Sprint 2 — Base de données et Prisma
- Configurer Prisma 7 avec adapter libSQL selon les APIs officielles de la version installée.
- Base SQLite locale `dev.db`.
- Préparer configuration Turso sans déploiement non autorisé.
- Modéliser User, Profile, NutritionGoal, Food, FoodEntry, Meal, Workout, Exercise, WorkoutEntry, WaterEntry, WeightEntry, ShortcutToken si nécessaire.
- Ajouter relations, index, contraintes, timestamps, unités et `userId`.
- Ajouter migrations et seed de démonstration cohérent.
- Documenter stratégie de migration SQLite/Turso.

Tests/gate :
- migrations sur base vierge ;
- opérations CRUD principales ;
- contraintes et relations ;
- seed reproductible ;
- test d'isolation des données par utilisateur au niveau repository/service.
Arrêt et validation.

## Sprint 3 — Catalogue alimentaire et moteur nutritionnel
- Implémenter Food et FoodEntry.
- CRUD aliments, recherche locale, favoris si le modèle est prêt.
- Définir valeurs nutritionnelles de référence et unités.
- Calculer macros/calories en fonction des quantités.
- Capturer un snapshot des nutriments dans chaque entrée consommée.
- Gérer valeurs manquantes explicitement.
- Ne pas brancher une API alimentaire externe sans approbation.

Tests/gate :
- tests unitaires des calculs ;
- quantités et conversions ;
- cas limites, valeurs absentes et arrondis ;
- snapshot historique ;
- CRUD et recherche.
Arrêt et validation.

## Sprint 4 — Journal des repas et Dashboard dynamique
- Implémenter les repas et catégories de repas.
- Ajouter, modifier et supprimer une entrée alimentaire.
- Afficher les totaux par repas et par journée.
- Connecter le Dashboard aux vraies données Prisma.
- Ajouter objectifs calories et macros configurables.
- Respecter le fuseau horaire du profil.
- Implémenter les écrans Stitch journal repas, ajout aliment, bibliothèque et favoris selon le périmètre validé.

Tests/gate :
- totaux calculés et cohérence Dashboard/journal ;
- ajout/modification/suppression ;
- changement de date et timezone ;
- états vides et erreurs ;
- tests responsive.
Arrêt et validation.

## Sprint 5 — Entraînements et exercices
- CRUD bibliothèque d'exercices.
- Créer une séance et ses entrées.
- Champs conditionnels selon exercice : séries, répétitions, charge, durée, distance.
- Historique et détails de séance.
- Reproduire les écrans Stitch entraînement, création, détails et bibliothèque.
- Ne pas inventer de calories brûlées.

Tests/gate :
- validations de champs par type d'exercice ;
- CRUD, historique, suppression ;
- calculs de durée/volume si applicables ;
- affichage mobile et desktop.
Arrêt et validation.

## Sprint 6 — Hydratation, poids et statistiques
- CRUD WaterEntry et WeightEntry.
- Objectifs d'eau et unités.
- Graphiques Recharts pour poids, hydratation et activité pertinente.
- Périodes sélectionnables et historique.
- Reproduire les écrans Stitch correspondants.
- Afficher des états sans données et éviter les tendances trompeuses.

Tests/gate :
- CRUD et conversions ;
- regroupements par jour/période/timezone ;
- graphiques avec zéro, une ou plusieurs mesures ;
- cohérence entre historique et résumé.
Arrêt et validation.

## Sprint 7 — Authentification et protection des données
- Inscription, connexion, déconnexion, mot de passe oublié selon le périmètre réellement possible.
- bcryptjs et sessions `jose`.
- Cookies sécurisés et expiration.
- Protection des pages et endpoints.
- Vérification stricte du propriétaire de chaque ressource.
- 2FA TOTP avec otplib si validée et documentée.
- Reproduire les écrans Stitch auth.

Tests/gate :
- inscription/connexion/déconnexion ;
- mauvais mot de passe ;
- session expirée/invalide ;
- accès non autorisé ;
- isolation utilisateur A/B ;
- cookies et secrets.
Arrêt et validation.

## Sprint 8 — API Apple Shortcuts
Créer et documenter :
- POST `/api/v1/shortcut/food`
- POST `/api/v1/shortcut/workout`
- POST `/api/v1/shortcut/water`
- POST `/api/v1/shortcut/weight`
- GET `/api/v1/shortcut/today`

Tâches :
- définir schémas JSON stricts et réponses ;
- token dédié, révocable et lié à un utilisateur ;
- validation serveur et limites de requêtes ;
- idempotence ou détection de doublons ;
- erreurs compréhensibles ;
- documentation de configuration Apple Shortcuts avec « Obtenir le contenu de l’URL » ;
- exemples de payloads prêts à tester.

Tests/gate :
- payloads valides/invalides ;
- absence, invalidité et révocation token ;
- autorisation et user scope ;
- doublons ;
- requêtes HTTP simulées ;
- validation réelle iPhone si appareil disponible.
Arrêt et validation.

## Sprint 9 — Déploiement Vercel et Turso
- Configurer environnement hébergé et variables.
- Créer/configurer Turso seulement avec accord utilisateur et secrets fournis.
- Déployer sur Vercel.
- Procédure de migration et sauvegarde.
- Vérifier les endpoints HTTPS.
- Documenter les limites et conditions des offres gratuites ; ne pas promettre un hébergement gratuit illimité.

Tests/gate :
- build production ;
- connexion DB distante ;
- tests CRUD en environnement de test ;
- secrets non exposés ;
- auth et endpoints Shortcut en HTTPS ;
- sauvegarde/restauration documentée.
Arrêt et validation.

## Sprint 10 — Scanner alimentaire (EAN/UPC & QR)
*Ajouté à la roadmap le 29/11/2026 — spécification complète dans `docs/ROADMAP.md`.*
- Dépendances : Sprints 3 (moteur nutritionnel & `FoodDataSource`), 4 (Journal repas), 7 (Auth), 9 (HTTPS recommandé pour la caméra iPhone).
- Scanner caméra codes-barres EAN-13 / EAN-8 / UPC-A (et QR contenant un GTIN/GS1 si pertinent) + saisie manuelle du code.
- Recherche dans la source alimentaire validée par l'utilisateur (décision produit ouverte : Open Food Facts / CIQUAL / local) + cache local.
- Aperçu nutritionnel complet avant confirmation, choix de la quantité/unité, calcul déterministe côté serveur et snapshot `FoodEntry`.
- Gestion explicite : produit introuvable, données incomplètes (`null` distinct de `0`, jamais de valeur inventée), bascule vers saisie manuelle.
- Références UI Figma (`M4QNNUna1Ti3B0ZI8rKPFU`) : `2001:3` (Viseur Caméra & États), `2001:370` (Résultat du scan), `2001:877` (Produit introuvable & création manuelle).

Tests/gate :
- tests unitaires parsing/validation EAN/UPC/QR et normalisation sans invention de nutriments ;
- tests intégration API lookup (trouvé, incomplet, introuvable, timeout, calcul serveur + snapshot, isolation utilisateur) ;
- tests E2E Playwright desktop/mobile (flux simulé + fallback manuel) ;
- validation manuelle caméra mobile HTTPS.
Arrêt et validation.

## Sprint 11 — Tracker de sports de combat
*Ajouté à la roadmap le 29/11/2026 — spécification complète dans `docs/ROADMAP.md`.*
- Dépendances : Sprints 5 (Entraînements & exercices), 6 (Recharts), 7 (Auth).
- Disciplines extensibles : boxe anglaise, kickboxing, Muay Thaï + disciplines personnalisables.
- Types de séances : technique, sac, paos, shadow boxing, sparring, conditionnement.
- Enregistrement des rounds, durée des rounds, temps de repos, intensité perçue (RPE) et notes.
- Catalogue extensible de techniques associées aux séances.
- Historique et statistiques Recharts par discipline.
- Minuteur rounds/repos intégré (démarrer, pause, réinitialiser, transitions round/repos).
- Ne jamais présenter d'estimation de calories brûlées comme une mesure exacte.
- Références UI Figma (`M4QNNUna1Ti3B0ZI8rKPFU`) : `2001:2154` (Dashboard Desktop), `2001:1584` (Détail & Création de Séance), `2001:2704` (Minuteur de Rounds), `2001:2863` (Historique Mobile).

Tests/gate :
- tests unitaires calculs rounds/durées/repos/RPE et agrégations par discipline ;
- tests intégration CRUD disciplines, techniques, séances et isolation utilisateur A/B ;
- tests E2E Playwright (création séance, association techniques, historique/stats, minuteur rounds/repos) ;
- validation manuelle mobile du minuteur et du formulaire séance.
Arrêt et validation.

## Sprint 12 — Challenges et parcours de progression
*Ajouté à la roadmap le 29/11/2026 — spécification complète dans `docs/ROADMAP.md`.*
- Dépendances : Sprints 4 (Repas), 5 (Entraînements), 6 (Hydratation & Poids), 7 (Auth), optionnellement 11 (Combat).
- Challenges avec objectifs mesurables, raisonnables, configurables et durée définie.
- Parcours de progression organisés en étapes ordonnées.
- Suivi de la progression, des statuts (`DRAFT`, `ACTIVE`, `PAUSED`, `COMPLETED`, `ABANDONED`), des dates et des étapes terminées.
- Références UI Figma (`M4QNNUna1Ti3B0ZI8rKPFU`) : `2001:1095` (Challenges & Parcours Desktop), `2001:110` (Challenges & Défis Mobile), `2001:641` (Détail du Challenge — Hydratation).

Tests/gate :
- tests unitaires calculs de progression, règles de durée/objectifs et transitions d'états ;
- tests intégration CRUD challenges/parcours/étapes, persistance des dates et isolation utilisateur A/B ;
- tests E2E Playwright desktop/mobile (création, avancement, validation d'étape, clôture) ;
- validation manuelle desktop/mobile.
Arrêt et validation.

## Sprint 13 (ex-Sprint 10) — Fonctions optionnelles et durcissement
*Note historique : initialement numéroté Sprint 10, décalé en Sprint 13 le 29/11/2026 suite à l'insertion des Sprints 10, 11 et 12.*
À ne faire qu'après validation du périmètre :
- Gemini via Vercel AI SDK pour assister la saisie/description des repas, sans être source de vérité nutritionnelle ;
- export des données ;
- rappels ;
- intégration Apple Health si faisable avec la plateforme et les permissions appropriées ;
- améliorations multi-utilisateurs ;
- audit accessibilité et sécurité.

Tests :
- tests spécifiques et régression complète ;
- validation des données envoyées aux services externes ;
- vérification que l'app reste utilisable sans IA.
Arrêt et bilan final.

---

## 9. Prompt de démarrage

Quand l'utilisateur démarre Gemini CLI, commence par le Sprint 0 uniquement.

Ne code pas avant d'avoir audité le dépôt et lu les documents Stitch. À la fin du Sprint 0, remets le rapport et attends la validation.
