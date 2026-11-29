import { test, expect } from '@playwright/test';

const FORBIDDEN_SECRET_PATTERNS = [
  'DATABASE_AUTH_TOKEN',
  'SESSION_SECRET',
  'SHORTCUT_TOKEN_PEPPER',
  'libsql://',
];

test.describe('Sprint 9 — Santé production, en-têtes HTTP de sécurité & non-exposition des secrets', () => {
  test('expose /api/health (200 connected) sans secret et renvoie les en-têtes de sécurité', async ({
    page,
  }) => {
    const healthRes = await page.request.get('/api/health');
    expect(healthRes.status()).toBe(200);
    expect(healthRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(healthRes.headers()['x-frame-options']).toBe('DENY');
    expect(healthRes.headers()['referrer-policy']).toBe(
      'strict-origin-when-cross-origin'
    );

    const rawText = await healthRes.text();
    for (const pattern of FORBIDDEN_SECRET_PATTERNS) {
      expect(rawText).not.toContain(pattern);
    }

    const json = JSON.parse(rawText);
    expect(json.status).toBe('ok');
    expect(json.database).toBe('connected');
    expect(['sqlite', 'turso']).toContain(json.mode);
    expect(typeof json.timestamp).toBe('string');

    // Vérifier qu'aucun secret n'est présent dans le HTML public /login
    const loginRes = await page.request.get('/login');
    expect(loginRes.status()).toBe(200);
    expect(loginRes.headers()['x-frame-options']).toBe('DENY');
    const loginHtml = await loginRes.text();
    for (const pattern of FORBIDDEN_SECRET_PATTERNS) {
      expect(loginHtml).not.toContain(pattern);
    }
  });
});
