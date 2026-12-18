import { useState, useEffect, useCallback, useMemo } from 'react'
import { Plus, Search, UserCheck, UserX, KeyRound, Mail, Pencil, ShieldCheck, History, Trash2 } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Select } from '@/components/ui/Select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { userService } from '@/services/user.service'
import { roleService } from '@/services/role.service'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import {
  isValidIndianMobile,
  MOBILE_FORMAT_ERROR,
  MOBILE_FORMAT_HINT,
  normalizeIndianMobile,
} from '@/lib/mobile'
import { getApiErrorCode, getApiState, type ApiStateKind } from '@/lib/api-state'
import { AsyncState } from '@/components/ui/AsyncState'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
import { useAuth } from '@/contexts/useAuth'
import { getCeilingTier } from '@/lib/rights'
import { RIGHTS } from '@/lib/rights'
import { getRoleAssignmentErrorMessage } from '@/lib/user-role'
import type { UserCreate, UserSummary, UserUpdateIn } from '@/types/user'
import type { Role } from '@/types/roles'

type UsersPageProps = {
  orgId?: string
  embedded?: boolean
}

export function UsersPage({ orgId, embedded = false }: UsersPageProps) {
  const content = <UsersPageContent orgId={orgId} embedded={embedded} />
  return embedded ? content : <AppLayout>{content}</AppLayout>
}

