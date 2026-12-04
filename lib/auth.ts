import bcrypt from 'bcryptjs'
import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import type { Session } from '@/src/types'

export const SESSION_COOKIE_NAME = 'bph_session'
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

const globalForSecret = globalThis as unknown as { devJwtFallback?: Uint8Array }

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET
  if (secret && secret.length >= 16) {
    return new TextEncoder().encode(secret)
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured with at least 16 characters in production.')
  }
  if (!globalForSecret.devJwtFallback) {
    globalForSecret.devJwtFallback = new TextEncoder().encode('bph-local-dev-ephemeral-secret-key-change-me')
  }
  return globalForSecret.devJwtFallback
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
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
    const { payload } = await jwtVerify(token, getJwtSecret())
    if (!payload.sub || typeof payload.email !== 'string' || typeof payload.name !== 'string') {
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

export function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  const host = req.headers.get('host')
  if (host) {
    try {
      const parsed = new URL(origin)
      if (parsed.host === host) return true
    } catch {
      return false
    }
  }
  const configured = process.env.FRONTEND_ORIGIN?.split(',').map((s) => s.trim().replace(/\/$/, '')) ?? []
  return configured.includes(origin.replace(/\/$/, ''))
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
