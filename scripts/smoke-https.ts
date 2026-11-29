/**
 * Vérification post-déploiement (HTTPS Vercel ou serveur local).
 * Usage :
 *   npm run verify:deploy -- https://votre-app.vercel.app
 * Optionnel :
 *   SMOKE_SHORTCUT_TOKEN="nf_sc_..." npm run verify:deploy -- https://votre-app.vercel.app
 */

const FORBIDDEN_PATTERNS = [
  'DATABASE_AUTH_TOKEN',
  'SESSION_SECRET',
  'SHORTCUT_TOKEN_PEPPER',
  'libsql://',
  'eyJhbGciOiJIUzI1NiJ9',
];

async function check(
  label: string,
  fn: () => Promise<void>
): Promise<boolean> {
  try {
    await fn();
    console.log(`PASS  ${label}`);
    return true;
  } catch (error) {
    console.error(
      `FAIL  ${label} -> ${error instanceof Error ? error.message : String(error)}`
    );
    return false;
  }
}

async function main() {
  const rawBaseUrl = process.argv[2] ?? process.env.VERIFY_BASE_URL;
  if (!rawBaseUrl) {
    console.error(
      'Usage: npm run verify:deploy -- <BASE_URL> (ex. https://nutrifit.vercel.app)'
    );
    process.exit(1);
  }

  const baseUrl = rawBaseUrl.replace(/\/+$/, '');
  const results: boolean[] = [];

  // 1. Endpoint /api/health
  results.push(
    await check('GET /api/health retourne 200 et database=connected sans secret', async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.status !== 200) {
        throw new Error(`Statut attendu 200, reçu ${res.status}`);
      }
      const text = await res.text();
      for (const pattern of FORBIDDEN_PATTERNS) {
        if (text.includes(pattern)) {
          throw new Error(`Motif sensible détecté dans /api/health : ${pattern}`);
        }
      }
      const json = JSON.parse(text);
      if (json.status !== 'ok' || json.database !== 'connected') {
        throw new Error(`Réponse inattendue : ${text}`);
      }
    })
  );

  // 2. Redirection route privée / -> /login + en-têtes sécurité
  results.push(
    await check('GET / redirige vers /login sans session et renvoie les en-têtes de sécurité', async () => {
      const res = await fetch(`${baseUrl}/`, { redirect: 'manual' });
      if (![307, 308, 302].includes(res.status)) {
        throw new Error(`Redirection attendue (307/308), reçu ${res.status}`);
      }
      const location = res.headers.get('location') ?? '';
      if (!location.includes('/login')) {
        throw new Error(`Location attendue vers /login, reçu "${location}"`);
      }
      if (res.headers.get('x-content-type-options') !== 'nosniff') {
        throw new Error('En-tête X-Content-Type-Options: nosniff manquant');
      }
      if (res.headers.get('x-frame-options') !== 'DENY') {
        throw new Error('En-tête X-Frame-Options: DENY manquant');
      }
    })
  );

  // 3. Page publique /login sans fuite de secret
  results.push(
    await check('GET /login répond 200 sans exposer aucun secret', async () => {
      const res = await fetch(`${baseUrl}/login`);
      if (res.status !== 200) {
        throw new Error(`Statut attendu 200, reçu ${res.status}`);
      }
      const html = await res.text();
      for (const pattern of FORBIDDEN_PATTERNS) {
        if (html.includes(pattern)) {
          throw new Error(`Fuite potentielle détectée dans /login : ${pattern}`);
        }
      }
    })
  );

  // 4. API métier protégée -> 401
  results.push(
    await check('GET /api/foods retourne 401 sans session', async () => {
      const res = await fetch(`${baseUrl}/api/foods`);
      if (res.status !== 401) {
        throw new Error(`Statut attendu 401, reçu ${res.status}`);
      }
    })
  );

  // 5. API Apple Shortcuts protégée -> 401 sans token
  results.push(
    await check('GET /api/v1/shortcut/today retourne 401 sans Bearer token', async () => {
      const res = await fetch(`${baseUrl}/api/v1/shortcut/today`);
      if (res.status !== 401) {
        throw new Error(`Statut attendu 401, reçu ${res.status}`);
      }
    })
  );

  // 6. Test optionnel authentifié Apple Shortcuts si SMOKE_SHORTCUT_TOKEN fourni
  const shortcutToken = process.env.SMOKE_SHORTCUT_TOKEN?.trim();
  if (shortcutToken) {
    results.push(
      await check('GET /api/v1/shortcut/today authentifié répond 200', async () => {
        if (!shortcutToken.startsWith('nf_sc_') || shortcutToken.length < 24) {
          throw new Error(
            `Format local SMOKE_SHORTCUT_TOKEN invalide (longueur=${shortcutToken.length}, doit commencer par "nf_sc_" sans chevrons < > ni "...").`
          );
        }
        const res = await fetch(`${baseUrl}/api/v1/shortcut/today`, {
          headers: { Authorization: `Bearer ${shortcutToken}` },
        });
        if (res.status !== 200) {
          const body = await res.json().catch(() => ({}));
          const detail = body.code ? ` (${body.code}: ${body.error ?? ''})` : '';
          throw new Error(`Statut attendu 200, reçu ${res.status}${detail}`);
        }
      })
    );
  }

  const passed = results.filter(Boolean).length;
  console.log(`\nRésumé smoke test (${baseUrl}) : ${passed}/${results.length} PASS`);
  if (passed !== results.length) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Erreur fatale smoke test :', error);
  process.exit(1);
});
