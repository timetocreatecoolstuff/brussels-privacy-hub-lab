import { NextResponse } from 'next/server'
import { corsHeaders, getCurrentUser } from '@/lib/auth'

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function GET(req: Request) {
  const user = await getCurrentUser(req)
  return NextResponse.json({ user }, { status: 200, headers: corsHeaders(req) })
}
