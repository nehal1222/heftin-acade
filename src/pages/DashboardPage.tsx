import { lazy, Suspense } from 'react'
import { AppLayout } from '@/layouts/AppLayout'
import { Spinner } from '@/components/ui/Spinner'
import { useAuth } from '@/contexts/useAuth'
import { resolveDashboardView } from '@/lib/dashboard-view'

const SuperAdminDashboard = lazy(() =>
  import('@/components/dashboard/SuperAdminDashboard').then((m) => ({
    default: m.SuperAdminDashboard,
  })),
)
const OrgAdminDashboard = lazy(() =>
  import('@/components/dashboard/OrgAdminDashboard').then((m) => ({
    default: m.OrgAdminDashboard,
  })),
)
const FacultyDashboard = lazy(() =>
  import('@/components/dashboard/FacultyDashboard').then((m) => ({
    default: m.FacultyDashboard,
  })),
)
const StudentDashboard = lazy(() =>
  import('@/components/dashboard/StudentDashboard').then((m) => ({
    default: m.StudentDashboard,
  })),
)

export function DashboardPage() {
  const { user, access } = useAuth()

  if (!user) return null

  const view = resolveDashboardView(access, user.rights ?? [])

  return (
    <AppLayout>
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center">
            <Spinner size="md" />
          </div>
        }
      >
        {view === 'super_admin' && <SuperAdminDashboard />}
        {view === 'org_admin' && <OrgAdminDashboard />}
        {view === 'faculty' && <FacultyDashboard />}
        {view === 'student' && <StudentDashboard />}
      </Suspense>
    </AppLayout>
  )
}