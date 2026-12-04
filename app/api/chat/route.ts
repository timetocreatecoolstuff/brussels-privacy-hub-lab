import { NextResponse } from 'next/server'
import { corsHeaders, getCurrentUser, isAllowedOrigin } from '@/lib/auth'
import {
  buildFallbackComplianceReply,
  computeRuleShift,
  evaluateComplianceContext,
  type ComplianceEvaluation,
} from '@/lib/complianceEngine'
import { getPool } from '@/lib/db'
import { checkChatRateLimit } from '@/lib/rateLimit'
import { chatRequestSchema } from '@/lib/validation'
import type { ContextInputs, RuleShift } from '@/src/types'

export const maxDuration = 30

interface GeminiChunk {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>
    }
  }>
}

function buildSystemInstruction(
  ctx: ContextInputs,
  evaluation: ComplianceEvaluation,
  ruleShift: RuleShift | null,
): string {
  const shiftBlock = ruleShift
    ? `\nRecent Context Parameter Shift (Before -> After):\n${ruleShift.changes
        .map((c) => `- ${c.label}: "${c.before}" -> "${c.after}"`)
        .join('\n')}\nTriggered Tension: ${ruleShift.tensionSummary}\n`
    : ''

  return `You are the Legal Data Assistant of the Brussels Privacy Hub (Vrije Universiteit Brussel), an educational pre-Parajudica compliance simulator for law students.

Your pedagogical goal is to help students see how concrete data attributes—where data lives, how it is labelled, when systems are joined, what purpose it serves, and who queries it via AI—change regulatory and compliance outcomes BEFORE formalizing legal logic in Parajudica.

Active Simulation Context Parameters:
- Data Source: ${ctx.data_source}
- Label & Lifecycle: ${ctx.label_and_lifecycle}
- Processing Purpose: ${ctx.processing_purpose}
- System Architecture: ${ctx.system_architecture}
- Querying Role: ${ctx.querying_role}

Deterministic Rule Pre-Evaluation:
- Risk Posture: ${evaluation.riskLevel}
- Active Tensions:
${evaluation.tensions.map((t) => `  * ${t}`).join('\n')}
- Candidate Parajudica Predicates: ${evaluation.parajudicaPredicates.join(', ')}
${shiftBlock}
Mandatory Response Structure (ALWAYS use these 4 exact bold headings in order):
**1. Direct Assessment**
Give a concise, grounded answer directly tied to the 5 active context parameters above (and explicitly highlight how the outcome shifted if a context parameter just changed).

**2. Active Regulatory & Data Tension**
Explain which legal rules (e.g., GDPR Art. 5(1)(b), 5(1)(e), 5(2), 6(4), 17(3)(b), 25, 32; national 10-year tax/audit mandates; AML & ISO 20022 structured <PstlAdr> schema requirements), metadata labels, or system boundaries are colliding.

**3. What Changes If You Flip One Variable**
Give 1 concrete "what-if" experiment tip encouraging the student to flip a specific parameter in the top bar (e.g., Lifecycle, Data Source, Architecture, or Querying Role) and observe what changes.

**4. Bridge to Parajudica**
In 1-2 sentences, summarize the exact data facts and context predicates that must be formalized before running automated compliance reasoning in Parajudica.

Style constraints:
- Keep total length concise (~180-320 words), clear, and rigorous for law students.
- Use short paragraphs and "- " bullet points. Do not invent fake citations or pretend this replaces formal legal advice.`
}

async function openGeminiStream(
  model: string,
  apiKey: string,
  systemInstruction: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
): Promise<Response> {
  const contents = history.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }))

  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 900,
        },
      }),
    },
  )
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

