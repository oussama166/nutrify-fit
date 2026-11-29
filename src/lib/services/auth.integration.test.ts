// @vitest-environment node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/db/prisma';
import { AuthServiceError, createAuthService } from './auth-service';
import { createFoodService } from './food-service';
import { createWaterService } from './water-service';
import { generateTotpCodeForTest } from '@/lib/auth/totp';

describe('Sprint 7 — AuthService, 2FA TOTP et isolation stricte utilisateur A/B', () => {
  let tmpDir: string;
  let prisma: PrismaClient;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrifit-sprint7-'));
    const dbUrl = `file:${path.join(tmpDir, 'test.db')}`;

    const prismaBin = path.resolve(process.cwd(), 'node_modules/.bin/prisma');
    execFileSync(prismaBin, ['migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    });

    prisma = createPrismaClient({ url: dbUrl });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('inscrit un utilisateur, refuse les doublons e-mail et n’expose jamais passwordHash ni totpSecret', async () => {
    const auth = createAuthService(prisma);

    const created = await auth.register({
      name: 'Alice Martin',
      email: 'Alice@NutriFit.Test',
      password: 'PasswordAlice2026!',
      goalPreset: 'cut',
      timezone: 'Europe/Paris',
    });

    expect(created.email).toBe('alice@nutrifit.test');
    expect(created.name).toBe('Alice Martin');
    expect(created.totpEnabled).toBe(false);
    expect('passwordHash' in created).toBe(false);
    expect('totpSecret' in created).toBe(false);

    // Profil et objectifs créés automatiquement
    const goal = await prisma.nutritionGoal.findUnique({
      where: { userId: created.id },
    });
    expect(goal?.caloriesTarget).toBe(1850);

    // Doublon rejeté (insensible à la casse)
    await expect(
      auth.register({
        name: 'Alice Bis',
        email: 'alice@nutrifit.test',
        password: 'AutrePassword2026!',
        goalPreset: 'balanced',
        timezone: 'Europe/Paris',
      })
    ).rejects.toBeInstanceOf(AuthServiceError);
  });

  it('valide la connexion, rejette un mauvais mot de passe et permet le changement de mot de passe', async () => {
    const auth = createAuthService(prisma);

    const bad = await auth.login('alice@nutrifit.test', 'MauvaisMotDePasse');
    expect(bad.status).toBe('invalid');

    const ok = await auth.login('alice@nutrifit.test', 'PasswordAlice2026!');
    expect(ok.status).toBe('ok');
    if (ok.status !== 'ok') return;

    await expect(
      auth.changePassword(ok.user.id, 'FauxActuel', 'NouveauPass2026!')
    ).rejects.toBeInstanceOf(AuthServiceError);

    await auth.changePassword(
      ok.user.id,
      'PasswordAlice2026!',
      'NouveauPass2026!'
    );

    expect(
      (await auth.login('alice@nutrifit.test', 'PasswordAlice2026!')).status
    ).toBe('invalid');
    expect(
      (await auth.login('alice@nutrifit.test', 'NouveauPass2026!')).status
    ).toBe('ok');
  });

  it('exécute le cycle complet 2FA TOTP (setup → enable → login requires_2fa → verify → disable)', async () => {
    const auth = createAuthService(prisma);
    const loginRes = await auth.login('alice@nutrifit.test', 'NouveauPass2026!');
    expect(loginRes.status).toBe('ok');
    if (loginRes.status !== 'ok') return;
    const userId = loginRes.user.id;

    // 1. Initialisation TOTP
    const setup = await auth.initiateTotp(userId);
    expect(setup.secret.length).toBeGreaterThanOrEqual(16);

    // 2. Mauvais code rejeté
    await expect(auth.enableTotp(userId, '000000')).rejects.toBeInstanceOf(
      AuthServiceError
    );

    // 3. Bon code active la 2FA
    const code1 = generateTotpCodeForTest(setup.secret);
    const enabledUser = await auth.enableTotp(userId, code1);
    expect(enabledUser.totpEnabled).toBe(true);

    // 4. Connexion exige désormais la 2FA
    const pendingRes = await auth.login('alice@nutrifit.test', 'NouveauPass2026!');
    expect(pendingRes.status).toBe('requires_2fa');

    // 5. Vérification du code TOTP
    const code2 = generateTotpCodeForTest(setup.secret);
    const verifiedUser = await auth.verifyLoginTotp(userId, code2);
    expect(verifiedUser.id).toBe(userId);

    // 6. Désactivation avec mauvais mot de passe refusée, puis bon mot de passe acceptée
    await expect(
      auth.disableTotp(userId, 'MauvaisMotDePasse')
    ).rejects.toBeInstanceOf(AuthServiceError);

    const disabledUser = await auth.disableTotp(userId, 'NouveauPass2026!');
    expect(disabledUser.totpEnabled).toBe(false);

    const normalRes = await auth.login('alice@nutrifit.test', 'NouveauPass2026!');
    expect(normalRes.status).toBe('ok');
  });

  it('garantit l’isolation totale des données entre utilisateur A et utilisateur B', async () => {
    const auth = createAuthService(prisma);

    const userA = await auth.register({
      name: 'User A',
      email: 'iso-a@nutrifit.test',
      password: 'PasswordUserA2026!',
      goalPreset: 'balanced',
      timezone: 'Europe/Paris',
    });

    const userB = await auth.register({
      name: 'User B',
      email: 'iso-b@nutrifit.test',
      password: 'PasswordUserB2026!',
      goalPreset: 'bulk',
      timezone: 'Europe/Paris',
    });

    const foodA = await createFoodService(prisma, userA.id).createFood({
      name: 'Aliment secret A',
      category: 'Test',
      referenceQuantity: 100,
      referenceUnit: 'G',
      calories: 250,
      proteinG: 20,
      carbsG: 30,
      fatG: 5,
      fiberG: 4,
      isFavorite: false,
    });

    const waterA = await createWaterService(prisma, userA.id).createEntry({
      amount: 500,
      unit: 'ML',
      dayDate: '2026-10-25',
      label: 'Gourde A',
    });

    // User B ne peut ni lire, ni modifier, ni supprimer les données de User A
    const foodServiceB = createFoodService(prisma, userB.id);
    expect(await foodServiceB.listFoods()).toHaveLength(0);
    expect(await foodServiceB.getFood(foodA.id)).toBeNull();
    expect(await foodServiceB.deleteFood(foodA.id)).toBe(false);

    const waterServiceB = createWaterService(prisma, userB.id);
    expect(await waterServiceB.deleteEntry(waterA.id)).toBe(false);
    const overviewB = await waterServiceB.getOverview('2026-10-25', 7);
    expect(overviewB.todayTotalMl).toBe(0);
  });
});
