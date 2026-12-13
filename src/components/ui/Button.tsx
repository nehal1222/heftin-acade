import type { ButtonHTMLAttributes } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground shadow-xs hover:bg-primary-dark active:bg-primary-shade-2',
  secondary:
    'bg-primary-soft text-primary-dark hover:bg-primary-tint-4 border border-primary/15',
  outline:
    'border border-border bg-surface-elevated text-foreground-strong hover:bg-surface hover:border-border',
  ghost: 'bg-transparent text-foreground hover:bg-surface',
  danger: 'bg-danger text-white shadow-xs hover:bg-red-700',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-control',
  md: 'h-9 px-4 text-sm rounded-control',
  lg: 'h-10 px-5 text-sm rounded-control',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-55',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {loading && (
        <Loader2 size={14} className="mr-1.5 animate-spin shrink-0" aria-hidden="true" />
      )}
      {children}
    </button>
  )
}
