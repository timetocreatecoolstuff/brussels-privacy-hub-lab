import { NextResponse } from 'next/server'
import { buildClearedSessionCookie, corsHeaders } from '@/lib/auth'

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function POST(req: Request) {
  const response = NextResponse.json({ ok: true }, { status: 200, headers: corsHeaders(req) })
  response.cookies.set(buildClearedSessionCookie())
  return response
}
