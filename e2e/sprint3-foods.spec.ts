import { test, expect } from '@playwright/test';
import { loginAsDemoUser } from './helpers/auth';

test.describe.serial('Sprint 3 — Bibliothèque alimentaire & calculateur de portions', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDemoUser(page);
  });
  test('crée un aliment avec valeur nulle vs zéro, le recherche, calcule une portion, l’enregistre et le supprime', async ({
    page,
    browserName,
    isMobile,
  }) => {
    const suffix = `${browserName}-${isMobile ? 'mob' : 'desk'}-${Date.now()}`;
    const foodName = `Blanc de poulet E2E ${suffix}`;

    await page.goto('/foods');
    await expect(
      page.getByRole('heading', { name: 'Bibliothèque alimentaire', exact: true })
    ).toBeVisible();

    // 1. Création d'un aliment personnalisé (0g glucides, fibres laissées vides = inconnues)
    await page.getByTestId('open-create-food-btn').click();
    const createDialog = page.getByRole('dialog', {
      name: /Créer un aliment personnalisé/i,
    });
    await expect(createDialog).toBeVisible();

    await createDialog.getByLabel(/Nom de l’aliment/i).fill(foodName);
    await createDialog.getByLabel(/Catégorie/i).fill('Protéines');
    await createDialog.getByLabel(/Calories/i).fill('165');
    await createDialog.getByLabel(/Protéines/i).fill('31');
    await createDialog.getByLabel(/Glucides/i).fill('0');
    await createDialog.getByLabel(/Lipides/i).fill('3.6');
    // Fibres laissées vides volontairement (inconnu)

    await createDialog.getByTestId('save-food-submit').click();
    await expect(createDialog).toBeHidden();

    // 2. Recherche locale de l'aliment créé
    await page.getByTestId('foods-search-input').fill(foodName);
    const card = page.locator('[data-testid^="food-card-"]', {
      hasText: foodName,
    });
    await expect(card).toBeVisible();
    await expect(card).toContainText('165');
    await expect(card).toContainText('0 g');

    // 3. Ouvrir le calculateur de portion ("Ajouter à un repas")
    await card.getByRole('button', { name: /Ajouter à un repas/i }).click();
    const logDialog = page.getByRole('dialog', { name: new RegExp(foodName) });
    await expect(logDialog).toBeVisible();

    // Passer à 150 g -> 165 * 1.5 = 247.5 kcal, 31 * 1.5 = 46.5 g P
    await logDialog.getByTestId('log-quantity-input').fill('150');
    await expect(logDialog.getByTestId('live-calculated-calories')).toHaveText(
      '247.5 kcal'
    );
    await expect(logDialog.getByTestId('live-calculated-protein')).toHaveText(
      '46,5 g'
    );

    // Enregistrer dans le repas (POST /api/food-entries -> snapshot en base)
    await logDialog.getByTestId('confirm-log-food-btn').click();
    await expect(logDialog).toBeHidden();
    await expect(
      page.getByRole('status').filter({ hasText: /Entrée ajoutée au repas/i })
    ).toBeVisible();

    // 4. Nettoyage : supprimer l'aliment créé en E2E
    await card.getByRole('button', { name: new RegExp(`Supprimer ${foodName}`) }).click();
    await expect(card).toBeHidden();
  });
});
