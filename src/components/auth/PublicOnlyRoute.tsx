import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { AsyncState } from '@/components/ui/AsyncState'
import { useAuth } from '@/contexts/useAuth'
import { ROUTES } from '@/lib/constants'

export function PublicOnlyRoute() {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <AsyncState state="loading" />
  }

  if (isAuthenticated) {
    const params = new URLSearchParams(location.search)
    const returnTo = params.get('returnTo') ?? params.get('from')
    const destination =
      returnTo?.startsWith('/') && !returnTo.startsWith('//')
        ? returnTo
        : ROUTES.DASHBOARD

    return <Navigate to={destination} replace />
  }

  return <Outlet />
}