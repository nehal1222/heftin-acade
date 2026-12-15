import { AppLayout } from '@/layouts/AppLayout'
import { FacultyDashboard } from '@/components/dashboard/FacultyDashboard'
import { OrgAdminDashboard } from '@/components/dashboard/OrgAdminDashboard'
import { StudentDashboard } from '@/components/dashboard/StudentDashboard'
import { SuperAdminDashboard } from '@/components/dashboard/SuperAdminDashboard'
import { useAuth } from '@/contexts/useAuth'
import { resolveDashboardView } from '@/lib/dashboard-view'

export function DashboardPage() {
  const { user, access } = useAuth()

  if (!user) return null

  const view = resolveDashboardView(access, user.rights ?? [])

  return (
    <AppLayout>
      {view === 'super_admin' && <SuperAdminDashboard />}
      {view === 'org_admin' && <OrgAdminDashboard />}
      {view === 'faculty' && <FacultyDashboard />}
      {view === 'student' && <StudentDashboard />}
    </AppLayout>
  )
}