'use client'

import { useCallback, useEffect, useState } from 'react'
import { ChatPanel } from '@/src/components/ChatPanel'
import { LoginModal } from '@/src/components/LoginModal'
import { PrivacyMeshBackground } from '@/src/components/PrivacyMeshBackground'
import { SiteHeader } from '@/src/components/SiteHeader'
import { TubesBackground } from '@/src/components/TubesBackground'
import { WorkspaceView } from '@/src/components/WorkspaceView'
import { fetchCurrentUser, signOut } from '@/src/services/apiClient'
import type { Session } from '@/src/types'

export function LandingPage() {
  const [session, setSession] = useState<Session | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [pendingQuestion, setPendingQuestion] = useState<string | undefined>(undefined)

  useEffect(() => {
    let active = true
    fetchCurrentUser()
      .then((user) => {
        if (active) setSession(user)
      })
      .finally(() => {
        if (active) setAuthChecked(true)
      })
    return () => {
      active = false
    }
  }, [])

  const handleLandingSend = () => {
    const question = draft.trim()
    if (!question) return
    setPendingQuestion(question)
    setLoginOpen(true)
  }

  const handleSignedIn = (next: Session) => {
    setSession(next)
    setLoginOpen(false)
    if (draft.trim()) {
      setPendingQuestion(draft.trim())
      setDraft('')
    }
  }

  const closeLogin = useCallback(() => {
    setLoginOpen(false)
  }, [])

  const handleLogout = async () => {
    await signOut()
    setSession(null)
    setPendingQuestion(undefined)
  }

  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <PrivacyMeshBackground />
      <TubesBackground />

      {session ? (
        <WorkspaceView user={session} initialQuestion={pendingQuestion} onLogout={handleLogout} />
      ) : (
        <>
          <SiteHeader session={null} onLogin={() => setLoginOpen(true)} onLogout={handleLogout} />

          <main className="pointer-events-none flex flex-1 flex-col items-center justify-center px-5 py-12">
            <section
              aria-labelledby="hero-title"
              className="pointer-events-auto flex w-full max-w-3xl flex-col items-center gap-8"
            >
              <div className="rise flex flex-col items-center gap-4 text-center">
                <h1 id="hero-title" className="font-serif text-5xl leading-none tracking-tight text-balance md:text-7xl">
                  Legal Data <span className="italic text-accent">Assistant</span>
                </h1>
                <p className="max-w-xl text-lg leading-relaxed text-muted-foreground text-pretty">
                  Your educational tool to understand policies, data, and regulation.
                </p>
              </div>
              <div className="rise flex w-full justify-center [animation-delay:200ms]">
                <ChatPanel
                  messages={[]}
                  draft={draft}
                  onDraftChange={setDraft}
                  onSend={handleLandingSend}
                  busy={!authChecked}
                  error={null}
                />
              </div>
            </section>
          </main>

          <footer className="px-6 py-6 text-center text-sm text-muted-foreground">
            Brussels Privacy Hub 2026. All rights reserved.
          </footer>

          <LoginModal open={loginOpen} onClose={closeLogin} onSignedIn={handleSignedIn} />
        </>
      )}
    </div>
  )
}
