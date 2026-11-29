import {
  WeightUnit,
  WaterUnit,
  type PrismaClient,
} from '@/generated/prisma/client';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { createTotpSetup, verifyTotpCode } from '@/lib/auth/totp';
import type { SafeSessionUser } from '@/lib/auth/current-user';
import type { GoalPreset, RegisterInput } from '@/lib/validation/auth';

export class AuthServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'AuthServiceError';
    this.status = status;
  }
}

const GOAL_PRESETS: Record<
  GoalPreset,
  {
    caloriesTarget: number;
    proteinTargetG: number;
    carbsTargetG: number;
    fatTargetG: number;
    fiberTargetG: number;
  }
> = {
  balanced: {
    caloriesTarget: 2200,
    proteinTargetG: 140,
    carbsTargetG: 240,
    fatTargetG: 65,
    fiberTargetG: 30,
  },
  cut: {
    caloriesTarget: 1850,
    proteinTargetG: 150,
    carbsTargetG: 180,
    fatTargetG: 55,
    fiberTargetG: 30,
  },
  bulk: {
    caloriesTarget: 2700,
    proteinTargetG: 165,
    carbsTargetG: 330,
    fatTargetG: 75,
    fiberTargetG: 32,
  },
};

function toSafeUser(user: {
  id: string;
  email: string;
  name: string | null;
  totpEnabled: boolean;
}): SafeSessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name ?? user.email.split('@')[0] ?? 'Utilisateur',
    totpEnabled: user.totpEnabled,
  };
}

export function createAuthService(prisma: PrismaClient) {
  return {
    async register(input: RegisterInput): Promise<SafeSessionUser> {
      const normalizedEmail = input.email.trim().toLowerCase();
      const existing = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });

      if (existing) {
        throw new AuthServiceError(
          'Un compte existe déjà avec cette adresse e-mail.',
          409
        );
      }

      const passwordHash = await hashPassword(input.password);
      const preset = GOAL_PRESETS[input.goalPreset ?? 'balanced'];

      const created = await prisma.user.create({
        data: {
          email: normalizedEmail,
          name: input.name.trim(),
          passwordHash,
          profile: {
            create: {
              timezone: input.timezone || 'Europe/Paris',
              weightUnit: WeightUnit.KG,
              waterUnit: WaterUnit.ML,
              dailyWaterTargetMl: 2500,
              weeklyWorkoutTarget: 3,
            },
          },
          nutritionGoal: {
            create: preset,
          },
        },
        select: {
          id: true,
          email: true,
          name: true,
          totpEnabled: true,
        },
      });

      return toSafeUser(created);
    },

    async login(
      email: string,
      password: string
    ): Promise<
      | { status: 'invalid' }
      | { status: 'requires_2fa'; user: SafeSessionUser }
      | { status: 'ok'; user: SafeSessionUser }
    > {
      const normalizedEmail = email.trim().toLowerCase();
      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: {
          id: true,
          email: true,
          name: true,
          passwordHash: true,
          totpEnabled: true,
          totpSecret: true,
        },
      });

      const valid = await verifyPassword(password, user?.passwordHash ?? null);
      if (!user || !valid) {
        return { status: 'invalid' };
      }

      const safeUser = toSafeUser(user);
      if (user.totpEnabled && user.totpSecret) {
        return { status: 'requires_2fa', user: safeUser };
      }

      return { status: 'ok', user: safeUser };
    },

    async getSafeUserById(userId: string): Promise<SafeSessionUser | null> {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          totpEnabled: true,
        },
      });
      return user ? toSafeUser(user) : null;
    },

    async updateProfile(userId: string, name: string): Promise<SafeSessionUser> {
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { name: name.trim() },
        select: {
          id: true,
          email: true,
          name: true,
          totpEnabled: true,
        },
      });
      return toSafeUser(updated);
    },

    async changePassword(
      userId: string,
      currentPassword: string,
      newPassword: string
    ): Promise<void> {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, passwordHash: true },
      });

      if (!user) {
        throw new AuthServiceError('Compte introuvable.', 404);
      }

      const valid = await verifyPassword(currentPassword, user.passwordHash);
      if (!valid) {
        throw new AuthServiceError('Le mot de passe actuel est incorrect.', 400);
      }

      const nextHash = await hashPassword(newPassword);
      await prisma.user.update({
        where: { id: userId },
        data: { passwordHash: nextHash },
      });
    },

    async initiateTotp(userId: string): Promise<{ secret: string; otpauthUrl: string }> {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, totpEnabled: true },
      });

      if (!user) {
        throw new AuthServiceError('Compte introuvable.', 404);
      }

      if (user.totpEnabled) {
        throw new AuthServiceError(
          'La double authentification TOTP est déjà active sur ce compte.',
          400
        );
      }

      const setup = createTotpSetup(user.email);
      await prisma.user.update({
        where: { id: userId },
        data: {
          totpSecret: setup.secret,
          totpEnabled: false,
        },
      });

      return setup;
    },

    async enableTotp(userId: string, code: string): Promise<SafeSessionUser> {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          totpSecret: true,
          totpEnabled: true,
        },
      });

      if (!user || !user.totpSecret) {
        throw new AuthServiceError(
          'Veuillez d’abord initialiser la configuration 2FA.',
          400
        );
      }

      const valid = verifyTotpCode(user.totpSecret, code);
      if (!valid) {
        throw new AuthServiceError('Code TOTP invalide ou expiré.', 400);
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data: { totpEnabled: true },
        select: {
          id: true,
          email: true,
          name: true,
          totpEnabled: true,
        },
      });

      return toSafeUser(updated);
    },

    async verifyLoginTotp(userId: string, code: string): Promise<SafeSessionUser> {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          totpSecret: true,
          totpEnabled: true,
        },
      });

      if (!user || !user.totpEnabled || !user.totpSecret) {
        throw new AuthServiceError('Vérification 2FA non disponible.', 400);
      }

      const valid = verifyTotpCode(user.totpSecret, code);
      if (!valid) {
        throw new AuthServiceError('Code de vérification invalide.', 401);
      }

      return toSafeUser(user);
    },

    async disableTotp(userId: string, password: string): Promise<SafeSessionUser> {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          passwordHash: true,
          totpEnabled: true,
        },
      });

      if (!user) {
        throw new AuthServiceError('Compte introuvable.', 404);
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        throw new AuthServiceError('Mot de passe incorrect.', 400);
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data: {
          totpEnabled: false,
          totpSecret: null,
        },
        select: {
          id: true,
          email: true,
          name: true,
          totpEnabled: true,
        },
      });

      return toSafeUser(updated);
    },
  };
}
