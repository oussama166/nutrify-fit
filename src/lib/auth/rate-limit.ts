/**
 * Limiteur de débit simple en mémoire (fenêtre glissante) pour protéger
 * les endpoints sensibles contre le brute-force (login, register, 2FA).
 */

interface Bucket {
  timestamps: number[];
}

const store = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function checkRateLimit(
  key: string,
  options: { maxAttempts: number; windowMs: number },
  now: number = Date.now()
): RateLimitResult {
  const windowStart = now - options.windowMs;
  const bucket = store.get(key) ?? { timestamps: [] };
  const recent = bucket.timestamps.filter((ts) => ts > windowStart);

  if (recent.length >= options.maxAttempts) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + options.windowMs - now) / 1000)
    );
    store.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
    };
  }

  recent.push(now);
  store.set(key, { timestamps: recent });
  return {
    allowed: true,
    remaining: Math.max(0, options.maxAttempts - recent.length),
    retryAfterSec: 0,
  };
}

export function resetRateLimits(): void {
  store.clear();
}

export function getClientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip')?.trim() || 'local';
}
