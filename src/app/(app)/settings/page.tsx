import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createShortcutService } from '@/lib/services/shortcut-service';
import { SettingsClient } from '@/components/features/settings/SettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const user = await requirePageUser();
  const prisma = getPrisma();
  const [profile, shortcutTokens] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId: user.id },
      select: {
        timezone: true,
        weightUnit: true,
        waterUnit: true,
      },
    }),
    createShortcutService(prisma, user.id).listTokens(),
  ]);

  return (
    <SettingsClient
      initialUser={user}
      initialShortcutTokens={shortcutTokens}
      profileSummary={{
        timezone: profile?.timezone ?? 'Europe/Paris',
        weightUnit: profile?.weightUnit === 'LB' ? 'lb' : 'kg',
        waterUnit: profile?.waterUnit === 'OZ' ? 'oz' : 'ml',
      }}
    />
  );
}
