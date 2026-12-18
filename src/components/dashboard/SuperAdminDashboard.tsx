import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CheckCircle2, Plus, Search, SlidersHorizontal } from 'lucide-react'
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
import {
  MetricCard,
  SectionHeader,
  StatusPill,
  WorkspaceHeader,
  WorkspaceTabs,
} from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { ACADEMY_ROUTES } from '@/lib/academy-routes'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { RIGHTS } from '@/lib/rights'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { contactService } from '@/services/contact.service'
import { dashboardService } from '@/services/dashboard.service'
import { moduleBundleService } from '@/services/module-bundle.service'
import { moduleRequestService } from '@/services/module-request.service'
import { organizationService } from '@/services/organization.service'
import type { ContactStatus } from '@/types/contact'
import type { SuperAdminOverviewData } from '@/types/dashboard'
import {
  isValidOrgSlug,
  ORG_TYPES,
  type OrgType,
} from '@/types/organization'

type SuperAdminTab = 'overview' | 'leads'

export function SuperAdminDashboard() {
  const { user, hasRight, hasAllRights } = useAuth()
  const navigate = useNavigate()
  const rights = useMemo(() => user?.rights ?? [], [user?.rights])

  const canManagePlatform = hasAllRights([
    RIGHTS.PLATFORM_ORGS_VIEW,
    RIGHTS.PLATFORM_CEILINGS_EDIT,
  ])
  const canReviewRequests =
    hasRight(RIGHTS.PLATFORM_MODULE_REQUESTS_REVIEW) ||
    hasRight(RIGHTS.PLATFORM_CEILINGS_EDIT)
  const canViewCatalog = hasRight(RIGHTS.PLATFORM_CATALOG_VIEW)
  const canManageOrgAccess = hasAllRights([
    RIGHTS.PLATFORM_ORGS_VIEW,
    RIGHTS.PLATFORM_ROLES_EDIT,
    RIGHTS.PLATFORM_ROLES_ASSIGN,
    RIGHTS.PLATFORM_USERS_EDIT,
  ])
  const canViewLeads = hasRight(RIGHTS.PLATFORM_LEADS_VIEW)

  const [tab, setTab] = useState<SuperAdminTab>('overview')
  const [data, setData] = useState<SuperAdminOverviewData | null>(null)
  const [openRequestCount, setOpenRequestCount] = useState<number | null>(null)
  const [bundleCount, setBundleCount] = useState<number | null>(null)
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [orgSearch, setOrgSearch] = useState('')
  const [busyLeadId, setBusyLeadId] = useState<string | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [createReviewOpen, setCreateReviewOpen] = useState(false)
  const [createLoading, setCreateLoading] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({})
  const [orgForm, setOrgForm] = useState<{
    name: string
    slug: string
    org_type: OrgType
    admin_name: string
    admin_email: string
    admin_password: string
  }>({
    name: '',
    slug: '',
    org_type: 'coaching',
    admin_name: '',
    admin_email: '',
    admin_password: '',
  })

  const questions = useMemo(() => academyWorkspaceService.listQuestions(), [])
  const examCount = useMemo(() => dashboardService.getPrelimsExams().length, [])

  const questionStats = useMemo(() => {
    const prelims = questions.filter((q) => q.type === 'prelims_mcq').length
    const mains = questions.filter((q) => q.type === 'mains_descriptive').length
    const pyqs = questions.filter((q) => Boolean(q.isPyq)).length
    const subjectMap = new Map<string, number>()
    for (const q of questions) {
      const subject = q.subject.trim() || 'General'
      subjectMap.set(subject, (subjectMap.get(subject) ?? 0) + 1)
    }
    const bySubject = Array.from(subjectMap.entries())
      .map(([subject, count]) => ({ subject, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
    return { total: questions.length, prelims, mains, pyqs, bySubject }
  }, [questions])

  const load = useCallback(async () => {
    setState('loading')
    setError(null)
    try {
      const [overview, requestsPage, bundlesPage] = await Promise.all([
        dashboardService.loadSuperAdminOverview(rights),
        canReviewRequests
          ? moduleRequestService
              .listPage({ isPlatformAdmin: true, status: 'open', limit: 1 })
              .catch(() => null)
          : Promise.resolve(null),
        canViewCatalog
          ? moduleBundleService
              .listBundles({ is_active: true, limit: 1 })
              .catch(() => null)
          : Promise.resolve(null),
      ])
      setData(overview)
      if (requestsPage) setOpenRequestCount(requestsPage.total)
      if (bundlesPage) setBundleCount(bundlesPage.total)
      setState('ready')
    } catch (err) {
      const apiState = getApiState(err)
      setState(apiState)
      if (apiState !== 'forbidden') {
        setError(getErrorMessage(err, 'Failed to load platform overview.'))
      }
    }
  }, [rights, canReviewRequests, canViewCatalog])

  useEffect(() => {
    void load()
  }, [load])

  const closeCreateModal = useCallback(() => {
    setCreateOpen(false)
  }, [])

  const organizations = useMemo(() => data?.organizations ?? [], [data?.organizations])
  const leads = useMemo(() => data?.leads ?? [], [data?.leads])

  const filteredOrgs = useMemo(() => {
    const q = orgSearch.trim().toLowerCase()
    if (!q) return organizations
    return organizations.filter(
      (org) =>
        org.name.toLowerCase().includes(q) ||
        org.slug.toLowerCase().includes(q) ||
        org.org_type.toLowerCase().includes(q),
    )
  }, [organizations, orgSearch])

  function handleCreateOrg(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreateError(null)
    setCreateFieldErrors({})

    const name = orgForm.name.trim()
    const slug = orgForm.slug.trim()
    const email = orgForm.admin_email.trim()
    if (!name || !slug || !email || !orgForm.admin_password.trim()) {
      setCreateError('Name, slug, admin email, and temporary password are required.')
      return
    }
    if (!isValidOrgSlug(slug)) {
      setCreateFieldErrors({ slug: 'Use lowercase letters, numbers, and hyphens only.' })
      return
    }

    setCreateReviewOpen(true)
  }

  async function confirmCreateOrg() {
    const name = orgForm.name.trim()
    const slug = orgForm.slug.trim()
    const email = orgForm.admin_email.trim()

    setCreateLoading(true)
    try {
      const created = await organizationService.createOrg({
        name,
        slug,
        org_type: orgForm.org_type,
        org_admin: {
          display_name: orgForm.admin_name.trim() || `${name} Admin`,
          email,
          password: orgForm.admin_password,
          mobile: null,
          employee_id: null,
        },
      })
      setData((current) =>
        current ? { ...current, organizations: [created, ...current.organizations] } : current,
      )
      setCreateReviewOpen(false)
      setCreateOpen(false)
      setOrgForm({
        name: '',
        slug: '',
        org_type: 'coaching',
        admin_name: '',
        admin_email: '',
        admin_password: '',
      })
      setNotice(`Organization "${created.name}" created.`)
    } catch (err) {
      setCreateReviewOpen(false)
      setCreateFieldErrors(getFieldErrors(err))
      setCreateError(getErrorMessage(err, 'Failed to create organization.'))
    } finally {
      setCreateLoading(false)
    }
  }

  async function handleLeadStatus(leadId: string, status: ContactStatus) {
    setBusyLeadId(leadId)
    setError(null)
    try {
      const detail = await contactService.getLead(leadId)
      const updated = await contactService.updateLead(leadId, {
        expected_version: detail.version,
        status,
        ...(status === 'closed' ? { outcome: 'none' as const } : {}),
      })
      setData((current) =>
        current
          ? {
              ...current,
              leads: current.leads.map((lead) =>
                lead.id === leadId ? { ...lead, status: updated.status } : lead,
              ),
            }
          : current,
      )
      setNotice('Lead status updated.')
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update lead status.'))
    } finally {
      setBusyLeadId(null)
    }
  }

  if (state === 'loading') return <AsyncState state="loading" />
  if (state === 'forbidden') return <AsyncState state="forbidden" />
  if (state === 'error' && !data) {
    return (
      <AsyncState
        state="error"
        title="Platform overview unavailable"
        description={error ?? undefined}
        onRetry={() => void load()}
      />
    )
  }

  const activeOrgs = organizations.filter((o) => o.is_active).length
  const inactiveOrgs = organizations.length - activeOrgs
  const activeLeads = leads.filter((l) => !l.isErased)
  const openLeads = activeLeads.filter((l) => l.status !== 'closed').length

  const tabs: Array<{ id: SuperAdminTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    ...(canViewLeads && !data?.leadsForbidden
      ? [{ id: 'leads' as const, label: 'Inbound Leads', count: activeLeads.length }]
      : []),
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <WorkspaceHeader
        initials="SA"
        title="Platform Administration"
        subtitle="Overview of provisioned organizations and question bank statistics."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(ACADEMY_ROUTES.QUESTION_BANK)}
            >
              <BookOpen size={14} className="mr-1.5" />
              Question Bank
            </Button>
            {canManagePlatform && (
              <Button
                size="sm"
                onClick={() => {
                  setCreateError(null)
                  setCreateFieldErrors({})
                  setCreateOpen(true)
                }}
              >
                <Plus size={14} className="mr-1.5" />
                New Organization
              </Button>
            )}
          </>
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Organizations"
          value={organizations.length}
          hint={`${activeOrgs} active \u00b7 ${inactiveOrgs} inactive`}
        />
        <MetricCard
          label="Question Bank"
          value={questionStats.total}
          hint={`${questionStats.prelims} Prelims \u00b7 ${questionStats.mains} Mains`}
        />
        <MetricCard
          label="Exams & PYQs"
          value={examCount}
          hint={`${questionStats.pyqs} PYQ tagged items`}
        />
        <MetricCard
          label="Inbound Leads"
          value={canViewLeads ? activeLeads.length : '\u2014'}
          hint={canViewLeads ? `${openLeads} open enquiries` : 'Restricted'}
        />
      </div>

      {tabs.length > 1 && <WorkspaceTabs tabs={tabs} active={tab} onChange={setTab} />}

      {tab === 'overview' && (
        <div className="space-y-6">
          {(canReviewRequests || canManagePlatform) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {canReviewRequests && (
                <Card className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-muted">Module Requests</p>
                    <p className="mt-0.5 text-lg font-bold text-foreground-strong">
                      {openRequestCount === null ? '—' : `${openRequestCount} open`}
                    </p>
                    <p className="text-xs text-muted">
                      Review ceiling expansion requests from academies.
                    </p>
                  </div>
                  <Link
                    to={ACADEMY_ROUTES.MODULE_REQUESTS}
                    className="shrink-0 text-xs font-semibold text-primary hover:underline"
                  >
                    Open requests
                  </Link>
                </Card>
              )}
              {canManagePlatform && (
                <Card className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-muted">Rights Bundles</p>
                    <p className="mt-0.5 text-lg font-bold text-foreground-strong">
                      {bundleCount === null ? '—' : `${bundleCount} active`}
                    </p>
                    <p className="text-xs text-muted">
                      Manage reusable rights bundles, actor access, and academy presets.
                    </p>
                  </div>
                  <Link
                    to={`${ROUTES.CATALOG}?tab=bundles`}
                    className="shrink-0 text-xs font-semibold text-primary hover:underline"
                  >
                    Manage bundles
                  </Link>
                </Card>
              )}
            </div>
          )}

          <Card className="space-y-4">
            <SectionHeader
              title="Question bank breakdown"
              description="Distribution across Prelims MCQs, Mains subjective items, and top subjects."
              action={
                <Link
                  to={ACADEMY_ROUTES.QUESTION_BANK}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open question bank
                </Link>
              }
            />
            {questionStats.bySubject.length === 0 ? (
              <p className="text-xs text-muted">No questions added yet.</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {questionStats.bySubject.map((item) => (
                  <div
                    key={item.subject}
                    className="flex items-center justify-between rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs"
                  >
                    <span className="truncate font-medium text-foreground-strong">
                      {item.subject}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-primary-dark">
                      {item.count} {item.count === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <SectionHeader
              title="Organizations"
              description="Provisioned client academies and active status."
              action={
                canManagePlatform ? (
                  <Link
                    to={ROUTES.PLATFORM}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <SlidersHorizontal size={13} />
                    Manage in Academies
                  </Link>
                ) : null
              }
            />

            <div className="relative max-w-sm">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <Input
                value={orgSearch}
                onChange={(e) => setOrgSearch(e.target.value)}
                placeholder="Filter by name, slug, or type..."
                aria-label="Filter organizations"
                className="h-9 pl-8 text-xs"
              />
            </div>

            {filteredOrgs.length === 0 ? (
              <AsyncState
                state="empty"
                title="No organizations"
                description="Provision a client organization to get started."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organization</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Ceiling</TableHead>
                    <TableHead>Status</TableHead>
                    {canManageOrgAccess && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrgs.map((org) => (
                    <TableRow key={org.id}>
                      <TableCell>
                        <p className="font-medium text-foreground-strong">{org.name}</p>
                        <p className="font-mono text-xs text-muted">{org.slug}</p>
                      </TableCell>
                      <TableCell className="capitalize">{org.org_type}</TableCell>
                      <TableCell className="font-mono text-xs">v{org.ceiling_revision}</TableCell>
                      <TableCell>
                        <StatusPill tone={org.is_active ? 'active' : 'neutral'}>
                          {org.is_active ? 'Active' : 'Inactive'}
                        </StatusPill>
                      </TableCell>
                      {canManageOrgAccess && (
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              navigate(ROUTES.PLATFORM_ORG_ACCESS.replace(':orgId', org.id), {
                                state: { organizationName: org.name },
                              })
                            }
                          >
                            Users & Roles
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>
      )}

      {tab === 'leads' && canViewLeads && (
        <Card className="space-y-4">
          <SectionHeader
            title="Inbound leads"
            description="Update status inline or open a lead for full review."
            action={
              <Link to={ROUTES.LEADS} className="text-xs font-semibold text-primary hover:underline">
                Full leads view
              </Link>
            }
          />
          {leads.length === 0 ? (
            <AsyncState state="empty" title="No leads" description="No enquiries recorded yet." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Contact</TableHead>
                  <TableHead>Organization</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell>
                      <p className="font-medium text-foreground-strong">{lead.name}</p>
                      <p className="text-xs text-muted">{lead.email}</p>
                    </TableCell>
                    <TableCell>{lead.organization}</TableCell>
                    <TableCell className="capitalize">{lead.category.replace('_', ' ')}</TableCell>
                    <TableCell>
                      <Select
                        aria-label={`Status for ${lead.name}`}
                        value={lead.status}
                        disabled={busyLeadId === lead.id}
                        onChange={(e) =>
                          void handleLeadStatus(lead.id, e.target.value as ContactStatus)
                        }
                        className="h-8 w-36 text-xs"
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="closed">Closed</option>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        to={`${ROUTES.LEADS}/${lead.id}`}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Open
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      )}

      <Dialog
        open={createOpen}
        onClose={closeCreateModal}
        title="Create client organization"
      >
        <form onSubmit={handleCreateOrg} className="space-y-4">
          {createError && <Alert variant="error">{createError}</Alert>}
          <FormField label="Organization name *" htmlFor="sa-org-name" error={createFieldErrors.name}>
            <Input
              id="sa-org-name"
              value={orgForm.name}
              onChange={(e) => setOrgForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Apex Civil Academy"
              required
            />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Slug *" htmlFor="sa-org-slug" error={createFieldErrors.slug}>
              <Input
                id="sa-org-slug"
                className="font-mono"
                value={orgForm.slug}
                onChange={(e) => setOrgForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="apex-civil"
                required
              />
            </FormField>
            <FormField label="Type" htmlFor="sa-org-type">
              <Select
                id="sa-org-type"
                value={orgForm.org_type}
                onChange={(e) => setOrgForm((p) => ({ ...p, org_type: e.target.value as OrgType }))}
              >
                {ORG_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <div className="space-y-3 border-t border-border pt-3">
            <p className="text-xs font-semibold text-foreground-strong">Initial Organization Admin</p>
            <FormField label="Display name" htmlFor="sa-admin-name">
              <Input
                id="sa-admin-name"
                value={orgForm.admin_name}
                onChange={(e) => setOrgForm((p) => ({ ...p, admin_name: e.target.value }))}
                placeholder="Priya Sharma"
              />
            </FormField>
            <FormField
              label="Admin email *"
              htmlFor="sa-admin-email"
              error={createFieldErrors['org_admin.email'] ?? createFieldErrors.email}
            >
              <Input
                id="sa-admin-email"
                type="email"
                value={orgForm.admin_email}
                onChange={(e) => setOrgForm((p) => ({ ...p, admin_email: e.target.value }))}
                placeholder="admin@academy.edu"
                required
              />
            </FormField>
            <FormField
              label="Temporary password *"
              htmlFor="sa-admin-pass"
              error={createFieldErrors['org_admin.password'] ?? createFieldErrors.password}
            >
              <Input
                id="sa-admin-pass"
                type="password"
                value={orgForm.admin_password}
                onChange={(e) => setOrgForm((p) => ({ ...p, admin_password: e.target.value }))}
                required
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={closeCreateModal} disabled={createLoading}>
              Cancel
            </Button>
            <Button type="submit" loading={createLoading}>
              Create organization
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={createReviewOpen}
        onClose={() => {
          if (!createLoading) setCreateReviewOpen(false)
        }}
        title="Review organization details"
        description="Recheck the academy and initial admin details below before creating."
        className="max-w-2xl"
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Organization Profile
              </p>
              <dl className="space-y-2.5">
                <div>
                  <dt className="text-xs font-medium text-muted">Organization name</dt>
                  <dd className="mt-0.5 text-base font-semibold text-foreground-strong">
                    {orgForm.name.trim()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Slug</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium text-foreground">
                    {orgForm.slug.trim()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Type</dt>
                  <dd className="mt-0.5 inline-flex rounded-full border border-primary/25 bg-primary-soft/30 px-2.5 py-0.5 text-xs font-semibold capitalize text-primary-dark">
                    {orgForm.org_type}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Initial Administrator
              </p>
              <dl className="space-y-2.5">
                <div>
                  <dt className="text-xs font-medium text-muted">Display name</dt>
                  <dd className="mt-0.5 text-base font-semibold text-foreground-strong">
                    {orgForm.admin_name.trim() || `${orgForm.name.trim()} Admin`}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Email address</dt>
                  <dd className="mt-0.5 break-all text-sm font-medium text-foreground">
                    {orgForm.admin_email.trim()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Temporary password</dt>
                  <dd className="mt-0.5 font-mono text-sm text-foreground">
                    {'•'.repeat(Math.min(12, orgForm.admin_password.length || 8))}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateReviewOpen(false)}
              disabled={createLoading}
            >
              Back to edit
            </Button>
            <Button
              type="button"
              onClick={() => void confirmCreateOrg()}
              loading={createLoading}
            >
              <CheckCircle2 size={16} className="mr-1.5" />
              Verify &amp; create
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}