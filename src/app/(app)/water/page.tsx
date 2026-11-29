import { Droplets } from 'lucide-react';
import { PlaceholderPage } from '@/components/features/PlaceholderPage';

export default function WaterPage() {
  return (
    <PlaceholderPage
      title="Hydratation quotidienne"
      subtitle="Journal d'eau, raccourcis rapides et tendances d'hydratation."
      sprintLabel="Sprint 6"
      icon={<Droplets className="h-6 w-6" />}
      plannedFeatures={[
        'Enregistrement rapide (+250 ml, +500 ml, quantité personnalisée)',
        'Objectif quotidien configurable et unités claires',
        'Historique par journée et graphique Recharts sur période sélectionnable',
        'Modification et suppression des prises d’eau',
      ]}
    />
  );
}
