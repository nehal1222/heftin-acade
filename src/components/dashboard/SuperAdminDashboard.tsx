import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardList,
  Gauge,
  Inbox,
  Layers,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  XCircle,
} from 'lucide-react'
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
import {
  academyWorkspaceService,
  type ActivityEntry,
  type ModuleRequestItem,
} from '@/services/academy-workspace.service'
import { contactService } from '@/services/contact.service'
import { dashboardService } from '@/services/dashboard.service'
import { organizationService } from '@/services/organization.service'
import type { ContactStatus } from '@/types/contact'
import type { SuperAdminOverviewData } from '@/types/dashboard'
import {
  isValidOrgSlug,
  ORG_TYPES,
  type OrganizationOut,
  type OrgType,
} from '@/types/organization'

type SuperAdminTab = 'overview' | 'organizations' | 'leads' | 'catalog'

export function SuperAdminDashboard() {
  const { user, hasRight, hasAllRights } = useAuth()
  const navigate = useNavigate()
  const rights = useMemo(() => user?.rights ?? [], [user?.rights])

  const canManagePlatform = hasAllRights([
    RIGHTS.PLATFORM_ORGS_VIEW,
    RIGHTS.PLATFORM_CEILINGS_EDIT,
  ])
  const canManageOrgAccess = hasAllRights([
    RIGHTS.PLATFORM_ORGS_VIEW,
    RIGHTS.PLATFORM_ROLES_EDIT,
    RIGHTS.PLATFORM_ROLES_ASSIGN,
    RIGHTS.PLATFORM_USERS_EDIT,
  ])
  const canViewLeads = hasRight(RIGHTS.PLATFORM_LEADS_VIEW)
  const canViewCatalog = hasRight(RIGHTS.PLATFORM_CATALOG_VIEW) || hasRight(RIGHTS.ROLES_VIEW)

  const [tab, setTab] = useState<SuperAdminTab>('overview')
  const [data, setData] = useState<SuperAdminOverviewData | null>(null)
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [orgSearch, setOrgSearch] = useState('')
  const [busyOrgId, setBusyOrgId] = useState<string | null>(null)
  const [busyLeadId, setBusyLeadId] = useState<string | null>(null)
  const [moduleRequests, setModuleRequests] = useState<ModuleRequestItem[]>(() =>
    academyWorkspaceService.listModuleRequests(),
  )
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>(() =>
    academyWorkspaceService.listActivity(),
  )
  const [questionCount, setQuestionCount] = useState(() =>
    academyWorkspaceService.listQuestions().length,
  )
  const [examCount, setExamCount] = useState(() => dashboardService.getPrelimsExams().length)
  const [platformAdminCount, setPlatformAdminCount] = useState(
    () => academyWorkspaceService.listPlatformAdmins().filter((admin) => admin.isActive).length,
  )
  const [quotas, setQuotas] = useState(() => academyWorkspaceService.listQuotas())

  const [createOpen, setCreateOpen] = useState(false)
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

  const refreshWorkspaceSnapshots = useCallback(() => {
    setModuleRequests(academyWorkspaceService.listModuleRequests())
    setActivityLog(academyWorkspaceService.listActivity())
    setQuestionCount(academyWorkspaceService.listQuestions().length)
    setExamCount(dashboardService.getPrelimsExams().length)
    setPlatformAdminCount(
      academyWorkspaceService.listPlatformAdmins().filter((admin) => admin.isActive).length,
    )
    setQuotas(academyWorkspaceService.listQuotas())
  }, [])

  const load = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setIsRefreshing(true)
        setNotice(null)
      } else {
        setState('loading')
      }
      setError(null)
      try {
        const [overview] = await Promise.all([
          dashboardService.loadSuperAdminOverview(rights),
          isManualRefresh ? new Promise((resolve) => setTimeout(resolve, 250)) : Promise.resolve(),
        ])
        setData(overview)
        refreshWorkspaceSnapshots()
        setState('ready')
        const stamped = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
        setLastRefreshedAt(stamped)
        if (isManualRefresh) {
          setNotice(`Dashboard synced with latest platform data at ${stamped}.`)
        }
      } catch (err) {
        const apiState = getApiState(err)
        if (!isManualRefresh) {
          setState(apiState)
        }
        if (apiState !== 'forbidden') {
          setError(getErrorMessage(err, 'Failed to load platform overview.'))
        }
      } finally {
        if (isManualRefresh) {
          setIsRefreshing(false)
        }
      }
    },
    [rights, refreshWorkspaceSnapshots],
  )

  useEffect(() => {
    void load(false)
  }, [load])

  const closeCreateModal = useCallback(() => {
    setCreateOpen(false)
  }, [])

  const organizations = useMemo(() => data?.organizations ?? [], [data?.organizations])
  const modules = useMemo(() => data?.modules ?? [], [data?.modules])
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

  const pendingRequests = useMemo(
    () => moduleRequests.filter((item) => item.status === 'pending'),
    [moduleRequests],
  )

  const seatSummary = useMemo(() => {
    const used = quotas.reduce((sum, item) => sum + item.usedStudents, 0)
    const max = quotas.reduce((sum, item) => sum + item.maxStudents, 0)
    const pct = max > 0 ? Math.round((used / max) * 100) : 0
    return { used, max, pct }
  }, [quotas])

  async function handleCreateOrg(event: FormEvent<HTMLFormElement>) {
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
      setActivityLog(
        academyWorkspaceService.logActivity({
          actor: user?.full_name || 'Super Admin',
          role: 'Super Admin',
          action: 'Provisioned client academy',
          target: created.name,
          category: 'organization',
        }),
      )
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
      setCreateFieldErrors(getFieldErrors(err))
      setCreateError(getErrorMessage(err, 'Failed to create organization.'))
    } finally {
      setCreateLoading(false)
    }
  }

  async function handleToggleOrg(org: OrganizationOut) {
    if (!canManagePlatform) return
    setBusyOrgId(org.id)
    setError(null)
    setNotice(null)
    try {
      const updated = org.is_active
        ? await organizationService.deactivateOrg(org.id)
        : await organizationService.activateOrg(org.id)
      setData((current) =>
        current
          ? {
              ...current,
              organizations: current.organizations.map((item) =>
                item.id === updated.id ? updated : item,
              ),
            }
          : current,
      )
      setActivityLog(
        academyWorkspaceService.logActivity({
          actor: user?.full_name || 'Super Admin',
          role: 'Super Admin',
          action: updated.is_active ? 'Activated academy' : 'Deactivated academy',
          target: updated.name,
          category: 'organization',
        }),
      )
      setNotice(`${updated.name} is now ${updated.is_active ? 'active' : 'inactive'}.`)
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update organization status.'))
    } finally {
      setBusyOrgId(null)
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

  function handleQuickModuleRequestDecision(
    request: ModuleRequestItem,
    decision: 'approved' | 'rejected',
  ) {
    const note =
      decision === 'approved'
        ? 'Approved from Super Admin Command Center.'
        : 'Deferred from Super Admin Command Center.'
    setModuleRequests(academyWorkspaceService.decideModuleRequest(request.id, decision, note))
    setActivityLog(
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Super Admin',
        role: 'Super Admin',
        action: `${decision === 'approved' ? 'Approved' : 'Rejected'} module request (${request.moduleName})`,
        target: request.orgName,
        category: 'organization',
      }),
    )
    setNotice(
      `Module request for "${request.moduleName}" (${request.orgName}) marked as ${decision}.`,
    )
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
  const subjects = modules.filter((m) => m.kind === 'subject')
  const capabilities = modules.filter((m) => m.kind !== 'subject')
  const activeLeads = leads.filter((l) => !l.isErased)
  const deletedLeads = leads.filter((l) => Boolean(l.isErased))
  const openLeads = activeLeads.filter((l) => l.status !== 'closed').length

  const tabs: Array<{ id: SuperAdminTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Command Center' },
    { id: 'organizations', label: 'Organizations', count: organizations.length },
    ...(canViewLeads && !data?.leadsForbidden
      ? [{ id: 'leads' as const, label: 'Inbound Leads', count: activeLeads.length }]
      : []),
    ...(canViewCatalog
      ? [{ id: 'catalog' as const, label: 'Module Catalog', count: modules.length }]
      : []),
  ]

  const controlPlaneLinks = [
    {
      title: 'Question Bank',
      description: 'Author Prelims MCQs and Mains descriptive prompts.',
      to: ACADEMY_ROUTES.QUESTION_BANK,
      stat: `${questionCount} items`,
      icon: BookOpen,
    },
    {
      title: 'Exams & Tests',
      description: 'Schedule mock papers, timers, and publish status.',
      to: ACADEMY_ROUTES.EXAMS,
      stat: `${examCount} papers`,
      icon: ClipboardList,
    },
    {
      title: 'Academies & Ceilings',
      description: 'Edit module ceilings and subscription revisions.',
      to: ROUTES.PLATFORM,
      stat: `${activeOrgs}/${organizations.length} active`,
      icon: Building2,
    },
    {
      title: 'Academy Access',
      description: 'Manage tenant roles, users, and delegated admins.',
      to: ACADEMY_ROUTES.ACADEMY_ACCESS,
      stat: 'Roles & Users',
      icon: ShieldCheck,
    },
    {
      title: 'Module Requests',
      description: 'Review academy expansion & module requests.',
      to: ACADEMY_ROUTES.MODULE_REQUESTS,
      stat: `${pendingRequests.length} pending`,
      icon: Inbox,
    },
    {
      title: 'Quotas & Usage',
      description: 'Monitor seat caps, exams/mo, and storage limits.',
      to: ACADEMY_ROUTES.QUOTAS,
      stat: `${seatSummary.pct}% seats`,
      icon: Gauge,
    },
    {
      title: 'Platform Admins',
      description: 'Manage HQ operators and delegated control scopes.',
      to: ACADEMY_ROUTES.PLATFORM_ADMINS,
      stat: `${platformAdminCount} active`,
      icon: UserCog,
    },
    {
      title: 'Analytics & Audit',
      description: 'Inspect academy health metrics and activity history.',
      to: ACADEMY_ROUTES.ANALYTICS,
      stat: `${activityLog.length} events`,
      icon: BarChart3,
    },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <WorkspaceHeader
        initials="SA"
        title="Platform Administration"
        subtitle="Super Admin command center for client academies, question banks, exams, module ceilings, quotas, and inbound leads."
        meta={[
          { label: 'Active academies', value: `${activeOrgs} / ${organizations.length}` },
          { label: 'Question bank', value: `${questionCount} items · ${examCount} exams` },
          { label: 'Pending requests', value: pendingRequests.length },
          { label: 'Open leads', value: canViewLeads ? openLeads : '—' },
          ...(lastRefreshedAt ? [{ label: 'Last synced', value: lastRefreshedAt }] : []),
        ]}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isRefreshing}
              onClick={() => void load(true)}
            >
              <RefreshCw size={14} className={`mr-1.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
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
          label="Active Academies"
          value={`${activeOrgs} / ${organizations.length}`}
          hint={`${subjects.length} subjects · ${capabilities.length} capabilities`}
        />
        <MetricCard
          label="Question Bank"
          value={questionCount}
          hint={`${examCount} scheduled & live exams`}
        />
        <MetricCard
          label="Seat Utilization"
          value={`${seatSummary.pct}%`}
          hint={`${seatSummary.used.toLocaleString()} / ${seatSummary.max.toLocaleString()} student seats`}
        />
        <MetricCard
          label="Pending Approvals"
          value={pendingRequests.length}
          hint={`${openLeads} open inbound lead${openLeads === 1 ? '' : 's'}`}
        />
      </div>

      <WorkspaceTabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === 'overview' && (
        <div className="space-y-6">
          <Card className="space-y-4">
            <SectionHeader
              title="Control plane workspaces"
              description="Jump directly into any Super Admin module across academies, assessments, governance, and quotas."
              action={
                <Link
                  to={ACADEMY_ROUTES.ADD_ACADEMY}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  Guided academy onboarding
                  <ArrowUpRight size={13} />
                </Link>
              }
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {controlPlaneLinks.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group flex flex-col justify-between rounded-lg border border-border bg-surface p-3.5 transition-all hover:border-primary/50 hover:bg-card hover:shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-soft text-primary">
                        <Icon size={16} />
                      </div>
                      <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-semibold text-muted">
                        {item.stat}
                      </span>
                    </div>
                    <div className="mt-3">
                      <p className="flex items-center justify-between text-sm font-semibold text-foreground-strong group-hover:text-primary">
                        <span>{item.title}</span>
                        <ArrowUpRight
                          size={13}
                          className="text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                        />
                      </p>
                      <p className="mt-1 text-xs text-muted">{item.description}</p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="space-y-4 lg:col-span-3">
              <SectionHeader
                title="Pending module requests"
                description="Approve or defer client academy requests to unlock additional catalog modules."
                action={
                  <Link
                    to={ACADEMY_ROUTES.MODULE_REQUESTS}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    View all ({moduleRequests.length})
                  </Link>
                }
              />
              {pendingRequests.length === 0 ? (
                <AsyncState
                  state="empty"
                  title="Queue clear"
                  description="All academy module requests have been reviewed."
                  className="py-8"
                />
              ) : (
                <div className="space-y-3">
                  {pendingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-lg border border-border bg-surface p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-foreground-strong">
                              {req.moduleName}
                            </p>
                            <StatusPill tone="warning">Pending</StatusPill>
                          </div>
                          <p className="mt-0.5 text-xs text-muted">
                            {req.orgName} · requested by {req.requestedBy} · {req.createdAt}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleQuickModuleRequestDecision(req, 'approved')}
                          >
                            <CheckCircle2 size={13} className="mr-1" />
                            Approve
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleQuickModuleRequestDecision(req, 'rejected')}
                          >
                            <XCircle size={13} className="mr-1" />
                            Decline
                          </Button>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-foreground">{req.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-4 lg:col-span-2">
              <SectionHeader
                title="Academy quota health"
                description="Student seat utilization across active organizations."
                action={
                  <Link
                    to={ACADEMY_ROUTES.QUOTAS}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Configure
                  </Link>
                }
              />
              <div className="space-y-3.5">
                {quotas.map((quota) => {
                  const pct =
                    quota.maxStudents > 0
                      ? Math.min(100, Math.round((quota.usedStudents / quota.maxStudents) * 100))
                      : 0
                  const examPct =
                    quota.monthlyExams > 0
                      ? Math.min(100, Math.round((quota.usedExams / quota.monthlyExams) * 100))
                      : 0
                  return (
                    <div
                      key={quota.orgId}
                      className="rounded-md border border-border bg-surface p-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-foreground-strong">
                          {quota.orgName}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-muted">
                          {quota.usedStudents}/{quota.maxStudents} seats
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct >= 80 ? 'bg-amber-500' : 'bg-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                        <span>
                          Exams: {quota.usedExams}/{quota.monthlyExams} ({examPct}%)
                        </span>
                        <span>
                          Storage: {quota.usedStorageGb}/{quota.storageGb} GB
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          </div>

          <Card className="space-y-4">
            <SectionHeader
              title="Recent platform activity"
              description="Audit trail of ceiling updates, academy provisioning, question bank authoring, and role changes."
              action={
                <Link
                  to={ACADEMY_ROUTES.ACTIVITY}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open full activity log
                </Link>
              }
            />
            {activityLog.length === 0 ? (
              <AsyncState
                state="empty"
                title="No recent events"
                description="Administrative actions will be recorded here."
                className="py-8"
              />
            ) : (
              <div className="divide-y divide-border rounded-md border border-border bg-surface">
                {activityLog.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <Activity size={14} className="shrink-0 text-primary" />
                      <div>
                        <span className="font-semibold text-foreground-strong">
                          {entry.actor}
                        </span>{' '}
                        <span className="text-foreground">{entry.action}</span>{' '}
                        <span className="text-muted">· {entry.target}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill tone="neutral">{entry.category}</StatusPill>
                      <span className="text-[11px] text-muted">{entry.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'organizations' && (
        <Card className="space-y-4">
          <SectionHeader
            title="Client organizations"
            description="Toggle active status, inspect access, or configure module ceilings."
            action={
              canManagePlatform ? (
                <Link
                  to={ROUTES.PLATFORM}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <SlidersHorizontal size={13} />
                  Open ceiling editor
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
                  <TableHead className="text-right">Actions</TableHead>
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
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {canManageOrgAccess && (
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
                        )}
                        {canManagePlatform && (
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={busyOrgId === org.id}
                            onClick={() => void handleToggleOrg(org)}
                          >
                            {org.is_active ? 'Deactivate' : 'Activate'}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      )}

      {tab === 'leads' && canViewLeads && (
        <Card className="space-y-4">
          <SectionHeader
            title="Inbound leads"
            description="Update status inline or open a lead for full review and erasure."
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

      {tab === 'catalog' && canViewCatalog && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <MetricCard label="Subject modules" value={subjects.length} hint="Student & Staff variants" />
            <MetricCard label="Capability modules" value={capabilities.length} hint="Cumulative slider levels" />
          </div>
          <Card className="space-y-3">
            <SectionHeader
              title="Module catalog"
              description="Inspect rights per level or edit platform modules in the catalog workspace."
              action={
                <Link
                  to={ROUTES.CATALOG}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <Layers size={13} />
                  Open full catalog
                </Link>
              }
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((mod) => (
                <div key={mod.code} className="rounded-md border border-border bg-surface p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-foreground-strong">{mod.display_name}</p>
                    <span className="rounded-full border border-border px-2 py-0.5 text-[10px] capitalize text-muted">
                      {mod.kind}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-muted">{mod.code}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      <Dialog
        open={createOpen}
        onClose={closeCreateModal}
        title="Create client organization"
      >
        <form onSubmit={(e) => void handleCreateOrg(e)} className="space-y-4">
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
    </div>
  )
}