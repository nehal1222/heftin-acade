import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Plus, RefreshCw, Search } from 'lucide-react'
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
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { academyWorkspaceService, type ModuleRequestItem } from '@/services/academy-workspace.service'
import { catalogService } from '@/services/catalog.service'
import { moduleRequestService, type ModuleRequestStatus } from '@/services/module-request.service'
import { roleService } from '@/services/role.service'
import type { ModuleOut } from '@/types/catalog'

type StatusFilter = 'all' | ModuleRequestStatus

export function ModuleRequestsPage() {
  const { user, access } = useAuth()
  const isSuperAdmin = access.heftin_admin
  const currentOrgId = user?.organization?.id ?? null

  const [requests, setRequests] = useState<ModuleRequestItem[]>([])
  const [modules, setModules] = useState<ModuleOut[]>([])
  const [grantedModuleCodes, setGrantedModuleCodes] = useState<Set<string>>(new Set())
  const [apiState, setApiState] = useState<ApiStateKind>('loading')
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // New request modal (Org Admin)
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedModuleCode, setSelectedModuleCode] = useState('')
  const [reason, setReason] = useState('')
  const [submittingRequest, setSubmittingRequest] = useState(false)

  // Review modal (Super Admin)
  const [reviewing, setReviewing] = useState<ModuleRequestItem | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [deciding, setDeciding] = useState(false)

  const loadData = useCallback(async () => {
    setApiState('loading')
    setLoadError('')
    try {
      const [loadedRequests, loadedModules] = await Promise.all([
        moduleRequestService.list({
          isPlatformAdmin: isSuperAdmin,
          orgId: currentOrgId,
        }),
        catalogService.listModules().catch(() => [] as ModuleOut[]),
      ])

      setRequests(loadedRequests)
      setModules(loadedModules)

      if (!isSuperAdmin) {
        try {
          const ceiling = await roleService.getOrganizationCeiling()
          setGrantedModuleCodes(new Set(ceiling.map((m) => m.code)))
        } catch {
          setGrantedModuleCodes(new Set())
        }
      }
      setApiState('empty')
    } catch (err) {
      setApiState(getApiState(err))
      setLoadError(getErrorMessage(err, 'Failed to load module requests.'))
    }
  }, [isSuperAdmin, currentOrgId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return requests.filter((req) => {
      const matchesStatus = statusFilter === 'all' || req.status === statusFilter
      const matchesQuery =
        !query ||
        req.orgName.toLowerCase().includes(query) ||
        req.moduleName.toLowerCase().includes(query) ||
        req.moduleCode.toLowerCase().includes(query) ||
        req.requestedBy.toLowerCase().includes(query) ||
        req.reason.toLowerCase().includes(query)
      return matchesStatus && matchesQuery
    })
  }, [requests, statusFilter, searchQuery])

  const requestableModules = useMemo(() => {
    if (isSuperAdmin) return modules
    return modules.filter((m) => m.is_active)
  }, [modules, isSuperAdmin])

  async function handleSubmitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedModuleCode || !reason.trim()) return

    setSubmittingRequest(true)
    setError(null)
    try {
      const mod = modules.find((m) => m.code === selectedModuleCode)
      const created = await moduleRequestService.create({
        module_code: selectedModuleCode,
        module_name: mod?.display_name ?? selectedModuleCode,
        reason: reason.trim(),
        org_id: currentOrgId ?? 'heftin-academy-test-org',
        org_name: user?.organization?.display_name || user?.organization?.name || 'Organization',
        requested_by: user?.email || 'admin@heftin.edu',
      })
      setRequests((prev) => [created, ...prev])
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
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to submit module request.'))
    } finally {
      setSubmittingRequest(false)
    }
  }

  async function handleDecision(decision: 'approved' | 'rejected') {
    if (!reviewing) return
    setDeciding(true)
    setError(null)
    try {
      const updated = await moduleRequestService.decide(reviewing, {
        decision,
        review_note: reviewNote.trim(),
      })
      setRequests((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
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
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to process module request decision.'))
    } finally {
      setDeciding(false)
    }
  }

  const pendingCount = requests.filter((r) => r.status === 'pending').length
  const approvedCount = requests.filter((r) => r.status === 'approved').length
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length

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
            { label: 'Approved', value: approvedCount },
            { label: 'Rejected', value: rejectedCount },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadData()}
                disabled={apiState === 'loading'}
              >
                <RefreshCw size={14} className={apiState === 'loading' ? 'animate-spin' : ''} />
                Refresh
              </Button>
              {!isSuperAdmin && (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus size={14} className="mr-1.5" />
                  Request Module
                </Button>
              )}
            </div>
          }
        />

        {notice && <Alert variant="success">{notice}</Alert>}
        {error && <Alert variant="error">{error}</Alert>}

        {apiState === 'forbidden' ? (
          <Card>
            <AsyncState state="forbidden" rightCode="module_requests.create" />
          </Card>
        ) : apiState === 'error' ? (
          <Card>
            <AsyncState
              state="error"
              title="Could not load module requests"
              description={loadError}
              onRetry={() => void loadData()}
            />
          </Card>
        ) : (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-sm">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by module, org, requester, or reason..."
                  aria-label="Search module requests"
                  className="pl-9"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-control border border-border bg-surface p-1">
                {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                      statusFilter === status
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <Card>
              {apiState === 'loading' ? (
                <AsyncState state="loading" />
              ) : filteredRequests.length === 0 ? (
                <AsyncState
                  state="empty"
                  title={requests.length === 0 ? 'No module requests' : 'No matching requests'}
                  description={
                    requests.length === 0
                      ? isSuperAdmin
                        ? 'Requests submitted by academies to expand their ceiling appear here.'
                        : 'Submit a request when your academy needs an additional subject or capability.'
                      : 'Try adjusting your search or status filter.'
                  }
                />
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
                    {filteredRequests.map((req) => (
                      <TableRow key={req.id}>
                        <TableCell>
                          <p className="font-medium text-foreground-strong">{req.orgName}</p>
                          <p className="text-xs text-muted">
                            {req.requestedBy} · {req.createdAt}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium text-foreground">{req.moduleName}</p>
                          <p className="font-mono text-xs text-muted">{req.moduleCode}</p>
                        </TableCell>
                        <TableCell className="max-w-sm text-xs text-muted">
                          <p>{req.reason}</p>
                          {req.reviewNote && (
                            <p className="mt-1 font-medium text-foreground">
                              Note: {req.reviewNote}
                            </p>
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
          </>
        )}
      </div>

      <Dialog
        open={createOpen}
        onClose={() => !submittingRequest && setCreateOpen(false)}
        title="Request additional module"
      >
        <form onSubmit={(e) => void handleSubmitRequest(e)} className="space-y-4">
          <FormField label="Module *" htmlFor="mr-mod">
            <Select
              id="mr-mod"
              value={selectedModuleCode}
              onChange={(e) => setSelectedModuleCode(e.target.value)}
              required
            >
              <option value="">Select a module</option>
              {requestableModules.map((m) => {
                const alreadyGranted = grantedModuleCodes.has(m.code)
                return (
                  <option key={m.code} value={m.code}>
                    {m.display_name} ({m.kind}){alreadyGranted ? ' — already in ceiling' : ''}
                  </option>
                )
              })}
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
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
              disabled={submittingRequest}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submittingRequest}>
              Submit request
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(reviewing)}
        onClose={() => !deciding && setReviewing(null)}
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
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewing(null)}
                disabled={deciding}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => void handleDecision('rejected')}
                loading={deciding}
              >
                Reject
              </Button>
              <Button
                type="button"
                onClick={() => void handleDecision('approved')}
                loading={deciding}
              >
                Approve & Add to Ceiling
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </AppLayout>
  )
}