'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { BrandLogo } from '@/src/components/SiteHeader'
import { signIn, signUp } from '@/src/services/apiClient'
import type { Session } from '@/src/types'

type Mode = 'login' | 'register'

interface LoginModalProps {
  open: boolean
  onClose: () => void
  onSignedIn: (session: Session) => void
}

const inputClass =
  'h-11 rounded-lg border border-input bg-background/70 px-3 text-sm outline-none transition-colors focus:border-accent'

export function LoginModal({ open, onClose, onSignedIn }: LoginModalProps) {
  const titleId = useId()
  const firstFieldRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [open, onClose])

  useEffect(() => {
    if (open) firstFieldRef.current?.focus()
  }, [open, mode])

  if (!open) return null

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    setPassword('')
    setConfirm('')
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (mode === 'register' && password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setPending(true)
    try {
      const session =
        mode === 'login' ? await signIn({ email, password }) : await signUp({ name: name.trim(), email, password })
      setPassword('')
      setConfirm('')
      onSignedIn(session)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setPending(false)
    }
  }

  const isLogin = mode === 'login'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-foreground/25 backdrop-blur-xl animate-in fade-in duration-300"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-popover p-8 shadow-2xl animate-in fade-in zoom-in-95 duration-300"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-4" />
        </button>

        <div className="flex flex-col items-center gap-6">
          <BrandLogo className="h-12" />

          <div role="tablist" aria-label="Account" className="grid w-full grid-cols-2 rounded-xl bg-secondary p-1">
            {(['login', 'register'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={mode === tab}
                onClick={() => switchMode(tab)}
                className={`h-10 rounded-lg text-sm font-semibold transition-colors ${
                  mode === tab ? 'bg-accent text-accent-foreground shadow' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab === 'login' ? 'Login' : 'Register'}
              </button>
            ))}
          </div>

          <h2 id={titleId} className="text-center font-serif text-2xl leading-tight text-balance">
            {isLogin ? 'Sign in to your account to ask questions' : 'Create an account to start asking'}
          </h2>
        </div>

        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          {!isLogin && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="register-name" className="text-sm text-muted-foreground">
                Full name
              </label>
              <input
                ref={firstFieldRef}
                id="register-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-email" className="text-sm text-muted-foreground">
              Email
            </label>
            <input
              ref={isLogin ? firstFieldRef : undefined}
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-password" className="text-sm text-muted-foreground">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
              minLength={isLogin ? 1 : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </div>
          {!isLogin && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="register-confirm" className="text-sm text-muted-foreground">
                Confirm password
              </label>
              <input
                id="register-confirm"
                type="password"
                autoComplete="new-password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={inputClass}
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="mt-2 h-11 rounded-lg bg-accent text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {pending ? (isLogin ? 'Signing in…' : 'Creating account…') : isLogin ? 'Sign In' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {isLogin ? "Don't have an account yet?" : 'Already have an account?'}{' '}
          <button
            type="button"
            onClick={() => switchMode(isLogin ? 'register' : 'login')}
            className="font-semibold text-accent underline-offset-4 hover:underline"
          >
            {isLogin ? 'Register' : 'Login'}
          </button>
        </p>
      </div>
    </div>
  )
}
