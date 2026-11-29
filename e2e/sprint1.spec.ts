import { test, expect } from '@playwright/test';
import { loginAsDemoUser } from './helpers/auth';

test.describe('Sprint 1 — Régression Fondations UI, Thème & Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDemoUser(page);
  });

  test('affiche le Dashboard connecté Prisma sur la journée seedée (2026-10-24) avec navigation adaptée au viewport', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/?date=2026-10-24');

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

    const initiallyDark = await html.evaluate((el) => el.classList.contains('dark'));
    await toggle.click();

    await expect(html).toHaveClass(initiallyDark ? /^(?!.*\bdark\b).*$/ : /\bdark\b/);

    await page.reload();
    await expect(html).toHaveClass(initiallyDark ? /^(?!.*\bdark\b).*$/ : /\bdark\b/);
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