export async function POST(req: Request) {
  const headers = corsHeaders(req)
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers })
  }

  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to ask questions.' }, { status: 401, headers })
  }

  const rate = checkChatRateLimit(user.id)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Please wait ${rate.retryAfterSeconds}s before sending another question.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rate.retryAfterSeconds) } },
    )
  }

  const rawBody = await req.json().catch(() => null)
  const parsed = chatRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid chat request.' },
      { status: 400, headers },
    )
  }

  const { session_id: sessionId, message, context_inputs: contextInputs } = parsed.data
  const pool = getPool()

  try {
    const sessionRes = await pool.query<{
      id: string
      title: string
      context_inputs: ContextInputs
    }>('SELECT id, title, context_inputs FROM chat_sessions WHERE id = $1 AND user_id = $2', [
      sessionId,
      user.id,
    ])
    const sessionRow = sessionRes.rows[0]
    if (!sessionRow) {
      return NextResponse.json({ error: 'Case session not found.' }, { status: 404, headers })
    }

    const historyRes = await pool.query<{
      role: 'user' | 'assistant'
      content: string
      context_inputs: ContextInputs | null
    }>(
      `SELECT role, content, context_inputs
       FROM chat_messages
       WHERE session_id = $1
       ORDER BY created_at ASC`,
      [sessionId],
    )

    const previousUserContext =
      [...historyRes.rows].reverse().find((m) => m.role === 'user' && m.context_inputs)?.context_inputs ??
      (historyRes.rows.length > 0 ? sessionRow.context_inputs : null)

    const ruleShift = computeRuleShift(previousUserContext, contextInputs)
    const evaluation = evaluateComplianceContext(contextInputs)

    // Persist the user message immediately and sync session title/context
    await pool.query(
      `INSERT INTO chat_messages (session_id, role, content, context_inputs, rule_shift)
       VALUES ($1, 'user', $2, $3::jsonb, $4::jsonb)`,
      [sessionId, message, JSON.stringify(contextInputs), ruleShift ? JSON.stringify(ruleShift) : null],
    )

    const updatedTitle =
      sessionRow.title === 'New Case Session' || sessionRow.title.startsWith('New Case')
        ? message.slice(0, 64) + (message.length > 64 ? '…' : '')
        : sessionRow.title

    await pool.query(
      `UPDATE chat_sessions
       SET title = $1, context_inputs = $2::jsonb, updated_at = NOW()
       WHERE id = $3`,
      [updatedTitle, JSON.stringify(contextInputs), sessionId],
    )

    const recentHistory = [
      ...historyRes.rows.slice(-10).map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: message },
    ]

    const systemInstruction = buildSystemInstruction(contextInputs, evaluation, ruleShift)
    const apiKey = process.env.GEMINI_API_KEY
    const primaryModel = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest'
    const candidateModels = Array.from(new Set([primaryModel, 'gemini-flash-lite-latest', 'gemini-flash-latest']))

    let upstreamResponse: Response | null = null
    let modelUsed = 'deterministic-fallback'

    if (apiKey) {
      for (const candidate of candidateModels) {
        try {
          const res = await openGeminiStream(candidate, apiKey, systemInstruction, recentHistory)
          if (res.ok && res.body) {
            upstreamResponse = res
            modelUsed = candidate
            break
          }
        } catch {
          // Try next model or deterministic fallback
        }
      }
    }

    const encoder = new TextEncoder()
    const responseHeaders: Record<string, string> = {
      ...headers,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Model-Used': modelUsed,
      'X-Session-Title': encodeURIComponent(updatedTitle),
    }
    if (ruleShift) {
      responseHeaders['X-Rule-Shift'] = Buffer.from(JSON.stringify(ruleShift), 'utf8').toString('base64')
    }

    if (!upstreamResponse || !upstreamResponse.body) {
      const fallbackText = buildFallbackComplianceReply(message, contextInputs, evaluation, ruleShift)
      await pool.query(
        `INSERT INTO chat_messages (session_id, role, content, context_inputs, rule_shift, model_used)
         VALUES ($1, 'assistant', $2, $3::jsonb, $4::jsonb, $5)`,
        [
          sessionId,
          fallbackText,
          JSON.stringify(contextInputs),
          ruleShift ? JSON.stringify(ruleShift) : null,
          'deterministic-fallback',
        ],
      )

      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(fallbackText))
          controller.close()
        },
      })
      return new Response(stream, { status: 200, headers: responseHeaders })
    }

    const bodyStream = upstreamResponse.body
    const stream = new ReadableStream({
      async start(controller) {
        const reader = bodyStream.getReader()
        const decoder = new TextDecoder()
        let sseBuffer = ''
        let accumulatedText = ''

        try {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break

            sseBuffer += decoder.decode(value, { stream: true })
            const lines = sseBuffer.split(/\r?\n/)
            sseBuffer = lines.pop() ?? ''

            for (const line of lines) {
              if (!line.startsWith('data:')) continue
              const payload = line.slice(5).trim()
              if (!payload || payload === '[DONE]') continue
              try {
                const parsedChunk = JSON.parse(payload) as GeminiChunk
                const parts = parsedChunk.candidates?.[0]?.content?.parts ?? []
                for (const part of parts) {
                  if (part.text) {
                    accumulatedText += part.text
                    controller.enqueue(encoder.encode(part.text))
                  }
                }
              } catch {
                // Ignore partial JSON frames
              }
            }
          }
        } catch (streamErr) {
          console.error('[chat] Gemini stream interrupted:', streamErr)
        }

        if (!accumulatedText.trim()) {
          accumulatedText = buildFallbackComplianceReply(message, contextInputs, evaluation, ruleShift)
          modelUsed = 'deterministic-fallback'
          controller.enqueue(encoder.encode(accumulatedText))
        }

        try {
          await pool.query(
            `INSERT INTO chat_messages (session_id, role, content, context_inputs, rule_shift, model_used)
             VALUES ($1, 'assistant', $2, $3::jsonb, $4::jsonb, $5)`,
            [
              sessionId,
              accumulatedText,
              JSON.stringify(contextInputs),
              ruleShift ? JSON.stringify(ruleShift) : null,
              modelUsed,
            ],
          )
        } catch (dbErr) {
          console.error('[chat] Failed to persist assistant message:', dbErr)
        }

        controller.close()
      },
    })

    return new Response(stream, { status: 200, headers: responseHeaders })
  } catch (err) {
    console.error('[chat POST]', err)
    return NextResponse.json({ error: 'Unable to process chat request right now.' }, { status: 500, headers })
  }
}
