import { DashboardClient } from '@/components/features/dashboard/DashboardClient';
import { DEMO_DASHBOARD_DATA } from '@/lib/demo/dashboard-data';

export default function DashboardPage() {
  return <DashboardClient initialData={DEMO_DASHBOARD_DATA} />;
}
