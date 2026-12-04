'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  ArrowUp,
  Check,
  ChevronDown,
  ClipboardList,
  LogOut,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { MiniMarkdown } from '@/src/components/MiniMarkdown'
import { BrandLogo } from '@/src/components/SiteHeader'
import {
  createSession,
  deleteSession,
  fetchSessionDetail,
  fetchSessions,
  streamAnswer,
  updateSession,
} from '@/src/services/apiClient'
import {
  CASE_FACT_DEFINITIONS,
  type CaseFacts,
  type ChatMessage,
  type ChatSession,
  type Session,
} from '@/src/types'

interface WorkspaceViewProps {
  user: Session
  initialQuestion?: string
  onLogout: () => void
}

export function WorkspaceView({ user, initialQuestion, onLogout }: WorkspaceViewProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [caseFacts, setCaseFacts] = useState<CaseFacts>({})
  const [factsOpen, setFactsOpen] = useState(false)
  const [draft, setDraft] = useState(initialQuestion ?? '')
  const [busy, setBusy] = useState(false)
  const [loadingSession, setLoadingSession] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')

  const scrollRef = useRef<HTMLDivElement>(null)
  const initialHandledRef = useRef(false)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const loadSessionMessages = useCallback(async (sessionId: string) => {
    setLoadingSession(true)
    setError(null)
    try {
      const detail = await fetchSessionDetail(sessionId)
      setActiveSessionId(detail.session.id)
      setCaseFacts(detail.session.case_facts ?? {})
      setMessages(detail.messages)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load case session.')
    } finally {
      setLoadingSession(false)
    }
  }, [])

  const sendQuestion = useCallback(
    async (questionText: string, sessionIdOverride?: string) => {
      const targetSessionId = sessionIdOverride ?? activeSessionId
      const trimmed = questionText.trim()
      if (!targetSessionId || !trimmed || busy) return

      const userMsgId = crypto.randomUUID()
      const assistantId = crypto.randomUUID()

      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: 'user', content: trimmed },
        { id: assistantId, role: 'assistant', content: '' },
      ])
      setDraft('')
      setError(null)
      setBusy(true)

      try {
        await streamAnswer({
          sessionId: targetSessionId,
          message: trimmed,
          onMeta: ({ caseFacts: nextFacts, modelUsed, sessionTitle }) => {
            if (nextFacts) {
              setCaseFacts(nextFacts)
            }
            if (modelUsed) {
              setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, model_used: modelUsed } : m)))
            }
            if (sessionTitle) {
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === targetSessionId ? { ...s, title: sessionTitle, updated_at: new Date().toISOString() } : s,
                ),
              )
            }
          },
          onChunk: (text) => {
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: text } : m)))
          },
        })
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== assistantId))
        setError(err instanceof Error ? err.message : 'Something went wrong.')
      } finally {
        setBusy(false)
      }
    },
    [activeSessionId, busy],
  )

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const loadedSessions = await fetchSessions()
        if (!active) return

        if (initialQuestion?.trim() && !initialHandledRef.current) {
          initialHandledRef.current = true
          const created = await createSession({
            title: initialQuestion.trim().length <= 20 ? 'New Case Session' : initialQuestion.trim().slice(0, 64),
          })
          if (!active) return
          setSessions([created, ...loadedSessions])
          setActiveSessionId(created.id)
          setCaseFacts({})
          setMessages([])
          setLoadingSession(false)
          await sendQuestion(initialQuestion.trim(), created.id)
          return
        }

        if (loadedSessions.length > 0) {
          setSessions(loadedSessions)
          await loadSessionMessages(loadedSessions[0].id)
        } else {
          const created = await createSession({ title: 'New Case Session' })
          if (!active) return
          setSessions([created])
          setActiveSessionId(created.id)
          setCaseFacts({})
          setMessages([])
          setLoadingSession(false)
        }
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Failed to initialize workspace.')
        setLoadingSession(false)
      }
    })()

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleNewSession = async () => {
    try {
      const created = await createSession({ title: 'New Case Session' })
      setSessions((prev) => [created, ...prev])
      setActiveSessionId(created.id)
      setCaseFacts({})
      setMessages([])
      setError(null)
      setSidebarOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create session.')
    }
  }

  const handleRenameSubmit = async (sessionId: string) => {
    const trimmed = editingTitle.trim()
    setEditingId(null)
    if (!trimmed) return
    try {
      const updated = await updateSession(sessionId, { title: trimmed })
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, title: updated.title } : s)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename session.')
    }
  }

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await deleteSession(sessionId)
      const remaining = sessions.filter((s) => s.id !== sessionId)
      setSessions(remaining)
      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          await loadSessionMessages(remaining[0].id)
        } else {
          await handleNewSession()
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete session.')
    }
  }

  const submitForm = (e: FormEvent) => {
    e.preventDefault()
    sendQuestion(draft)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    sendQuestion(draft)
  }

  const collectedCount = CASE_FACT_DEFINITIONS.filter((d) => Boolean(caseFacts[d.key]?.trim())).length
  const activeSessionTitle = sessions.find((s) => s.id === activeSessionId)?.title ?? 'New Case Session'

  return (
    <div className="relative isolate flex h-dvh w-full overflow-hidden">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-foreground/20 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`glass fixed inset-y-0 left-0 z-40 flex w-76 shrink-0 flex-col border-r border-border transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <BrandLogo className="h-10 md:h-11" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="rounded-md p-1 text-muted-foreground hover:text-foreground lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={handleNewSession}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-accent-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            <Plus className="size-4" />
            New Case Session
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3">
          <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Case History
          </p>
          <div className="flex flex-col gap-1">
            {sessions.map((s) => {
              const isActive = s.id === activeSessionId
              const isEditing = editingId === s.id
              return (
                <div
                  key={s.id}
                  className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                    isActive ? 'bg-primary/10 font-medium text-foreground' : 'text-foreground/80 hover:bg-secondary/70'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-1">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleRenameSubmit(s.id)}
                        autoFocus
                        className="h-7 flex-1 rounded border border-input bg-background px-2 text-xs outline-none focus:border-accent"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameSubmit(s.id)}
                        aria-label="Save title"
                        className="rounded p-1 text-accent hover:bg-accent/10"
                      >
                        <Check className="size-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          loadSessionMessages(s.id)
                          setSidebarOpen(false)
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <MessageSquare className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate">{s.title}</span>
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(s.id)
                            setEditingTitle(s.title)
                          }}
                          aria-label="Rename session"
                          className="rounded p-1 text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(s.id)}
                          aria-label="Delete session"
                          className="rounded p-1 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <div className="border-t border-border p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-background/60 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">{user.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Log out"
              aria-label="Log out"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-accent"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Top Header */}
        <header className="glass flex items-center justify-between gap-3 border-b border-border px-4 py-3 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium lg:hidden"
            >
              <Menu className="size-4" />
              Cases
            </button>
            <span className="truncate text-sm font-semibold text-foreground">{activeSessionTitle}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFactsOpen((v) => !v)}
              aria-expanded={factsOpen}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-accent hover:text-accent"
            >
              <ClipboardList className="size-3.5 text-accent" />
              <span>
                Case Facts: {collectedCount}/{CASE_FACT_DEFINITIONS.length}
              </span>
              <ChevronDown className={`size-3.5 transition-transform ${factsOpen ? 'rotate-180' : ''}`} />
            </button>

            {collectedCount > 0 && !busy && (
              <button
                type="button"
                onClick={() => sendQuestion('Analyze this case now based on the facts we have gathered so far.')}
                className="hidden rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90 sm:inline-flex"
              >
                Analyze Now
              </button>
            )}
          </div>
        </header>

        {/* Collapsible Dynamic Case Facts Checklist (only populated from user conversation) */}
        {factsOpen && (
          <div className="glass border-b border-border px-4 py-3 md:px-6">
            <div className="mx-auto grid max-w-4xl grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {CASE_FACT_DEFINITIONS.map((def) => {
                const value = caseFacts[def.key]
                return (
                  <div
                    key={def.key}
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      value ? 'border-accent/40 bg-accent/6' : 'border-border/80 bg-background/50'
                    }`}
                  >
                    <p className="flex items-center gap-1.5 font-semibold text-foreground">
                      <span
                        className={`size-1.5 rounded-full ${value ? 'bg-accent' : 'bg-muted-foreground/35'}`}
                      />
                      {def.label}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                      {value || 'Not yet shared in chat'}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Chat Message Stream */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
            {loadingSession ? (
              <div className="py-12 text-center text-sm text-muted-foreground">Loading case session…</div>
            ) : messages.length === 0 ? (
              <div className="glass mx-auto my-12 max-w-xl rounded-2xl border border-border p-7 text-center shadow-sm">
                <h1 className="font-serif text-3xl tracking-tight text-foreground md:text-4xl">
                  Legal Data <span className="italic text-accent">Assistant</span>
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  Say hello or describe what data and system you are examining. We&apos;ll uncover the key facts step by
                  step before formalizing rules in Parajudica.
                </p>
              </div>
            ) : (
              messages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="flex flex-col items-end">
                    <p className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-sm">
                      {m.content}
                    </p>
                  </div>
                ) : (
                  <div key={m.id} className="max-w-[92%]">
                    <div className="glass rounded-2xl border border-border px-4 py-3.5 text-sm leading-relaxed text-card-foreground shadow-sm">
                      {m.content ? (
                        <MiniMarkdown text={m.content} />
                      ) : (
                        <span className="inline-flex gap-1" aria-label="Thinking">
                          <span className="size-1.5 animate-pulse rounded-full bg-accent" />
                          <span className="size-1.5 animate-pulse rounded-full bg-accent [animation-delay:150ms]" />
                          <span className="size-1.5 animate-pulse rounded-full bg-accent [animation-delay:300ms]" />
                        </span>
                      )}
                    </div>
                  </div>
                ),
              )
            )}

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/8 px-3.5 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="px-4 pb-4 pt-2 md:px-8">
          <div className="mx-auto w-full max-w-3xl">
            <form
              onSubmit={submitForm}
              className="glass flex items-end gap-3 rounded-2xl border border-border p-2.5 shadow-xl"
            >
              <label htmlFor="workspace-chat-input" className="sr-only">
                Your question
              </label>
              <textarea
                id="workspace-chat-input"
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Ask any question about regulations and data..."
                className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-muted-foreground [field-sizing:content]"
              />
              <button
                type="submit"
                disabled={busy || !draft.trim() || !activeSessionId}
                aria-label="Send message"
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <ArrowUp className="size-5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
