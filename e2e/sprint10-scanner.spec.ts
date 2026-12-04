import { test, expect } from '@playwright/test';

test.describe('Sprint 10 — Scanner alimentaire (EAN/UPC/QR, introuvable -> création manuelle, re-scan & snapshot serveur)', () => {
  test('parcours complet : accès scanner, code invalide, produit introuvable -> création associée -> calcul serveur -> re-scan catalogue', async ({
    page,
    isMobile,
  }) => {
    const tag = `${isMobile ? 'mob' : 'desk'}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const email = `e2e-scan-${tag}@nutrifit.test`;
    const password = 'ScannerPass2026!';
    // Codes EAN-13 valides (préfixe interne 20, non présents sur Open Food Facts) disjoints desktop/mobile
    const customBarcode = isMobile ? '2099999000021' : '2099999000014';
    const testDate = isMobile ? '2026-11-28' : '2026-11-27';
    const productName = `Skyr Scanné ${tag}`;

    // 1. Inscription d'un utilisateur isolé
    await page.goto('/register');
    await page.getByLabel('Nom complet').fill('Lina Scanner');
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/onboarding$/);

    // 2. Accès au scanner depuis la bibliothèque alimentaire (/foods -> /foods/scan)
    await page.goto('/foods');
    await page.getByTestId('open-scanner-link').click();
    await expect(page).toHaveURL(/\/foods\/scan/);
    await expect(
      page.getByRole('heading', { name: 'Scanner un aliment', exact: true })
    ).toBeVisible();

    // 3. Rejet d'un code-barres avec clé de contrôle invalide
    await page.getByTestId('manual-barcode-input').fill('3017620422004');
    await page.getByTestId('manual-barcode-submit').click();
    await expect(page.getByTestId('barcode-lookup-error')).toContainText(
      /invalide/i
    );

    // 4. Recherche d'un code EAN-13 valide introuvable -> vue "Aliment non répertorié" (Figma 2001:877)
    await page.getByTestId('manual-barcode-input').fill(customBarcode);
    await page.getByTestId('manual-barcode-submit').click();

    await expect(
      page.getByRole('heading', { name: 'Aliment non répertorié dans la base' })
    ).toBeVisible();
    await expect(page.getByTestId('not-found-barcode-badge')).toContainText(
      customBarcode.slice(-6)
    );

    // 5. Création manuelle liée au code-barres (lipides = 0, fibres vides = null) + ajout 150 g au Petit-déjeuner
    await page.getByTestId('manual-food-name').fill(productName);
    await page.getByTestId('manual-food-calories').fill('58');
    await page.getByTestId('manual-food-protein').fill('11');
    await page.getByTestId('manual-food-carbs').fill('3.5');
    await page.getByTestId('manual-food-fat').fill('0');
    await page.getByTestId('manual-food-consumed-qty').fill('150');
    await page.getByLabel('Repas').selectOption('BREAKFAST');
    await page.getByLabel('Date').fill(testDate);

    await page.getByTestId('manual-food-submit-btn').click();

    // Redirigé vers /meals?date=... avec calcul déterministe serveur : 58 * 1.5 = 87 kcal
    await expect(page).toHaveURL(new RegExp(`/meals\\?date=${testDate}`));
    await expect(page.getByTestId('journal-total-calories')).toHaveText('87');

    // 6. Revenir au scanner depuis /meals -> produit dans "Derniers articles scannés" -> vue Résultat (Figma 2001:370)
    await page.getByTestId('journal-open-scanner-link').click();
    await expect(page).toHaveURL(/\/foods\/scan/);
    await expect(page.getByTestId('recent-scanned-list')).toContainText(
      productName
    );

    await page.getByTestId('manual-barcode-input').fill(customBarcode);
    await page.getByTestId('manual-barcode-submit').click();

    await expect(page.getByTestId('scanned-product-name')).toHaveText(productName);
    await expect(page.getByText('Mon catalogue')).toBeVisible();
    // Distinction stricte : Lipides = 0 g, Fibres = Non renseigné (null)
    await expect(page.getByTestId('scan-preview-fat')).toHaveText('0 g');
    await expect(page.getByTestId('scan-preview-fiber')).toHaveText('Non renseigné');
    await expect(page.getByTestId('missing-nutrients-banner')).toBeVisible();

    // Choisir 200 g (58 * 2 = 116 kcal) pour Collation -> total journée = 87 + 116 = 203 kcal
    await page.getByTestId('scan-quantity-input').fill('200');
    await expect(page.getByTestId('scan-preview-calories')).toHaveText('116 kcal');
    await page.getByTestId('scan-meal-SNACK').click();
    await page.getByTestId('confirm-scanned-food-btn').click();

    await expect(page).toHaveURL(new RegExp(`/meals\\?date=${testDate}`));
    await expect(page.getByTestId('journal-total-calories')).toHaveText('203');
  });
});
