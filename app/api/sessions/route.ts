import { NextResponse } from 'next/server'
import { corsHeaders, getCurrentUser, isAllowedOrigin } from '@/lib/auth'
import { getPool } from '@/lib/db'
import { createSessionSchema } from '@/lib/validation'
import type { ChatSession } from '@/src/types'

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function GET(req: Request) {
  const headers = corsHeaders(req)
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers })
  }

  try {
    const pool = getPool()
    const result = await pool.query<ChatSession>(
      `SELECT
         s.id,
         s.title,
         COALESCE(s.case_facts, '{}'::jsonb) AS case_facts,
         s.created_at,
         s.updated_at,
         COUNT(m.id)::int AS message_count
       FROM chat_sessions s
       LEFT JOIN chat_messages m ON m.session_id = s.id
       WHERE s.user_id = $1
       GROUP BY s.id
       ORDER BY s.updated_at DESC`,
      [user.id],
    )
    return NextResponse.json({ sessions: result.rows }, { status: 200, headers })
  } catch (err) {
    console.error('[sessions GET]', err)
    return NextResponse.json({ error: 'Failed to load sessions.' }, { status: 500, headers })
  }
}

export async function POST(req: Request) {
  const headers = corsHeaders(req)
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers })
  }

  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers })
  }

  const body = await req.json().catch(() => ({}))
  const parsed = createSessionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid session payload.' },
      { status: 400, headers },
    )
  }

  const title = parsed.data.title ?? 'New Case Session'

  try {
    const pool = getPool()
    const result = await pool.query<ChatSession>(
      `INSERT INTO chat_sessions (user_id, title, context_inputs, case_facts)
       VALUES ($1, $2, '{}'::jsonb, '{}'::jsonb)
       RETURNING id, title, case_facts, created_at, updated_at, 0::int AS message_count`,
      [user.id, title],
    )
    return NextResponse.json({ session: result.rows[0] }, { status: 201, headers })
  } catch (err) {
    console.error('[sessions POST]', err)
    return NextResponse.json({ error: 'Failed to create session.' }, { status: 500, headers })
  }
}
