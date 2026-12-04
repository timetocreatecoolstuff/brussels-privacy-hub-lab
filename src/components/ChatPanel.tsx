'use client'

import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUp } from 'lucide-react'
import { MiniMarkdown } from '@/src/components/MiniMarkdown'
import type { ChatMessage } from '@/src/types'

interface ChatPanelProps {
  messages: ChatMessage[]
  draft: string
  onDraftChange: (value: string) => void
  onSend: () => void
  busy: boolean
  error: string | null
}

export function ChatPanel({ messages, draft, onDraftChange, onSend, busy, error }: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSend()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    onSend()
  }

  const hasMessages = messages.length > 0

  return (
    <section
      aria-label="Legal data chat"
      className="glass flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border shadow-2xl"
    >
      {hasMessages && (
        <div ref={scrollRef} aria-live="polite" className="flex max-h-[46vh] flex-col gap-5 overflow-y-auto p-6">
          {messages.map((m) =>
            m.role === 'user' ? (
              <p
                key={m.id}
                className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground"
              >
                {m.content}
              </p>
            ) : (
              <div key={m.id} className="max-w-[92%] text-sm leading-relaxed text-card-foreground">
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
            ),
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}

      <form onSubmit={submit} className={`flex items-end gap-3 p-3 ${hasMessages ? 'border-t border-border' : ''}`}>
        <label htmlFor="chat-input" className="sr-only">
          Your question
        </label>
        <textarea
          id="chat-input"
          rows={1}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask any question about regulations and data..."
          className="max-h-40 min-h-12 flex-1 resize-none bg-transparent px-3 py-3 text-base leading-relaxed outline-none placeholder:text-muted-foreground [field-sizing:content]"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          aria-label="Send message"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <ArrowUp className="size-5" />
        </button>
      </form>
    </section>
  )
}
