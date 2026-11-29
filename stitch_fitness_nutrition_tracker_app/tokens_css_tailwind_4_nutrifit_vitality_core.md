# Spécification Technique & Fichier de Tokens CSS / Tailwind 4 — NutriFit (Vitality Core)

Ce document rassemble la configuration complète des tokens de design de l'écosystème **NutriFit**, calibré selon la spécification officielle **Tailwind CSS v4** (`@theme`), avec support natif du **Mode Clair** (*Vitality Core*) et du **Mode Sombre** (*Vitality Core Dark*), les variables CSS standards, ainsi que le typage TypeScript pour Next.js / React.

---

## 1. Fichier Principal `globals.css` (Tailwind CSS v4 `@theme`)

Dans Tailwind v4, les thèmes se déclarent directement en CSS via la directive `@theme`. Les variables personnalisées sont automatiquement exposées sous forme d'utilitaires Tailwind (ex: `bg-primary`, `text-surface-on`, `font-sans`, `rounded-xl`).

```css
@import "tailwindcss";

@layer base {
  :root {
    /* ==========================================================================
       VITALITY CORE — PALETTE DE BASE (LIGHT MODE PAR DÉFAUT)
       ========================================================================== */
    --color-primary: #10b981;
    --color-primary-hover: #059669;
    --color-primary-active: #047857;
    --color-primary-container: #d1fae5;
    --color-primary-on-container: #064e3b;
    --color-on-primary: #ffffff;

    --color-secondary: #0ea5e9;
    --color-secondary-container: #e0f2fe;
    --color-secondary-on-container: #0369a1;

    --color-tertiary: #f59e0b;
    --color-tertiary-container: #fef3c7;
    --color-tertiary-on-container: #92400e;

    --color-danger: #ef4444;
    --color-danger-container: #fee2e2;
    --color-danger-on-container: #991b1b;

    /* Surfaces & Arrière-plans (Light) */
    --color-surface: #f8f9ff;
    --color-surface-dim: #e2e8f0;
    --color-surface-bright: #ffffff;
    --color-surface-container-lowest: #ffffff;
    --color-surface-container-low: #f1f5f9;
    --color-surface-container: #ffffff;
    --color-surface-container-high: #f8fafc;
    --color-surface-container-highest: #e2e8f0;

    /* Niveaux de texte & Iconographie (Light) */
    --color-text-main: #0f172a;
    --color-text-muted: #64748b;
    --color-text-subtle: #94a3b8;
    --color-text-inverse: #ffffff;

    /* Bordures & Séparateurs (Light) */
    --color-border-subtle: #f1f5f9;
    --color-border-default: #e2e8f0;
    --color-border-strong: #cbd5e1;

    /* Ombres portées douces */
    --shadow-subtle: 0 1px 3px 0 rgb(15 23 42 / 0.05), 0 1px 2px -1px rgb(15 23 42 / 0.05);
    --shadow-card: 0 4px 6px -1px rgb(15 23 42 / 0.04), 0 2px 4px -2px rgb(15 23 42 / 0.04);
    --shadow-dropdown: 0 10px 15px -3px rgb(15 23 42 / 0.08), 0 4px 6px -4px rgb(15 23 42 / 0.04);
  }

  /* ==========================================================================
     NUTRIFIT DARK MODE OVERRIDES (.dark ou [data-theme="dark"])
     ========================================================================== */
  .dark, [data-theme="dark"] {
    --color-primary: #10b981;
    --color-primary-hover: #34d399;
    --color-primary-active: #059669;
    --color-primary-container: #064e3b;
    --color-primary-on-container: #a7f3d0;
    --color-on-primary: #064e3b;

    --color-secondary: #38bdf8;
    --color-secondary-container: #0c4a6e;
    --color-secondary-on-container: #bae6fd;

    --color-tertiary: #fbbf24;
    --color-tertiary-container: #78350f;
    --color-tertiary-on-container: #fde68a;

    --color-danger: #f87171;
    --color-danger-container: #7f1d1d;
    --color-danger-on-container: #fecaca;

    /* Surfaces & Profondeurs (Dark) */
    --color-surface: #0b0f17;
    --color-surface-dim: #070a0f;
    --color-surface-bright: #1f2937;
    --color-surface-container-lowest: #0a0e16;
    --color-surface-container-low: #111827;
    --color-surface-container: #181c24;
    --color-surface-container-high: #1e2430;
    --color-surface-container-highest: #283142;

    /* Textes (Dark) */
    --color-text-main: #f3f4f6;
    --color-text-muted: #94a3b8;
    --color-text-subtle: #64748b;
    --color-text-inverse: #0f172a;

    /* Bordures (Dark) */
    --color-border-subtle: #1e293b;
    --color-border-default: #243046;
    --color-border-strong: #334155;

    /* Ombres luminescentes discrètes */
    --shadow-subtle: 0 1px 3px 0 rgb(0 0 0 / 0.4);
    --shadow-card: 0 4px 12px 0 rgb(0 0 0 / 0.35);
    --shadow-dropdown: 0 12px 24px -4px rgb(0 0 0 / 0.5);
  }
}

/* ==========================================================================
   DÉCLARATION DU THÈME TAILWIND 4 (@theme)
   ========================================================================== */
@theme {
  /* Polices */
  --font-sans: "Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  /* Couleurs de marque & Télémétrie */
  --color-primary: var(--color-primary);
  --color-primary-hover: var(--color-primary-hover);
  --color-primary-active: var(--color-primary-active);
  --color-primary-container: var(--color-primary-container);
  --color-primary-on-container: var(--color-primary-on-container);
  --color-on-primary: var(--color-on-primary);

  --color-secondary: var(--color-secondary);
  --color-secondary-container: var(--color-secondary-container);
  --color-secondary-on-container: var(--color-secondary-on-container);

  --color-tertiary: var(--color-tertiary);
  --color-tertiary-container: var(--color-tertiary-container);
  --color-tertiary-on-container: var(--color-tertiary-on-container);

  --color-danger: var(--color-danger);
  --color-danger-container: var(--color-danger-container);
  --color-danger-on-container: var(--color-danger-on-container);

  /* Couleurs de Surfaces & Écrans */
  --color-surface: var(--color-surface);
  --color-surface-dim: var(--color-surface-dim);
  --color-surface-bright: var(--color-surface-bright);
  --color-surface-lowest: var(--color-surface-container-lowest);
  --color-surface-low: var(--color-surface-container-low);
  --color-surface-card: var(--color-surface-container);
  --color-surface-high: var(--color-surface-container-high);
  --color-surface-highest: var(--color-surface-container-highest);

  /* Typographie */
  --color-text-main: var(--color-text-main);
  --color-text-muted: var(--color-text-muted);
  --color-text-subtle: var(--color-text-subtle);
  --color-text-inverse: var(--color-text-inverse);

  /* Bordures */
  --color-border-subtle: var(--color-border-subtle);
  --color-border-default: var(--color-border-default);
  --color-border-strong: var(--color-border-strong);

  /* Rayons de courbure (Roundness 8px baseline) */
  --radius-xs: 4px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-2xl: 20px;
  --radius-3xl: 24px;
  --radius-full: 9999px;

  /* Ombres */
  --shadow-subtle: var(--shadow-subtle);
  --shadow-card: var(--shadow-card);
  --shadow-dropdown: var(--shadow-dropdown);
}
```

