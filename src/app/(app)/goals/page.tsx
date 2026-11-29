import { Target } from 'lucide-react';
import { PlaceholderPage } from '@/components/features/PlaceholderPage';

export default function GoalsPage() {
  return (
    <PlaceholderPage
      title="Objectifs & Cibles"
      subtitle="Configuration des cibles caloriques, macronutriments, hydratation et poids."
      sprintLabel="Sprints 4 & 6"
      icon={<Target className="h-6 w-6" />}
      plannedFeatures={[
        'Objectifs caloriques et macros (protéines, glucides, lipides) par utilisateur',
        'Objectif quotidien d’hydratation',
        'Objectif de poids et fréquence d’entraînement',
        'Persistance Prisma liée au profil utilisateur',
      ]}
    />
  );
}
