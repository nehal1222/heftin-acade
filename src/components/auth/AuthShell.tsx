import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { APP_NAME, ROUTES } from '@/lib/constants'

export type AuthTab = 'login' | 'invite' | 'request' | 'individual'

type AuthShellProps = {
  activeTab?: AuthTab
  title: string
  subtitle?: string
  maxWidthClass?: string
  children: ReactNode
}

const AUTH_TABS: ReadonlyArray<{ id: AuthTab; label: string; to: string }> = [
  { id: 'login', label: 'Sign In', to: ROUTES.LOGIN },
  { id: 'invite', label: 'Activate Invite', to: ROUTES.SIGNUP },
  { id: 'request', label: 'Request Access', to: ROUTES.REQUEST_ACCESS },
  { id: 'individual', label: 'Individual', to: `${ROUTES.SIGNUP}?mode=indiv` },
]

export function AuthShell({
  activeTab,
  title,
  subtitle,
  maxWidthClass = 'max-w-[540px]',
  children,
}: AuthShellProps) {
  return (
    <div className="min-h-screen w-full bg-surface font-sans text-foreground antialiased">
      <div className={`mx-auto flex min-h-screen w-full ${maxWidthClass} flex-col justify-center px-5 py-10 sm:px-6 sm:py-14`}>
        {/* Clean Brand Bar */}
        <header className="mb-7 flex items-center justify-between gap-4">
          <Link
            to={ROUTES.HOME}
            className="inline-flex items-center gap-2.5 text-foreground-strong transition-opacity hover:opacity-85"
            aria-label={`${APP_NAME} home`}
          >
            <img
              src="/images/logo.jpeg"
              alt=""
              className="h-9 w-9 shrink-0 rounded-lg border border-border bg-primary object-cover shadow-xs"
            />
            <span className="font-display text-lg font-bold tracking-tight text-primary-dark whitespace-nowrap">
              {APP_NAME}
            </span>
          </Link>

          <Link
            to={ROUTES.HOME}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground-strong whitespace-nowrap"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Home
          </Link>
        </header>

        {/* Single-Elevation Auth Card */}
        <section
          aria-label={`${APP_NAME} — ${title}`}
          className="w-full rounded-2xl border border-border bg-card p-6 shadow-[0_20px_50px_-24px_rgba(0,72,78,0.18)] sm:p-9"
        >
          {activeTab && (
            <nav
              aria-label="Account options"
              className="mb-8 grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface p-1.5 sm:grid-cols-4"
            >
              {AUTH_TABS.map((tab) => {
                const isActive = tab.id === activeTab
                return (
                  <Link
                    key={tab.id}
                    to={tab.to}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center justify-center rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted hover:bg-card/70 hover:text-foreground-strong'
                    }`}
                  >
                    {tab.label}
                  </Link>
                )
              })}
            </nav>
          )}

          <div className="mb-7 space-y-1.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground-strong">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm leading-relaxed text-muted">{subtitle}</p>
            )}
          </div>

          {children}
        </section>
      </div>
    </div>
  )
}
