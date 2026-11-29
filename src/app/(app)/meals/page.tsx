import { Utensils } from 'lucide-react';
import { PlaceholderPage } from '@/components/features/PlaceholderPage';

export default function MealsPage() {
  return (
    <PlaceholderPage
      title="Journal des repas"
      subtitle="Suivi quotidien des repas, aliments, calories et macronutriments."
      sprintLabel="Sprints 3 & 4"
      icon={<Utensils className="h-6 w-6" />}
      plannedFeatures={[
        'Ajout, modification et suppression d’entrées alimentaires par repas',
        'Bibliothèque alimentaire locale, favoris et unités explicites',
        'Calculs nutritionnels déterministes et snapshot historique',
        'Totaux journaliers calés sur le fuseau horaire du profil',
      ]}
    />
  );
}
