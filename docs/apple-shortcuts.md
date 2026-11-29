# API Apple Shortcuts — Guide de configuration NutriFit

NutriFit expose une API HTTPS dédiée (`/api/v1/shortcut/*`) permettant d'enregistrer rapidement votre hydratation, votre poids, vos repas et vos séances d'entraînement depuis l'application **Raccourcis (Shortcuts)** sur iPhone, iPad ou Mac, ou de consulter votre résumé quotidien.

> **Sécurité importante**
> - N'embarquez **jamais** une clé Turso, un cookie de session ou votre mot de passe dans un raccourci Apple.
> - Utilisez exclusivement un **token dédié Apple Shortcuts** (`nf_sc_...`), lié à votre compte, stocké haché (HMAC-SHA256) côté serveur et **révocable à tout moment** depuis `/settings`.
> - Utilisez une URL **HTTPS** dès que NutriFit est déployé (Sprint 9).

---

## 1. Générer ou révoquer un token

1. Connectez-vous sur NutriFit et ouvrez **Paramètres & Sécurité** (`/settings`).
2. Dans la carte **API Apple Shortcuts**, saisissez un nom explicite (ex. `iPhone — Hydratation`), choisissez une durée d'expiration (ex. `90 jours`) et cliquez sur **Générer**.
3. Copiez immédiatement le token (`nf_sc_...`) : **il n'est affiché qu'une seule fois**.
4. En cas de perte ou de doute, cliquez sur **Révoquer** sur la ligne correspondante : toutes les requêtes utilisant ce token retourneront immédiatement `401 TOKEN_REVOKED`.

---

## 2. Configurer un raccourci iPhone avec « Obtenir le contenu de l’URL »

Dans l'application **Raccourcis** sur iPhone :

