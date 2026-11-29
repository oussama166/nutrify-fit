import { getPrisma } from '@/lib/db/prisma';
import { requirePageUser } from '@/lib/auth/current-user';
import { createDashboardService } from '@/lib/services/dashboard-service';
import { DashboardClient } from '@/components/features/dashboard/DashboardClient';

export const dynamic = 'force-dynamic';

interface DashboardPageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const { date } = await searchParams;
  const { id: userId } = await requirePageUser();
  const summary = await createDashboardService(
    getPrisma(),
    userId
  ).getDailySummary(date);

  return <DashboardClient key={summary.journal.dayDate} initialData={summary} />;
}
