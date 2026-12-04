import { NextResponse } from 'next/server'
import { corsHeaders } from '@/lib/auth'
import { getPool } from '@/lib/db'
import { FALLBACK_PRESETS, type ScenarioPreset } from '@/src/types'

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function GET(req: Request) {
  const headers = corsHeaders(req)
  try {
    const pool = getPool()
    const result = await pool.query<ScenarioPreset>(
      'SELECT id, title, subtitle, starter_question, default_context, sort_order FROM scenario_presets ORDER BY sort_order ASC',
    )
    const presets = result.rows.length > 0 ? result.rows : FALLBACK_PRESETS
    return NextResponse.json({ presets }, { status: 200, headers })
  } catch {
    return NextResponse.json({ presets: FALLBACK_PRESETS }, { status: 200, headers })
  }
}
