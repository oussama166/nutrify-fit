import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createShortcutService } from '@/lib/services/shortcut-service';
import { createReminderService } from '@/lib/services/reminder-service';
import { SettingsClient } from '@/components/features/settings/SettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const user = await requirePageUser();
  const prisma = getPrisma();
  const [profile, shortcutTokens, reminders] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId: user.id },
      select: {
        timezone: true,
        weightUnit: true,
        waterUnit: true,
      },
    }),
    createShortcutService(prisma, user.id).listTokens(),
    createReminderService(prisma, user.id).listReminders(),
  ]);

  return (
    <SettingsClient
      initialUser={user}
      initialShortcutTokens={shortcutTokens}
      initialReminders={reminders}
      profileSummary={{
        timezone: profile?.timezone ?? 'Europe/Paris',
        weightUnit: profile?.weightUnit === 'LB' ? 'lb' : 'kg',
        waterUnit: profile?.waterUnit === 'OZ' ? 'oz' : 'ml',
      }}
    />
  );
}
