import { Settings } from 'lucide-react';
import { PlaceholderPage } from '@/components/features/PlaceholderPage';

export default function SettingsPage() {
  return (
    <PlaceholderPage
      title="Paramètres & Profil"
      subtitle="Fuseau horaire, préférences d'unités, sécurité du compte et tokens Apple Shortcuts."
      sprintLabel="Sprints 4, 7 & 8"
      icon={<Settings className="h-6 w-6" />}
      plannedFeatures={[
        'Configuration du fuseau horaire et des unités',
        'Gestion de la session, mot de passe et 2FA TOTP (Sprint 7)',
        'Création et révocation des tokens dédiés Apple Shortcuts (Sprint 8)',
        'Préférences d’affichage clair / sombre',
      ]}
    />
  );
}
