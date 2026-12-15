import type { HTMLAttributes, ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type AlertVariant = 'info' | 'success' | 'warning' | 'error'

type AlertProps = HTMLAttributes<HTMLDivElement> & {
  variant?: AlertVariant
  title?: string
  onDismiss?: () => void
  children?: ReactNode
}

const variantClasses: Record<AlertVariant, string> = {
  info: 'border-primary/25 bg-primary-soft/60 text-foreground-strong',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  error: 'border-red-200 bg-error-soft text-error',
}

const variantIcons: Record<AlertVariant, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: TriangleAlert,
  error: AlertCircle,
}

export function Alert({
  variant = 'info',
  title,
  onDismiss,
  className,
  children,
  ...props
}: AlertProps) {
  const Icon = variantIcons[variant]
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-control border px-3.5 py-2.5 text-sm',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      <Icon size={16} className="mt-0.5 shrink-0 opacity-85" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        {title && <p className="font-semibold leading-snug">{title}</p>}
        {children && <div className="text-xs leading-relaxed opacity-95">{children}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="ml-2 shrink-0 rounded p-0.5 opacity-75 transition-opacity hover:opacity-100"
        >
          <X size={14} />
        </button>
      )}
    </div>
  )
}