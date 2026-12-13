import { useState, type FormEvent } from 'react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import { WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import {
  academyWorkspaceService,
  type AcademyQuotaRecord,
} from '@/services/academy-workspace.service'

function pct(used: number, max: number): number {
  if (max <= 0) return 0
  return Math.min(100, Math.round((used / max) * 100))
}

export function QuotasPage() {
  const { user } = useAuth()
  const [quotas, setQuotas] = useState<AcademyQuotaRecord[]>(() =>
    academyWorkspaceService.listQuotas(),
  )
  const [editing, setEditing] = useState<AcademyQuotaRecord | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    setQuotas(academyWorkspaceService.saveQuota(editing))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'Super Admin',
      role: 'Super Admin',
      action: `Updated quotas (${editing.maxStudents} seats, ${editing.monthlyExams} exams/mo)`,
      target: editing.orgName,
      category: 'organization',
    })
    setNotice(`Quotas updated for ${editing.orgName}.`)
    setEditing(null)
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="QT"
          title="Quotas & Limits"
          subtitle="Configure learner seat caps, faculty limits, monthly exam volume, and storage per academy."
          meta={[
            { label: 'Tracked academies', value: quotas.length },
            { label: 'Total allocated seats', value: quotas.reduce((s, q) => s + q.maxStudents, 0) },
            { label: 'Active learners', value: quotas.reduce((s, q) => s + q.usedStudents, 0) },
          ]}
        />

        {notice && <Alert variant="success">{notice}</Alert>}

        <Card className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Academy</TableHead>
                <TableHead>Student Seats</TableHead>
                <TableHead>Faculty</TableHead>
                <TableHead>Exams / Month</TableHead>
                <TableHead>Storage (GB)</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {quotas.map((q) => (
                <TableRow key={q.orgId}>
                  <TableCell className="font-medium text-foreground-strong">{q.orgName}</TableCell>
                  <TableCell>
                    <p className="text-xs tabular-nums">
                      {q.usedStudents} / {q.maxStudents}
                    </p>
                    <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-border">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct(q.usedStudents, q.maxStudents)}%` }} />
                    </div>
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">
                    {q.usedFaculty} / {q.maxFaculty}
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">
                    {q.usedExams} / {q.monthlyExams}
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">
                    {q.usedStorageGb} / {q.storageGb} GB
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => setEditing({ ...q })}>
                      Edit Quota
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>

      <Dialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Edit quotas — ${editing.orgName}` : 'Edit quotas'}
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Max student seats" htmlFor="q-stu">
                <Input
                  id="q-stu"
                  type="number"
                  min={10}
                  value={editing.maxStudents}
                  onChange={(e) => setEditing((p) => (p ? { ...p, maxStudents: Number(e.target.value) } : p))}
                  required
                />
              </FormField>
              <FormField label="Max faculty accounts" htmlFor="q-fac">
                <Input
                  id="q-fac"
                  type="number"
                  min={1}
                  value={editing.maxFaculty}
                  onChange={(e) => setEditing((p) => (p ? { ...p, maxFaculty: Number(e.target.value) } : p))}
                  required
                />
              </FormField>
              <FormField label="Monthly exams limit" htmlFor="q-ex">
                <Input
                  id="q-ex"
                  type="number"
                  min={1}
                  value={editing.monthlyExams}
                  onChange={(e) => setEditing((p) => (p ? { ...p, monthlyExams: Number(e.target.value) } : p))}
                  required
                />
              </FormField>
              <FormField label="Storage limit (GB)" htmlFor="q-st">
                <Input
                  id="q-st"
                  type="number"
                  min={5}
                  value={editing.storageGb}
                  onChange={(e) => setEditing((p) => (p ? { ...p, storageGb: Number(e.target.value) } : p))}
                  required
                />
              </FormField>
              <FormField label="Max custom modules" htmlFor="q-cm">
                <Input
                  id="q-cm"
                  type="number"
                  min={1}
                  value={editing.maxCustomModules}
                  onChange={(e) => setEditing((p) => (p ? { ...p, maxCustomModules: Number(e.target.value) } : p))}
                  required
                />
              </FormField>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit">Save quotas</Button>
            </div>
          </form>
        )}
      </Dialog>
    </AppLayout>
  )
}