import { createHash } from 'node:crypto';

export interface AiBudgetConfig {
  enabled: boolean;
  maxRequestsPerUserDay: number;
  maxRequestsGlobalDay: number;
  maxRequestsGlobalMonth: number;
  maxRequestsPerMinute: number;
  maxOutputTokens: number;
  maxCatalogItemsSent: number;
  cacheTtlDays: number;
}

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!raw?.trim()) return fallback;
  const n = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/**
 * Plafonds stricts par défaut conçus pour rester largement sous l'offre gratuite Gemini
 * et empêcher tout dépassement imprévu (y compris en serverless multi-instances via SQLite/Turso).
 */
export function getAiBudgetConfig(
  env: NodeJS.ProcessEnv = process.env
): AiBudgetConfig {
  const enabledFlag = env.GEMINI_ENABLED?.trim().toLowerCase();
  const enabled = enabledFlag !== 'false' && enabledFlag !== '0';

  return {
    enabled,
    maxRequestsPerUserDay: parsePositiveInt(
      env.GEMINI_MAX_REQUESTS_PER_USER_DAY,
      10,
      1,
      100
    ),
    maxRequestsGlobalDay: parsePositiveInt(
      env.GEMINI_MAX_REQUESTS_GLOBAL_DAY,
      50,
      1,
      500
    ),
    maxRequestsGlobalMonth: parsePositiveInt(
      env.GEMINI_MAX_REQUESTS_GLOBAL_MONTH,
      500,
      1,
      5000
    ),
    maxRequestsPerMinute: parsePositiveInt(env.GEMINI_MAX_RPM, 5, 1, 15),
    maxOutputTokens: parsePositiveInt(
      env.GEMINI_MAX_OUTPUT_TOKENS,
      350,
      100,
      800
    ),
    maxCatalogItemsSent: 40,
    cacheTtlDays: 30,
  };
}

export function getAiBudgetScopeKeys(userId: string, now: Date = new Date()) {
  const iso = now.toISOString();
  const utcDay = iso.slice(0, 10); // YYYY-MM-DD
  const utcMonth = iso.slice(0, 7); // YYYY-MM
  return {
    utcDay,
    utcMonth,
    userDayKey: `user:${userId}:day:${utcDay}`,
    globalDayKey: `global:day:${utcDay}`,
    globalMonthKey: `global:month:${utcMonth}`,
  };
}

export function buildMealAssistCacheKey(description: string): string {
  const normalized = description
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return createHash('sha256').update(`v2:${normalized}`).digest('hex');
}
