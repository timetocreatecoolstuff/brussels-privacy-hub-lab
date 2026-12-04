import Image from 'next/image'
import Link from 'next/link'
import type { Session } from '@/src/types'

interface SiteHeaderProps {
  session: Session | null
  onLogin: () => void
  onLogout: () => void
}

export function BrandLogo({ className = 'h-10' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <Image
        src="/images/bph-logo.png"
        alt="VUB Brussels Privacy Hub"
        width={516}
        height={147}
        priority
        className="h-full w-auto"
      />
    </span>
  )
}

export function SiteHeader({ session, onLogin, onLogout }: SiteHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-4 px-6 py-5 md:px-10">
      <Link href="/" aria-label="Brussels Privacy Hub — Legal Data Assistant" className="flex items-center gap-3.5">
        <BrandLogo className="h-10 md:h-11" />
        <span className="hidden border-l border-border pl-3.5 text-sm font-medium tracking-tight text-foreground/80 sm:inline">
          Legal Data Assistant
        </span>
      </Link>
      {session ? (
        <div className="flex items-center gap-4">
          <span className="hidden max-w-48 truncate text-sm text-muted-foreground sm:inline">{session.email}</span>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-full border border-border px-5 py-2 text-sm transition-colors hover:border-accent hover:text-accent"
          >
            Log out
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onLogin}
          className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90"
        >
          Login
        </button>
      )}
    </header>
  )
}
