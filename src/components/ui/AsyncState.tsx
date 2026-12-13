import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, FileQuestion, Inbox, Loader2, ShieldOff } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { ApiStateKind } from '@/lib/api-state'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'

type AsyncStateProps = {
  state: ApiStateKind
  title?: string
  description?: string
  rightCode?: string
  action?: ReactNode
  onRetry?: () => void
  retryLabel?: string
  className?: string
}

const STATE_COPY: Record<ApiStateKind, { title: string; description: string }> = {
  loading: {
    title: 'Loading...',
    description: 'Fetching workspace data.',
  },
  empty: {
    title: 'Nothing here yet',
    description: 'No records match your current view.',
  },
  error: {
    title: 'Something went wrong',
    description: 'We could not load this section right now. Please try again.',
  },
  forbidden: {
    title: 'Access restricted',
    description: 'Your role does not include permission to view or manage this section.',
  },
  notFound: {
    title: 'Not found',
    description: 'The requested item could not be found.',
  },
}

const STATE_ICONS = {
  loading: Loader2,
  empty: Inbox,
  error: AlertCircle,
  forbidden: ShieldOff,
  notFound: FileQuestion,
} as const

export function AsyncState({
  state,
  title,
  description,
  rightCode,
  action,
  onRetry,
  retryLabel = 'Try again',
  className,
}: AsyncStateProps) {
  const Icon = STATE_ICONS[state]
  const copy = STATE_COPY[state]
  const isFailure = state === 'error' || state === 'forbidden' || state === 'notFound'

  const defaultForbiddenAction =
    state === 'forbidden' && !action ? (
      <Link
        to={ROUTES.DASHBOARD}
        className="inline-flex h-8 items-center justify-center rounded-control border border-border bg-surface-elevated px-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface"
      >
        Return to Dashboard
      </Link>
    ) : null

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center',
        className,
      )}
      role={isFailure ? 'alert' : 'status'}
    >
      <div
        className={cn(
          'mb-3 flex h-11 w-11 items-center justify-center rounded-full border',
          state === 'error'
            ? 'border-red-200 bg-error-soft text-error'
            : state === 'forbidden'
              ? 'border-amber-200 bg-amber-50 text-amber-700'
              : 'border-border bg-surface text-primary',
        )}
      >
        <Icon
          size={20}
          className={cn(state === 'loading' && 'animate-spin')}
          aria-hidden="true"
        />
      </div>
      <h3 className="text-sm font-semibold text-foreground-strong">
        {title ?? copy.title}
      </h3>
      <p className="mt-1 max-w-md text-xs text-muted">
        {description ?? copy.description}
      </p>
      {state === 'forbidden' && rightCode && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-900">
          Required right: {rightCode}
        </p>
      )}
      {(action || defaultForbiddenAction || onRetry) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {action ?? defaultForbiddenAction}
          {onRetry && (
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              {retryLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
