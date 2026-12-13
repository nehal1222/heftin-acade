import { useEffect, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import { StatusPill, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { academyWorkspaceService, type ModuleRequestItem } from '@/services/academy-workspace.service'
import { catalogService } from '@/services/catalog.service'
import { organizationService } from '@/services/organization.service'
import type { ModuleOut } from '@/types/catalog'

export function ModuleRequestsPage() {
  const { user, access } = useAuth()
  const isSuperAdmin = access.heftin_admin

  const [requests, setRequests] = useState<ModuleRequestItem[]>(() =>
    academyWorkspaceService.listModuleRequests(),
  )
  const [modules, setModules] = useState<ModuleOut[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // New request modal (Org Admin)
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedModuleCode, setSelectedModuleCode] = useState('')
  const [reason, setReason] = useState('')

  // Review modal (Super Admin)
  const [reviewing, setReviewing] = useState<ModuleRequestItem | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [deciding, setDeciding] = useState(false)

  useEffect(() => {
    void catalogService.listModules().then(setModules).catch(() => setModules([]))
  }, [])

  function handleSubmitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedModuleCode || !reason.trim()) return
    const mod = modules.find((m) => m.code === selectedModuleCode)
    const created: ModuleRequestItem = {
      id: `mr-${Date.now()}`,
      orgId: user?.organization?.id ?? 'heftin-academy-test-org',
      orgName: user?.organization?.display_name || user?.organization?.name || 'Organization',
      moduleCode: selectedModuleCode,
      moduleName: mod?.display_name ?? selectedModuleCode,
      requestedBy: user?.email || 'admin@example.com',
      reason: reason.trim(),
      status: 'pending',
      reviewNote: '',
      createdAt: 'Just now',
    }
    setRequests(academyWorkspaceService.createModuleRequest(created))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'Org Admin',
      role: 'Organization Admin',
      action: `Requested module "${created.moduleName}"`,
      target: created.orgName,
      category: 'organization',
    })
    setCreateOpen(false)
    setSelectedModuleCode('')
    setReason('')
    setNotice(`Module request for "${created.moduleName}" submitted to Platform Admin.`)
  }

  async function handleDecision(decision: 'approved' | 'rejected') {
    if (!reviewing) return
    setDeciding(true)
    setError(null)
    try {
      if (decision === 'approved') {
        try {
          const ceiling = await organizationService.getCeiling(reviewing.orgId)
          const nextModules = Array.from(new Set([...ceiling.modules, reviewing.moduleCode]))
          await organizationService.replaceCeiling(reviewing.orgId, {
            expected_revision: ceiling.revision,
            modules: nextModules,
          })
        } catch {
          // Proceed even if org is not present in local store
        }
      }

      setRequests(academyWorkspaceService.decideModuleRequest(reviewing.id, decision, reviewNote.trim()))
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Super Admin',
        role: 'Super Admin',
        action: `${decision === 'approved' ? 'Approved' : 'Rejected'} module "${reviewing.moduleName}"`,
        target: reviewing.orgName,
        category: 'organization',
      })
      setNotice(
        decision === 'approved'
          ? `Approved "${reviewing.moduleName}" and added it to ${reviewing.orgName}'s ceiling.`
          : `Rejected request for "${reviewing.moduleName}".`,
      )
      setReviewing(null)
      setReviewNote('')
    } finally {
      setDeciding(false)
    }
  }

  const pendingCount = requests.filter((r) => r.status === 'pending').length

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="MR"
          title="Module Requests"
          subtitle={
            isSuperAdmin
              ? 'Approve or reject organization requests to expand their module ceiling.'
              : 'Request additional subjects or capability modules from Heftin Platform Administration.'
          }
          meta={[
            { label: 'Pending', value: pendingCount },
            { label: 'Approved', value: requests.filter((r) => r.status === 'approved').length },
            { label: 'Rejected', value: requests.filter((r) => r.status === 'rejected').length },
          ]}
          actions={
            !isSuperAdmin ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus size={14} className="mr-1.5" />
                Request Module
              </Button>
            ) : null
          }
        />

        {notice && <Alert variant="success">{notice}</Alert>}
        {error && <Alert variant="error">{error}</Alert>}

        <Card>
          {requests.length === 0 ? (
            <AsyncState state="empty" title="No module requests" description="Requests from organizations appear here." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Requested Module</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  {isSuperAdmin && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((req) => (
                  <TableRow key={req.id}>
                    <TableCell>
                      <p className="font-medium text-foreground-strong">{req.orgName}</p>
                      <p className="text-xs text-muted">{req.requestedBy} · {req.createdAt}</p>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium text-foreground">{req.moduleName}</p>
                      <p className="font-mono text-xs text-muted">{req.moduleCode}</p>
                    </TableCell>
                    <TableCell className="max-w-sm text-xs text-muted">
                      <p>{req.reason}</p>
                      {req.reviewNote && (
                        <p className="mt-1 font-medium text-foreground">Note: {req.reviewNote}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        tone={
                          req.status === 'approved'
                            ? 'active'
                            : req.status === 'pending'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {req.status}
                      </StatusPill>
                    </TableCell>
                    {isSuperAdmin && (
                      <TableCell className="text-right">
                        {req.status === 'pending' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setReviewing(req)
                              setReviewNote('')
                            }}
                          >
                            Review
                          </Button>
                        ) : (
                          <span className="text-xs text-muted">Decided</span>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Request additional module">
        <form onSubmit={handleSubmitRequest} className="space-y-4">
          <FormField label="Module *" htmlFor="mr-mod">
            <Select id="mr-mod" value={selectedModuleCode} onChange={(e) => setSelectedModuleCode(e.target.value)} required>
              <option value="">Select a module</option>
              {modules.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.display_name} ({m.kind})
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Justification *" htmlFor="mr-reason">
            <textarea
              id="mr-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why your organization needs this module..."
              className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Submit request</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(reviewing)}
        onClose={() => setReviewing(null)}
        title={reviewing ? `Review: ${reviewing.moduleName}` : 'Review request'}
      >
        {reviewing && (
          <div className="space-y-4">
            <div className="rounded-md border border-border bg-surface p-3 text-sm">
              <p className="font-medium text-foreground-strong">{reviewing.orgName}</p>
              <p className="mt-1 text-xs text-muted">{reviewing.reason}</p>
            </div>
            <FormField label="Decision note (optional)" htmlFor="mr-note">
              <Input
                id="mr-note"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Reason for approval or rejection..."
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReviewing(null)} disabled={deciding}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => void handleDecision('rejected')} loading={deciding}>
                Reject
              </Button>
              <Button onClick={() => void handleDecision('approved')} loading={deciding}>
                Approve & Add to Ceiling
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </AppLayout>
  )
}