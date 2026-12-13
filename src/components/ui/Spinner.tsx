import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

type SpinnerProps = {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeClasses = {
  sm: 14,
  md: 20,
  lg: 28,
} as const

export function Spinner({ size = 'md', className }: SpinnerProps) {
  return (
    <Loader2
      size={sizeClasses[size]}
      className={cn('animate-spin text-primary', className)}
      aria-label="Loading"
    />
  )
}
