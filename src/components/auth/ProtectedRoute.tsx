import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/contexts/useAuth'
import { AppLayout } from '@/layouts/AppLayout'
import { ROUTES } from '@/lib/constants'
import type { RightCode } from '@/types/auth'
import { getPasswordChangeState } from '@/lib/password-change'
import { getBlockedView } from '@/lib/route-access'

type ProtectedRouteProps = {
  children?: ReactNode
  allowed?: boolean
  requiredRight?: RightCode
  requiredRights?: readonly RightCode[]
  anyOfRights?: readonly RightCode[]
  allowOrgAdmin?: boolean
}

export function ProtectedRoute({
  children,
  allowed = true,
  requiredRight,
  requiredRights,
  anyOfRights,
  allowOrgAdmin = false,
}: ProtectedRouteProps) {
  const { access, user, rightsSet, hasRight, isAuthenticated, isLoading, sessionError, passwordChangeRequired } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  if (isLoading) {
    return <AsyncState state="loading" />
  }

  if (sessionError) {
    return <Navigate to={ROUTES.SESSION_ERROR} replace />
  }

  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`

    return (
      <Navigate
        to={`${ROUTES.LOGIN}?returnTo=${encodeURIComponent(returnTo)}`}
        replace
      />
    )
  }

  const passwordChangeDue = getPasswordChangeState(user) === 'overdue'
  if (location.pathname !== ROUTES.CHANGE_PASSWORD && (passwordChangeRequired || passwordChangeDue)) {
    return <Navigate to={ROUTES.CHANGE_PASSWORD} replace />
  }

  // All specified rights must be available.
  const isOrgAdminBypass = allowOrgAdmin && access.org_admin
  const missingRequiredRight =
    !allowed ||
    (requiredRight !== undefined && !isOrgAdminBypass && !hasRight(requiredRight)) ||
    (requiredRights?.some((right) => !hasRight(right)) ?? false)
    || (anyOfRights !== undefined &&
  !isOrgAdminBypass &&
  !anyOfRights.some((right) => hasRight(right)))
  if (missingRequiredRight) {
    const blockedView = getBlockedView({
      isHeftinAdmin: access.heftin_admin,
      rights: Array.from(rightsSet),
    })

    return (
      <AppLayout>
        <div className="flex flex-col items-center">
          {blockedView === 'empty' ? (
            <AsyncState
              state="empty"
              description="Your organization has not granted any modules to this account yet."
            />
          ) : (
            <AsyncState state="forbidden" />
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(ROUTES.DASHBOARD)}
          >
            Go to dashboard
          </Button>
        </div>
      </AppLayout>
    )
  }

  return children ?? <Outlet />
}
