import { test, expect } from '@playwright/test';

test.describe('Sprint 11 — Tracker de sports de combat (disciplines, techniques, séance, stats & minuteur)', () => {
  test('parcours complet desktop & mobile : catalogue, création séance, historique/KPI et minuteur rounds/repos', async ({
    page,
    isMobile,
  }) => {
    const tag = `${isMobile ? 'mob' : 'desk'}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const email = `e2e-combat-${tag}@nutrifit.test`;
    const password = 'CombatPass2026!';
    const sessionTitle = `Muay Thaï Paos ${tag}`;

    // 1. Inscription d'un compte isolé
    await page.goto('/register');
    await page.getByLabel('Nom complet').fill('Nadia Combat');
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/onboarding$/);

    // 2. Accès au module Sports de combat depuis /workouts (accessible mobile & desktop)
    await page.goto('/workouts');
    await page.getByTestId('open-combat-tracker-link').click();
    await expect(page).toHaveURL(/\/combat$/);
    await expect(
      page.getByRole('heading', { name: 'Sports de combat', exact: true })
    ).toBeVisible();
    // Vérification honnêteté : aucune calorie brûlée inventée
    await expect(
      page.getByText(/Dépense calorique non estimée automatiquement/i)
    ).toBeVisible();

    // 3. Ouvrir le catalogue Disciplines & techniques -> ajouter MMA et une technique Muay Thaï
    await page.getByTestId('combat-techniques-link').click();
    await expect(page).toHaveURL(/\/combat\/techniques$/);
    await expect(page.getByTestId('disciplines-list')).toContainText('Boxe anglaise');
    await expect(page.getByTestId('disciplines-list')).toContainText('Kickboxing');
    await expect(page.getByTestId('disciplines-list')).toContainText('Muay Thaï');

    await page.getByTestId('new-discipline-input').fill('MMA');
    await page.getByTestId('add-discipline-btn').click();
    await expect(page.getByTestId('disciplines-list')).toContainText('MMA');

    await page.getByLabel('Discipline', { exact: true }).selectOption({
      label: 'Muay Thaï',
    });
    await page.getByTestId('new-technique-input').fill('Low kick intérieur');
    await page.getByTestId('add-technique-btn').click();
    await expect(page.getByTestId('techniques-list')).toContainText(
      'Low kick intérieur'
    );

    // 4. Créer une séance Muay Thaï Paos (5 rounds x 180 s, 60 s repos, RPE 8)
    await page.goto('/combat/new');
    await page.getByTestId('select-discipline-muay-thai').click();
    await page.getByTestId('select-session-type-PAOS').click();
    await page.getByTestId('combat-title-input').fill(sessionTitle);
    await page.getByTestId('combat-rounds-input').fill('5');
    await page.getByTestId('combat-round-sec-input').fill('180');
    await page.getByTestId('combat-rest-sec-input').fill('60');
    await page.getByTestId('combat-rpe-8').click();
    await expect(page.getByTestId('combat-rpe-display')).toContainText('8/10');
    await expect(page.getByTestId('combat-form-duration-preview')).toContainText(
      '15 min'
    );

    await page.getByRole('button', { name: 'Low kick intérieur' }).click();
    await page
      .getByTestId('combat-notes-input')
      .fill('Bon équilibre sur les enchaînements coudes et low kicks.');

    await page.getByTestId('combat-submit-btn').click();

    // 5. Page détail de la séance
    await expect(page).toHaveURL(/\/combat\/[^/]+$/);
    await expect(
      page.getByRole('heading', { name: sessionTitle })
    ).toBeVisible();
    await expect(page.getByTestId('combat-detail-rounds')).toHaveText('5');
    await expect(page.getByTestId('combat-detail-work')).toContainText('15 min');
    await expect(page.getByTestId('combat-detail-rpe')).toContainText('8/10');
    await expect(page.getByTestId('combat-detail-techniques')).toContainText(
      'Low kick intérieur'
    );

    // 6. Retour sur /combat -> KPIs & historique mis à jour
    await page.goto('/combat');
    await expect(page.getByTestId('combat-kpi-sessions')).toHaveText('1');
    await expect(page.getByTestId('combat-kpi-rounds')).toHaveText('5');
    await expect(page.getByTestId('combat-kpi-rpe')).toContainText('8');
    await expect(page.getByTestId('combat-sessions-list')).toContainText(
      sessionTitle
    );

    // 7. Minuteur rounds/repos (2 rounds de 10 s, 5 s de repos)
    await page.goto('/combat/timer?rounds=2&roundSec=10&restSec=5');
    await expect(page.getByTestId('timer-phase-label')).toHaveText('Prêt');
    await expect(page.getByTestId('timer-round-counter')).toHaveText('1 / 2');
    await expect(page.getByTestId('timer-clock')).toHaveText('00:10');

    // Démarrer -> Round en cours
    await page.getByTestId('timer-toggle-btn').click();
    await expect(page.getByTestId('timer-phase-label')).toHaveText(
      'Round en cours'
    );

    // Pause -> reste sur Round 1
    await page.getByTestId('timer-toggle-btn').click();

    // Passer -> Repos (Round 1 terminé)
    await page.getByTestId('timer-skip-btn').click();
    await expect(page.getByTestId('timer-phase-label')).toHaveText('Repos');
    await expect(page.getByTestId('timer-clock')).toHaveText('00:05');

    // Passer -> Round 2 / 2
    await page.getByTestId('timer-skip-btn').click();
    await expect(page.getByTestId('timer-phase-label')).toHaveText(
      'Round en cours'
    );
    await expect(page.getByTestId('timer-round-counter')).toHaveText('2 / 2');

    // Réinitialiser le cycle -> retour Prêt 1 / 2
    await page.getByTestId('timer-full-reset-btn').click();
    await expect(page.getByTestId('timer-phase-label')).toHaveText('Prêt');
    await expect(page.getByTestId('timer-round-counter')).toHaveText('1 / 2');
    await expect(page.getByTestId('timer-clock')).toHaveText('00:10');
  });
});
