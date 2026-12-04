import { NextResponse } from 'next/server'
import { buildClearedSessionCookie, corsHeaders, getCurrentUser } from '@/lib/auth'
import { getPool } from '@/lib/db'

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function GET(req: Request) {
  const headers = corsHeaders(req)
  const tokenUser = await getCurrentUser(req)
  if (!tokenUser) {
    return NextResponse.json({ user: null }, { status: 200, headers })
  }

  try {
    const pool = getPool()
    const res = await pool.query<{ id: string; name: string; email: string }>(
      'SELECT id, name, email FROM users WHERE id = $1',
      [tokenUser.id],
    )
    const user = res.rows[0] ?? null
    const response = NextResponse.json({ user }, { status: 200, headers })
    if (!user) {
      response.cookies.set(buildClearedSessionCookie())
    }
    return response
  } catch {
    return NextResponse.json({ user: tokenUser }, { status: 200, headers })
  }
}
