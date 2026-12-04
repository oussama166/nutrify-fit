import { test, expect } from '@playwright/test';
import { generateSync } from 'otplib';
import { DEMO_EMAIL } from './helpers/auth';

test.describe('Sprint 7 — Authentification, protection des routes, 2FA TOTP & isolation utilisateur', () => {
  test('bloque les routes privées et les endpoints API sans session, et affiche la page mot de passe oublié', async ({
    page,
  }) => {
    // 1. Accès privé redirige vers /login
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);
    await expect(
      page.getByRole('heading', { name: 'Connexion à NutriFit' })
    ).toBeVisible();

    // 2. API métier et /api/auth/me retournent 401 sans session
    const foodsRes = await page.request.get('/api/foods');
    expect(foodsRes.status()).toBe(401);

    const meRes = await page.request.get('/api/auth/me');
    expect(meRes.status()).toBe(401);

    // 3. Mauvais mot de passe rejeté sur /login
    await page.getByLabel('Adresse e-mail').fill(DEMO_EMAIL);
    await page.getByLabel('Mot de passe', { exact: true }).fill('MauvaisMotDePasse!');
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page.locator('form [role="alert"]')).toContainText(/incorrect/i);
    await expect(page).toHaveURL(/\/login/);

    // 4. Page /forgot-password accessible et honnête (aucun faux envoi d'e-mail)
    await page.goto('/forgot-password');
    await expect(
      page.getByRole('heading', { name: 'Mot de passe oublié' })
    ).toBeVisible();
    await expect(page.getByText(/Aucun fournisseur d’e-mail/i)).toBeVisible();
  });

  test('parcours complet : inscription, isolation stricte vs démo, profil, 2FA TOTP, déconnexion et reconnexion 2FA', async ({
    page,
    isMobile,
  }) => {
    const tag = `${isMobile ? 'mob' : 'desk'}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const email = `e2e-${tag}@nutrifit.test`;
    const password = 'E2ePassword2026!';
    const privateFoodName = `Quinoa Privé ${tag}`;

    // 1. Inscription d'un nouveau compte isolé
    await page.goto('/register');
    await expect(
      page.getByRole('heading', { name: 'Créer un compte NutriFit' })
    ).toBeVisible();

    await page.getByLabel('Nom complet').fill('Camille Test');
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();

    // Redirigé vers l'onboarding personnalisé dès la création du compte, puis passage vers le Dashboard vierge
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByTestId('onboarding-skip-link').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: /Bonjour Camille/i })).toBeVisible();
    await expect(page.getByTestId('calories-consumed')).toHaveText('0');

    // 2. Isolation stricte : aucun aliment démo visible sur /foods, puis création d'un aliment privé
    await page.goto('/foods');
    await expect(page.getByText(/Omelette avoine/i)).toHaveCount(0);

    await page.getByTestId('open-create-food-btn').click();
    const createDialog = page.getByRole('dialog', {
      name: /Créer un aliment personnalisé/i,
    });
    await createDialog.getByLabel(/Nom de l’aliment/i).fill(privateFoodName);
    await createDialog.getByLabel(/Catégorie/i).fill('Céréales');
    await createDialog.getByLabel(/Calories/i).fill('120');
    await createDialog.getByLabel(/Protéines/i).fill('4.4');
    await createDialog.getByLabel(/Glucides/i).fill('21');
    await createDialog.getByLabel(/Lipides/i).fill('1.9');
    await createDialog.getByTestId('save-food-submit').click();
    await expect(createDialog).toBeHidden();
    await expect(
      page.getByRole('heading', { name: privateFoodName })
    ).toBeVisible();

    // 3. Paramètres : mise à jour du nom + activation de la 2FA TOTP (otplib)
    await page.goto('/settings');
    await expect(
      page.getByRole('heading', { name: 'Paramètres & Sécurité' })
    ).toBeVisible();

    await page.getByLabel('Nom affiché').fill('Camille Vérifiée');
    await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
    await expect(page.getByRole('status').first()).toContainText(/enregistré/i);

    await page.getByRole('button', { name: 'Configurer la 2FA TOTP' }).click();
    const secretEl = page.getByTestId('totp-secret-value');
    await expect(secretEl).toBeVisible();
    const secret = (await secretEl.textContent())?.trim() ?? '';
    expect(secret.length).toBeGreaterThanOrEqual(16);

    const enableCode = generateSync({ secret });
    await page.getByLabel(/code à 6 chiffres/i).fill(enableCode);
    await page.getByRole('button', { name: 'Activer la 2FA' }).click();
    await expect(page.getByText('Activée', { exact: true })).toBeVisible();

    // 4. Déconnexion depuis /settings -> retour /login et protection immédiate
    await page
      .locator('main')
      .getByRole('button', { name: 'Se déconnecter' })
      .click();
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/foods');
    await expect(page).toHaveURL(/\/login/);

    // 5. Reconnexion avec défi 2FA (rejet code invalide puis acceptation code valide)
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(
      page.getByRole('heading', { name: 'Entrez votre code à 6 chiffres' })
    ).toBeVisible();

    const validLoginCode = generateSync({ secret });
    const wrongLoginCode = validLoginCode === '000000' ? '111111' : '000000';
    await page.getByLabel('Code TOTP (6 chiffres)').fill(wrongLoginCode);
    await page.getByRole('button', { name: 'Valider le code' }).click();
    await expect(page.locator('form [role="alert"]')).toContainText(/invalide/i);

    await page.getByLabel('Code TOTP (6 chiffres)').fill(validLoginCode);
    await page.getByRole('button', { name: 'Valider le code' }).click();

    // Retour sur le Dashboard authentifié (next=/foods redirigé ou /)
    await expect(page).not.toHaveURL(/\/login/);
    await page.goto('/foods');
    await expect(
      page.getByRole('heading', { name: privateFoodName })
    ).toBeVisible();

    // 6. Désactivation 2FA avec mot de passe
    await page.goto('/settings');
    await page.getByLabel('Mot de passe du compte').fill(password);
    await page.getByRole('button', { name: 'Désactiver la 2FA' }).click();
    await expect(page.getByText('Désactivée', { exact: true })).toBeVisible();
  });
});
