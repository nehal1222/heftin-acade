import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, RefreshCw, Search } from 'lucide-react'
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
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { RIGHTS } from '@/lib/rights'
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

type SuperAdminTab = 'organizations' | 'leads' | 'catalog'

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

  const [tab, setTab] = useState<SuperAdminTab>('organizations')
  const [data, setData] = useState<SuperAdminOverviewData | null>(null)
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [orgSearch, setOrgSearch] = useState('')
  const [busyOrgId, setBusyOrgId] = useState<string | null>(null)
  const [busyLeadId, setBusyLeadId] = useState<string | null>(null)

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

  const load = useCallback(async () => {
    setState('loading')
    setError(null)
    try {
      const overview = await dashboardService.loadSuperAdminOverview(rights)
      setData(overview)
      setState('ready')
    } catch (err) {
      const apiState = getApiState(err)
      setState(apiState)
      if (apiState !== 'forbidden') {
        setError(getErrorMessage(err, 'Failed to load platform overview.'))
      }
    }
  }, [rights])

  useEffect(() => {
    void load()
  }, [load])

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
      await contactService.updateLead(leadId, { status })
      setData((current) =>
        current
          ? {
              ...current,
              leads: current.leads.map((lead) =>
                lead.id === leadId ? { ...lead, status } : lead,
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
  const subjects = modules.filter((m) => m.kind === 'subject')
  const capabilities = modules.filter((m) => m.kind !== 'subject')

  const tabs: Array<{ id: SuperAdminTab; label: string; count?: number }> = [
    { id: 'organizations', label: 'Organizations', count: organizations.length },
    ...(canViewLeads && !data?.leadsForbidden
      ? [{ id: 'leads' as const, label: 'Inbound Leads', count: data?.leadsTotal ?? leads.length }]
      : []),
    ...(canViewCatalog
      ? [{ id: 'catalog' as const, label: 'Module Catalog', count: modules.length }]
      : []),
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <WorkspaceHeader
        initials="SA"
        title="Platform Administration"
        subtitle="Manage client organizations, module ceilings, tenant access, and inbound enquiries."
        meta={[
          { label: 'Active organizations', value: `${activeOrgs} / ${organizations.length}` },
          { label: 'Catalog modules', value: `${subjects.length} subjects · ${capabilities.length} capabilities` },
          { label: 'Inbound leads', value: canViewLeads ? data?.leadsTotal ?? 0 : '—' },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw size={14} className="mr-1.5" />
              Refresh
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

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <WorkspaceTabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === 'organizations' && (
        <Card className="space-y-4">
          <SectionHeader
            title="Client organizations"
            description="Toggle active status, inspect access, or configure module ceilings."
            action={
              canManagePlatform ? (
                <Link
                  to={ROUTES.PLATFORM}
                  className="text-xs font-semibold text-primary hover:underline"
                >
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
              title="Fixed module catalog (read-only)"
              description="Modules and levels are defined in code; tick whole modules onto each organization ceiling."
              action={
                <Link to={ROUTES.CATALOG} className="text-xs font-semibold text-primary hover:underline">
                  Inspect rights per level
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
        onClose={() => setCreateOpen(false)}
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
          <div className="border-t border-border pt-3 space-y-3">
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
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={createLoading}>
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