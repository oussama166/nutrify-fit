import { test, expect } from '@playwright/test';

test.describe('Sprint 12 — Challenges mesurables et parcours de progression en étapes', () => {
  test('parcours complet desktop & mobile : création challenge, progression, pause/reprise, complétion & parcours 3 étapes', async ({
    page,
    isMobile,
  }) => {
    const tag = `${isMobile ? 'mob' : 'desk'}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const email = `e2e-chal-${tag}@nutrifit.test`;
    const password = 'ChallengePass2026!';
    const challengeTitle = `Mobilité matinale ${tag}`;
    const journeyTitle = `Parcours Régularité ${tag}`;

    // 1. Inscription utilisateur isolé
    await page.goto('/register');
    await page.getByLabel('Nom complet').fill('Sami Challenge');
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/onboarding$/);

    // 2. Ouvrir /challenges et créer un challenge configurable (compteur manuel, cible 5)
    await page.goto('/challenges');
    await expect(
      page.getByRole('heading', { name: 'Challenges & parcours', exact: true })
    ).toBeVisible();

    await page.getByTestId('open-create-challenge-btn').click();
    await page.getByTestId('challenge-title-input').fill(challengeTitle);
    await page
      .getByTestId('challenge-metric-select')
      .selectOption('MANUAL_COUNT');
    await page.getByTestId('challenge-target-input').fill('5');
    await page.getByTestId('challenge-unit-input').fill('séances');
    await page.getByTestId('challenge-submit-btn').click();

    await expect(page.getByTestId('challenges-grid')).toContainText(
      challengeTitle
    );
    await expect(page.getByTestId('hub-kpi-active-challenges')).toHaveText('1');

    // 3. Ouvrir le détail du challenge -> enregistrer +2 -> vérifier 40 % -> pause/reprise -> +3 -> 100 % Terminé
    await page.getByRole('link', { name: challengeTitle }).click();
    await expect(page).toHaveURL(/\/challenges\/[^/]+$/);
    await expect(page.getByTestId('challenge-detail-status')).toHaveText(
      'En cours'
    );

    await page.getByTestId('challenge-log-value-input').fill('2');
    await page.getByTestId('challenge-log-notes-input').fill('Session 1');
    await page.getByTestId('challenge-log-submit-btn').click();

    await expect(page.getByTestId('challenge-detail-percent')).toHaveText(
      '40%'
    );
    await expect(page.getByTestId('challenge-detail-value')).toContainText(
      '2 / 5'
    );

    // Pause puis reprise
    await page.getByTestId('challenge-pause-btn').click();
    await expect(page.getByTestId('challenge-detail-status')).toHaveText(
      'En pause'
    );
    await page.getByTestId('challenge-resume-btn').click();
    await expect(page.getByTestId('challenge-detail-status')).toHaveText(
      'En cours'
    );

    // Complétion automatique en enregistrant +3 (total 5 / 5)
    await page.getByTestId('challenge-log-value-input').fill('3');
    await page.getByTestId('challenge-log-submit-btn').click();

    await expect(page.getByTestId('challenge-detail-percent')).toHaveText(
      '100%'
    );
    await expect(page.getByTestId('challenge-detail-status')).toHaveText(
      'Terminé'
    );

    // 4. Créer un parcours personnalisé en 3 étapes sur /journeys
    await page.goto('/journeys');
    await expect(
      page.getByRole('heading', { name: 'Parcours de progression', exact: true })
    ).toBeVisible();

    await page.getByTestId('open-create-journey-btn').click();
    const journeyTitleInput = page.getByTestId('journey-title-input');
    await journeyTitleInput.click();
    await journeyTitleInput.pressSequentially(journeyTitle);
    await expect(journeyTitleInput).toBeFocused();
    await expect(journeyTitleInput).toHaveValue(journeyTitle);
    await page.getByTestId('journey-category-input').fill('Habitudes');
    await page.getByTestId('journey-step-title-0').fill('Étape 1 — Hydratation');
    await page.getByTestId('journey-step-title-1').fill('Étape 2 — Journal');
    await page.getByTestId('journey-step-title-2').fill('Étape 3 — Bilan');
    await page.getByTestId('journey-submit-btn').click();

    // Redirigé vers /journeys/[id]
    await expect(page).toHaveURL(/\/journeys\/[^/]+$/);
    await expect(page.getByTestId('journey-detail-status')).toHaveText(
      'En cours'
    );
    await expect(page.getByTestId('journey-detail-percent')).toHaveText('0%');

    // Valider les 3 étapes successivement -> 33 % -> 67 % -> 100 % Terminé + date réelle
    await page.getByTestId('journey-step-complete-btn-0').click();
    await expect(page.getByTestId('journey-detail-percent')).toHaveText('33%');

    await page.getByTestId('journey-step-complete-btn-1').click();
    await expect(page.getByTestId('journey-detail-percent')).toHaveText('67%');

    await page.getByTestId('journey-step-complete-btn-2').click();
    await expect(page.getByTestId('journey-detail-percent')).toHaveText('100%');
    await expect(page.getByTestId('journey-detail-status')).toHaveText(
      'Terminé'
    );
    await expect(page.getByTestId('journey-completed-at')).toBeVisible();
  });
});
