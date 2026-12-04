const WINDOW_MS = 60_000
const MAX_REQUESTS_PER_WINDOW = 20

const buckets = new Map<string, number[]>()

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

export function checkChatRateLimit(userId: string): RateLimitResult {
  const now = Date.now()
  const cutoff = now - WINDOW_MS
  const existing = (buckets.get(userId) ?? []).filter((ts) => ts > cutoff)

  if (existing.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = existing[0] ?? now
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000))
    buckets.set(userId, existing)
    return { allowed: false, remaining: 0, retryAfterSeconds }
  }

  existing.push(now)
  buckets.set(userId, existing)

  // Opportunistic cleanup so long-lived servers don't retain stale keys
  if (buckets.size > 500) {
    for (const [key, timestamps] of buckets.entries()) {
      if (!timestamps.some((ts) => ts > cutoff)) buckets.delete(key)
    }
  }

  return {
    allowed: true,
    remaining: MAX_REQUESTS_PER_WINDOW - existing.length,
    retryAfterSeconds: 0,
  }
}
