import { test, expect } from '@playwright/test';

const PLACEHOLDER_ROUTES = [
  { path: '/meals', heading: 'Journal des repas' },
  { path: '/workouts', heading: 'Entraînements & Séances' },
  { path: '/water', heading: 'Hydratation quotidienne' },
  { path: '/weight', heading: 'Poids & Progression' },
  { path: '/goals', heading: 'Objectifs & Cibles' },
  { path: '/stats', heading: 'Statistiques & Tendances' },
  { path: '/settings', heading: 'Paramètres & Profil' },
  { path: '/login', heading: 'Connexion NutriFit' },
  { path: '/register', heading: 'Inscription NutriFit' },
  { path: '/forgot-password', heading: 'Mot de passe oublié' },
];

test.describe('Sprint 1 — Fondations UI, Thème & Navigation', () => {
  test('affiche le Dashboard avec données fictives cohérentes et navigation adaptée au viewport', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');

    await expect(page.getByRole('heading', { name: /Bonjour Thomas/i })).toBeVisible();
    await expect(page.getByTestId('calories-consumed')).toHaveText(/1\s*680/);
    await expect(page.getByTestId('water-total-liters')).toHaveText('1,75');
    await expect(page.getByTestId('water-percentage')).toHaveText('70%');

    // Aucune calorie brûlée inventée
    await expect(page.getByText(/Dépense calorique non estimée/i)).toBeVisible();

    const desktopSidebar = page.getByLabel('Navigation principale desktop');
    const mobileBottomNav = page.getByLabel('Navigation principale mobile');

    if (isMobile) {
      await expect(desktopSidebar).toBeHidden();
      await expect(mobileBottomNav).toBeVisible();
    } else {
      await expect(desktopSidebar).toBeVisible();
      await expect(mobileBottomNav).toBeHidden();
    }

    expect(pageErrors).toEqual([]);
  });

  test('bascule le thème clair / sombre (.dark) et persiste au rechargement', async ({
    page,
  }) => {
    await page.goto('/');

    const html = page.locator('html');
    const toggle = page.getByTestId('theme-toggle').locator('visible=true').first();

    // Force un état initial connu si système en dark
    const initiallyDark = await html.evaluate((el) => el.classList.contains('dark'));
    await toggle.click();

    await expect(html).toHaveClass(initiallyDark ? /^(?!.*\bdark\b).*$/ : /\bdark\b/);

    await page.reload();
    await expect(html).toHaveClass(initiallyDark ? /^(?!.*\bdark\b).*$/ : /\bdark\b/);
  });

  test('interactions Dashboard : ajout d’eau (+250 ml), validation d’un repas et Dialog clavier', async ({
    page,
  }) => {
    await page.goto('/');

    // 1. Ajout d'eau +250 ml
    await page.getByTestId('add-water-250').click();
    await expect(page.getByTestId('water-total-liters')).toHaveText('2,00');
    await expect(page.getByTestId('water-percentage')).toHaveText('80%');
    await expect(page.getByRole('status').first()).toContainText('+250 ml');

    // 2. Validation du dîner planifié -> 1 680 + 480 = 2 160 kcal
    await page.getByTestId('validate-meal-dinner').click();
    await expect(page.getByTestId('calories-consumed')).toHaveText(/2\s*160/);

    // 3. Ouverture / fermeture Dialog au clavier (Escape)
    await page.getByRole('button', { name: '+ Repas' }).click();
    const dialog = page.getByRole('dialog', { name: /Enregistrer un repas/i });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('toutes les routes placeholder répondent 200 et affichent leur titre', async ({
    page,
  }) => {
    for (const route of PLACEHOLDER_ROUTES) {
      const response = await page.goto(route.path);
      expect(response?.status(), `Route ${route.path}`).toBe(200);
      await expect(
        page.getByRole('heading', { name: route.heading, exact: true })
      ).toBeVisible();
    }
  });

  test('accessibilité clavier : lien d’évitement et focus visible', async ({
    page,
  }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'Aller au contenu principal' });
    await expect(skipLink).toBeFocused();
  });
});
