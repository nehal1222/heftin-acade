import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Plus, RefreshCw, Search } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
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
  QuickLinkRow,
  SectionHeader,
  StatusPill,
  WorkspaceHeader,
  WorkspaceTabs,
} from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { getCeilingTier, RIGHTS } from '@/lib/rights'
import { batchService } from '@/services/batch.service'
import { dashboardService } from '@/services/dashboard.service'
import { departmentService } from '@/services/department.service'
import { userService } from '@/services/user.service'
import type { OrgAdminOverviewData } from '@/types/dashboard'
import type { UserSummary } from '@/types/user'

type OrgAdminTab = 'overview' | 'members' | 'roles' | 'cohorts'

export function OrgAdminDashboard() {
  const { user, subjects, access, hasRight, hasAllRights } = useAuth()
  const rights = useMemo(() => user?.rights ?? [], [user?.rights])
  const ceilingTier = getCeilingTier(rights, { subjects })

  const canViewUsers = hasRight(RIGHTS.USERS_VIEW)
  const canCreateUser = hasRight(RIGHTS.USERS_CREATE)
  const canDeactivateUser = hasRight(RIGHTS.USERS_DEACTIVATE)
  const canViewRoles = hasRight(RIGHTS.ROLES_VIEW)
  const canViewDepartments = hasRight(RIGHTS.DEPARTMENTS_VIEW)
  const canCreateDepartment = hasRight(RIGHTS.DEPARTMENTS_CREATE)
  const canViewBatches = hasRight(RIGHTS.BATCHES_VIEW)
  const canCreateBatch = hasRight(RIGHTS.BATCHES_CREATE)
  const canViewCustomModules = hasRight(RIGHTS.CUSTOM_MODULES_VIEW)
  const canCreateExtraAdmin =
    access.org_admin &&
    hasAllRights([
      RIGHTS.ROLES_VIEW,
      RIGHTS.ROLES_CREATE,
      RIGHTS.ROLES_EDIT,
      RIGHTS.USERS_CREATE,
      RIGHTS.ROLES_ASSIGN,
    ])

  const [tab, setTab] = useState<OrgAdminTab>('overview')
  const [data, setData] = useState<OrgAdminOverviewData | null>(null)
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [memberSearch, setMemberSearch] = useState('')
  const [busyUserId, setBusyUserId] = useState<string | null>(null)

  // Quick Add User modal
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [userSubmitting, setUserSubmitting] = useState(false)
  const [userError, setUserError] = useState<string | null>(null)
  const [userFieldErrors, setUserFieldErrors] = useState<Record<string, string>>({})
  const [userForm, setUserForm] = useState({
    display_name: '',
    email: '',
    password: '',
    role_id: '',
  })

  // Quick Add Department / Batch modals
  const [deptModalOpen, setDeptModalOpen] = useState(false)
  const [deptName, setDeptName] = useState('')
  const [deptSaving, setDeptSaving] = useState(false)

  const [batchModalOpen, setBatchModalOpen] = useState(false)
  const [batchName, setBatchName] = useState('')
  const [batchDeptId, setBatchDeptId] = useState('')
  const [batchSaving, setBatchSaving] = useState(false)

  const load = useCallback(async () => {
    setState('loading')
    setError(null)
    try {
      const overview = await dashboardService.loadOrgAdminOverview(rights)
      setData(overview)
      setState('ready')
    } catch (err) {
      const apiState = getApiState(err)
      setState(apiState)
      if (apiState !== 'forbidden') {
        setError(getErrorMessage(err, 'Failed to load organization overview.'))
      }
    }
  }, [rights])

  useEffect(() => {
    if (ceilingTier === 'empty') {
      setState('ready')
      return
    }
    void load()
  }, [ceilingTier, load])

  const users = useMemo(() => data?.users ?? [], [data?.users])
  const roles = useMemo(() => data?.roles ?? [], [data?.roles])
  const departments = useMemo(() => data?.departments ?? [], [data?.departments])
  const batches = useMemo(() => data?.batches ?? [], [data?.batches])
  const customModules = useMemo(() => data?.customModules ?? [], [data?.customModules])

  const selectableRoles = useMemo(
    () =>
      roles.filter(
        (r) => r.is_active && (access.org_admin || access.heftin_admin || r.name !== 'org_admin'),
      ),
    [roles, access.org_admin, access.heftin_admin],
  )

  const filteredUsers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase()
    if (!q) return users
    return users.filter(
      (u) =>
        u.display_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.role?.display_name ?? '').toLowerCase().includes(q),
    )
  }, [users, memberSearch])

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUserError(null)
    setUserFieldErrors({})
    setUserSubmitting(true)
    try {
      const created = await userService.createUser({
        display_name: userForm.display_name.trim(),
        email: userForm.email.trim(),
        password: userForm.password,
        mobile: null,
        employee_id: null,
        role_id: userForm.role_id || null,
      })
      const summary: UserSummary = {
        id: created.id,
        email: created.email,
        display_name: created.display_name,
        employee_id: created.employee_id,
        status: created.status,
        role: created.role,
      }
      setData((current) => (current ? { ...current, users: [summary, ...current.users] } : current))
      setUserModalOpen(false)
      setUserForm({ display_name: '', email: '', password: '', role_id: '' })
      setNotice(`User "${created.display_name}" created.`)
    } catch (err) {
      setUserFieldErrors(getFieldErrors(err))
      setUserError(getErrorMessage(err, 'Failed to create user.'))
    } finally {
      setUserSubmitting(false)
    }
  }

  async function handleToggleUser(member: UserSummary) {
    if (!canDeactivateUser) return
    setBusyUserId(member.id)
    setError(null)
    try {
      const isActive = member.status === 'active'
      if (isActive) await userService.deactivateUser(member.id)
      else await userService.activateUser(member.id)

      setData((current) =>
        current
          ? {
              ...current,
              users: current.users.map((u) =>
                u.id === member.id ? { ...u, status: isActive ? 'inactive' : 'active' } : u,
              ),
            }
          : current,
      )
      setNotice(`${member.display_name} ${isActive ? 'deactivated' : 'activated'}.`)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update user status.'))
    } finally {
      setBusyUserId(null)
    }
  }

  async function handleCreateDepartment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!deptName.trim()) return
    setDeptSaving(true)
    setError(null)
    try {
      const created = await departmentService.createDepartment({ name: deptName.trim() })
      setData((current) =>
        current ? { ...current, departments: [created, ...current.departments] } : current,
      )
      setDeptName('')
      setDeptModalOpen(false)
      setNotice(`Department "${created.name}" created.`)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create department.'))
    } finally {
      setDeptSaving(false)
    }
  }

  async function handleCreateBatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!batchName.trim()) return
    setBatchSaving(true)
    setError(null)
    try {
      const created = await batchService.createBatch({
        name: batchName.trim(),
        department_id: batchDeptId || null,
      })
      setData((current) =>
        current ? { ...current, batches: [created, ...current.batches] } : current,
      )
      setBatchName('')
      setBatchDeptId('')
      setBatchModalOpen(false)
      setNotice(`Batch "${created.name}" created.`)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create batch.'))
    } finally {
      setBatchSaving(false)
    }
  }

  if (state === 'loading') return <AsyncState state="loading" />
  if (state === 'forbidden') return <AsyncState state="forbidden" />

  const orgName =
    user?.organization?.display_name || user?.organization?.name || 'Organization'
  const orgInitials = orgName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
  const activeUsers = users.filter((u) => u.status === 'active').length
  const pendingReviewModules = customModules.filter((m) => m.pending_rights > 0)

  const tabs: Array<{ id: OrgAdminTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    ...(canViewUsers ? [{ id: 'members' as const, label: 'Members', count: users.length }] : []),
    ...(canViewRoles || canViewCustomModules
      ? [{ id: 'roles' as const, label: 'Roles & Modules', count: roles.length }]
      : []),
    ...(canViewDepartments || canViewBatches
      ? [{ id: 'cohorts' as const, label: 'Cohorts', count: batches.length }]
      : []),
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <WorkspaceHeader
        initials={orgInitials || 'OA'}
        title={orgName}
        subtitle="Manage members, roles, cohorts, and custom modules within your granted ceiling."
        meta={[
          { label: 'Active members', value: canViewUsers ? `${activeUsers} / ${users.length}` : '—' },
          { label: 'Roles', value: canViewRoles ? roles.length : '—' },
          { label: 'Active batches', value: canViewBatches ? batches.filter((b) => b.is_active).length : '—' },
        ]}
        actions={
          <>
            {ceilingTier !== 'empty' && (
              <Button variant="outline" size="sm" onClick={() => void load()}>
                <RefreshCw size={14} className="mr-1.5" />
                Refresh
              </Button>
            )}
            {canCreateUser && ceilingTier !== 'empty' && (
              <Button
                size="sm"
                onClick={() => {
                  setUserError(null)
                  setUserFieldErrors({})
                  setUserModalOpen(true)
                }}
              >
                <Plus size={14} className="mr-1.5" />
                Add User
              </Button>
            )}
          </>
        }
      />

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {ceilingTier !== 'full' && (
        <CeilingNotice
          rights={rights}
          subjects={subjects}
          screenTitle="Organization workspace"
          showModuleBreakdown={ceilingTier === 'limited'}
        />
      )}

      {ceilingTier !== 'empty' && (
        <>
          {pendingReviewModules.length > 0 && canViewCustomModules && (
            <Alert variant="warning" title="Pending custom module reviews">
              {pendingReviewModules.length} custom module
              {pendingReviewModules.length === 1 ? ' has' : 's have'} newly added parent rights
              awaiting review.{' '}
              <Link to={ROUTES.CUSTOM_MODULES} className="font-semibold underline">
                Review custom modules
              </Link>
            </Alert>
          )}

          <WorkspaceTabs tabs={tabs} active={tab} onChange={setTab} />

          {tab === 'overview' && (
            <div className="space-y-6">
              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {canViewUsers && (
                  <MetricCard label="Users" value={users.length} hint={`${activeUsers} active`} to={ROUTES.USERS} />
                )}
                {canViewRoles && (
                  <MetricCard
                    label="Roles"
                    value={roles.length}
                    hint={`${roles.filter((r) => !r.is_system && r.name !== 'org_admin').length} custom`}
                    to={ROUTES.ROLES}
                  />
                )}
                {canViewBatches && (
                  <MetricCard
                    label="Batches"
                    value={batches.length}
                    hint={`${batches.filter((b) => b.is_active).length} active`}
                    to={ROUTES.BATCHES}
                  />
                )}
                {canViewDepartments && (
                  <MetricCard
                    label="Departments"
                    value={departments.length}
                    hint={`${departments.filter((d) => d.is_active).length} active`}
                    to={ROUTES.DEPARTMENTS}
                  />
                )}
              </section>

              <Card className="space-y-3">
                <SectionHeader title="Quick administration" description="Jump directly to any full management screen." />
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {canViewUsers && (
                    <QuickLinkRow
                      label="Users & role assignments"
                      description="Edit profiles, set temporary passwords, send reset links"
                      to={ROUTES.USERS}
                    />
                  )}
                  {canViewRoles && (
                    <QuickLinkRow
                      label="Roles & level sliders"
                      description="Configure module levels and department/batch scopes"
                      to={ROUTES.ROLES}
                    />
                  )}
                  {canViewCustomModules && (
                    <QuickLinkRow
                      label="Custom modules"
                      description="Create module subsets and review pending additions"
                      to={ROUTES.CUSTOM_MODULES}
                    />
                  )}
                  {canCreateExtraAdmin && (
                    <QuickLinkRow
                      label="Create extra admin"
                      description="Provision Exam, Evaluation, or User Admin roles"
                      to={ROUTES.EXTRA_ADMIN}
                    />
                  )}
                  {canViewDepartments && (
                    <QuickLinkRow
                      label="Departments"
                      description="Create, rename, or deactivate departments"
                      to={ROUTES.DEPARTMENTS}
                    />
                  )}
                  {canViewBatches && (
                    <QuickLinkRow
                      label="Batches"
                      description="Manage active cohorts and department assignments"
                      to={ROUTES.BATCHES}
                    />
                  )}
                </div>
              </Card>
            </div>
          )}

          {tab === 'members' && canViewUsers && (
            <Card className="space-y-4">
              <SectionHeader
                title="Organization members"
                description="Add accounts or toggle status inline; open Users for password resets and profile edits."
                action={
                  <Link to={ROUTES.USERS} className="text-xs font-semibold text-primary hover:underline">
                    Full user editor
                  </Link>
                }
              />
              <div className="relative max-w-sm">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <Input
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search by name, email, or role..."
                  aria-label="Search members"
                  className="h-9 pl-8 text-xs"
                />
              </div>
              {filteredUsers.length === 0 ? (
                <AsyncState state="empty" title="No members" description="No users match your search." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      {canDeactivateUser && <TableHead className="text-right">Action</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell>
                          <p className="font-medium text-foreground-strong">{member.display_name}</p>
                          <p className="text-xs text-muted">{member.email}</p>
                        </TableCell>
                        <TableCell className="text-xs">
                          {member.role ? member.role.display_name || member.role.name : 'Unassigned'}
                        </TableCell>
                        <TableCell>
                          <StatusPill tone={member.status === 'active' ? 'active' : 'neutral'}>
                            {member.status}
                          </StatusPill>
                        </TableCell>
                        {canDeactivateUser && (
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              loading={busyUserId === member.id}
                              onClick={() => void handleToggleUser(member)}
                            >
                              {member.status === 'active' ? 'Deactivate' : 'Activate'}
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          )}

          {tab === 'roles' && (
            <div className="grid gap-6 lg:grid-cols-2">
              {canViewRoles && (
                <Card className="space-y-3">
                  <SectionHeader
                    title="Roles"
                    action={
                      <Link to={ROUTES.ROLES} className="text-xs font-semibold text-primary hover:underline">
                        Edit roles
                      </Link>
                    }
                  />
                  {roles.length === 0 ? (
                    <p className="py-4 text-xs text-muted">No roles defined yet.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {roles.map((role) => (
                        <div key={role.id} className="flex items-center justify-between py-2.5">
                          <div>
                            <p className="text-sm font-medium text-foreground-strong">{role.display_name}</p>
                            <p className="text-xs capitalize text-muted">
                              {role.audience} · {role.modules.length} module{role.modules.length === 1 ? '' : 's'} · {role.user_count} user{role.user_count === 1 ? '' : 's'}
                            </p>
                          </div>
                          <StatusPill tone={role.is_active ? 'active' : 'neutral'}>
                            {role.is_active ? 'Active' : 'Inactive'}
                          </StatusPill>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              {canViewCustomModules && (
                <Card className="space-y-3">
                  <SectionHeader
                    title="Custom modules"
                    action={
                      <Link to={ROUTES.CUSTOM_MODULES} className="text-xs font-semibold text-primary hover:underline">
                        Manage custom modules
                      </Link>
                    }
                  />
                  {customModules.length === 0 ? (
                    <p className="py-4 text-xs text-muted">No custom modules created yet.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {customModules.map((mod) => (
                        <div key={mod.id} className="flex items-center justify-between py-2.5">
                          <div>
                            <p className="text-sm font-medium text-foreground-strong">{mod.display_name}</p>
                            <p className="text-xs text-muted">
                              Parent: {mod.module} · {mod.rights.length} rights
                            </p>
                          </div>
                          <StatusPill tone={mod.pending_rights > 0 ? 'warning' : 'active'}>
                            {mod.pending_rights > 0 ? `${mod.pending_rights} pending` : 'Up to date'}
                          </StatusPill>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </div>
          )}

          {tab === 'cohorts' && (
            <div className="grid gap-6 lg:grid-cols-2">
              {canViewDepartments && (
                <Card className="space-y-3">
                  <SectionHeader
                    title="Departments"
                    action={
                      canCreateDepartment ? (
                        <Button size="sm" variant="outline" onClick={() => setDeptModalOpen(true)}>
                          <Plus size={13} className="mr-1" />
                          Add
                        </Button>
                      ) : null
                    }
                  />
                  {departments.length === 0 ? (
                    <p className="py-4 text-xs text-muted">No departments yet.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {departments.map((dept) => (
                        <div key={dept.id} className="flex items-center justify-between py-2.5">
                          <span className="text-sm font-medium text-foreground-strong">{dept.name}</span>
                          <StatusPill tone={dept.is_active ? 'active' : 'neutral'}>
                            {dept.is_active ? 'Active' : 'Inactive'}
                          </StatusPill>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              {canViewBatches && (
                <Card className="space-y-3">
                  <SectionHeader
                    title="Batches"
                    action={
                      canCreateBatch ? (
                        <Button size="sm" variant="outline" onClick={() => setBatchModalOpen(true)}>
                          <Plus size={13} className="mr-1" />
                          Add
                        </Button>
                      ) : null
                    }
                  />
                  {batches.length === 0 ? (
                    <p className="py-4 text-xs text-muted">No batches yet.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {batches.map((batch) => (
                        <div key={batch.id} className="flex items-center justify-between py-2.5">
                          <span className="text-sm font-medium text-foreground-strong">{batch.name}</span>
                          <StatusPill tone={batch.is_active ? 'active' : 'neutral'}>
                            {batch.is_active ? 'Active' : 'Inactive'}
                          </StatusPill>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </div>
          )}
        </>
      )}

      <Dialog open={userModalOpen} onClose={() => setUserModalOpen(false)} title="Add organization user">
        <form onSubmit={(e) => void handleCreateUser(e)} className="space-y-4">
          {userError && <Alert variant="error">{userError}</Alert>}
          <FormField label="Full name *" htmlFor="oa-u-name" error={userFieldErrors.display_name}>
            <Input
              id="oa-u-name"
              value={userForm.display_name}
              onChange={(e) => setUserForm((p) => ({ ...p, display_name: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="Email *" htmlFor="oa-u-email" error={userFieldErrors.email}>
            <Input
              id="oa-u-email"
              type="email"
              value={userForm.email}
              onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="Temporary password *" htmlFor="oa-u-pass" error={userFieldErrors.password}>
            <Input
              id="oa-u-pass"
              type="password"
              value={userForm.password}
              onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="Single assigned role" htmlFor="oa-u-role" error={userFieldErrors.role_id}>
            <Select
              id="oa-u-role"
              value={userForm.role_id}
              onChange={(e) => setUserForm((p) => ({ ...p, role_id: e.target.value }))}
            >
              <option value="">No role assigned</option>
              {selectableRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.display_name} ({r.audience})
                </option>
              ))}
            </Select>
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setUserModalOpen(false)} disabled={userSubmitting}>
              Cancel
            </Button>
            <Button type="submit" loading={userSubmitting}>
              Create user
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={deptModalOpen} onClose={() => setDeptModalOpen(false)} title="Create department">
        <form onSubmit={(e) => void handleCreateDepartment(e)} className="space-y-4">
          <FormField label="Department name *" htmlFor="oa-dept-name">
            <Input
              id="oa-dept-name"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="e.g. General Studies"
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeptModalOpen(false)} disabled={deptSaving}>
              Cancel
            </Button>
            <Button type="submit" loading={deptSaving}>
              Create
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={batchModalOpen} onClose={() => setBatchModalOpen(false)} title="Create batch">
        <form onSubmit={(e) => void handleCreateBatch(e)} className="space-y-4">
          <FormField label="Batch name *" htmlFor="oa-batch-name">
            <Input
              id="oa-batch-name"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="e.g. UPSC Prelims 2026 — Morning"
              required
            />
          </FormField>
          {departments.length > 0 && (
            <FormField label="Department (optional)" htmlFor="oa-batch-dept">
              <Select
                id="oa-batch-dept"
                value={batchDeptId}
                onChange={(e) => setBatchDeptId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {departments
                  .filter((d) => d.is_active)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </Select>
            </FormField>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBatchModalOpen(false)} disabled={batchSaving}>
              Cancel
            </Button>
            <Button type="submit" loading={batchSaving}>
              Create
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}