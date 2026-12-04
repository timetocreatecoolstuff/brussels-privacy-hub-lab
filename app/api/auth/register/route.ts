import { NextResponse } from 'next/server'
import {
  buildSessionCookie,
  corsHeaders,
  getClientIp,
  hashPassword,
  isAllowedOrigin,
  signSessionToken,
} from '@/lib/auth'
import { getPool } from '@/lib/db'
import { checkRegisterRateLimit } from '@/lib/rateLimit'
import { registerSchema } from '@/lib/validation'

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function POST(req: Request) {
  const headers = corsHeaders(req)
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers })
  }

  const rate = checkRegisterRateLimit(getClientIp(req))
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many registration attempts. Please try again in ${rate.retryAfterSeconds}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rate.retryAfterSeconds) } },
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = registerSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid registration details.' },
      { status: 400, headers },
    )
  }

  const { name, email, password } = parsed.data
  const pool = getPool()

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email])
    if (existing.rowCount && existing.rowCount > 0) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Try signing in instead.' },
        { status: 409, headers },
      )
    }

    const passwordHash = await hashPassword(password)
    const result = await pool.query<{ id: string; name: string; email: string }>(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email`,
      [name, email, passwordHash],
    )

    const user = result.rows[0]
    const token = await signSessionToken(user)
    const response = NextResponse.json({ user }, { status: 201, headers })
    response.cookies.set(buildSessionCookie(token))
    return response
  } catch (err) {
    console.error('[auth/register]', err)
    return NextResponse.json({ error: 'Unable to create account right now.' }, { status: 500, headers })
  }
}
