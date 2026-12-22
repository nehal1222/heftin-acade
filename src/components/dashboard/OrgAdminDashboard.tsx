import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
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
import {
  MetricCard,
  QuickLinkRow,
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
import { getCeilingTier, RIGHTS } from '@/lib/rights'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { batchService, type Batch } from '@/services/batch.service'
import { dashboardService } from '@/services/dashboard.service'
import { departmentService, type Department } from '@/services/department.service'
import { moduleRequestService } from '@/services/module-request.service'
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
  const canEditUser = hasRight(RIGHTS.USERS_EDIT)
  const canDeactivateUser = hasRight(RIGHTS.USERS_DEACTIVATE)
  const canDeleteUser = hasRight(RIGHTS.USERS_DELETE) || access.org_admin
  const canViewRoles = hasRight(RIGHTS.ROLES_VIEW)
  const canViewDepartments = hasRight(RIGHTS.DEPARTMENTS_VIEW)
  const canCreateDepartment = hasRight(RIGHTS.DEPARTMENTS_CREATE)
  const canEditDepartment = hasRight(RIGHTS.DEPARTMENTS_EDIT)
  const canDeleteDepartment = hasRight(RIGHTS.DEPARTMENTS_DELETE) || access.org_admin
  const canViewBatches = hasRight(RIGHTS.BATCHES_VIEW)
  const canCreateBatch = hasRight(RIGHTS.BATCHES_CREATE)
  const canEditBatch = hasRight(RIGHTS.BATCHES_EDIT)
  const canDeleteBatch = hasRight(RIGHTS.BATCHES_DELETE) || access.org_admin
  const canViewCustomModules = hasRight(RIGHTS.CUSTOM_MODULES_VIEW)
  const canAccessQuestionBank =
    hasRight(RIGHTS.TESTS_PUBLISH) ||
    hasRight(RIGHTS.MATERIAL_EDIT) ||
    hasRight(RIGHTS.TESTS_SCHEDULE) ||
    hasRight(RIGHTS.TESTS_VIEW) ||
    hasRight(RIGHTS.MATERIAL_VIEW)
  const canRequestModules = hasRight(RIGHTS.MODULE_REQUESTS_CREATE) || access.org_admin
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
  const [openModuleRequests, setOpenModuleRequests] = useState<number>(0)
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [memberSearch, setMemberSearch] = useState('')
  const [busyUserId, setBusyUserId] = useState<string | null>(null)

  // Add / Edit User modal
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null)
  const [userSubmitting, setUserSubmitting] = useState(false)
  const [userError, setUserError] = useState<string | null>(null)
  const [userFieldErrors, setUserFieldErrors] = useState<Record<string, string>>({})
  const [userForm, setUserForm] = useState({
    display_name: '',
    email: '',
    password: '',
    role_id: '',
  })

  // Add / Edit Department modal
  const [deptModalOpen, setDeptModalOpen] = useState(false)
  const [editingDept, setEditingDept] = useState<Department | null>(null)
  const [deptName, setDeptName] = useState('')
  const [deptSaving, setDeptSaving] = useState(false)

  // Add / Edit Batch modal
  const [batchModalOpen, setBatchModalOpen] = useState(false)
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null)
  const [batchName, setBatchName] = useState('')
  const [batchDeptId, setBatchDeptId] = useState('')
  const [batchSaving, setBatchSaving] = useState(false)

  // Confirm delete target
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'user'; id: string; label: string }
    | { kind: 'department'; id: string; label: string }
    | { kind: 'batch'; id: string; label: string }
    | null
  >(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const load = useCallback(async () => {
    setState('loading')
    setError(null)
    try {
      const [overview, requestsPage] = await Promise.all([
        dashboardService.loadOrgAdminOverview(rights),
        canRequestModules
          ? moduleRequestService
              .listPage({
                orgId: user?.organization?.id,
                status: 'open',
                limit: 1,
              })
              .catch(() => null)
          : Promise.resolve(null),
      ])
      setData(overview)
      if (requestsPage) {
        setOpenModuleRequests(requestsPage.total)
      }
      setState('ready')
    } catch (err) {
      const apiState = getApiState(err)
      setState(apiState)
      if (apiState !== 'forbidden') {
        setError(getErrorMessage(err, 'Failed to load organization overview.'))
      }
    }
  }, [rights, canRequestModules, user?.organization?.id])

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

  function openCreateUserModal() {
    setEditingUser(null)
    setUserForm({ display_name: '', email: '', password: '', role_id: '' })
    setUserError(null)
    setUserFieldErrors({})
    setUserModalOpen(true)
  }

  function openEditUserModal(member: UserSummary) {
    setEditingUser(member)
    setUserForm({
      display_name: member.display_name,
      email: member.email,
      password: '',
      role_id: member.role?.id ?? '',
    })
    setUserError(null)
    setUserFieldErrors({})
    setUserModalOpen(true)
  }

  async function handleSaveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUserError(null)
    setUserFieldErrors({})
    setUserSubmitting(true)
    try {
      if (editingUser) {
        const updated = await userService.updateUser(editingUser.id, {
          display_name: userForm.display_name.trim(),
          email: userForm.email.trim(),
          mobile: null,
          employee_id: editingUser.employee_id ?? null,
        })
        if (userForm.role_id !== (editingUser.role?.id ?? '')) {
          if (userForm.role_id) {
            await userService.assignRole(editingUser.id, userForm.role_id)
          } else {
            await userService.revokeRole(editingUser.id)
          }
        }
        const matchedRole = roles.find((r) => r.id === userForm.role_id)
        const summary: UserSummary = {
          id: updated.id,
          email: updated.email,
          display_name: updated.display_name,
          employee_id: updated.employee_id,
          status: updated.status,
          role: matchedRole
            ? { id: matchedRole.id, name: matchedRole.name, display_name: matchedRole.display_name }
            : null,
        }
        setData((current) =>
          current
            ? { ...current, users: current.users.map((u) => (u.id === summary.id ? summary : u)) }
            : current,
        )
        academyWorkspaceService.logActivity({
          actor: user?.full_name || 'Organization Admin',
          actorId: user?.id,
          actorEmail: user?.email,
          orgId: user?.organization?.id,
          role: 'Organization Admin',
          action: 'Updated user profile',
          target: summary.display_name,
          category: 'access',
        })
        setNotice(`User "${summary.display_name}" updated.`)
      } else {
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
        academyWorkspaceService.logActivity({
          actor: user?.full_name || 'Organization Admin',
          actorId: user?.id,
          actorEmail: user?.email,
          orgId: user?.organization?.id,
          role: 'Organization Admin',
          action: 'Created user account',
          target: created.display_name,
          category: 'access',
        })
        setNotice(`User "${created.display_name}" created.`)
      }
      setUserModalOpen(false)
      setEditingUser(null)
      setUserForm({ display_name: '', email: '', password: '', role_id: '' })
    } catch (err) {
      setUserFieldErrors(getFieldErrors(err))
      setUserError(getErrorMessage(err, editingUser ? 'Failed to update user.' : 'Failed to create user.'))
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

  function openCreateDepartmentModal() {
    setEditingDept(null)
    setDeptName('')
    setDeptModalOpen(true)
  }

  function openEditDepartmentModal(dept: Department) {
    setEditingDept(dept)
    setDeptName(dept.name)
    setDeptModalOpen(true)
  }

  async function handleSaveDepartment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!deptName.trim()) return
    setDeptSaving(true)
    setError(null)
    try {
      if (editingDept) {
        const updated = await departmentService.updateDepartment(editingDept.id, {
          name: deptName.trim(),
        })
        setData((current) =>
          current
            ? {
                ...current,
                departments: current.departments.map((d) => (d.id === updated.id ? updated : d)),
              }
            : current,
        )
        setNotice(`Department "${updated.name}" updated.`)
      } else {
        const created = await departmentService.createDepartment({ name: deptName.trim() })
        setData((current) =>
          current ? { ...current, departments: [created, ...current.departments] } : current,
        )
        setNotice(`Department "${created.name}" created.`)
      }
      setDeptName('')
      setEditingDept(null)
      setDeptModalOpen(false)
    } catch (err) {
      setError(
        getErrorMessage(err, editingDept ? 'Failed to update department.' : 'Failed to create department.'),
      )
    } finally {
      setDeptSaving(false)
    }
  }

  function openCreateBatchModal() {
    setEditingBatch(null)
    setBatchName('')
    setBatchDeptId('')
    setBatchModalOpen(true)
  }

  function openEditBatchModal(batch: Batch) {
    setEditingBatch(batch)
    setBatchName(batch.name)
    setBatchDeptId(batch.department_id ?? '')
    setBatchModalOpen(true)
  }

  async function handleSaveBatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!batchName.trim()) return
    setBatchSaving(true)
    setError(null)
    try {
      if (editingBatch) {
        const updated = await batchService.updateBatch(editingBatch.id, {
          name: batchName.trim(),
          department_id: batchDeptId || null,
        })
        setData((current) =>
          current
            ? {
                ...current,
                batches: current.batches.map((b) => (b.id === updated.id ? updated : b)),
              }
            : current,
        )
        setNotice(`Batch "${updated.name}" updated.`)
      } else {
        const created = await batchService.createBatch({
          name: batchName.trim(),
          department_id: batchDeptId || null,
        })
        setData((current) =>
          current ? { ...current, batches: [created, ...current.batches] } : current,
        )
        setNotice(`Batch "${created.name}" created.`)
      }
      setBatchName('')
      setBatchDeptId('')
      setEditingBatch(null)
      setBatchModalOpen(false)
    } catch (err) {
      setError(getErrorMessage(err, editingBatch ? 'Failed to update batch.' : 'Failed to create batch.'))
    } finally {
      setBatchSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setDeleteLoading(true)
    setError(null)
    try {
      if (deleteTarget.kind === 'user') {
        await userService.deleteUser(deleteTarget.id)
        setData((current) =>
          current ? { ...current, users: current.users.filter((u) => u.id !== deleteTarget.id) } : current,
        )
      } else if (deleteTarget.kind === 'department') {
        await departmentService.deleteDepartment(deleteTarget.id)
        setData((current) =>
          current
            ? {
                ...current,
                departments: current.departments.filter((d) => d.id !== deleteTarget.id),
              }
            : current,
        )
      } else {
        await batchService.deleteBatch(deleteTarget.id)
        setData((current) =>
          current
            ? { ...current, batches: current.batches.filter((b) => b.id !== deleteTarget.id) }
            : current,
        )
      }
      setNotice(`Deleted "${deleteTarget.label}".`)
      setDeleteTarget(null)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete record.'))
    } finally {
      setDeleteLoading(false)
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
        subtitle="Manage members, roles, cohorts, and custom modules available to your organization."
        meta={[
          { label: 'Active members', value: canViewUsers ? `${activeUsers} / ${users.length}` : '—' },
          { label: 'Roles', value: canViewRoles ? roles.length : '—' },
          { label: 'Active batches', value: canViewBatches ? batches.filter((b) => b.is_active).length : '—' },
        ]}
        actions={
          canCreateUser && ceilingTier !== 'empty' ? (
            <Button size="sm" onClick={openCreateUserModal}>
              <Plus size={14} className="mr-1.5" />
              Add User
            </Button>
          ) : undefined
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
                      label="Roles & access levels"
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
                      label="Provision staff role"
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
                  {canAccessQuestionBank && (
                    <QuickLinkRow
                      label="Question Bank"
                      description="Create, edit, tag PYQs, and manage answer keys for your organization"
                      to={ACADEMY_ROUTES.QUESTION_BANK}
                    />
                  )}
                  {canRequestModules && (
                    <QuickLinkRow
                      label={`Module requests${openModuleRequests > 0 ? ` (${openModuleRequests} open)` : ''}`}
                      description="Request additional subjects or capability modules from Platform Admin"
                      to={ACADEMY_ROUTES.MODULE_REQUESTS}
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
                      {(canEditUser || canDeactivateUser || canDeleteUser) && (
                        <TableHead className="text-right">Actions</TableHead>
                      )}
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
                        {(canEditUser || canDeactivateUser || canDeleteUser) && (
                          <TableCell className="text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {canEditUser && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openEditUserModal(member)}
                                >
                                  <Pencil size={12} className="mr-1" />
                                  Edit
                                </Button>
                              )}
                              {canDeactivateUser && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  loading={busyUserId === member.id}
                                  onClick={() => void handleToggleUser(member)}
                                >
                                  {member.status === 'active' ? 'Deactivate' : 'Activate'}
                                </Button>
                              )}
                              {canDeleteUser && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-danger hover:bg-danger/10"
                                  aria-label={`Delete ${member.display_name}`}
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: 'user',
                                      id: member.id,
                                      label: member.display_name,
                                    })
                                  }
                                >
                                  <Trash2 size={13} />
                                </Button>
                              )}
                            </div>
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
                        <Button size="sm" variant="outline" onClick={openCreateDepartmentModal}>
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
                        <div key={dept.id} className="flex items-center justify-between gap-2 py-2.5">
                          <span className="text-sm font-medium text-foreground-strong">{dept.name}</span>
                          <div className="flex items-center gap-1.5">
                            <StatusPill tone={dept.is_active ? 'active' : 'neutral'}>
                              {dept.is_active ? 'Active' : 'Inactive'}
                            </StatusPill>
                            {canEditDepartment && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openEditDepartmentModal(dept)}
                              >
                                <Pencil size={12} className="mr-1" />
                                Edit
                              </Button>
                            )}
                            {canDeleteDepartment && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-danger hover:bg-danger/10"
                                aria-label={`Delete ${dept.name}`}
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: 'department',
                                    id: dept.id,
                                    label: dept.name,
                                  })
                                }
                              >
                                <Trash2 size={13} />
                              </Button>
                            )}
                          </div>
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
                        <Button size="sm" variant="outline" onClick={openCreateBatchModal}>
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
                        <div key={batch.id} className="flex items-center justify-between gap-2 py-2.5">
                          <span className="text-sm font-medium text-foreground-strong">{batch.name}</span>
                          <div className="flex items-center gap-1.5">
                            <StatusPill tone={batch.is_active ? 'active' : 'neutral'}>
                              {batch.is_active ? 'Active' : 'Inactive'}
                            </StatusPill>
                            {canEditBatch && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openEditBatchModal(batch)}
                              >
                                <Pencil size={12} className="mr-1" />
                                Edit
                              </Button>
                            )}
                            {canDeleteBatch && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-danger hover:bg-danger/10"
                                aria-label={`Delete ${batch.name}`}
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: 'batch',
                                    id: batch.id,
                                    label: batch.name,
                                  })
                                }
                              >
                                <Trash2 size={13} />
                              </Button>
                            )}
                          </div>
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

      <Dialog
        open={userModalOpen}
        onClose={() => {
          setUserModalOpen(false)
          setEditingUser(null)
        }}
        title={editingUser ? 'Edit organization user' : 'Add organization user'}
      >
        <form onSubmit={(e) => void handleSaveUser(e)} className="space-y-4">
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
          {!editingUser && (
            <FormField label="Temporary password *" htmlFor="oa-u-pass" error={userFieldErrors.password}>
              <Input
                id="oa-u-pass"
                type="password"
                value={userForm.password}
                onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
                required
              />
            </FormField>
          )}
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
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setUserModalOpen(false)
                setEditingUser(null)
              }}
              disabled={userSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={userSubmitting}>
              {editingUser ? 'Save changes' : 'Create user'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={deptModalOpen}
        onClose={() => {
          setDeptModalOpen(false)
          setEditingDept(null)
        }}
        title={editingDept ? 'Edit department' : 'Create department'}
      >
        <form onSubmit={(e) => void handleSaveDepartment(e)} className="space-y-4">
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
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeptModalOpen(false)
                setEditingDept(null)
              }}
              disabled={deptSaving}
            >
              Cancel
            </Button>
            <Button type="submit" loading={deptSaving}>
              {editingDept ? 'Save changes' : 'Create'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={batchModalOpen}
        onClose={() => {
          setBatchModalOpen(false)
          setEditingBatch(null)
        }}
        title={editingBatch ? 'Edit batch' : 'Create batch'}
      >
        <form onSubmit={(e) => void handleSaveBatch(e)} className="space-y-4">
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
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setBatchModalOpen(false)
                setEditingBatch(null)
              }}
              disabled={batchSaving}
            >
              Cancel
            </Button>
            <Button type="submit" loading={batchSaving}>
              {editingBatch ? 'Save changes' : 'Create'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        loading={deleteLoading}
        title={`Delete ${deleteTarget?.kind ?? 'record'}?`}
        message={
          deleteTarget
            ? `Permanently delete "${deleteTarget.label}"? This action cannot be undone.`
            : ''
        }
        confirmText="Delete"
        confirmVariant="danger"
      />
    </div>
  )
}