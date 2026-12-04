import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import type { Session } from '@/src/types'

export const SESSION_COOKIE_NAME = 'bph_session'
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Precomputed valid bcrypt hash used to equalize timing when an email is not registered
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8uM/N6hJ4uYHqA2jB7U8f5vH6G5f9y'

const globalForSecret = globalThis as unknown as { devJwtFallback?: Uint8Array }

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET
  if (secret && secret.length >= 32) {
    return new TextEncoder().encode(secret)
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured with at least 32 characters in production.')
  }
  if (!globalForSecret.devJwtFallback) {
    globalForSecret.devJwtFallback = crypto.randomBytes(32)
  }
  return globalForSecret.devJwtFallback
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export async function verifyDummyPassword(password: string): Promise<void> {
  await bcrypt.compare(password, DUMMY_BCRYPT_HASH).catch(() => false)
}

export async function signSessionToken(user: Session): Promise<string> {
  return new SignJWT({ name: user.name, email: user.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecret())
}

export async function verifySessionToken(token: string): Promise<Session | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), { algorithms: ['HS256'] })
    if (
      !payload.sub ||
      !UUID_REGEX.test(payload.sub) ||
      typeof payload.email !== 'string' ||
      typeof payload.name !== 'string'
    ) {
      return null
    }
    return {
      id: payload.sub,
      name: payload.name,
      email: payload.email,
    }
  } catch {
    return null
  }
}

export function buildSessionCookie(token: string) {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  }
}

export function buildClearedSessionCookie() {
  return {
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  }
}

export async function getCurrentUser(req?: Request): Promise<Session | null> {
  if (req) {
    const authHeader = req.headers.get('authorization')
    if (authHeader?.startsWith('Bearer ')) {
      const bearer = await verifySessionToken(authHeader.slice(7).trim())
      if (bearer) return bearer
    }
  }
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (!token) return null
  return verifySessionToken(token)
}

export function getClientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for')
  if (xff) {
    const first = xff.split(',')[0]?.trim()
    if (first) return first
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown'
}

export function isAllowedOrigin(req: Request): boolean {
  const configured =
    process.env.FRONTEND_ORIGIN?.split(',')
      .map((s) => s.trim().replace(/\/$/, ''))
      .filter(Boolean) ?? []

  const origin = req.headers.get('origin')?.trim()
  const secFetchSite = req.headers.get('sec-fetch-site')?.trim().toLowerCase()

  // Block explicit cross-site browser requests unless origin is explicitly allowlisted
  if (secFetchSite === 'cross-site') {
    if (!origin) return false
    return configured.includes(origin.replace(/\/$/, ''))
  }

  if (origin) {
    const normalizedOrigin = origin.replace(/\/$/, '')
    if (configured.includes(normalizedOrigin)) return true

    const expectedHost = (req.headers.get('x-forwarded-host') || req.headers.get('host'))?.split(',')[0]?.trim()
    if (!expectedHost) return false
    try {
      const parsed = new URL(origin)
      return parsed.host === expectedHost && (parsed.protocol === 'https:' || parsed.protocol === 'http:')
    } catch {
      return false
    }
  }

  // If browser sent Referer without Origin on a state-changing request, validate its host too
  const referer = req.headers.get('referer')?.trim()
  if (referer) {
    try {
      const parsedRef = new URL(referer)
      const refOrigin = `${parsedRef.protocol}//${parsedRef.host}`
      if (configured.includes(refOrigin)) return true
      const expectedHost = (req.headers.get('x-forwarded-host') || req.headers.get('host'))?.split(',')[0]?.trim()
      return Boolean(expectedHost && parsedRef.host === expectedHost)
    } catch {
      return false
    }
  }

  // Allow non-browser / same-origin calls lacking Origin & Referer when not marked cross-site
  return true
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin')
  if (origin && isAllowedOrigin(req)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      Vary: 'Origin',
    }
  }
  return {}
}
