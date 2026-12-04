import type {
  ChatMessage,
  ChatSession,
  ContextInputs,
  RuleShift,
  ScenarioPreset,
  Session,
} from '@/src/types'

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string }
    if (data?.error) return data.error
  } catch {
    // Ignore non-JSON error bodies
  }
  return fallback
}

export async function fetchCurrentUser(): Promise<Session | null> {
  const res = await fetch('/api/auth/me', { credentials: 'include' })
  if (!res.ok) return null
  const data = (await res.json()) as { user: Session | null }
  return data.user ?? null
}

export async function signIn({ email, password }: { email: string; password: string }): Promise<Session> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Those credentials did not work. Please try again.'))
  const data = (await res.json()) as { user: Session }
  return data.user
}

export async function signUp({
  name,
  email,
  password,
}: {
  name: string
  email: string
  password: string
}): Promise<Session> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ name, email, password }),
  })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'We could not create that account. Please try again.'))
  const data = (await res.json()) as { user: Session }
  return data.user
}

export async function signOut(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
}

export async function fetchPresets(): Promise<ScenarioPreset[]> {
  const res = await fetch('/api/presets', { credentials: 'include' })
  if (!res.ok) throw new Error('Failed to load scenario presets.')
  const data = (await res.json()) as { presets: ScenarioPreset[] }
  return data.presets
}

export async function fetchSessions(): Promise<ChatSession[]> {
  const res = await fetch('/api/sessions', { credentials: 'include' })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Failed to load sessions.'))
  const data = (await res.json()) as { sessions: ChatSession[] }
  return data.sessions
}

export async function createSession(input?: {
  title?: string
  active_preset?: string | null
  context_inputs?: ContextInputs
}): Promise<ChatSession> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input ?? {}),
  })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Failed to create case session.'))
  const data = (await res.json()) as { session: ChatSession }
  return data.session
}

export async function fetchSessionDetail(
  sessionId: string,
): Promise<{ session: ChatSession; messages: ChatMessage[] }> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, { credentials: 'include' })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Failed to load case session.'))
  return (await res.json()) as { session: ChatSession; messages: ChatMessage[] }
}

export async function updateSession(
  sessionId: string,
  input: { title?: string; active_preset?: string | null; context_inputs?: ContextInputs },
): Promise<ChatSession> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Failed to update case session.'))
  const data = (await res.json()) as { session: ChatSession }
  return data.session
}

export async function deleteSession(sessionId: string): Promise<void> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    credentials: 'include',
  })
  if (!res.ok) throw new Error(await readErrorMessage(res, 'Failed to delete case session.'))
}

export async function streamAnswer(params: {
  sessionId: string
  message: string
  contextInputs: ContextInputs
  onChunk: (text: string) => void
  onMeta?: (meta: { ruleShift: RuleShift | null; modelUsed: string | null; sessionTitle: string | null }) => void
  signal?: AbortSignal
}): Promise<void> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      session_id: params.sessionId,
      message: params.message,
      context_inputs: params.contextInputs,
    }),
    signal: params.signal,
  })

  if (!res.ok || !res.body) {
    throw new Error(await readErrorMessage(res, 'The assistant is unavailable right now.'))
  }

  let ruleShift: RuleShift | null = null
  const shiftHeader = res.headers.get('X-Rule-Shift')
  if (shiftHeader) {
    try {
      const jsonStr = new TextDecoder().decode(Uint8Array.from(atob(shiftHeader), (c) => c.charCodeAt(0)))
      ruleShift = JSON.parse(jsonStr) as RuleShift
    } catch {
      ruleShift = null
    }
  }

  const titleHeader = res.headers.get('X-Session-Title')
  const sessionTitle = titleHeader ? decodeURIComponent(titleHeader) : null
  const modelUsed = res.headers.get('X-Model-Used')

  params.onMeta?.({ ruleShift, modelUsed, sessionTitle })

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
    params.onChunk(text)
  }
  if (!text.trim()) {
    throw new Error('The assistant could not answer right now. Please try again in a moment.')
  }
}
