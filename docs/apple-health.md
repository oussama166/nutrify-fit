# Apple Santé (Apple Health) & NutriFit — Guide d'intégration web

## 1. Limite technique réelle (transparence plateforme)

Apple ne met **aucune API HealthKit** à disposition des navigateurs web (Safari iOS inclus). Une application web ne peut donc pas lire automatiquement la base Apple Santé en arrière-plan sans application iOS native compilée avec Xcode.

NutriFit ne prétend pas disposer d'une synchronisation HealthKit native directe. En revanche, deux méthodes concrètes, sûres et testées permettent d'alimenter NutriFit depuis Apple Santé sur iPhone :

1. **Synchronisation automatisée via Raccourcis iOS (recommandé)** — réutilise l'API HTTPS sécurisée du Sprint 8 (`/api/v1/shortcut/*`).
2. **Import ponctuel d'un extrait XML ou JSON Apple Santé** — directement dans `/settings` (section **Apple Santé**).

---

## 2. Synchronisation automatisée via Raccourcis iOS (iPhone)

### Prérequis
1. Connectez-vous à votre instance HTTPS NutriFit et ouvrez `/settings`.
2. Créez un jeton dédié dans **API Apple Shortcuts** (`nf_sc_...`) et copiez-le.

### Exemple A — Envoyer la dernière pesée Apple Santé chaque matin
1. Ouvrez l'app **Raccourcis** sur iPhone → **Automatisation** → **+** → **Heure de la journée** (ex. 08:30, tous les jours).
2. Ajoutez l'action **Trouver des échantillons de santé** :
   - Type : **Poids**
   - Trier par : **Date de début** (plus récent en premier)
   - Limiter : **1 échantillon**
3. Ajoutez l'action **Obtenir le contenu de l'URL** :
   - URL : `https://<votre-domaine>/api/v1/shortcut/weight`
   - Méthode : `POST`
   - En-têtes :
     - `Authorization` : `Bearer nf_sc_...`
     - `Content-Type` : `application/json`
     - `Idempotency-Key` : `ah-weight-<Date de début de l'échantillon>` (évite tout doublon)
   - Corps JSON :
     - `weight` : valeur de l'échantillon
     - `unit` : `KG`
     - `notes` : `Apple Santé`

### Exemple B — Envoyer l'hydratation du jour
Même principe avec **Trouver des échantillons de santé** → Type **Eau** vers `POST /api/v1/shortcut/water` (`amount`, `unit: "ML"`).

---

## 3. Import manuel d'un extrait Apple Santé dans `/settings`

1. Ouvrez `/settings` → carte **Apple Santé**.
2. Sélectionnez un fichier `.xml` (extrait contenant des balises `<Record type="HKQuantityTypeIdentifierBodyMass" .../>` ou `HKQuantityTypeIdentifierDietaryWater`) ou un `.json` (`{ "records": [...] }`), jusqu'à **2 Mo** et **500 enregistrements** par import.
3. NutriFit affiche d'abord un **aperçu** du nombre de pesées et prises d'eau détectées (`dryRun: true`).
4. Cliquez sur **Confirmer l'import** : chaque mesure est dédupliquée automatiquement via une clé d'idempotence (`ah:weight:...` / `ah:water:...`), ce qui permet de ré-importer un fichier sans créer de doublons.