1. Créez un nouveau raccourci (ex. *Ajouter 500 ml d'eau NutriFit*).
2. Ajoutez l'action **« Obtenir le contenu de l’URL »** (*Get Contents of URL*).
3. Renseignez l'URL complète :
   - En production : `https://<votre-domaine>/api/v1/shortcut/water`
   - En test local (sur le même réseau) : `http://<ip-locale>:3000/api/v1/shortcut/water`
4. Dépliez les options avancées :
   - **Méthode** : `POST` (ou `GET` pour `/today`)
   - **En-têtes** :
     - `Authorization` : `Bearer nf_sc_VOTRE_TOKEN`
     - `Content-Type` : `application/json` (pour les `POST`)
     - `Idempotency-Key` *(recommandé)* : une clé unique par action (ex. `water-2026-10-24-0830` ou un UUID généré par le raccourci) pour éviter tout doublon en cas de coupure réseau.
   - **Corps de la requête** : `JSON` (puis ajoutez les champs décrits ci-dessous).
5. Ajoutez l'action **« Afficher une notification »** ou **« Obtenir la valeur du dictionnaire »** pour lire la réponse JSON.

---

## 3. Protection anti-doublon (Idempotence) & Limites

- **Idempotence** : vous pouvez fournir une clé d'idempotence (1 à 128 caractères `A-Za-z0-9._:-`) soit dans l'en-tête HTTP `Idempotency-Key`, soit dans le champ JSON `idempotencyKey`.
  - Premier appel : crée l'enregistrement et retourne **HTTP `201`** avec `"duplicate": false`.
  - Appels suivants avec la même clé pour le même utilisateur : ne crée **aucun doublon** et retourne **HTTP `200`** avec `"duplicate": true` et l'enregistrement existant.
- **Rate limiting** : limité à **60 requêtes par minute** par token/IP (`429 RATE_LIMITED`).

---

## 4. Référence des 5 endpoints & payloads prêts à tester

### A. `POST /api/v1/shortcut/water` — Enregistrer une prise d'eau

| Champ | Type | Requis | Notes |
| :--- | :--- | :--- | :--- |
| `amount` | `number` | Oui | Strictement positif (`<= 10000`) |
| `unit` | `"ML" \| "OZ"` | Non | Défaut : `"ML"` (converti côté serveur en ml) |
| `dayDate` | `"YYYY-MM-DD"` | Non | Défaut : aujourd'hui dans le fuseau horaire du profil |
| `label` | `string \| null` | Non | Ex. `"Gourde sport"` (défaut : `"Apple Shortcut"`) |
| `idempotencyKey` | `string` | Non | Ou via en-tête `Idempotency-Key` |

```bash
curl -X POST "http://localhost:3000/api/v1/shortcut/water" \
  -H "Authorization: Bearer nf_sc_VOTRE_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: water-2026-10-24-001" \
  -d '{
    "amount": 500,
    "unit": "ML",
    "label": "Gourde après séance"
  }'
```

---

### B. `POST /api/v1/shortcut/weight` — Enregistrer une pesée

| Champ | Type | Requis | Notes |
| :--- | :--- | :--- | :--- |
| `weight` | `number` | Oui | Strictement positif (`<= 600`) |
| `unit` | `"KG" \| "LB"` | Non | Défaut : `"KG"` (converti côté serveur en kg) |
| `dayDate` | `"YYYY-MM-DD"` | Non | Défaut : aujourd'hui dans le fuseau du profil |
| `notes` | `string \| null` | Non | Max 300 caractères |
| `idempotencyKey` | `string` | Non | Ou via en-tête `Idempotency-Key` |

```bash
curl -X POST "http://localhost:3000/api/v1/shortcut/weight" \
  -H "Authorization: Bearer nf_sc_VOTRE_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: weight-2026-10-24-am" \
  -d '{
    "weight": 73.9,
    "unit": "KG",
    "notes": "Pesée matinale à jeun"
  }'
```

---

### C. `POST /api/v1/shortcut/food` — Enregistrer un aliment consommé

Deux modes déterministes (aucune calorie ni macro n'est jamais inventée) :
1. **Via le catalogue (`foodId` ou `foodName` exact)** : les calories et macros sont calculées côté serveur et figées en snapshot sur `FoodEntry`.
2. **Via saisie directe (`foodName` + `calories` explicite)** : les macros non fournies restent `null` (distinctes de `0`).

| Champ | Type | Requis | Notes |
| :--- | :--- | :--- | :--- |
| `foodId` | `string` | Conditionnel | ID d'un aliment du catalogue utilisateur |
| `foodName` | `string` | Conditionnel | Requis si `foodId` est absent |
| `quantity` | `number` | Oui | Quantité consommée (`> 0`) |
| `unit` | `"G" \| "ML" \| "UNIT" \| "PORTION" \| "TBSP" \| "TSP" \| "CUP"` | Non | Défaut : `"PORTION"` |
| `mealCategory` | `"BREAKFAST" \| "LUNCH" \| "DINNER" \| "SNACK"` | Non | Défaut : `"SNACK"` |
| `dayDate` | `"YYYY-MM-DD"` | Non | Défaut : aujourd'hui (fuseau profil) |
| `calories`, `proteinG`, `carbsG`, `fatG`, `fiberG` | `number \| null` | Optionnel | Requis (`calories`) si aliment hors catalogue |

```bash
# Exemple 1 : aliment du catalogue (calcul déterministe serveur)
curl -X POST "http://localhost:3000/api/v1/shortcut/food" \
  -H "Authorization: Bearer nf_sc_VOTRE_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: food-2026-10-24-lunch-1" \
  -d '{
    "foodId": "demo-food-salmon-bowl",
    "quantity": 1,
    "unit": "PORTION",
    "mealCategory": "LUNCH"
  }'

# Exemple 2 : saisie directe avec valeurs explicites (glucides/lipides/fibres non renseignés -> null)
curl -X POST "http://localhost:3000/api/v1/shortcut/food" \
  -H "Authorization: Bearer nf_sc_VOTRE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "foodName": "Skyr nature 150g",
    "quantity": 150,
    "unit": "G",
    "mealCategory": "SNACK",
    "calories": 95,
    "proteinG": 15
  }'
```

---

### D. `POST /api/v1/shortcut/workout` — Enregistrer une séance d'entraînement

> NutriFit n'invente jamais de calories brûlées. Les statistiques de la séance reposent uniquement sur la durée, les séries, le tonnage et la distance enregistrés.

| Champ | Type | Requis | Notes |
| :--- | :--- | :--- | :--- |
| `title` | `string` | Oui | Nom de la séance |
| `category` | `"STRENGTH" \| "CARDIO" \| "MOBILITY" \| "OTHER"` | Non | Défaut : `"STRENGTH"` |
| `dayDate` | `"YYYY-MM-DD"` | Non | Défaut : aujourd'hui (fuseau profil) |
| `durationMin` | `integer` | Non | `1..1440` |
| `notes` | `string \| null` | Non | Max 500 caractères |
| `entries` | `Array` | Non | Validation conditionnelle par `exerciseType` |

```bash
curl -X POST "http://localhost:3000/api/v1/shortcut/workout" \
  -H "Authorization: Bearer nf_sc_VOTRE_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: workout-2026-10-24-run" \
  -d '{
    "title": "Footing matinal",
    "category": "CARDIO",
    "durationMin": 32,
    "entries": [
      {
        "exerciseName": "Course extérieure",
        "exerciseType": "CARDIO",
        "durationSec": 1920,
        "distanceKm": 6.2
      }
    ]
  }'
```

---

### E. `GET /api/v1/shortcut/today` — Consulter le résumé du jour

Paramètre query optionnel : `?date=YYYY-MM-DD` (défaut : journée courante dans le fuseau horaire du profil).

```bash
curl -X GET "http://localhost:3000/api/v1/shortcut/today" \
  -H "Authorization: Bearer nf_sc_VOTRE_TOKEN"
```

Exemple de réponse `200 OK` :

```json
{
  "summary": {
    "dayDate": "2026-10-24",
    "timezone": "Europe/Paris",
    "calories": {
      "consumed": 1680,
      "target": 2200,
      "remaining": 520,
      "hasUnknownEntries": false
    },
    "macros": {
      "proteinG": 115,
      "proteinTargetG": 140,
      "carbsG": 180,
      "carbsTargetG": 240,
      "fatG": 48,
      "fatTargetG": 65
    },
    "water": {
      "totalMl": 1750,
      "targetMl": 2500,
      "percentage": 70,
      "remainingMl": 750
    },
    "workout": {
      "today": {
        "id": "demo-workout-push",
        "title": "Push & Épaules Hypertrophie",
        "category": "STRENGTH",
        "durationMin": 48,
        "exerciseCount": 4,
        "totalSets": 13,
        "exercisesPreview": "Développé couché, Développé militaire, Dips lestés, Élévations latérales"
      },
      "weeklyCompleted": 1,
      "weeklyTarget": 4,
      "burnedCaloriesEstimated": null
    },
    "weight": {
      "latestKg": 74.2,
      "latestDayDate": "2026-10-24",
      "targetKg": 72,
      "deltaKg": -0.4
    }
  }
}
```

---

## 5. Codes d'erreur standardisés

| HTTP | Code | Signification |
| :--- | :--- | :--- |
| `400` | `INVALID_JSON` / `VALIDATION_ERROR` / `INVALID_IDEMPOTENCY_KEY` / `NUTRITION_VALUES_REQUIRED` | Payload JSON invalide, champ manquant ou unité incompatible |
| `401` | `TOKEN_MISSING` / `TOKEN_INVALID` / `TOKEN_REVOKED` / `TOKEN_EXPIRED` | Token absent, inconnu, révoqué ou expiré |
| `404` | `FOOD_NOT_FOUND` / `EXERCISE_NOT_FOUND` | Ressource introuvable dans le compte associé au token |
| `429` | `RATE_LIMITED` | Trop de requêtes (> 60 / min) |
