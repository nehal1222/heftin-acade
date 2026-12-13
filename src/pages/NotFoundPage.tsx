import { Link } from 'react-router-dom'
import { AuthShell } from '@/components/auth/AuthShell'
import { ROUTES } from '@/lib/constants'

export function NotFoundPage() {
  return (
    <AuthShell
      title="Page not found"
      subtitle="The page you are looking for does not exist or may have moved."
      maxWidthClass="max-w-[440px]"
    >
      <Link
        to={ROUTES.HOME}
        className="inline-flex h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
      >
        Return home
      </Link>
    </AuthShell>
  )
}
