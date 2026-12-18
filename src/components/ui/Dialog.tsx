import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

type DialogProps = {
  open: boolean
  onClose: () => void
  title?: string
  description?: string
  children: ReactNode
  className?: string
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'textarea:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',')

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
  )
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: DialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const titleId = useId()

  // CRITICAL FIX: Depend ONLY on `open` — NEVER on `onClose`!
  // Previously, inline `onClose={() => setModalOpen(false)}` re-triggered this effect
  // on every keystroke and moved focus to the Close button on every character typed.
  useEffect(() => {
    if (!open) return

    const previouslyFocused = document.activeElement as HTMLElement | null
    const dialog = dialogRef.current
    const body = bodyRef.current

    if (dialog) {
      // Focus the first interactive field inside the dialog body (never the close button),
      // or fall back to the dialog surface itself.
      const bodyFocusables = body
        ? getFocusableElements(body).filter(
            (el) =>
              el.tagName === 'INPUT' ||
              el.tagName === 'TEXTAREA' ||
              el.tagName === 'SELECT',
          )
        : []
      const initialTarget = bodyFocusables[0] ?? dialog
      initialTarget.focus({ preventScroll: true })
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
        return
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = getFocusableElements(dialogRef.current)
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus?.()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCloseRef.current()
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[90vh] w-full max-w-lg flex-col rounded-card border border-border bg-surface-elevated shadow-xl outline-none',
          className,
        )}
      >
        {title && (
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-xl font-bold tracking-tight text-foreground-strong"
              >
                {title}
              </h2>
              {description && (
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p>
              )}
            </div>
            <button
              type="button"
              data-dialog-close="true"
              onClick={() => onCloseRef.current()}
              aria-label="Close dialog"
              className="rounded-control p-1.5 text-muted transition-colors hover:bg-surface hover:text-foreground-strong"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div ref={bodyRef} className="overflow-y-auto px-6 py-6">
          {children}
        </div>
      </div>
    </div>
  )
}
