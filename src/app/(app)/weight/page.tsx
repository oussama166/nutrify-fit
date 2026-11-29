import { Scale } from 'lucide-react';
import { PlaceholderPage } from '@/components/features/PlaceholderPage';

export default function WeightPage() {
  return (
    <PlaceholderPage
      title="Poids & Progression"
      subtitle="Suivi des pesées, courbes d'évolution et objectifs pondéraux."
      sprintLabel="Sprint 6"
      icon={<Scale className="h-6 w-6" />}
      plannedFeatures={[
        'Enregistrement, modification et suppression des pesées',
        'Graphique Recharts par période avec gestion des périodes sans données',
        'Comparaison honnête sans tendances trompeuses sur peu de mesures',
        'Support des unités et objectif personnel',
      ]}
    />
  );
}
