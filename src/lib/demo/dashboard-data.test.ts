import { describe, it, expect } from 'vitest';
import {
  DEMO_DASHBOARD_DATA,
  summarizeHydration,
  summarizeLoggedMeals,
} from './dashboard-data';

describe('DEMO_DASHBOARD_DATA coherence', () => {
  it('identifies demo data explicitly', () => {
    expect(DEMO_DASHBOARD_DATA.isDemoData).toBe(true);
  });

  it('sums logged meals consistently to 1 680 kcal and exact macros', () => {
    const summary = summarizeLoggedMeals(DEMO_DASHBOARD_DATA.meals);
    expect(summary.loggedCount).toBe(3);
    expect(summary.totalCount).toBe(4);
    expect(summary.calories).toBe(1680);
    expect(summary.proteinG).toBe(115);
    expect(summary.carbsG).toBe(180);
    expect(summary.fatG).toBe(48);
  });

  it('sums hydration entries consistently to 1 750 ml (70% of 2 500 ml)', () => {
    const totalMl = summarizeHydration(DEMO_DASHBOARD_DATA.hydrationLogs);
    expect(totalMl).toBe(1750);
    expect(Math.round((totalMl / DEMO_DASHBOARD_DATA.hydrationTargetMl) * 100)).toBe(
      70
    );
  });
});
