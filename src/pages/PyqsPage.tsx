import { AppLayout } from '@/layouts/AppLayout'
import { WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { PyqExplorer } from '@/components/learning/PyqExplorer'
import { useAuth } from '@/contexts/useAuth'

export function PyqsPage() {
  const { user } = useAuth()
  const initials =
    (user?.full_name || user?.email || 'PY')
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'PY'

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6 py-2">
        <WorkspaceHeader
          initials={initials}
          title="PYQ Archive"
          subtitle="Browse and practice previous year questions indexed across exams, years, and subjects."
        />
        <PyqExplorer />
      </div>
    </AppLayout>
  )
}