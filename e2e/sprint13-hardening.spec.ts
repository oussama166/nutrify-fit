import { test, expect } from '@playwright/test';

test.describe('Sprint 13 — Export JSON/CSV, Rappels .ics, Import Apple Santé, Assistant IA optionnel & Sécurité', () => {
  test('parcours complet desktop & mobile : export sans secret, rappels .ics, import Apple Santé, modale IA sans blocage & en-têtes CSP', async ({
    page,
    isMobile,
  }) => {
    const tag = `${isMobile ? 'mob' : 'desk'}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const email = `e2e-s13-${tag}@nutrifit.test`;
    const password = 'HardeningPass2026!';

    // 1. Inscription d'un compte isolé
    await page.goto('/register');
    await page.getByLabel('Nom complet').fill('Camille Audit');
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/onboarding$/);

    // 2. Vérifier les en-têtes de sécurité (CSP + X-Frame-Options + nosniff)
    const homeRes = await page.request.get('/');
    expect(homeRes.headers()['content-security-policy']).toContain(
      "default-src 'self'"
    );
    expect(homeRes.headers()['x-frame-options']).toBe('DENY');
    expect(homeRes.headers()['x-content-type-options']).toBe('nosniff');

    // 3. Ouvrir /settings : configurer un rappel hydratation et vérifier l'export .ics
    await page.goto('/settings');
    await expect(page.getByTestId('reminders-card')).toBeVisible();
    await expect(page.getByTestId('data-export-card')).toBeVisible();
    await expect(page.getByTestId('apple-health-card')).toBeVisible();

    await page.getByTestId('reminder-toggle-WATER').check();
    await page.getByTestId('reminder-time-WATER').fill('11:15');
    await page.getByTestId('save-reminders-btn').click();
    await expect(page.getByText('Rappels enregistrés')).toBeVisible();

    const icsRes = await page.request.get('/api/reminders/ics');
    expect(icsRes.status()).toBe(200);
    const icsText = await icsRes.text();
    expect(icsText).toContain('BEGIN:VCALENDAR');
    expect(icsText).toContain('T111500');

    // 4. Vérifier les exports JSON et CSV authentifiés (aucun secret exposé)
    const jsonRes = await page.request.get('/api/export?format=json');
    expect(jsonRes.status()).toBe(200);
    const jsonText = await jsonRes.text();
    expect(jsonText).toContain(email);
    expect(jsonText).not.toContain('passwordHash');
    expect(jsonText).not.toContain('totpSecret');

    const csvRes = await page.request.get('/api/export?format=csv&dataset=weight');
    expect(csvRes.status()).toBe(200);
    expect(await csvRes.text()).toContain('poids_kg');

    // 5. Importer un extrait XML Apple Santé (aperçu puis confirmation) -> visible sur /weight
    const sampleXml = `<HealthData><Record type="HKQuantityTypeIdentifierBodyMass" unit="kg" value="71.8" startDate="2026-12-03 07:30:00 +0100" /></HealthData>`;
    await page.getByTestId('apple-health-file-input').setInputFiles({
      name: 'apple-health-sample.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from(sampleXml, 'utf8'),
    });

    await expect(page.getByTestId('apple-health-preview')).toContainText(
      '1 pesée(s)'
    );
    await page.getByTestId('apple-health-confirm-btn').click();
    await expect(page.getByTestId('apple-health-preview')).toContainText(
      '1 pesée(s) et 0 prise(s) d’eau importées'
    );

    await page.goto('/weight');
    await expect(page.getByTestId('weight-latest-value')).toContainText(
      /71[.,]8/
    );

    // 6. Vérifier que le journal /meals reste 100 % utilisable et que la modale IA optionnelle s'ouvre proprement
    await page.goto('/meals');
    await page.getByTestId('journal-open-ai-assist-btn').click();
    await expect(
      page.getByRole('dialog', { name: 'Décrire un repas' })
    ).toBeVisible();
    await expect(page.getByTestId('meal-assist-input')).toBeVisible();
  });
});
