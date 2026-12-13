import type { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

type InputProps = InputHTMLAttributes<HTMLInputElement>

export function Input({ className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        'h-9 w-full rounded-control border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted/70 outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-60',
        className,
      )}
      {...props}
    />
  )
}
