import { test, expect } from '@playwright/test';

test.describe('Sprint 14 — Onboarding dès la création de compte, diagnostic & plan personnalisé', () => {
  test('parcours complet desktop & mobile : inscription -> /onboarding (3 étapes) -> diagnostic -> objectifs & pesée appliqués', async ({
    page,
    isMobile,
  }) => {
    const tag = `${isMobile ? 'mob' : 'desk'}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const email = `e2e-onb-${tag}@nutrifit.test`;
    const password = 'OnboardingPass2026!';

    // 1. Inscription -> redirection immédiate vers /onboarding
    await page.goto('/register');
    await page.getByLabel('Nom complet').fill('Youssef Coach');
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();

    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(
      page.getByRole('heading', { name: 'Bilan personnalisé', exact: true })
    ).toBeVisible();

    // 2. Étape 1 : Morphologie (Homme, 30 ans, 180 cm, 82 kg -> cible 76 kg)
    await page.getByTestId('onboarding-sex-select').selectOption('MALE');
    await page.getByTestId('onboarding-age-input').fill('30');
    await page.getByTestId('onboarding-height-input').fill('180');
    await page.getByTestId('onboarding-weight-input').fill('82');
    await page.getByTestId('onboarding-target-weight-input').fill('76');
    await page.getByTestId('onboarding-next-btn').click();

    // 3. Étape 2 : Objectif perte de masse grasse + activité modérée
    await page.getByTestId('onboarding-goal-CUT').click();
    await page.getByTestId('onboarding-activity-MODERATE').click();
    await page.getByTestId('onboarding-dietary-notes').fill('Sans lactose');
    await page.getByTestId('onboarding-next-btn').click();

    // 4. Étape 3 : Sports de combat, 4 séances, 45 min, précaution genoux
    await page.getByTestId('onboarding-preference-select').selectOption('COMBAT');
    await page.getByTestId('onboarding-equipment-select').selectOption('COMBAT_CLUB');
    await page.getByTestId('onboarding-sessions-4').click();
    await page.getByTestId('onboarding-duration-45').click();
    await page.getByTestId('onboarding-constraints-input').fill('Genoux sensibles');
    await page.getByTestId('onboarding-submit-btn').click();

    // 5. Écran de diagnostic complet affiché (2 390 kcal/j, BMR 1800, TDEE 2790, plan 4 séances + adaptation genoux)
    await expect(
      page.getByRole('heading', { name: /Votre bilan & plan personnalisé/i })
    ).toBeVisible();
    await expect(page.getByTestId('diagnostic-calories-target')).toContainText(
      /2[\s\u202f\u00a0]390/
    );
    await expect(page.getByTestId('diagnostic-bmr')).toContainText('1800');
    await expect(page.getByTestId('diagnostic-tdee')).toContainText('2790');
    await expect(page.getByTestId('diagnostic-workout-plan')).toContainText(
      'Genoux ménagés'
    );
    await expect(page.getByTestId('onboarding-journey-link')).toBeVisible();

    // 6. Vérifier que les objectifs sont appliqués sur /goals et la pesée sur /weight
    await page.goto('/goals');
    await expect(page.getByTestId('goals-summary-calories')).toContainText(
      /2[\s\u202f\u00a0]390/
    );

    await page.goto('/weight');
    await expect(page.getByTestId('weight-latest-value')).toContainText('82');
  });
});
