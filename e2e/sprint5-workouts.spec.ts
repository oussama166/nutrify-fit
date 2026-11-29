import { test, expect } from '@playwright/test';
import { loginAsDemoUser } from './helpers/auth';

test.describe.serial('Sprint 5 — Entraînements, bibliothèque d’exercices et champs conditionnels', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDemoUser(page);
  });
  test('crée un exercice cardio, crée une séance mixte force+cardio, consulte les détails, puis nettoie', async ({
    page,
    isMobile,
  }) => {
    const tag = `${isMobile ? 'mob' : 'desk'}-${Date.now()}`;
    const cardioName = `Footing E2E ${tag}`;
    const workoutTitle = `Séance Hybride E2E ${tag}`;
    const workoutDate = isMobile ? '2026-12-22' : '2026-12-12';

    // 1. Bibliothèque d'exercices : créer un exercice CARDIO
    await page.goto('/workouts/exercises');
    await expect(
      page.getByRole('heading', { name: 'Bibliothèque d’exercices', exact: true })
    ).toBeVisible();

    await page.getByTestId('open-create-exercise-btn').click();
    const createDialog = page.getByRole('dialog', { name: /Créer un exercice/i });
    await expect(createDialog).toBeVisible();

    await createDialog.getByLabel(/Nom de l’exercice/i).fill(cardioName);
    await createDialog.getByLabel(/Type d’exercice/i).selectOption('CARDIO');
    await createDialog.getByLabel(/Groupe musculaire/i).fill('Endurance');
    await createDialog.getByTestId('save-exercise-submit').click();
    await expect(createDialog).toBeHidden();

    await page.getByTestId('exercise-search-input').fill(cardioName);
    const createdCard = page.locator('[data-testid^="exercise-card-"]', {
      hasText: cardioName,
    });
    await expect(createdCard).toBeVisible();

    // 2. Créer une séance mixte (Musculation + Cardio conditionnel)
    await page.goto('/workouts/new');
    await expect(
      page.getByRole('heading', {
        name: 'Nouvelle séance d’entraînement',
        exact: true,
      })
    ).toBeVisible();

    await page.getByTestId('workout-title-input').fill(workoutTitle);
    await page.getByTestId('workout-date-input').fill(workoutDate);
    await page.getByTestId('workout-duration-input').fill('50');

    // Premier exercice (STRENGTH) : 4 séries x 10 reps @ 60 kg => 2 400 kg
    const entry0 = page.getByTestId('workout-entry-card-0');
    await entry0.getByLabel(/Séries/i).fill('4');
    await entry0.getByLabel(/Répétitions/i).fill('10');
    await entry0.getByLabel(/Charge/i).fill('60');

    // Ajouter l'exercice cardio depuis la liste rapide
    await page
      .getByRole('button', { name: `Ajouter ${cardioName} à la séance` })
      .click();

    const entry1 = page.getByTestId('workout-entry-card-1');
    await expect(entry1.getByLabel(/Durée \(minutes\)/i)).toBeVisible();
    await expect(entry1.getByLabel(/Distance \(km\)/i)).toBeVisible();
    await entry1.getByLabel(/Durée \(minutes\)/i).fill('30');
    await entry1.getByLabel(/Distance \(km\)/i).fill('6');

    // Aperçu en temps réel déterministe
    await expect(page.getByTestId('builder-preview-volume')).toHaveText(/2\s*400 kg/);
    await expect(page.getByTestId('builder-preview-distance')).toHaveText('6 km');

    // Enregistrer la séance -> redirection vers /workouts/[id]
    await page.getByTestId('submit-workout-btn').click();
    await expect(page).toHaveURL(/\/workouts\/(?!new$)[^/]+$/);

    // 3. Vérifier la page détails de séance (aucune calorie inventée)
    await expect(page.getByRole('heading', { name: workoutTitle })).toBeVisible();
    await expect(page.getByTestId('detail-duration')).toHaveText('50 min');
    await expect(page.getByTestId('detail-volume')).toHaveText(/2\s*400 kg/);
    await expect(page.getByTestId('detail-sets')).toHaveText('4');
    await expect(page.getByTestId('detail-distance')).toHaveText('6 km');
    await expect(page.getByText(/Dépense calorique non estimée/i)).toBeVisible();

    // 4. Vérifier la présence dans l'historique /workouts
    await page.goto('/workouts');
    await expect(page.getByTestId('workouts-history-list')).toContainText(
      workoutTitle
    );

    // 5. Nettoyage : supprimer la séance puis l'exercice cardio créé en E2E
    await page
      .getByRole('button', { name: `Supprimer la séance ${workoutTitle}` })
      .click();
    await expect(page.getByTestId('workouts-history-list')).not.toContainText(
      workoutTitle
    );

    await page.goto('/workouts/exercises');
    await page.getByTestId('exercise-search-input').fill(cardioName);
    await page
      .getByRole('button', { name: `Supprimer ${cardioName}` })
      .click();
    await expect(createdCard).toBeHidden();
  });
});