function UsersPageContent({ orgId, embedded = false }: UsersPageProps) {
  const { subjects, user, access, hasRight } = useAuth()
  const platformMode = Boolean(orgId)
  const canAssignOrgAdmin = access.org_admin || access.heftin_admin
  const canCreate = hasRight(platformMode ? RIGHTS.PLATFORM_USERS_EDIT : RIGHTS.USERS_CREATE)
  const canEdit = hasRight(platformMode ? RIGHTS.PLATFORM_USERS_EDIT : RIGHTS.USERS_EDIT)
  const canAssignRole = hasRight(platformMode ? RIGHTS.PLATFORM_ROLES_ASSIGN : RIGHTS.ROLES_ASSIGN)
  const canDeactivate = hasRight(platformMode ? RIGHTS.PLATFORM_USERS_EDIT : RIGHTS.USERS_DEACTIVATE)
  const canDelete =
    hasRight(platformMode ? RIGHTS.PLATFORM_USERS_EDIT : RIGHTS.USERS_DELETE) ||
    access.org_admin ||
    access.heftin_admin
  const canResetPassword = hasRight(platformMode ? RIGHTS.PLATFORM_USERS_EDIT : RIGHTS.USERS_RESET_PASSWORD)
  const effectiveRights = user?.rights ?? []
  const currentUserEmail = (user?.email ?? '').toLowerCase()
  const ceilingTier = platformMode ? 'full' : getCeilingTier(effectiveRights, { subjects })
  const [users, setUsers] = useState<UserSummary[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [apiState, setApiState] = useState<ApiStateKind>('loading')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [createForm, setCreateForm] = useState({
    display_name: '',
    email: '',
    password: '',
    mobile: '',
    employee_id: '',
    role_id: '',
  })
  const [createLoading, setCreateLoading] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({})
  const [resettingUserId, setResettingUserId] = useState<string | null>(null)

  const [confirmUser, setConfirmUser] = useState<{ user: UserSummary; action: 'activate' | 'deactivate' } | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)
  const [editUser, setEditUser] = useState<UserSummary | null>(null)
  const [editForm, setEditForm] = useState<UserUpdateIn>({ display_name: '', email: '', mobile: null, employee_id: null })
  const [editLoading, setEditLoading] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({})
  const [roleUser, setRoleUser] = useState<UserSummary | null>(null)
  const [selectedRoleId, setSelectedRoleId] = useState('')
  const [roleLoading, setRoleLoading] = useState(false)
  const [roleError, setRoleError] = useState<string | null>(null)
  const [confirmRoleRemoval, setConfirmRoleRemoval] = useState(false)
  const [passwordUser, setPasswordUser] = useState<UserSummary | null>(null)
  const [passwordForm, setPasswordForm] = useState({ password: '', confirm: '' })
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<Record<string, string>>({})
  const [activityUser, setActivityUser] = useState<UserSummary | null>(null)
  const [deletingUser, setDeletingUser] = useState<UserSummary | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setPageError(null)
    try {
      const [loadedUsers, loadedRoles] = await Promise.all([
        userService.listUsers(undefined, orgId),
        roleService.getRoles(orgId),
      ])
      setUsers(loadedUsers)
      setRoles(loadedRoles)
      setApiState('empty')
    } catch (err) {
      const state = getApiState(err)
      setApiState(state)
      if (state !== 'forbidden') setPageError(getErrorMessage(err, 'Failed to load organization users.'))
    } finally {
      setIsLoading(false)
    }
  }, [orgId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return users.filter((user) => {
      const matchesStatus =
        statusFilter === 'all' || user.status.toLowerCase() === statusFilter
      const matchesQuery =
        !q ||
        user.display_name.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        (user.employee_id && user.employee_id.toLowerCase().includes(q))
      return matchesStatus && matchesQuery
    })
  }, [users, searchQuery, statusFilter])

  const selectableRoles = useMemo(
    () => roles.filter((role) => canAssignOrgAdmin || role.name !== 'org_admin'),
    [roles, canAssignOrgAdmin],
  )

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault()
    if (!createForm.display_name.trim() || !createForm.email.trim() || !createForm.password.trim()) {
      setCreateError('Full name, email, and password are required.')
      return
    }

    setCreateLoading(true)
    setCreateError(null)
    setCreateFieldErrors({})

    try {
      const payload: UserCreate = {
        display_name: createForm.display_name.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        mobile: normalizeIndianMobile(createForm.mobile),
        employee_id: createForm.employee_id.trim() || null,
        role_id: createForm.role_id || null,
      }
      const created = await userService.createUser(payload, orgId)
      setUsers((prev) => [
        {
          id: created.id,
          email: created.email,
          display_name: created.display_name,
          employee_id: created.employee_id,
          status: created.status,
          role: created.role,
        },
        ...prev,
      ])
      setIsCreateModalOpen(false)
      setCreateForm({
        display_name: '',
        email: '',
        password: '',
        mobile: '',
        employee_id: '',
        role_id: '',
      })
      setActionSuccess(`User ${created.display_name} created successfully.`)
    } catch (err) {
      setCreateFieldErrors(getFieldErrors(err))
      setCreateError(getErrorMessage(err, 'Failed to create user.'))
    } finally {
      setCreateLoading(false)
    }
  }

  async function handleToggleStatus() {
    if (!confirmUser) return
    const { user, action } = confirmUser

    try {
      if (action === 'activate') {
        await userService.activateUser(user.id, orgId)
        setUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, status: 'active' } : u)),
        )
        setActionSuccess(`User ${user.display_name} activated successfully.`)
      } else {
        await userService.deactivateUser(user.id, orgId)
        setUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, status: 'inactive' } : u)),
        )
        setActionSuccess(`User ${user.display_name} deactivated.`)
      }
      setConfirmUser(null)
    } catch (err) {
      setConfirmUser(null)
      setPageError(getErrorMessage(err, `Failed to ${action} user.`))
    }
  }

  async function openEditDialog(selectedUser: UserSummary) {
    setEditUser(selectedUser)
    setEditForm({ display_name: '', email: '', mobile: null, employee_id: null })
    setEditLoading(true)
    setEditError(null)
    setEditFieldErrors({})
    try {
      const detail = await userService.getUser(selectedUser.id, orgId)
      setEditForm({
        display_name: detail.display_name,
        email: detail.email,
        mobile: detail.mobile,
        employee_id: detail.employee_id,
      })
    } catch (err) {
      setEditError(getErrorMessage(err, 'Failed to load user details.'))
    } finally {
      setEditLoading(false)
    }
  }

  async function handleEditUser(event: React.FormEvent) {
    event.preventDefault()
    if (!editUser) return

    setEditLoading(true)
    setEditError(null)
    setEditFieldErrors({})
    try {
      const updated = await userService.updateUser(editUser.id, {
        display_name: editForm.display_name.trim(),
        email: editForm.email.trim(),
        mobile: normalizeIndianMobile(editForm.mobile),
        employee_id: editForm.employee_id?.trim() || null,
      }, orgId)
      setUsers((current) => current.map((item) => item.id === updated.id ? {
        ...item,
        display_name: updated.display_name,
        email: updated.email,
        employee_id: updated.employee_id,
      } : item))
      setEditUser(null)
      setActionSuccess(`User ${updated.display_name} updated successfully.`)
    } catch (err) {
      setEditFieldErrors(getFieldErrors(err))
      setEditError(getErrorMessage(err, 'Failed to update user.'))
    } finally {
      setEditLoading(false)
    }
  }

  async function openRoleDialog(selectedUser: UserSummary) {
    setRoleUser(selectedUser)
    setSelectedRoleId('')
    setRoleLoading(true)
    setRoleError(null)
    setConfirmRoleRemoval(false)
    try {
      const role = await userService.getUserRole(selectedUser.id, orgId)
      setSelectedRoleId(role?.id ?? '')
    } catch (err) {
      setRoleError(getRoleAssignmentErrorMessage(
        getApiErrorCode(err),
        getErrorMessage(err, ''),
      ))
    } finally {
      setRoleLoading(false)
    }
  }

  async function handleChangeRole(event: React.FormEvent) {
    event.preventDefault()
    if (!roleUser || !selectedRoleId) return

    setRoleLoading(true)
    setRoleError(null)
    try {
      await userService.assignRole(roleUser.id, selectedRoleId, orgId)
      await loadData()
      setRoleUser(null)
      setActionSuccess(`Role updated for ${roleUser.display_name}.`)
    } catch (err) {
      setRoleError(getRoleAssignmentErrorMessage(
        getApiErrorCode(err),
        getErrorMessage(err, ''),
      ))
    } finally {
      setRoleLoading(false)
    }
  }

  async function handleRemoveRole() {
    if (!roleUser) return

    setRoleLoading(true)
    setRoleError(null)
    try {
      await userService.revokeRole(roleUser.id, orgId)
      await loadData()
      setRoleUser(null)
      setActionSuccess(`Role removed from ${roleUser.display_name}.`)
    } catch (err) {
      setConfirmRoleRemoval(false)
      setRoleError(getRoleAssignmentErrorMessage(
        getApiErrorCode(err),
        getErrorMessage(err, ''),
      ))
    } finally {
      setRoleLoading(false)
    }
  }

  function openPasswordDialog(selectedUser: UserSummary) {
    setPasswordUser(selectedUser)
    setPasswordForm({ password: '', confirm: '' })
    setPasswordError(null)
    setPasswordFieldErrors({})
  }

  async function handleSetPassword(event: React.FormEvent) {
    event.preventDefault()
    if (!passwordUser) return

    if (passwordForm.password !== passwordForm.confirm) {
      setPasswordFieldErrors({ confirm: 'Passwords do not match.' })
      return
    }

    setPasswordLoading(true)
    setPasswordError(null)
    setPasswordFieldErrors({})
    try {
      await userService.setPassword(passwordUser.id, passwordForm.password, orgId)
      setPasswordUser(null)
      setActionSuccess("Password set. The user's sessions have ended and they must change it within 48 hours.")
    } catch (err) {
      setPasswordFieldErrors(getFieldErrors(err))
      setPasswordError(getErrorMessage(err, 'Failed to set the temporary password.'))
    } finally {
      setPasswordLoading(false)
    }
  }

  async function handleSendResetLink(selectedUser: UserSummary) {
    setResettingUserId(selectedUser.id)
    setPageError(null)
    setActionSuccess(null)
    try {
      await userService.sendResetLink(selectedUser.id, orgId)
      setActionSuccess(`Password reset link sent to ${selectedUser.email}.`)
    } catch (err) {
      setPageError(getErrorMessage(err, 'Failed to send password reset link.'))
    } finally {
      setResettingUserId(null)
    }
  }

  async function handleConfirmDeleteUser() {
    if (!deletingUser || !canDelete) return
    setDeleteLoading(true)
    setPageError(null)
    try {
      await userService.deleteUser(deletingUser.id, orgId)
      setUsers((prev) => prev.filter((item) => item.id !== deletingUser.id))
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Admin',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: orgId || user?.organization?.id,
        role: access.heftin_admin ? 'Super Admin' : 'Organization Admin',
        action: 'Deleted user account',
        target: `${deletingUser.display_name} (${deletingUser.email})`,
        category: 'access',
      })
      setActionSuccess(`User ${deletingUser.display_name} deleted.`)
      setDeletingUser(null)
    } catch (err) {
      setPageError(getErrorMessage(err, 'Failed to delete user.'))
      setDeletingUser(null)
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <>
      <div className="mx-auto max-w-6xl space-y-6">
        {apiState === 'forbidden' ? <AsyncState state="forbidden" /> : <>
        {!embedded && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-foreground-strong">
              Users & Members
            </h1>
            <p className="mt-1 text-sm text-muted">
              Manage organization learners, faculty evaluators, and staff accounts.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canCreate && <Button
              variant="primary"
              size="sm"
              disabled={ceilingTier === 'empty'}
              onClick={() => {
                setCreateError(null)
                setCreateFieldErrors({})
                setIsCreateModalOpen(true)
              }}
            >
              <Plus size={16} className="mr-1.5" />
              Add User
            </Button>}
          </div>
        </div>
        )}

        {actionSuccess && (
          <div className="relative">
            <Alert variant="success">
              <div className="flex items-center justify-between">
                <span>{actionSuccess}</span>
                <button
                  type="button"
                  onClick={() => setActionSuccess(null)}
                  className="ml-4 font-semibold hover:opacity-80"
                >
                  ✕
                </button>
              </div>
            </Alert>
          </div>
        )}

        {pageError && (
          <div className="relative">
            <Alert variant="error">
              <div className="flex items-center justify-between">
                <span>{pageError}</span>
                <button
                  type="button"
                  onClick={() => setPageError(null)}
                  className="ml-4 font-semibold hover:opacity-80"
                >
                  ✕
                </button>
              </div>
            </Alert>
          </div>
        )}

        {ceilingTier !== 'full' && (
          <CeilingNotice
            rights={effectiveRights}
            subjects={subjects}
            screenTitle="Users"
            showModuleBreakdown={ceilingTier === 'limited'}
          />
        )}

        {ceilingTier !== 'empty' && <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-sm">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <Input
              placeholder="Search by name, email, or employee ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-card p-1">
            {(['all', 'active', 'inactive'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  statusFilter === tab
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
            {embedded && canCreate && (
              <Button variant="primary" size="sm" onClick={() => { setCreateError(null); setCreateFieldErrors({}); setIsCreateModalOpen(true) }} className="h-9 shrink-0 whitespace-nowrap px-3.5 text-xs">
                <Plus size={14} className="mr-1.5 shrink-0" />
                Add User
              </Button>
            )}
          </div>
        </div>}

        {ceilingTier !== 'empty' && <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          {isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <Spinner size="md" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm font-semibold text-foreground-strong">
                No users found
              </p>
              <p className="mt-1 text-xs text-muted">
                {searchQuery || statusFilter !== 'all'
                  ? 'Try adjusting your search query or status filter.'
                  : 'Start by provisioning your first organization member.'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => {
                  const isActive = user.status.toLowerCase() === 'active'
                  return (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {user.display_name}
                          </p>
                          <p className="text-xs text-muted">{user.email}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-xs text-muted">
                          {user.employee_id || '—'}
                        </span>
                      </TableCell>
                      <TableCell>
                        {user.role ? (
                          <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                            {user.role.display_name || user.role.name}
                          </span>
                        ) : (
                          <span className="text-xs text-muted">No Role Assigned</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                            isActive
                              ? 'bg-emerald-500/10 text-emerald-600'
                              : 'bg-zinc-500/10 text-zinc-500'
                          }`}
                        >
                          {user.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setActivityUser(user)}
                            className="h-8 px-2.5 text-xs"
                            title="View user profile activity log"
                          >
                            <History size={12} className="mr-1" />
                            Activity
                          </Button>
                          {canEdit && <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void openEditDialog(user)}
                            className="h-8 px-2.5 text-xs"
                          >
                            <Pencil size={12} className="mr-1" />
                            Edit
                          </Button>}
                          {canAssignRole && <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void openRoleDialog(user)}
                            className="h-8 px-2.5 text-xs"
                          >
                            <ShieldCheck size={12} className="mr-1" />
                            Change role
                          </Button>}
                          {canResetPassword && <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openPasswordDialog(user)}
                            className="h-8 px-2.5 text-xs"
                          >
                            <KeyRound size={12} className="mr-1" />
                            Set temporary password
                          </Button>}
                          {canResetPassword && <Button
                            variant="ghost"
                            size="sm"
                            loading={resettingUserId === user.id}
                            disabled={resettingUserId !== null}
                            onClick={() => void handleSendResetLink(user)}
                            className="h-8 px-2.5 text-xs"
                          >
                            <Mail size={12} className="mr-1" />
                            Send reset link
                          </Button>}
                          {canDeactivate && isActive ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-amber-600 hover:text-amber-700"
                              title="Deactivate User"
                              onClick={() =>
                                setConfirmUser({ user, action: 'deactivate' })
                              }
                            >
                              <UserX size={14} />
                            </Button>
                          ) : canDeactivate ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-emerald-600 hover:text-emerald-700"
                              title="Activate User"
                              onClick={() =>
                                setConfirmUser({ user, action: 'activate' })
                              }
                            >
                              <UserCheck size={14} />
                            </Button>
                          ) : null}
                          {canDelete && user.email.toLowerCase() !== currentUserEmail && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-danger hover:bg-danger/10 hover:text-danger"
                              title="Delete User"
                              aria-label={`Delete ${user.display_name}`}
                              onClick={() => setDeletingUser(user)}
                            >
                              <Trash2 size={14} />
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
        </div>}
        </>}
      </div>

      {isCreateModalOpen && ceilingTier !== 'empty' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-foreground-strong">
              Create New User
            </h2>
            <p className="mt-1 text-xs text-muted">
              Add a new staff, faculty, or student account to this organization.
            </p>

            {createError && (
              <div className="mt-4">
                <Alert variant="error">{createError}</Alert>
              </div>
            )}

            <form onSubmit={(e) => void handleCreateUser(e)} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground">
                  Full Name *
                </label>
                <Input
                  className="mt-1"
                  placeholder="e.g. Jane Doe"
                  value={createForm.display_name}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, display_name: e.target.value }))
                  }
                  required
                />
                {createFieldErrors.display_name && (
                  <p className="mt-1 text-xs text-danger">{createFieldErrors.display_name}</p>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">
                  Email Address *
                </label>
                <Input
                  type="email"
                  className="mt-1"
                  placeholder="e.g. jane@institution.edu"
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, email: e.target.value }))
                  }
                  required
                />
                {createFieldErrors.email && (
                  <p className="mt-1 text-xs text-danger">{createFieldErrors.email}</p>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">
                  Temporary Password *
                </label>
                <Input
                  type="password"
                  className="mt-1"
                  placeholder="Minimum 8 characters"
                  value={createForm.password}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, password: e.target.value }))
                  }
                  required
                />
                {createFieldErrors.password && (
                  <p className="mt-1 text-xs text-danger">{createFieldErrors.password}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">
                    Mobile
                  </label>
                  <Input
                    className="mt-1"
                    type="tel"
                    placeholder="+91 98100 10001"
                    value={createForm.mobile}
                    onChange={(e) => {
                      const val = e.target.value
                      setCreateForm((p) => ({ ...p, mobile: val }))
                      if (createFieldErrors.mobile) {
                        setCreateFieldErrors((prev) => ({ ...prev, mobile: '' }))
                      }
                    }}
                  />
                  {createFieldErrors.mobile ? (
                    <p className="mt-1 text-xs text-danger">{createFieldErrors.mobile}</p>
                  ) : (
                    <p className="mt-1 text-[11px] text-muted">{MOBILE_FORMAT_HINT}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">
                    Employee / Roll ID
                  </label>
                  <Input
                    className="mt-1"
                    placeholder="EMP-102"
                    value={createForm.employee_id}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, employee_id: e.target.value }))
                    }
                  />
                  {createFieldErrors.employee_id && (
                    <p className="mt-1 text-xs text-danger">{createFieldErrors.employee_id}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">
                  Assigned Role
                </label>
                <select
                  className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  value={createForm.role_id}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, role_id: e.target.value }))
                  }
                >
                  <option value="">No Role (Default Learner)</option>
                  {selectableRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.display_name} ({r.audience})
                    </option>
                  ))}
                </select>
                {createFieldErrors.role_id && (
                  <p className="mt-1 text-xs text-danger">{createFieldErrors.role_id}</p>
                )}
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={createLoading}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={createLoading}>
                  {createLoading ? <Spinner size="sm" /> : 'Create User'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title="Edit user"
      >
        {editLoading && !editForm.email ? (
          <div className="flex min-h-32 items-center justify-center"><Spinner size="md" /></div>
        ) : (
          <form onSubmit={(event) => void handleEditUser(event)} className="space-y-4">
            {editError && <Alert variant="error">{editError}</Alert>}
            <FormField label="Display name" htmlFor="edit-user-name" error={editFieldErrors.display_name}>
              <Input
                id="edit-user-name"
                value={editForm.display_name}
                onChange={(event) => setEditForm((current) => ({ ...current, display_name: event.target.value }))}
                required
              />
            </FormField>
            <FormField label="Email" htmlFor="edit-user-email" error={editFieldErrors.email}>
              <Input
                id="edit-user-email"
                type="email"
                value={editForm.email}
                onChange={(event) => setEditForm((current) => ({ ...current, email: event.target.value }))}
                required
              />
            </FormField>
            <FormField
              label="Mobile"
              htmlFor="edit-user-mobile"
              error={editFieldErrors.mobile}
              hint={MOBILE_FORMAT_HINT}
            >
              <Input
                id="edit-user-mobile"
                type="tel"
                placeholder="+91 98100 10001"
                value={editForm.mobile ?? ''}
                onChange={(event) => {
                  const val = event.target.value
                  setEditForm((current) => ({ ...current, mobile: val }))
                  if (editFieldErrors.mobile) {
                    setEditFieldErrors((prev) => ({ ...prev, mobile: '' }))
                  }
                }}
              />
            </FormField>
            <FormField label="Employee ID" htmlFor="edit-user-employee-id" error={editFieldErrors.employee_id}>
              <Input
                id="edit-user-employee-id"
                value={editForm.employee_id ?? ''}
                onChange={(event) => setEditForm((current) => ({ ...current, employee_id: event.target.value }))}
              />
            </FormField>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditUser(null)} disabled={editLoading}>Cancel</Button>
              <Button type="submit" loading={editLoading}>Save</Button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog
        open={Boolean(roleUser)}
        onClose={() => setRoleUser(null)}
        title="Change role"
      >
        <form onSubmit={(event) => void handleChangeRole(event)} className="space-y-4">
          <p className="text-sm text-muted">
            Choose the active role for {roleUser?.display_name}.
          </p>
          {roleError && <Alert variant="error">{roleError}</Alert>}
          {confirmRoleRemoval ? (
            <Alert variant="warning">
              <div className="space-y-3">
                <p>Remove this user&apos;s current role?</p>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setConfirmRoleRemoval(false)} disabled={roleLoading}>Keep role</Button>
                  <Button variant="danger" size="sm" onClick={() => void handleRemoveRole()} loading={roleLoading}>Remove role</Button>
                </div>
              </div>
            </Alert>
          ) : (
            <>
              <FormField label="Active role" htmlFor="change-user-role">
                <Select
                  id="change-user-role"
                  value={selectedRoleId}
                  onChange={(event) => setSelectedRoleId(event.target.value)}
                  disabled={roleLoading}
                  required
                >
                  <option value="">Select a role</option>
                  {selectableRoles.filter((role) => role.is_active).map((role) => (
                    <option key={role.id} value={role.id}>{role.display_name}</option>
                  ))}
                </Select>
              </FormField>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div>
                  {selectedRoleId && (
                    <Button variant="secondary" onClick={() => setConfirmRoleRemoval(true)} disabled={roleLoading}>
                      Remove role
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setRoleUser(null)} disabled={roleLoading}>Cancel</Button>
                  <Button type="submit" loading={roleLoading} disabled={!selectedRoleId}>Save</Button>
                </div>
              </div>
            </>
          )}
        </form>
      </Dialog>

      <Dialog
        open={Boolean(passwordUser)}
        onClose={() => setPasswordUser(null)}
        title="Set temporary password"
      >
        <form onSubmit={(event) => void handleSetPassword(event)} className="space-y-4">
          <p className="text-sm text-muted">
            Set a temporary password for {passwordUser?.display_name}. The server validates the password policy.
          </p>
          {passwordError && <Alert variant="error">{passwordError}</Alert>}
          <FormField label="Temporary password" htmlFor="temporary-password" error={passwordFieldErrors.password}>
            <Input
              id="temporary-password"
              type="password"
              value={passwordForm.password}
              onChange={(event) => setPasswordForm((current) => ({ ...current, password: event.target.value }))}
              required
            />
          </FormField>
          <FormField label="Confirm password" htmlFor="temporary-password-confirm" error={passwordFieldErrors.confirm}>
            <Input
              id="temporary-password-confirm"
              type="password"
              value={passwordForm.confirm}
              onChange={(event) => setPasswordForm((current) => ({ ...current, confirm: event.target.value }))}
              required
            />
          </FormField>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPasswordUser(null)} disabled={passwordLoading}>Cancel</Button>
            <Button type="submit" loading={passwordLoading}>Set password</Button>
          </div>
        </form>
      </Dialog>

      {confirmUser && (
        <ConfirmDialog
          open={true}
          title={`${confirmUser.action === 'activate' ? 'Activate' : 'Deactivate'} User`}
          message={`Are you sure you want to ${confirmUser.action} ${confirmUser.user.display_name} (${confirmUser.user.email})?`}
          confirmText={confirmUser.action === 'activate' ? 'Activate' : 'Deactivate'}
          confirmVariant={confirmUser.action === 'activate' ? 'primary' : 'danger'}
          onConfirm={() => void handleToggleStatus()}
          onClose={() => setConfirmUser(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingUser)}
        onClose={() => !deleteLoading && setDeletingUser(null)}
        onConfirm={() => void handleConfirmDeleteUser()}
        title="Delete User"
        message={
          deletingUser
            ? `Permanently remove ${deletingUser.display_name} (${deletingUser.email}) from this organization?`
            : ''
        }
        confirmText="Delete User"
        confirmVariant="danger"
        loading={deleteLoading}
      />

      <Dialog
        open={Boolean(activityUser)}
        onClose={() => setActivityUser(null)}
        title={activityUser ? `Activity Log — ${activityUser.display_name}` : 'User Activity'}
        className="max-w-2xl"
      >
        {activityUser && (() => {
          const items = academyWorkspaceService.listActivityForUser({
            userId: activityUser.id,
            email: activityUser.email,
            fullName: activityUser.display_name,
          })
          return items.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              No recorded profile activity for {activityUser.display_name} ({activityUser.email}) yet.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted">
                Showing {items.length} event{items.length === 1 ? '' : 's'} linked to {activityUser.email}.
              </p>
              <div className="max-h-80 divide-y divide-border overflow-y-auto rounded-md border border-border">
                {items.map((entry) => (
                  <div key={entry.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-foreground-strong">{entry.action}</p>
                      <p className="text-muted">Target: {entry.target}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted">
                        {entry.category}
                      </span>
                      <p className="mt-1 text-[11px] text-muted">{entry.timestamp}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })()}
      </Dialog>
    </>
  )
}