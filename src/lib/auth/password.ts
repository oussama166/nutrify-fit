import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 6 : 10;

// Hash factice utilisé pour égaliser le temps de réponse lorsqu'un e-mail est inconnu
const DUMMY_PASSWORD_HASH =
  '$2b$10$C6UzMDM.H6dfI/f/IKxGhu3p/q7o9A4x4zJ9P1L1i1e8w5m2R6y9K';

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string | null | undefined
): Promise<boolean> {
  if (!passwordHash) {
    await bcrypt.compare(plainPassword, DUMMY_PASSWORD_HASH);
    return false;
  }
  return bcrypt.compare(plainPassword, passwordHash);
}
