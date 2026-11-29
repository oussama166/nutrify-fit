import { test, expect } from '@playwright/test';
import { loginAsDemoUser } from './helpers/auth';

test.describe.serial('Sprint 4 — Journal des repas, Objectifs & Dashboard dynamique', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDemoUser(page);
  });
  test('parcours complet : ajout, modification, cohérence Dashboard, changement de date et suppression', async ({
    page,
    isMobile,
  }) => {
    // Dates disjointes par viewport afin d'éviter toute collision entre workers desktop et mobile
    const testDate = isMobile ? '2026-12-20' : '2026-12-10';
    const nextDate = isMobile ? '2026-12-21' : '2026-12-11';

    // 1. Ouvrir le journal sur une journée vierge
    await page.goto(`/meals?date=${testDate}`);
    await expect(
      page.getByRole('heading', { name: 'Journal des repas', exact: true })
    ).toBeVisible();
    await expect(page.getByTestId('journal-total-calories')).toHaveText('0');

    // 2. Ajouter un aliment au Petit-déjeuner (Omelette avoine = 520 kcal / portion)
    await page.getByTestId('add-to-BREAKFAST').click();
    const addDialog = page.getByRole('dialog', {
      name: /Ajouter un aliment au journal/i,
    });
    await expect(addDialog).toBeVisible();

    await addDialog.getByLabel('Aliment').selectOption('demo-food-oat-omelette');
    await addDialog.getByTestId('journal-add-quantity').fill('1');
    await addDialog.getByTestId('journal-confirm-add-btn').click();
    await expect(addDialog).toBeHidden();

    // Vérifier sous-total repas + total journée = 520 kcal
    await expect(page.getByTestId('meal-subtotal-BREAKFAST')).toHaveText('520 kcal');
    await expect(page.getByTestId('journal-total-calories')).toHaveText('520');

    // 3. Modifier la quantité (1 -> 2 portions => 1 040 kcal)
    const breakfastSection = page.getByTestId('meal-section-BREAKFAST');
    await breakfastSection
      .getByRole('button', { name: /Modifier Omelette avoine/i })
      .first()
      .click();

    const editDialog = page.getByRole('dialog', { name: /Modifier/i });
    await expect(editDialog).toBeVisible();
    await editDialog.getByTestId('journal-edit-quantity').fill('2');
    await editDialog.getByTestId('journal-confirm-edit-btn').click();
    await expect(editDialog).toBeHidden();

    await expect(page.getByTestId('meal-subtotal-BREAKFAST')).toHaveText('1040 kcal');
    await expect(page.getByTestId('journal-total-calories')).toHaveText(/1\s*040/);

    // 4. Vérifier la cohérence stricte sur le Dashboard (/?date=testDate)
    await page.goto(`/?date=${testDate}`);
    await expect(page.getByTestId('calories-consumed')).toHaveText(/1\s*040/);
    await expect(page.getByTestId('dashboard-protein-consumed')).toHaveText('68 g');

    // 5. Changer de date vers le jour suivant -> journée vide (0 kcal)
    await page.goto(`/meals?date=${testDate}`);
    await page.getByTestId('next-day-btn').click();
    await expect(page).toHaveURL(new RegExp(`date=${nextDate}`));
    await expect(page.getByTestId('journal-total-calories')).toHaveText('0');

    // Revenir au jour précédent et supprimer l'entrée de test pour garder la base propre
    await page.getByTestId('prev-day-btn').click();
    await expect(page).toHaveURL(new RegExp(`date=${testDate}`));
    await expect(page.getByTestId('journal-total-calories')).toHaveText(/1\s*040/);

    await page
      .getByTestId('meal-section-BREAKFAST')
      .getByRole('button', { name: /Supprimer Omelette avoine/i })
      .first()
      .click();

    await expect(page.getByTestId('journal-total-calories')).toHaveText('0');
  });

  test('modifie les objectifs nutritionnels sur /goals et vérifie la répercussion sur le Dashboard', async ({
    page,
    isMobile,
  }) => {
    // Exécute la mutation d'objectifs partagés uniquement sur desktop pour éviter les races entre workers parallèles
    test.skip(isMobile, 'Test de mutation d’objectifs globaux exécuté sur desktop');

    await page.goto('/goals');
    await expect(
      page.getByRole('heading', { name: 'Objectifs & Cibles', exact: true })
    ).toBeVisible();

    await page.getByTestId('input-calories-target').fill('2350');
    await page.getByTestId('save-goals-btn').click();
    await expect(page.getByTestId('goals-summary-calories')).toHaveText(/2\s*350 kcal/);

    await page.goto('/?date=2026-10-24');
    await expect(page.getByTestId('calories-target')).toHaveText(/2\s*350 kcal/);

    // Restaure la cible par défaut 2200 kcal
    await page.goto('/goals');
    await page.getByTestId('input-calories-target').fill('2200');
    await page.getByTestId('save-goals-btn').click();
    await expect(page.getByTestId('goals-summary-calories')).toHaveText(/2\s*200 kcal/);
  });
});
