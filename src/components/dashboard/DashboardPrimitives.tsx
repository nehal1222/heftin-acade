import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export function WorkspaceHeader({
  initials,
  title,
  subtitle,
  meta,
  actions,
}: {
  initials: string
  title: string
  subtitle: string
  meta?: Array<{ label: string; value: string | number; valueClassName?: string }>
  actions?: ReactNode
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3.5 min-w-0">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary-dark">
            {initials}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold text-foreground-strong">
              {title}
            </h1>
            <p className="mt-0.5 text-sm text-muted">{subtitle}</p>
            {meta && meta.length > 0 && (
              <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-3 text-xs">
                {meta.map((item) => (
                  <div key={item.label}>
                    <dt className="text-muted">{item.label}</dt>
                    <dd className={cn('mt-0.5 font-semibold tabular-nums text-foreground-strong', item.valueClassName)}>
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
    </div>
  )
}

export function WorkspaceTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: ReadonlyArray<{ id: T; label: string; count?: number }>
  active: T
  onChange: (id: T) => void
}) {
  return (
    <div
      role="tablist"
      className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted hover:bg-card hover:text-foreground',
            )}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                  isActive ? 'bg-white/20 text-white' : 'bg-border/70 text-foreground',
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function MetricCard({
  label,
  value,
  hint,
  to,
  valueClassName,
}: {
  label: string
  value: string | number
  hint?: string
  to?: string
  valueClassName?: string
}) {
  const body = (
    <div
      className={cn(
        'rounded-lg border border-border bg-card p-4 transition-colors',
        to && 'hover:border-primary',
      )}
    >
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={cn('mt-1.5 text-2xl font-semibold tabular-nums text-foreground-strong', valueClassName)}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  )

  return to ? <Link to={to} className="block">{body}</Link> : body
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
      <div>
        <h2 className="text-sm font-semibold text-foreground-strong">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function StatusPill({
  tone,
  children,
}: {
  tone: 'active' | 'neutral' | 'warning'
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        tone === 'active' && 'bg-emerald-500/10 text-emerald-700',
        tone === 'neutral' && 'bg-zinc-500/10 text-zinc-600',
        tone === 'warning' && 'bg-amber-500/10 text-amber-800',
      )}
    >
      {children}
    </span>
  )
}

export function QuickLinkRow({
  label,
  description,
  to,
}: {
  label: string
  description: string
  to: string
}) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3.5 py-2.5 transition-colors hover:border-primary hover:bg-card"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground-strong">{label}</p>
        <p className="truncate text-xs text-muted">{description}</p>
      </div>
      <ArrowRight size={15} className="shrink-0 text-muted" aria-hidden="true" />
    </Link>
  )
}