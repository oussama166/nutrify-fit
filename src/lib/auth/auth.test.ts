// @vitest-environment node

import { afterEach, describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';
import {
  getClearedCookieOptions,
  getSessionCookieOptions,
  signPending2faToken,
  signSessionToken,
  verifyPending2faToken,
  verifySessionToken,
} from './session';
import {
  createTotpSetup,
  generateTotpCodeForTest,
  verifyTotpCode,
} from './totp';
import { checkRateLimit, resetRateLimits } from './rate-limit';

describe('Sprint 7 — Modules de sécurité (bcryptjs, jose, otplib, rate-limit)', () => {
  afterEach(() => {
    resetRateLimits();
  });

  it('hache les mots de passe avec bcryptjs sans jamais conserver le texte en clair', async () => {
    const plain = 'MotDePasseSolide2026!';
    const hash = await hashPassword(plain);

    expect(hash).not.toBe(plain);
    expect(hash.startsWith('$2')).toBe(true);
    expect(await verifyPassword(plain, hash)).toBe(true);
    expect(await verifyPassword('MauvaisMotDePasse', hash)).toBe(false);
    expect(await verifyPassword(plain, null)).toBe(false);
  });

  it('signe et vérifie une session JWT jose et rejette les jetons falsifiés ou expirés', async () => {
    const token = await signSessionToken(
      { userId: 'u-123', email: 'alice@nutrifit.test', name: 'Alice' },
      3600
    );

    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.userId).toBe('u-123');
    expect(verified?.email).toBe('alice@nutrifit.test');
    expect(verified?.name).toBe('Alice');

    // Jeton falsifié rejeté
    const parts = token.split('.');
    const tampered = `${parts[0]}.${parts[1]}.invalid_signature`;
    expect(await verifySessionToken(tampered)).toBeNull();

    // Jeton expiré rejeté
    const expired = await signSessionToken(
      { userId: 'u-123', email: 'alice@nutrifit.test', name: 'Alice' },
      -10
    );
    expect(await verifySessionToken(expired)).toBeNull();
  });

  it('empêche un jeton 2fa_pending d’être accepté comme session authentifiée', async () => {
    const pendingToken = await signPending2faToken({
      userId: 'u-2fa',
      rememberMe: true,
    });

    expect(await verifySessionToken(pendingToken)).toBeNull();

    const pending = await verifyPending2faToken(pendingToken);
    expect(pending).toEqual({ userId: 'u-2fa', rememberMe: true });
  });

  it('configure des cookies HttpOnly, SameSite=lax et Secure sur requêtes HTTPS', () => {
    const httpReq = new Request('http://127.0.0.1:3100/api/auth/login');
    const httpsReq = new Request('https://nutrifit.example.com/api/auth/login');
    const proxiedHttpsReq = new Request('http://internal/api/auth/login', {
      headers: { 'x-forwarded-proto': 'https' },
    });

    const localOpts = getSessionCookieOptions(3600, httpReq);
    expect(localOpts.httpOnly).toBe(true);
    expect(localOpts.sameSite).toBe('lax');
    expect(localOpts.secure).toBe(false);
    expect(localOpts.maxAge).toBe(3600);

    expect(getSessionCookieOptions(3600, httpsReq).secure).toBe(true);
    expect(getSessionCookieOptions(3600, proxiedHttpsReq).secure).toBe(true);
    expect(getClearedCookieOptions(httpsReq).maxAge).toBe(0);
  });

  it('génère et vérifie des codes TOTP via otplib et rejette un code erroné', () => {
    const setup = createTotpSetup('alice@nutrifit.test');
    expect(setup.secret.length).toBeGreaterThanOrEqual(16);
    expect(setup.otpauthUrl).toContain('otpauth://totp/');
    expect(setup.otpauthUrl).toContain('NutriFit');

    const validCode = generateTotpCodeForTest(setup.secret);
    expect(validCode).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(setup.secret, validCode)).toBe(true);

    const wrongCode = validCode === '000000' ? '111111' : '000000';
    expect(verifyTotpCode(setup.secret, wrongCode)).toBe(false);
    expect(verifyTotpCode(setup.secret, 'abc123')).toBe(false);
  });

  it('limite les tentatives excessives avec le rate limiter', () => {
    const key = 'login:127.0.0.1:test@nutrifit.test';
    expect(checkRateLimit(key, { windowMs: 60_000, maxAttempts: 2 }).allowed).toBe(true);
    expect(checkRateLimit(key, { windowMs: 60_000, maxAttempts: 2 }).allowed).toBe(true);

    const blocked = checkRateLimit(key, { windowMs: 60_000, maxAttempts: 2 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});