---

## 2. Définitions TypeScript des Tokens (`types/tokens.ts`)

Pour une utilisation sécurisée (type-safe) dans les composants React / Next.js :

```typescript
export const NUTRIFIT_TOKENS = {
  colors: {
    brand: {
      primary: '#10b981',
      primaryDark: '#059669',
      primaryLight: '#34d399',
    },
    macros: {
      protein: '#10b981',   // Émeraude (ex: 160g / 26%)
      carbs: '#f59e0b',     // Ambre doré (ex: 270g / 44%)
      fats: '#0ea5e9',      // Cyan / Ciel (ex: 68g / 30%)
      hydration: '#06b6d4', // Eau (ex: 2 500 ml)
    },
    performance: {
      optimal: '#10b981',
      warning: '#f59e0b',
      alert: '#ef4444',
      info: '#3b82f6',
    },
  },
  typography: {
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    scale: {
      h1: { size: '1.875rem', lineHeight: '2.25rem', weight: '700' }, // 30px
      h2: { size: '1.5rem', lineHeight: '2rem', weight: '700' },       // 24px
      h3: { size: '1.25rem', lineHeight: '1.75rem', weight: '600' },   // 20px
      bodyLg: { size: '1rem', lineHeight: '1.5rem', weight: '500' },    // 16px
      bodyMd: { size: '0.875rem', lineHeight: '1.25rem', weight: '400' },// 14px
      caption: { size: '0.75rem', lineHeight: '1rem', weight: '500' },  // 12px
    },
  },
  spacing: {
    cardPadding: '1.5rem',     // 24px
    headerHeight: '4.5rem',    // 72px
    sidebarWidth: '17.5rem',   // 280px
    mobileTabBarHeight: '4rem',// 64px
  },
  radii: {
    sm: '6px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    pill: '9999px',
  },
} as const;

export type NutriFitTokens = typeof NUTRIFIT_TOKENS;
```

---

## 3. Guide d'implémentation dans Next.js 15/16 & App Router

### A. Intégration de la police Google Fonts (`app/layout.tsx`)
```tsx
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={plusJakarta.variable}>
      <body className="font-sans bg-surface text-text-main antialiased selection:bg-primary/20 selection:text-primary">
        {children}
      </body>
    </html>
  );
}
```

### B. Exemple d'usage des classes Tailwind 4 sur un composant KPI
```tsx
export function EnergyCard({ consumed, target }: { consumed: number; target: number }) {
  return (
    <div className="bg-surface-card border border-border-default rounded-xl p-6 shadow-card transition-colors">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Bilan Énergétique
        </span>
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary-container text-primary-on-container">
          Optimal
        </span>
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="text-3xl font-extrabold text-text-main">{consumed}</span>
        <span className="text-sm font-medium text-text-muted">/ {target} kcal</span>
      </div>
    </div>
  );
}
```

---

## 4. Conformité & Rapprochement Design Systems

- **Mode Clair (`Vitality Core`)** : Fait écho à l'ensemble des écrans Desktop & Mobile standards (fond doux `#f8f9ff`, cartes blanches `#ffffff`, vert `#10b981`).
- **Mode Sombre (`NutriFit Vitality Core Dark Mode`)** : Aligné avec le Dashboard Sombre et les Statistiques Sombres (surfaces `#0b0f17` et `#181c24`, accents émeraude luminescents).
- **Accessibilité WCAG 2.2 AA** : Tous les contrastes de texte principaux (`#0f172a` sur `#ffffff` et `#f3f4f6` sur `#181c24`) dépassent un ratio de 9:1, excédant le seuil minimal de 4.5:1.
