import { useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Button } from '@/components/ui/Button'
import { MetricCard, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { academyWorkspaceService, type ModuleRequestItem } from '@/services/academy-workspace.service'
import { dashboardService } from '@/services/dashboard.service'
import { moduleRequestService } from '@/services/module-request.service'
import { organizationService } from '@/services/organization.service'
import { userService } from '@/services/user.service'

export function AnalyticsPage() {
  const { user, access } = useAuth()
  const [orgCount, setOrgCount] = useState(0)
  const [userCount, setUserCount] = useState(0)
  const [requests, setRequests] = useState<ModuleRequestItem[]>([])

  const exams = useMemo(() => dashboardService.getPrelimsExams(), [])
  const attempts = useMemo(() => dashboardService.getStudentAttemptHistory(), [])
  const questions = useMemo(() => academyWorkspaceService.listQuestions(), [])

  useEffect(() => {
    if (access.heftin_admin) {
      void organizationService.listOrgs().then((items) => setOrgCount(items.length)).catch(() => {})
    }
    if (access.heftin_admin || access.org_admin) {
      void userService.listUsers().then((items) => setUserCount(items.length)).catch(() => {})
      void moduleRequestService
        .list({
          isPlatformAdmin: access.heftin_admin,
          orgId: user?.organization?.id,
        })
        .then(setRequests)
        .catch(() => {})
    }
  }, [access.heftin_admin, access.org_admin, user?.organization?.id])

  function exportCsv() {
    const rows = [
      ['Metric', 'Value'],
      ['Organizations', String(orgCount)],
      ['Users', String(userCount)],
      ['Exams', String(exams.length)],
      ['Questions', String(questions.length)],
      ['Recorded Prelims Attempts', String(attempts.length)],
      ['Open Module Requests', String(requests.filter((r) => r.status === 'open').length)],
    ]
    const csv = rows.map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'heftin-academy-report.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="AN"
          title="Analytics & Reports"
          subtitle="Operational telemetry across exams, question coverage, and learner accuracy."
          actions={
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download size={14} className="mr-1.5" />
              Export CSV
            </Button>
          }
        />

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {access.heftin_admin && <MetricCard label="Organizations" value={orgCount} hint="Provisioned tenants" />}
          {(access.heftin_admin || access.org_admin) && <MetricCard label="Accounts" value={userCount} hint="Active & inactive" />}
          <MetricCard label="Exam papers" value={exams.length} hint="Published & scheduled" />
          <MetricCard label="Question bank" value={questions.length} hint="Prelims & Mains items" />
          <MetricCard label="Prelims attempts" value={attempts.length} hint="Recorded submissions" />
        </section>
      </div>
    </AppLayout>
  )
}
