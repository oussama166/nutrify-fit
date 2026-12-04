import { test, expect } from '@playwright/test';

test.describe('Sprint 8 — API Apple Shortcuts (gestion tokens /settings, 5 endpoints, idempotence & révocation)', () => {
  test('crée un token dans /settings, appelle les 5 endpoints /api/v1/shortcut/*, vérifie l’UI puis révoque le token', async ({
    page,
    isMobile,
  }) => {
    const tag = `${isMobile ? 'mob' : 'desk'}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const email = `e2e-sc-${tag}@nutrifit.test`;
    const password = 'ShortcutPass2026!';
    const testDate = isMobile ? '2026-11-22' : '2026-11-21';

    // 1. Créer un compte isolé pour éviter toute collision entre workers
    await page.goto('/register');
    await page.getByLabel('Nom complet').fill('Alex Shortcuts');
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page).toHaveURL(/\/onboarding$/);

    // 2. Aller dans /settings et générer un token Apple Shortcuts
    await page.goto('/settings');
    await expect(
      page.getByRole('heading', { name: 'API Apple Shortcuts' })
    ).toBeVisible();

    await page.getByTestId('shortcut-token-name-input').fill(`iPhone ${tag}`);
    await page.getByTestId('create-shortcut-token-btn').click();

    const tokenValueEl = page.getByTestId('new-shortcut-token-value');
    await expect(tokenValueEl).toBeVisible();
    const rawToken = (await tokenValueEl.textContent())?.trim() ?? '';
    expect(rawToken.startsWith('nf_sc_')).toBe(true);

    // 3. Sans token -> 401 TOKEN_MISSING ; token invalide -> 401 TOKEN_INVALID
    const unauthRes = await page.request.get(`/api/v1/shortcut/today?date=${testDate}`);
    expect(unauthRes.status()).toBe(401);

    const badTokenRes = await page.request.post('/api/v1/shortcut/water', {
      headers: { Authorization: 'Bearer nf_sc_invalid_token_1234567890123456' },
      data: { amount: 250, unit: 'ML', dayDate: testDate },
    });
    expect(badTokenRes.status()).toBe(401);

    const authHeaders = {
      Authorization: `Bearer ${rawToken}`,
    };

    // 4. Payload invalide -> 400
    const badPayloadRes = await page.request.post('/api/v1/shortcut/water', {
      headers: authHeaders,
      data: { amount: -100, unit: 'ML', dayDate: testDate },
    });
    expect(badPayloadRes.status()).toBe(400);

    // 5. POST /water + idempotence (201 puis 200 duplicate:true)
    const waterKey = `water-${tag}`;
    const water1 = await page.request.post('/api/v1/shortcut/water', {
      headers: { ...authHeaders, 'Idempotency-Key': waterKey },
      data: { amount: 500, unit: 'ML', dayDate: testDate, label: 'Gourde iPhone' },
    });
    expect(water1.status()).toBe(201);
    const water1Json = await water1.json();
    expect(water1Json.duplicate).toBe(false);
    expect(water1Json.entry.amountMl).toBe(500);

    const water2 = await page.request.post('/api/v1/shortcut/water', {
      headers: { ...authHeaders, 'Idempotency-Key': waterKey },
      data: { amount: 500, unit: 'ML', dayDate: testDate, label: 'Gourde iPhone' },
    });
    expect(water2.status()).toBe(200);
    const water2Json = await water2.json();
    expect(water2Json.duplicate).toBe(true);
    expect(water2Json.entry.id).toBe(water1Json.entry.id);

    // 6. POST /weight
    const weightRes = await page.request.post('/api/v1/shortcut/weight', {
      headers: { ...authHeaders, 'Idempotency-Key': `weight-${tag}` },
      data: { weight: 73.5, unit: 'KG', dayDate: testDate, notes: 'Balance' },
    });
    expect(weightRes.status()).toBe(201);

    // 7. POST /food (valeurs explicites, glucides/lipides null)
    const foodRes = await page.request.post('/api/v1/shortcut/food', {
      headers: { ...authHeaders, 'Idempotency-Key': `food-${tag}` },
      data: {
        foodName: 'Skyr Shortcut',
        quantity: 200,
        unit: 'G',
        mealCategory: 'SNACK',
        dayDate: testDate,
        calories: 210,
        proteinG: 20,
      },
    });
    expect(foodRes.status()).toBe(201);

    // 8. POST /workout (aucune calorie brûlée inventée)
    const workoutRes = await page.request.post('/api/v1/shortcut/workout', {
      headers: { ...authHeaders, 'Idempotency-Key': `workout-${tag}` },
      data: {
        title: 'Course Shortcut',
        category: 'CARDIO',
        dayDate: testDate,
        durationMin: 25,
        entries: [
          {
            exerciseName: 'Footing',
            exerciseType: 'CARDIO',
            durationSec: 1500,
            distanceKm: 5,
          },
        ],
      },
    });
    expect(workoutRes.status()).toBe(201);

    // 9. GET /today reflète exactement toutes les entrées créées
    const todayRes = await page.request.get(
      `/api/v1/shortcut/today?date=${testDate}`,
      { headers: authHeaders }
    );
    expect(todayRes.status()).toBe(200);
    const todayJson = await todayRes.json();
    expect(todayJson.summary.water.totalMl).toBe(500);
    expect(todayJson.summary.calories.consumed).toBe(210);
    expect(todayJson.summary.macros.proteinG).toBe(20);
    expect(todayJson.summary.workout.today.title).toBe('Course Shortcut');
    expect(todayJson.summary.workout.burnedCaloriesEstimated).toBeNull();
    expect(todayJson.summary.weight.latestKg).toBe(73.5);

    // 10. Cohérence immédiate dans le Dashboard UI
    await page.goto(`/?date=${testDate}`);
    await expect(page.getByTestId('calories-consumed')).toHaveText('210');
    await expect(page.getByTestId('water-total-liters')).toHaveText('0,50');

    // 11. Révocation immédiate dans /settings -> 401 TOKEN_REVOKED
    await page.goto('/settings');
    await page
      .getByRole('button', { name: `Révoquer le token iPhone ${tag}` })
      .click();
    await expect(
      page.getByTestId('shortcut-tokens-list').getByText('Révoqué', { exact: true })
    ).toBeVisible();

    const afterRevoke = await page.request.get(
      `/api/v1/shortcut/today?date=${testDate}`,
      { headers: authHeaders }
    );
    expect(afterRevoke.status()).toBe(401);
    const afterRevokeJson = await afterRevoke.json();
    expect(afterRevokeJson.code).toBe('TOKEN_REVOKED');
  });
});
