import { NextResponse } from 'next/server'
import {
  buildSessionCookie,
  corsHeaders,
  getClientIp,
  isAllowedOrigin,
  signSessionToken,
  verifyDummyPassword,
  verifyPassword,
} from '@/lib/auth'
import { getPool } from '@/lib/db'
import { checkLoginRateLimit } from '@/lib/rateLimit'
import { loginSchema } from '@/lib/validation'

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function POST(req: Request) {
  const headers = corsHeaders(req)
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers })
  }

  const body = await req.json().catch(() => null)
  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid credentials.' },
      { status: 400, headers },
    )
  }

  const { email, password } = parsed.data
  const rate = checkLoginRateLimit(getClientIp(req), email)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Please try again in ${rate.retryAfterSeconds}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rate.retryAfterSeconds) } },
    )
  }

  const pool = getPool()

  try {
    const result = await pool.query<{ id: string; name: string; email: string; password_hash: string }>(
      'SELECT id, name, email, password_hash FROM users WHERE email = $1',
      [email],
    )
    const row = result.rows[0]
    if (!row) {
      await verifyDummyPassword(password)
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401, headers })
    }
    if (!(await verifyPassword(password, row.password_hash))) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401, headers })
    }

    const user = { id: row.id, name: row.name, email: row.email }
    const token = await signSessionToken(user)
    const response = NextResponse.json({ user }, { status: 200, headers })
    response.cookies.set(buildSessionCookie(token))
    return response
  } catch (err) {
    console.error('[auth/login]', err)
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500, headers })
  }
}
