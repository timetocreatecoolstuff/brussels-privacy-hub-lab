const chatBuckets = new Map<string, number[]>()
const loginBuckets = new Map<string, number[]>()
const registerBuckets = new Map<string, number[]>()
const sessionBuckets = new Map<string, number[]>()

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

function checkWindow(
  buckets: Map<string, number[]>,
  key: string,
  windowMs: number,
  maxRequests: number,
): RateLimitResult {
  const now = Date.now()
  const cutoff = now - windowMs
  const existing = (buckets.get(key) ?? []).filter((ts) => ts > cutoff)

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
    buckets.set(key, existing)
    return { allowed: false, remaining: 0, retryAfterSeconds }
  }

  existing.push(now)
  buckets.set(key, existing)

  if (buckets.size > 1000) {
    for (const [k, timestamps] of buckets.entries()) {
      if (!timestamps.some((ts) => ts > cutoff)) buckets.delete(k)
    }
  }

  return {
    allowed: true,
    remaining: maxRequests - existing.length,
    retryAfterSeconds: 0,
  }
}

export function checkChatRateLimit(userId: string): RateLimitResult {
  return checkWindow(chatBuckets, userId, 60_000, 20)
}

export function checkLoginRateLimit(ip: string, email: string): RateLimitResult {
  const ipLimit = checkWindow(loginBuckets, `ip:${ip}`, 5 * 60_000, 15)
  if (!ipLimit.allowed) return ipLimit
  return checkWindow(loginBuckets, `email:${email}`, 5 * 60_000, 10)
}

export function checkRegisterRateLimit(ip: string): RateLimitResult {
  return checkWindow(registerBuckets, `ip:${ip}`, 10 * 60_000, 8)
}

export function checkSessionCreateRateLimit(userId: string): RateLimitResult {
  return checkWindow(sessionBuckets, userId, 10 * 60_000, 30)
}
