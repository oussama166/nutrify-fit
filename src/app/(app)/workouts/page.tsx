import { Dumbbell } from 'lucide-react';
import { PlaceholderPage } from '@/components/features/PlaceholderPage';

export default function WorkoutsPage() {
  return (
    <PlaceholderPage
      title="Entraînements & Séances"
      subtitle="Bibliothèque d'exercices, création de séances et historique sportif."
      sprintLabel="Sprint 5"
      icon={<Dumbbell className="h-6 w-6" />}
      plannedFeatures={[
        'CRUD de la bibliothèque d’exercices',
        'Création et édition de séances avec champs adaptés (séries, reps, charge, durée, distance)',
        'Historique détaillé et suivi de volume par séance',
        'Aucune estimation arbitraire de calories brûlées',
      ]}
    />
  );
}
