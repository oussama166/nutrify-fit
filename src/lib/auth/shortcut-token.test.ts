// @vitest-environment node

import { describe, expect, it } from 'vitest';
import {
  extractBearerToken,
  extractIdempotencyKey,
  generateShortcutToken,
  hashShortcutToken,
  SHORTCUT_TOKEN_PREFIX,
} from './shortcut-token';
import {
  idempotencyKeySchema,
  shortcutFoodSchema,
  shortcutWaterSchema,
  shortcutWeightSchema,
  shortcutWorkoutSchema,
} from '@/lib/validation/shortcut';

describe('Sprint 8 — Tokens Apple Shortcuts & schémas de validation', () => {
  it('génère un token aléatoire préfixé nf_sc_ avec hachage HMAC-SHA256 déterministe', () => {
    const t1 = generateShortcutToken();
    const t2 = generateShortcutToken();

    expect(t1.rawToken.startsWith(SHORTCUT_TOKEN_PREFIX)).toBe(true);
    expect(t1.tokenPrefix).toBe(t1.rawToken.slice(0, 14));
    expect(t1.tokenHash).toHaveLength(64);
    expect(t1.tokenHash).toBe(hashShortcutToken(t1.rawToken));
    expect(t1.rawToken).not.toBe(t2.rawToken);
    expect(t1.tokenHash).not.toBe(t2.tokenHash);
  });

  it('extrait uniquement un Bearer token valide nf_sc_ et gère Idempotency-Key', () => {
    const generated = generateShortcutToken();

    const validReq = new Request('http://localhost/api/v1/shortcut/today', {
      headers: {
        Authorization: `Bearer ${generated.rawToken}`,
        'Idempotency-Key': 'req-2026-01',
      },
    });
    expect(extractBearerToken(validReq)).toBe(generated.rawToken);
    expect(extractIdempotencyKey(validReq, 'body-key')).toBe('req-2026-01');

    const bodyFallbackReq = new Request('http://localhost/api/v1/shortcut/water');
    expect(extractBearerToken(bodyFallbackReq)).toBeNull();
    expect(extractIdempotencyKey(bodyFallbackReq, 'body-key-42')).toBe(
      'body-key-42'
    );

    const wrongPrefixReq = new Request('http://localhost/api/v1/shortcut/today', {
      headers: { Authorization: 'Bearer sk_live_not_nutrifit_1234567890' },
    });
    expect(extractBearerToken(wrongPrefixReq)).toBeNull();
  });

  it('valide les payloads Shortcuts valides et rejette les payloads invalides', () => {
    expect(
      shortcutWaterSchema.safeParse({ amount: 500, unit: 'ML' }).success
    ).toBe(true);
    expect(
      shortcutWaterSchema.safeParse({ amount: -10, unit: 'ML' }).success
    ).toBe(false);

    expect(
      shortcutWeightSchema.safeParse({ weight: 74.2, unit: 'KG' }).success
    ).toBe(true);
    expect(
      shortcutWeightSchema.safeParse({ weight: 0, unit: 'KG' }).success
    ).toBe(false);

    expect(
      shortcutFoodSchema.safeParse({
        foodName: 'Skyr nature',
        quantity: 150,
        unit: 'G',
        calories: 95,
      }).success
    ).toBe(true);
    expect(
      shortcutFoodSchema.safeParse({
        quantity: 1,
      }).success
    ).toBe(false);

    expect(
      shortcutWorkoutSchema.safeParse({
        title: 'Cardio 30 min',
        category: 'CARDIO',
        durationMin: 30,
        entries: [
          {
            exerciseName: 'Course',
            exerciseType: 'CARDIO',
            durationSec: 1800,
            distanceKm: 5.5,
          },
        ],
      }).success
    ).toBe(true);

    // Cardio sans durée ni distance rejeté par la règle conditionnelle Sprint 5
    expect(
      shortcutWorkoutSchema.safeParse({
        title: 'Cardio invalide',
        category: 'CARDIO',
        entries: [
          {
            exerciseName: 'Course',
            exerciseType: 'CARDIO',
          },
        ],
      }).success
    ).toBe(false);

    expect(idempotencyKeySchema.safeParse('water:2026-10-24_1').success).toBe(true);
    expect(idempotencyKeySchema.safeParse('cle avec espaces!').success).toBe(false);
  });
});
