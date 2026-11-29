import { BarChart3 } from 'lucide-react';
import { PlaceholderPage } from '@/components/features/PlaceholderPage';

export default function StatsPage() {
  return (
    <PlaceholderPage
      title="Statistiques & Tendances"
      subtitle="Vue consolidée de la nutrition, hydratation, poids et régularité sportive."
      sprintLabel="Sprint 6"
      icon={<BarChart3 className="h-6 w-6" />}
      plannedFeatures={[
        'Graphiques Recharts multi-périodes (7 j, 30 j, 90 j)',
        'Regroupements cohérents avec le fuseau horaire du profil',
        'États vides explicites sans données fabriquées',
        'Cohérence stricte entre historique et résumés',
      ]}
    />
  );
}
