import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Eye, Lightbulb, Mail, Plus, Search, Send, ShieldCheck, Undo2 } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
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
import { RIGHTS } from '@/lib/rights'
import {
  academyWorkspaceService,
  MODULE_REQUEST_EXAMPLES,
  type ModuleRequestExample,
  type ModuleRequestItem,
} from '@/services/academy-workspace.service'
import { catalogService } from '@/services/catalog.service'
import { moduleRequestService, type ModuleRequestStatus } from '@/services/module-request.service'
import { organizationService } from '@/services/organization.service'
import { roleService } from '@/services/role.service'
import type { ModuleOut } from '@/types/catalog'
import type { OrganizationOut } from '@/types/organization'

type StatusFilter = 'all' | ModuleRequestStatus

function formatTimestamp(iso?: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function statusTone(status: ModuleRequestStatus): 'active' | 'warning' | 'neutral' {
  if (status === 'approved') return 'active'
  if (status === 'open') return 'warning'
  return 'neutral'
}

export function ModuleRequestsPage() {
  const { user, access, hasRight } = useAuth()
  const isSuperAdmin = access.heftin_admin
  const canReviewRequests =
    isSuperAdmin &&
    (hasRight(RIGHTS.PLATFORM_MODULE_REQUESTS_REVIEW) ||
      hasRight(RIGHTS.PLATFORM_CEILINGS_EDIT) ||
      isSuperAdmin)
  const canSubmitRequest =
    !isSuperAdmin &&
    access.org_admin &&
    (hasRight(RIGHTS.MODULE_REQUESTS_CREATE) || access.org_admin)
  const currentOrgId = user?.organization?.id ?? null

  const [requests, setRequests] = useState<ModuleRequestItem[]>([])
  const [modules, setModules] = useState<ModuleOut[]>([])
  const [orgs, setOrgs] = useState<OrganizationOut[]>([])
  const [grantedModuleCodes, setGrantedModuleCodes] = useState<Set<string>>(new Set())
  const [apiState, setApiState] = useState<ApiStateKind>('loading')
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('open')
  const [orgFilter, setOrgFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // New request modal (Org Admin only, supports multiple modules)
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedModuleCodes, setSelectedModuleCodes] = useState<string[]>([])
  const [description, setDescription] = useState('')
  const [submittingRequest, setSubmittingRequest] = useState(false)

  // Detail modal (GET /module-requests/{request_id})
  const [detailRequest, setDetailRequest] = useState<ModuleRequestItem | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // Review modal (Super Admin only)
  const [reviewing, setReviewing] = useState<ModuleRequestItem | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [deciding, setDeciding] = useState(false)

  // Withdraw confirmation (Org Admin only)
  const [withdrawingRequest, setWithdrawingRequest] = useState<ModuleRequestItem | null>(null)
  const [withdrawing, setWithdrawing] = useState(false)

  const loadData = useCallback(async () => {
    setApiState('loading')
    setLoadError('')
    try {
      const [loadedRequests, loadedModules, loadedOrgs] = await Promise.all([
        moduleRequestService.list({
          isPlatformAdmin: isSuperAdmin,
          orgId: isSuperAdmin ? (orgFilter !== 'all' ? orgFilter : undefined) : currentOrgId,
        }),
        catalogService.listModules().catch(() => [] as ModuleOut[]),
        isSuperAdmin ? organizationService.listOrgs().catch(() => [] as OrganizationOut[]) : Promise.resolve([] as OrganizationOut[]),
      ])

      setRequests(loadedRequests)
      setModules(loadedModules)
      if (isSuperAdmin) {
        setOrgs(loadedOrgs)
      }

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
  }, [isSuperAdmin, currentOrgId, orgFilter])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return requests.filter((req) => {
      const matchesStatus = statusFilter === 'all' || req.status === statusFilter
      const matchesOrg = !isSuperAdmin || orgFilter === 'all' || req.orgId === orgFilter
      const matchesQuery =
        !query ||
        req.orgName.toLowerCase().includes(query) ||
        req.moduleName.toLowerCase().includes(query) ||
        req.modules.some((code) => code.toLowerCase().includes(query)) ||
        req.requestedBy.toLowerCase().includes(query) ||
        req.reason.toLowerCase().includes(query)
      return matchesStatus && matchesOrg && matchesQuery
    })
  }, [requests, statusFilter, orgFilter, isSuperAdmin, searchQuery])

  const requestableModules = useMemo(() => {
    if (isSuperAdmin) return modules
    return modules.filter((m) => m.is_active)
  }, [modules, isSuperAdmin])

  function toggleModuleSelection(code: string) {
    setSelectedModuleCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    )
  }

  function openCreateModal() {
    setSelectedModuleCodes([])
    setDescription('')
    setCreateOpen(true)
  }

  function applyExample(example: ModuleRequestExample) {
    setSelectedModuleCodes([example.moduleCode])
    setDescription(example.reason)
    setCreateOpen(true)
    requestAnimationFrame(() => {
      document.getElementById('mr-reason')?.focus()
    })
  }

  async function handleInspectRequest(req: ModuleRequestItem) {
    setDetailRequest(req)
    setDetailLoading(true)
    try {
      const latest = await moduleRequestService.get(req.id)
      setDetailRequest(latest)
      setRequests((prev) => prev.map((item) => (item.id === latest.id ? latest : item)))
    } catch {
      // Keep list snapshot if detail fetch fails
    } finally {
      setDetailLoading(false)
    }
  }

  async function handleSubmitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmitRequest || selectedModuleCodes.length === 0) return

    setSubmittingRequest(true)
    setError(null)
    try {
      const created = await moduleRequestService.create({
        modules: selectedModuleCodes,
        description: description.trim() || null,
        org_id: currentOrgId ?? 'heftin-academy-test-org',
        org_name: user?.organization?.display_name || user?.organization?.name || 'Organization',
        requested_by: user?.email || 'admin@heftin.edu',
      })
      setRequests((prev) => [created, ...prev])
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Org Admin',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: created.orgId,
        role: 'Organization Admin',
        action: `Requested modules (${created.modules.join(', ')})`,
        target: created.orgName,
        category: 'organization',
      })
      setCreateOpen(false)
      setSelectedModuleCodes([])
      setDescription('')
      setStatusFilter('open')
      setNotice(`Module request for "${created.moduleName}" submitted to Platform Admin for review.`)
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to submit module request.'))
    } finally {
      setSubmittingRequest(false)
    }
  }

  async function handleDecision(decision: 'approved' | 'rejected') {
    if (!canReviewRequests || !reviewing) return
    setDeciding(true)
    setError(null)
    try {
      const updated =
        decision === 'approved'
          ? await moduleRequestService.approve(reviewing, reviewNote.trim())
          : await moduleRequestService.reject(reviewing, reviewNote.trim())

      setRequests((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Super Admin',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: reviewing.orgId,
        role: 'Super Admin',
        action: `${decision === 'approved' ? 'Approved' : 'Rejected'} module request (${reviewing.modules.join(', ')})`,
        target: reviewing.orgName,
        category: 'organization',
      })
      setNotice(
        decision === 'approved'
          ? `Approved "${reviewing.moduleName}" for ${reviewing.orgName}.`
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

  async function handleConfirmWithdraw() {
    if (!withdrawingRequest || !canSubmitRequest) return
    setWithdrawing(true)
    setError(null)
    try {
      const updated = await moduleRequestService.withdraw(withdrawingRequest.id)
      setRequests((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Org Admin',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: withdrawingRequest.orgId,
        role: 'Organization Admin',
        action: 'Withdrew open module request',
        target: `${withdrawingRequest.moduleName} (${withdrawingRequest.orgName})`,
        category: 'organization',
      })
      setNotice(`Withdrew request for "${withdrawingRequest.moduleName}".`)
      setWithdrawingRequest(null)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to withdraw module request.'))
    } finally {
      setWithdrawing(false)
    }
  }

  const openCount = requests.filter((r) => r.status === 'open').length
  const approvedCount = requests.filter((r) => r.status === 'approved').length
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length
  const withdrawnCount = requests.filter((r) => r.status === 'withdrawn').length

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
            { label: 'Open', value: openCount },
            { label: 'Approved', value: approvedCount },
            { label: 'Rejected', value: rejectedCount },
            { label: 'Withdrawn', value: withdrawnCount },
          ]}
          actions={
            canSubmitRequest ? (
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={openCreateModal}>
                  <Plus size={14} className="mr-1.5" />
                  Request Modules
                </Button>
              </div>
            ) : undefined
          }
        />

        {notice && (
          <Alert variant="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Alert>
        )}
        {error && (
          <Alert variant="error" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        )}

        {canSubmitRequest && (
          <Card className="space-y-3 border-primary/20 bg-primary-soft/15">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary" />
                <div>
                  <p className="text-xs font-semibold text-foreground-strong">
                    Organization Admin Request-Only Workflow
                  </p>
                  <p className="text-xs text-muted">
                    Org Admins can submit ceiling expansion requests for Super Admin approval or withdraw open requests before review.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-border/70 pt-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground-strong">
                <Lightbulb size={13} className="text-primary" />
                Quick request examples (click to prefill and edit description):
              </p>
              <div className="grid gap-2 md:grid-cols-2">
                {MODULE_REQUEST_EXAMPLES.map((example) => (
                  <button
                    key={example.id}
                    type="button"
                    onClick={() => applyExample(example)}
                    className="rounded-md border border-border bg-card p-2.5 text-left transition-colors hover:border-primary/50 hover:bg-surface"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground-strong">
                        {example.title}
                      </span>
                      <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-primary">
                        {example.moduleCode}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-muted">{example.reason}</p>
                  </button>
                ))}
              </div>
            </div>
          </Card>
        )}

        {apiState === 'forbidden' ? (
          <Card>
            <AsyncState
              state="forbidden"
              rightCode={isSuperAdmin ? 'platform.module_requests.review' : 'module_requests.create'}
            />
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
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative w-full sm:max-w-xs">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <Input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search module, org, requester..."
                    aria-label="Search module requests"
                    className="pl-9"
                  />
                </div>
                {isSuperAdmin && orgs.length > 0 && (
                  <Select
                    aria-label="Filter by organization"
                    value={orgFilter}
                    onChange={(e) => setOrgFilter(e.target.value)}
                    className="h-9 w-52 text-xs"
                  >
                    <option value="all">All organizations</option>
                    {orgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </Select>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-control border border-border bg-surface p-1">
                {(['open', 'all', 'approved', 'rejected', 'withdrawn'] as const).map((status) => (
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
                    {status === 'open' && openCount > 0 ? ` (${openCount})` : ''}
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
                      : 'Try adjusting your search, organization, or status filter.'
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Organization</TableHead>
                      <TableHead>Requested Modules</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRequests.map((req) => {
                      const canWithdrawThis = canSubmitRequest && req.status === 'open'
                      return (
                        <TableRow key={req.id}>
                          <TableCell>
                            <p className="font-medium text-foreground-strong">{req.orgName}</p>
                            <p className="text-xs text-muted">
                              {req.requestedBy} · {formatTimestamp(req.createdAt)}
                            </p>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm font-medium text-foreground">{req.moduleName}</p>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {req.modules.map((code) => (
                                <span
                                  key={code}
                                  className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted"
                                >
                                  {code}
                                </span>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-sm text-xs text-muted">
                            <p>{req.reason || '—'}</p>
                            {req.reviewNote && (
                              <p className="mt-1 font-medium text-foreground">
                                Review note: {req.reviewNote}
                              </p>
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusPill tone={statusTone(req.status)}>{req.status}</StatusPill>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                title="Inspect request details"
                                onClick={() => void handleInspectRequest(req)}
                              >
                                <Eye size={14} className="mr-1" />
                                Details
                              </Button>
                              {canReviewRequests && req.status === 'open' && (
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
                              )}
                              {canWithdrawThis && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setWithdrawingRequest(req)}
                                >
                                  <Undo2 size={13} className="mr-1 text-danger" />
                                  Withdraw
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </Card>
          </>
        )}
      </div>

      <Dialog
        open={createOpen && canSubmitRequest}
        onClose={() => !submittingRequest && setCreateOpen(false)}
        title="Compose module access request"
        description="Send a detailed request to Heftin Platform Administration explaining why your organization needs these modules."
        className="max-w-3xl"
      >
        <form onSubmit={(e) => void handleSubmitRequest(e)} className="space-y-4">
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-muted">
                <Mail size={14} className="text-primary" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-foreground-strong">To:</strong> Platform Administration
                </span>
                <span className="text-border">·</span>
                <span>
                  <strong className="font-semibold text-foreground-strong">From:</strong>{' '}
                  {user?.organization?.display_name || user?.organization?.name || 'Organization'} (
                  {user?.email || 'admin@heftin.edu'})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-muted">Templates:</span>
                {MODULE_REQUEST_EXAMPLES.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      setSelectedModuleCodes([ex.moduleCode])
                      setDescription(ex.reason)
                      requestAnimationFrame(() => {
                        document.getElementById('mr-reason')?.focus()
                      })
                    }}
                    className="rounded border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary/60 hover:text-primary"
                  >
                    {ex.moduleName}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-b border-border px-4 py-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground-strong">
                  Requested Modules * ({selectedModuleCodes.length} selected)
                </span>
                {selectedModuleCodes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {selectedModuleCodes.map((code) => (
                      <span
                        key={code}
                        className="rounded-full border border-primary/25 bg-primary-soft/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid max-h-36 gap-1.5 overflow-y-auto rounded-md border border-border bg-card p-2 sm:grid-cols-2">
                {requestableModules.length === 0 ? (
                  <p className="col-span-2 text-xs text-muted">
                    No active catalog modules available.
                  </p>
                ) : (
                  requestableModules.map((m) => {
                    const checked = selectedModuleCodes.includes(m.code)
                    const alreadyGranted = grantedModuleCodes.has(m.code)
                    return (
                      <label
                        key={m.code}
                        className={`flex cursor-pointer items-center justify-between rounded border px-2.5 py-1.5 text-xs transition-colors ${
                          checked
                            ? 'border-primary/40 bg-primary-soft/20'
                            : 'border-transparent hover:bg-surface'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleModuleSelection(m.code)}
                            className="h-3.5 w-3.5 shrink-0 rounded border-border text-primary focus:ring-primary"
                          />
                          <span className="truncate font-medium text-foreground">
                            {m.display_name}
                          </span>
                        </span>
                        <span className="ml-2 shrink-0 text-[10px] capitalize text-muted">
                          {alreadyGranted ? 'In ceiling' : m.kind}
                        </span>
                      </label>
                    )
                  })
                )}
              </div>
            </div>

            <div className="space-y-2 bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="mr-reason" className="text-xs font-semibold text-foreground-strong">
                  Purpose &amp; Request Details
                </label>
                <div className="flex items-center gap-2.5 text-[11px] text-muted">
                  <span className="tabular-nums">{description.length} / 2000 characters</span>
                  {description.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDescription('')
                        document.getElementById('mr-reason')?.focus()
                      }}
                      className="font-semibold text-primary hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <textarea
                id="mr-reason"
                rows={8}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  'Write your detailed request here...\n\n' +
                  '• Expected student / batch count\n' +
                  '• Target exam tracks and start timeline\n' +
                  '• Roles (faculty, evaluators, learners) who will use these modules'
                }
                className="min-h-[190px] w-full resize-y rounded-md border border-border bg-surface-elevated px-3.5 py-2.5 text-sm leading-relaxed text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
              />
              <p className="text-xs text-muted">
                Explain the academic or operational purpose extensively—you can edit or expand any template above before sending.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
              disabled={submittingRequest}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submittingRequest}
              disabled={selectedModuleCodes.length === 0}
            >
              <Send size={14} className="mr-1.5" />
              Send request
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(detailRequest)}
        onClose={() => setDetailRequest(null)}
        title={detailRequest ? `Request: ${detailRequest.moduleName}` : 'Request details'}
        className="max-w-lg"
      >
        {detailRequest && (
          <div className="space-y-4 text-sm">
            {detailLoading && (
              <p className="text-xs text-muted">Fetching latest request record...</p>
            )}
            <dl className="grid gap-3 rounded-md border border-border bg-surface p-3.5 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Organization</dt>
                <dd className="mt-0.5 font-medium text-foreground-strong">{detailRequest.orgName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Status</dt>
                <dd className="mt-0.5">
                  <StatusPill tone={statusTone(detailRequest.status)}>{detailRequest.status}</StatusPill>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Requested by</dt>
                <dd className="mt-0.5 text-foreground">{detailRequest.requestedBy}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Created</dt>
                <dd className="mt-0.5 text-xs text-foreground">
                  {formatTimestamp(detailRequest.createdAt)}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Requested modules</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {detailRequest.modules.map((code) => (
                    <span
                      key={code}
                      className="rounded border border-border bg-card px-2 py-0.5 font-mono text-xs text-foreground"
                    >
                      {code}
                    </span>
                  ))}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Description</dt>
                <dd className="mt-1 whitespace-pre-wrap rounded border border-border bg-card p-2.5 text-xs text-foreground">
                  {detailRequest.reason || 'No description provided.'}
                </dd>
              </div>
              {(detailRequest.reviewedBy || detailRequest.reviewNote) && (
                <>
                  <div>
                    <dt className="text-xs text-muted">Reviewed by</dt>
                    <dd className="mt-0.5 text-foreground">{detailRequest.reviewedBy || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Reviewed at</dt>
                    <dd className="mt-0.5 text-xs text-foreground">
                      {formatTimestamp(detailRequest.reviewedAt)}
                    </dd>
                  </div>
                  {detailRequest.reviewNote && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-muted">Review note</dt>
                      <dd className="mt-1 whitespace-pre-wrap rounded border border-border bg-card p-2.5 text-xs text-foreground">
                        {detailRequest.reviewNote}
                      </dd>
                    </div>
                  )}
                </>
              )}
            </dl>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setDetailRequest(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={Boolean(reviewing) && canReviewRequests}
        onClose={() => !deciding && setReviewing(null)}
        title={reviewing ? `Review: ${reviewing.moduleName}` : 'Review request'}
      >
        {reviewing && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-md border border-border bg-surface p-3 text-sm">
              <p className="font-medium text-foreground-strong">{reviewing.orgName}</p>
              <div className="flex flex-wrap gap-1">
                {reviewing.modules.map((code) => (
                  <span
                    key={code}
                    className="rounded border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-primary"
                  >
                    {code}
                  </span>
                ))}
              </div>
              <p className="text-xs text-muted">{reviewing.reason || 'No description provided.'}</p>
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
                Approve &amp; Grant Modules
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(withdrawingRequest)}
        onClose={() => {
          if (!withdrawing) setWithdrawingRequest(null)
        }}
        onConfirm={() => void handleConfirmWithdraw()}
        title="Withdraw module request?"
        message={
          withdrawingRequest
            ? `Withdraw your open request for "${withdrawingRequest.moduleName}" (${withdrawingRequest.orgName})?`
            : ''
        }
        confirmText="Withdraw request"
        confirmVariant="danger"
        loading={withdrawing}
      />
    </AppLayout>
  )
}
