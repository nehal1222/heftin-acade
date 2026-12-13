import { useEffect } from 'react'
import { CheckCircle2, AlertCircle, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type ToastProps = {
  open: boolean
  message: string
  variant?: 'success' | 'error' | 'info'
  duration?: number
  onClose: () => void
}

export function Toast({
  open,
  message,
  variant = 'info',
  duration = 3500,
  onClose,
}: ToastProps) {
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(onClose, duration)
    return () => window.clearTimeout(timer)
  }, [open, duration, onClose])

  if (!open) return null

  return (
    <div
      role="status"
      className={cn(
        'fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-control border px-4 py-3 text-sm shadow-lg',
        variant === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : variant === 'error'
            ? 'border-red-200 bg-error-soft text-error'
            : 'border-border bg-surface-elevated text-foreground-strong',
      )}
    >
      {variant === 'error' ? (
        <AlertCircle size={16} />
      ) : (
        <CheckCircle2 size={16} className="text-primary" />
      )}
      <span>{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="ml-2 rounded p-0.5 opacity-70 hover:opacity-100"
      >
        <X size={14} />
      </button>
    </div>
  )
}
