/**
 * In-Memory Token Bucket / Sliding Window Rate Limiter.
 * Protects server voice transcription and LLM parsing API endpoints.
 */

interface RateLimitTracker {
  count: number;
  resetAt: number;
}

const rateLimitMap = new Map<string, RateLimitTracker>();

export function checkRateLimit(
  identifier: string,
  maxRequests: number = 30,
  windowMs: number = 60 * 1000
): { success: boolean; remaining: number; resetMs: number } {
  const now = Date.now();
  const tracker = rateLimitMap.get(identifier);

  if (!tracker || now > tracker.resetAt) {
    rateLimitMap.set(identifier, {
      count: 1,
      resetAt: now + windowMs,
    });
    return { success: true, remaining: maxRequests - 1, resetMs: windowMs };
  }

  if (tracker.count >= maxRequests) {
    return { success: false, remaining: 0, resetMs: tracker.resetAt - now };
  }

  tracker.count += 1;
  return { success: true, remaining: maxRequests - tracker.count, resetMs: tracker.resetAt - now };
}
