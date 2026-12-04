# Audit Sécurité & Accessibilité (WCAG 2.2 AA) — NutriFit (Sprint 13)

## 1. Sécurité applicative

| Domaine | Contrôle en place | Emplacement |
| :--- | :--- | :--- |
| **Mots de passe** | Hachage `bcryptjs` (12 rounds), jamais stockés ni journalisés en clair, changement protégé par rate-limit (`10 req / 15 min`). | `src/lib/auth/password.ts`, `src/app/api/auth/password/route.ts` |
| **Sessions** | JWT HS256 signé via `jose` dans un cookie `HttpOnly`, `SameSite=lax`, `Secure` en HTTPS/production, durée configurable. | `src/lib/auth/session.ts` |
| **2FA TOTP** | Authentification forte `otplib` configurable sur `/settings`, jeton temporaire `nf_2fa_pending`, vérification rate-limitée (`15 req / 10 min`). | `src/lib/auth/totp.ts`, `src/app/api/auth/2fa/verify/route.ts` |
| **Isolation multi-utilisateurs** | Chaque lecture et mutation filtre strictement par `userId` issu de la session serveur (`requireApiUserId` -> `401`). Isolation A/B couverte par tests d'intégration DB sur tous les domaines (aliments, repas, entraînements, eau/poids, auth, shortcuts, scanner, combat, challenges/parcours, export/rappels). | `src/lib/auth/current-user.ts`, `src/lib/services/*.integration.test.ts` |
| **Apple Shortcuts** | Jetons dédiés `nf_sc_*` hachés HMAC-SHA256 (`SHORTCUT_TOKEN_PEPPER`), révocables instantanément, `Idempotency-Key`, rate-limiting (`60 req / min`). | `src/lib/auth/shortcut-token.ts`, `src/app/api/v1/shortcut/*` |
| **En-têtes HTTP** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-DNS-Prefetch-Control: off`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, `Content-Security-Policy`, `Strict-Transport-Security` (production). | `next.config.ts` |
| **Export CSV/JSON** | Aucun secret (`passwordHash`, `totpSecret`, `tokenHash`) inclus dans l'export JSON ; neutralisation anti-CSV-injection (`=`, `+`, `-`, `@`, `\t`, `\r`) sur toutes les cellules CSV ; `Cache-Control: no-store`. | `src/lib/domain/export.ts`, `src/lib/services/export-service.ts`, `src/app/api/export/route.ts` |
| **Secrets & Env** | Audit automatique dans `validateServerEnv()` bloquant toute variable `NEXT_PUBLIC_*` contenant `SECRET`, `TOKEN`, `PASSWORD`, `PEPPER`, `PRIVATE` ou `API_KEY`. | `src/lib/env.ts` |

### Données transmises aux services externes

1. **Open Food Facts API v2 (Sprint 10, optionnel)** : uniquement le code-barres EAN/UPC recherché (aucune donnée personnelle utilisateur, cache serveur TTL 7 jours).
2. **Google Gemini via Vercel AI SDK (Sprint 13, 100 % optionnel)** : activé uniquement si `GOOGLE_GENERATIVE_AI_API_KEY` est définie côté serveur et uniquement lors d'une action explicite sur « Décrire un repas ». Seuls la phrase saisie et les noms/IDs/unités du catalogue alimentaire de l'utilisateur sont envoyés (jamais d'e-mail, poids, historique ou jeton). **Les calories et macros ne sont jamais calculées par l'IA** : elles proviennent toujours de `calculateFoodNutrition` sur le catalogue Prisma et sont confirmées par l'utilisateur avant persistance. L'application reste 100 % utilisable sans clé API.

---

## 2. Accessibilité (WCAG 2.2 AA)

| Critère | Vérification réalisée |
| :--- | :--- |
| **Navigation clavier & lien d'évitement** | Lien d'évitement « Aller au contenu principal » vérifié par Playwright (`e2e/sprint1.spec.ts`), focus visible sur tous les éléments interactifs (`focus-visible:outline`). |
| **Modales (`Dialog`)** | Attributs `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, fermeture par `Échap`, restauration du focus à la fermeture, maintien strict du focus dans les `<Input>` lors de la saisie (corrigé et verrouillé par test unitaire + E2E lettre par lettre). |
| **Formulaires & erreurs** | Chaque `Input` et `Select` associe `<label htmlFor>`, `aria-invalid`, `aria-describedby` et `role="alert"` pour les erreurs de validation. |
| **Barres de progression & états** | Composant `Progress` doté de `role="progressbar"`, `aria-label`, `aria-valuenow/min/max` ; toasts dotés de `role="status"` / `aria-live`. |
| **Contrastes & thèmes** | Tokens *Vitality Core* clairs et sombres (`.dark`) avec contrastes conformes sur texte principal, bordures et boutons primaires, sans dégradé néon ni texte illisible. |
| **Qualité visuelle (`unslop-ui`)** | Passe complète `U1`–`U12` appliquée sur tous les écrans existants et nouveaux (Sprints 1 à 13) : zéro badge décoratif gratuit au-dessus des `<h1>`, zéro émoji en icône UI, zéro jargon technique interne exposé à l'utilisateur. |
