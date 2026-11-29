export const NUTRIFIT_TOKENS = {
  colors: {
    brand: {
      primary: '#006c49',
      primaryAccent: '#10b981',
      primaryDark: '#00583b',
      primaryLight: '#34d399',
    },
    macros: {
      protein: '#10b981',
      carbs: '#f59e0b',
      fats: '#0ea5e9',
      hydration: '#06b6d4',
    },
    performance: {
      optimal: '#10b981',
      warning: '#f59e0b',
      alert: '#ef4444',
      info: '#06b6d4',
    },
  },
  typography: {
    fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    scale: {
      h1: { size: '2rem', lineHeight: '2.35rem', weight: '800' },
      h2: { size: '1.375rem', lineHeight: '1.85rem', weight: '700' },
      h3: { size: '1.125rem', lineHeight: '1.5rem', weight: '600' },
      bodyLg: { size: '1rem', lineHeight: '1.5rem', weight: '500' },
      bodyMd: { size: '0.875rem', lineHeight: '1.35rem', weight: '400' },
      caption: { size: '0.75rem', lineHeight: '1rem', weight: '500' },
    },
  },
  spacing: {
    cardPadding: '1.5rem',
    headerHeight: '4rem',
    sidebarWidth: '16.5rem',
    mobileTabBarHeight: '4.5rem',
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
