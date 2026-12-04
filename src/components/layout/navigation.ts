import {
  LayoutDashboard,
  Utensils,
  Apple,
  Dumbbell,
  Swords,
  Droplets,
  Scale,
  Target,
  Trophy,
  ClipboardCheck,
  BarChart3,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  mobileLabel?: string;
  icon: LucideIcon;
  section: 'main' | 'secondary';
  showInMobileBar?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: '/',
    label: 'Tableau de bord',
    mobileLabel: 'Dashboard',
    icon: LayoutDashboard,
    section: 'main',
    showInMobileBar: true,
  },
  {
    href: '/meals',
    label: 'Journal repas',
    mobileLabel: 'Repas',
    icon: Utensils,
    section: 'main',
    showInMobileBar: true,
  },
  {
    href: '/foods',
    label: 'Bibliothèque alimentaire',
    mobileLabel: 'Aliments',
    icon: Apple,
    section: 'main',
    showInMobileBar: false,
  },
  {
    href: '/workouts',
    label: 'Entraînements',
    mobileLabel: 'Séances',
    icon: Dumbbell,
    section: 'main',
    showInMobileBar: true,
  },
  {
    href: '/combat',
    label: 'Sports de combat',
    mobileLabel: 'Combat',
    icon: Swords,
    section: 'main',
    showInMobileBar: false,
  },
  {
    href: '/water',
    label: 'Hydratation',
    mobileLabel: 'Eau',
    icon: Droplets,
    section: 'main',
    showInMobileBar: true,
  },
  {
    href: '/weight',
    label: 'Poids & Mesures',
    mobileLabel: 'Poids',
    icon: Scale,
    section: 'main',
    showInMobileBar: true,
  },
  {
    href: '/onboarding',
    label: 'Mon bilan & plan',
    mobileLabel: 'Bilan',
    icon: ClipboardCheck,
    section: 'secondary',
  },
  {
    href: '/challenges',
    label: 'Challenges & Parcours',
    mobileLabel: 'Challenges',
    icon: Trophy,
    section: 'secondary',
  },
  {
    href: '/goals',
    label: 'Objectifs & Cibles',
    icon: Target,
    section: 'secondary',
  },
  {
    href: '/stats',
    label: 'Statistiques',
    icon: BarChart3,
    section: 'secondary',
  },
  {
    href: '/settings',
    label: 'Paramètres',
    icon: Settings,
    section: 'secondary',
  },
];
