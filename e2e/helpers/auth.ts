import { expect, type Page } from '@playwright/test';

export const DEMO_EMAIL = 'demo@nutrifit.local';
export const DEMO_PASSWORD = 'DemoNutriFit2026!';

/**
 * Authentifie le contexte Playwright courant avec le compte démo seedé
 * via le véritable endpoint `POST /api/auth/login` (cookie HttpOnly signé `jose`).
 */
export async function loginAsDemoUser(page: Page): Promise<void> {
  const response = await page.request.post('/api/auth/login', {
    data: {
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      rememberMe: false,
    },
  });
  expect(response.status(), 'Connexion compte démo E2E').toBe(200);
}
