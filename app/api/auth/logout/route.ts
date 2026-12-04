import { NextResponse } from 'next/server'
import { buildClearedSessionCookie, corsHeaders, isAllowedOrigin } from '@/lib/auth'

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function POST(req: Request) {
  const headers = corsHeaders(req)
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers })
  }
  const response = NextResponse.json({ ok: true }, { status: 200, headers })
  response.cookies.set(buildClearedSessionCookie())
  return response
}
