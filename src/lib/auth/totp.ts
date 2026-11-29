import { generateSecret, generateSync, generateURI, verifySync } from 'otplib';

export interface TotpSetupData {
  secret: string;
  otpauthUrl: string;
}

export function createTotpSetup(email: string): TotpSetupData {
  const secret = generateSecret();
  const otpauthUrl = generateURI({
    issuer: 'NutriFit',
    label: email,
    secret,
  });
  return { secret, otpauthUrl };
}

export function verifyTotpCode(secret: string, rawCode: string): boolean {
  const normalized = rawCode.replace(/[\s-]+/g, '').trim();
  if (!/^\d{6}$/.test(normalized)) {
    return false;
  }
  try {
    const result = verifySync({
      secret,
      token: normalized,
      epochTolerance: 30,
    });
    return result.valid === true;
  } catch {
    return false;
  }
}

export function generateTotpCodeForTest(secret: string): string {
  return generateSync({ secret });
}
