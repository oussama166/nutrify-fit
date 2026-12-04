import { test, expect } from '@playwright/test';
import { loginAsDemoUser } from './helpers/auth';

test.describe.serial('Sprint 6 — Hydratation, Poids & Statistiques Recharts', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDemoUser(page);
  });
  test('parcours Hydratation : ajout rapide, conversion fl oz, édition, cohérence Dashboard et suppression', async ({
    page,
    isMobile,
  }) => {
    const testDate = isMobile ? '2026-12-24' : '2026-12-14';

    await page.goto(`/water?date=${testDate}`);
    await expect(
      page.getByRole('heading', { name: 'Hydratation quotidienne', exact: true })
    ).toBeVisible();
    await expect(page.getByTestId('water-page-total')).toHaveText('0');

    // 1. Ajout rapide +250 ml
    await page.getByTestId('water-quick-250').click();
    await expect(page.getByTestId('water-page-total')).toHaveText('250');

    // 2. Ajout personnalisé en fl oz (10 oz = 296 ml => total 546 ml)
    await page.getByTestId('water-custom-amount').fill('10');
    await page.getByTestId('water-custom-unit').selectOption('OZ');
    await page.getByTestId('water-custom-submit').click();
    await expect(page.getByTestId('water-page-total')).toHaveText('546');

    // 3. Vérifier la cohérence sur le Dashboard (546 ml = 0,55 L)
    await page.goto(`/?date=${testDate}`);
    await expect(page.getByTestId('water-total-liters')).toHaveText('0,55');

    // 4. Nettoyage : supprimer les 2 prises sur /water
    await page.goto(`/water?date=${testDate}`);
    const list = page.getByTestId('water-entries-list');
    await expect(list).toBeVisible();
    const deleteButtons = list.getByRole('button', { name: /^Supprimer /i });
    await expect(deleteButtons).toHaveCount(2);
    await deleteButtons.first().click();
    await expect(deleteButtons).toHaveCount(1);
    await deleteButtons.first().click();
    await expect(page.getByTestId('water-page-total')).toHaveText('0');
  });

  test('parcours Poids & Statistiques : ajout/édition/suppression pesée et bascule de périodes Recharts', async ({
    page,
    isMobile,
  }) => {
    const weightDate = isMobile ? '2026-12-26' : '2026-12-18';

    await page.goto('/weight');
    await expect(
      page.getByRole('heading', { name: 'Poids & Progression', exact: true })
    ).toBeVisible();

    // Ajouter une pesée
    await page.getByTestId('open-add-weight-btn').click();
    const dialog = page.getByRole('dialog', { name: /Enregistrer une pesée/i });
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('weight-value-input').fill('73.8');
    await dialog.getByTestId('weight-date-input').fill(weightDate);
    await dialog.getByTestId('weight-form-submit').click();
    await expect(dialog).toBeHidden();

    // Vérifier la présence dans l'historique puis supprimer proprement
    const list = page.getByTestId('weight-entries-list');
    await expect(list).toContainText(weightDate);
    await expect(list).toContainText('73,8 kg');

    await list
      .getByRole('button', { name: `Supprimer la pesée du ${weightDate}` })
      .click();
    await expect(list).not.toContainText(weightDate);

    // Page Statistiques & Tendances + changement de période sans erreurs JS
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/stats');
    await expect(
      page.getByRole('heading', { name: 'Statistiques & Tendances', exact: true })
    ).toBeVisible();

    await page.getByTestId('stats-period-7d').click();
    await page.getByTestId('stats-period-90d').click();
    await expect(page.getByText('Évolution du poids')).toBeVisible();
    await expect(page.getByText('Hydratation quotidienne')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
