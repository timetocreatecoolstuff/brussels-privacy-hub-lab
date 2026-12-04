import { NextResponse } from 'next/server'
import { z } from 'zod'
import { corsHeaders, getCurrentUser, isAllowedOrigin } from '@/lib/auth'
import { getPool } from '@/lib/db'
import { updateSessionSchema } from '@/lib/validation'
import type { ChatMessage, ChatSession } from '@/src/types'

const uuidSchema = z.string().uuid()

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = corsHeaders(req)
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers })
  }

  const { id } = await params
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid session ID.' }, { status: 400, headers })
  }

  try {
    const pool = getPool()
    const sessionRes = await pool.query<ChatSession>(
      `SELECT id, title, active_preset, context_inputs, created_at, updated_at
       FROM chat_sessions
       WHERE id = $1 AND user_id = $2`,
      [id, user.id],
    )
    if (!sessionRes.rows[0]) {
      return NextResponse.json({ error: 'Session not found.' }, { status: 404, headers })
    }

    const msgRes = await pool.query<ChatMessage>(
      `SELECT id, role, content, context_inputs, rule_shift, model_used, created_at
       FROM chat_messages
       WHERE session_id = $1
       ORDER BY created_at ASC`,
      [id],
    )

    return NextResponse.json({ session: sessionRes.rows[0], messages: msgRes.rows }, { status: 200, headers })
  } catch (err) {
    console.error('[sessions/[id] GET]', err)
    return NextResponse.json({ error: 'Failed to load session.' }, { status: 500, headers })
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = corsHeaders(req)
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers })
  }

  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers })
  }

  const { id } = await params
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid session ID.' }, { status: 400, headers })
  }

  const body = await req.json().catch(() => null)
  const parsed = updateSessionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid update payload.' },
      { status: 400, headers },
    )
  }

  const updates: string[] = ['updated_at = NOW()']
  const values: unknown[] = []
  let idx = 1

  if (parsed.data.title !== undefined) {
    updates.push(`title = $${idx++}`)
    values.push(parsed.data.title)
  }
  if (parsed.data.active_preset !== undefined) {
    updates.push(`active_preset = $${idx++}`)
    values.push(parsed.data.active_preset)
  }
  if (parsed.data.context_inputs !== undefined) {
    updates.push(`context_inputs = $${idx++}::jsonb`)
    values.push(JSON.stringify(parsed.data.context_inputs))
  }

  values.push(id, user.id)

  try {
    const pool = getPool()
    const result = await pool.query<ChatSession>(
      `UPDATE chat_sessions
       SET ${updates.join(', ')}
       WHERE id = $${idx++} AND user_id = $${idx}
       RETURNING id, title, active_preset, context_inputs, created_at, updated_at`,
      values,
    )
    if (!result.rows[0]) {
      return NextResponse.json({ error: 'Session not found.' }, { status: 404, headers })
    }
    return NextResponse.json({ session: result.rows[0] }, { status: 200, headers })
  } catch (err) {
    console.error('[sessions/[id] PATCH]', err)
    return NextResponse.json({ error: 'Failed to update session.' }, { status: 500, headers })
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = corsHeaders(req)
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers })
  }

  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers })
  }

  const { id } = await params
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid session ID.' }, { status: 400, headers })
  }

  try {
    const pool = getPool()
    const result = await pool.query('DELETE FROM chat_sessions WHERE id = $1 AND user_id = $2 RETURNING id', [
      id,
      user.id,
    ])
    if (!result.rowCount) {
      return NextResponse.json({ error: 'Session not found.' }, { status: 404, headers })
    }
    return NextResponse.json({ ok: true }, { status: 200, headers })
  } catch (err) {
    console.error('[sessions/[id] DELETE]', err)
    return NextResponse.json({ error: 'Failed to delete session.' }, { status: 500, headers })
  }
}
