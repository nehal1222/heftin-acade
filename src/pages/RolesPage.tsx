
import { useState, useEffect, useMemo, useCallback } from 'react'
import { Plus, Search, AlertTriangle, Lock } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Dialog } from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { RolesTable } from '@/components/roles/RolesTable'
import { RoleModal } from '@/components/roles/RoleModal'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { roleService } from '@/services/role.service'
import { getErrorMessage } from '@/lib/axios'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { AsyncState } from '@/components/ui/AsyncState'
import { useAuth } from '@/contexts/useAuth'
import { getCeilingTier, RIGHTS } from '@/lib/rights'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
import type { CeilingModule, Role, RoleRightGroup, RoleUserSummary } from '@/types/roles'

type RoleTab = 'all' | 'custom' | 'system'

function isSystemRole(role: Role) {
  return role.is_system || role.name === 'org_admin'
}

function isRoleLockedForOthers(role: Role) {
  return role.is_locked ?? isSystemRole(role)
}

type RolesPageProps = {
  orgId?: string
  embedded?: boolean
  hideAccessLevelSlider?: boolean
}

export function RolesPage({ orgId, embedded = false, hideAccessLevelSlider = false }: RolesPageProps) {
  const content = <RolesPageContent orgId={orgId} embedded={embedded} hideAccessLevelSlider={hideAccessLevelSlider} />
  return embedded ? content : <AppLayout>{content}</AppLayout>
}

function RolesPageContent({ orgId, embedded = false, hideAccessLevelSlider = false }: RolesPageProps) {
  const { access, hasRight, user, subjects } = useAuth()
  const isSuperAdmin = Boolean(access.heftin_admin)
  const platformMode = Boolean(orgId)
  const effectiveRights = user?.rights ?? []
  const ceilingTier = platformMode || isSuperAdmin ? 'full' : getCeilingTier(effectiveRights, { subjects })

  const canCreateRole = isSuperAdmin || hasRight(platformMode ? RIGHTS.PLATFORM_ROLES_EDIT : RIGHTS.ROLES_CREATE)
  const canEditRole = isSuperAdmin || (platformMode
    ? hasRight(RIGHTS.PLATFORM_ROLES_EDIT)
    : hasRight(RIGHTS.ROLES_EDIT) && hasRight(RIGHTS.ROLES_MODULES_EDIT))
  const canToggleStatus = isSuperAdmin || hasRight(platformMode ? RIGHTS.PLATFORM_ROLES_EDIT : RIGHTS.ROLES_DEACTIVATE)
  const canDeleteRole =
    isSuperAdmin ||
    hasRight(platformMode ? RIGHTS.PLATFORM_ROLES_EDIT : RIGHTS.ROLES_DELETE) ||
    access.org_admin
  const canViewDetails = isSuperAdmin || hasRight(platformMode ? RIGHTS.PLATFORM_ROLES_EDIT : RIGHTS.ROLES_VIEW)

  const isRoleLockedForCurrentUser = useCallback(
    (role: Role) => (isSuperAdmin ? false : isRoleLockedForOthers(role)),
    [isSuperAdmin],
  )

  const [ceilingModules, setCeilingModules] = useState<CeilingModule[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [apiState, setApiState] = useState<ApiStateKind>('loading')

  const [activeTab, setActiveTab] = useState<RoleTab>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<Role | null>(null)

  const [pendingStatusRole, setPendingStatusRole] = useState<Role | null>(null)
  const [pendingDeleteRole, setPendingDeleteRole] = useState<Role | null>(null)
  const [isDeletingRole, setIsDeletingRole] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [lockingRoleId, setLockingRoleId] = useState<string | null>(null)
  const [detailsRole, setDetailsRole] = useState<Role | null>(null)
  const [detailsRights, setDetailsRights] = useState<RoleRightGroup[]>([])
  const [detailsUsers, setDetailsUsers] = useState<RoleUserSummary[]>([])
  const [detailsState, setDetailsState] = useState<ApiStateKind | 'ready'>('loading')
  const [detailsError, setDetailsError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setPageError(null)

    try {
      const [ceiling, loadedRoles] = await Promise.all([
        roleService.getOrganizationCeiling(orgId),
        roleService.getRoles(orgId),
      ])

      setCeilingModules(ceiling)
      setRoles(loadedRoles)
      setApiState('empty')
    } catch (err) {
      const state = getApiState(err)
      setApiState(state)
      if (state !== 'forbidden') setPageError(getErrorMessage(err, 'Failed to load organization roles or modules.'))
    } finally {
      setIsLoading(false)
    }
  }, [orgId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredRoles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return roles.filter((role) => {
      const systemRole = isSystemRole(role)

      const matchesTab =
        activeTab === 'all' ||
        (activeTab === 'custom' && !systemRole) ||
        (activeTab === 'system' && systemRole)

      const matchesQuery =
        !query ||
        role.name.toLowerCase().includes(query) ||
        role.display_name.toLowerCase().includes(query) ||
        (role.description ?? '').toLowerCase().includes(query)

      return matchesTab && matchesQuery
    })
  }, [roles, activeTab, searchQuery])

  const isCeilingEmpty =
    !isLoading &&
    !pageError &&
    ceilingModules.filter((module) => module.is_active).length === 0

  function handleOpenCreate() {
    if (!canCreateRole || isCeilingEmpty) return

    setEditingRole(null)
    setIsModalOpen(true)
  }

  function handleOpenEdit(role: Role) {
    if (!canEditRole || isRoleLockedForCurrentUser(role)) return

    setEditingRole(role)
    setIsModalOpen(true)
  }

  function handleRoleSaved(savedRole: Role) {
    setRoles((previous) => {
      const exists = previous.some((role) => role.id === savedRole.id)

      if (exists) {
        return previous.map((role) =>
          role.id === savedRole.id ? savedRole : role,
        )
      }

      return [savedRole, ...previous]
    })
    setDetailsRole((current) => (current?.id === savedRole.id ? savedRole : current))
  }

  async function handleToggleLock(role: Role) {
    if (!isSuperAdmin) return

    const nextLocked = !isRoleLockedForOthers(role)
    setStatusError(null)
    setLockingRoleId(role.id)

    try {
      await roleService.setRoleLocked(role.id, nextLocked, orgId, role.name)
      setRoles((previous) =>
        previous.map((item) =>
          item.id === role.id ? { ...item, is_locked: nextLocked } : item,
        ),
      )
      setDetailsRole((current) =>
        current?.id === role.id ? { ...current, is_locked: nextLocked } : current,
      )
    } catch (err) {
      setStatusError(
        getErrorMessage(
          err,
          `Failed to ${nextLocked ? 'lock' : 'unlock'} role.`,
        ),
      )
    } finally {
      setLockingRoleId(null)
    }
  }

  function handleRequestStatusChange(role: Role) {
    if (!canToggleStatus || isRoleLockedForCurrentUser(role)) return

    setStatusError(null)
    setPendingStatusRole(role)
  }

  async function handleConfirmStatusChange() {
    if (
      !pendingStatusRole ||
      !canToggleStatus ||
      isRoleLockedForCurrentUser(pendingStatusRole)
    ) {
      setPendingStatusRole(null)
      return
    }

    const role = pendingStatusRole
    setStatusError(null)
    setIsUpdatingStatus(true)

    try {
      if (role.is_active) {
        await roleService.deactivateRole(role.id, orgId)
      } else {
        await roleService.activateRole(role.id, orgId)
      }

      setPendingStatusRole(null)
      await loadData()
    } catch (err) {
      setStatusError(
        getErrorMessage(
          err,
          `Failed to ${role.is_active ? 'deactivate' : 'activate'} role.`,
        ),
      )
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  async function handleConfirmDeleteRole() {
    if (
      !pendingDeleteRole ||
      !canDeleteRole ||
      isSystemRole(pendingDeleteRole) ||
      isRoleLockedForCurrentUser(pendingDeleteRole)
    ) {
      setPendingDeleteRole(null)
      return
    }

    setStatusError(null)
    setIsDeletingRole(true)
    try {
      await roleService.deleteRole(pendingDeleteRole.id, orgId)
      setRoles((previous) =>
        previous.filter((item) => item.id !== pendingDeleteRole.id),
      )
      academyWorkspaceService.logActivity({
        actor: user?.full_name || 'Admin',
        actorId: user?.id,
        actorEmail: user?.email,
        orgId: orgId || user?.organization?.id,
        role: isSuperAdmin ? 'Super Admin' : 'Organization Admin',
        action: 'Deleted role',
        target: pendingDeleteRole.display_name,
        category: 'access',
      })
      if (detailsRole?.id === pendingDeleteRole.id) {
        setDetailsRole(null)
      }
      setPendingDeleteRole(null)
    } catch (err) {
      setStatusError(getErrorMessage(err, 'Failed to delete role.'))
      setPendingDeleteRole(null)
    } finally {
      setIsDeletingRole(false)
    }
  }

  const loadRoleDetails = useCallback(async (role: Role) => {
    setDetailsRole(role)
    setDetailsState('loading')
    setDetailsError(null)
    try {
      const [rightsResponse, users] = await Promise.all([
        roleService.getRoleRights(role.id, orgId),
        roleService.getRoleUsers(role.id, orgId),
      ])
      setDetailsRights(rightsResponse.items)
      setDetailsUsers(users)
      setDetailsState(rightsResponse.items.length === 0 && users.length === 0 ? 'empty' : 'ready')
    } catch (err) {
      const state = getApiState(err)
      setDetailsState(state)
      if (state !== 'forbidden') {
        setDetailsError(getErrorMessage(err, 'Failed to load role details.'))
      }
    }
  }, [orgId])

  const customRoleCount = roles.filter(
    (role) => !isSystemRole(role),
  ).length

  const systemRoleCount = roles.filter(isSystemRole).length

  return (
    <>
      <div className="mx-auto max-w-6xl space-y-6">
        {apiState === 'forbidden' ? <AsyncState state="forbidden" /> : <>
        {!embedded && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground-strong">
              Role Management
            </h1>

            <p className="text-xs text-muted">
              {isSuperAdmin
                ? 'Full Super Admin control across all roles, modules, scopes, and feature locks for other roles.'
                : "Create and manage organization roles using modules and access levels from your organization's ceiling."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canCreateRole && (
              <Button
                variant="primary"
                size="md"
                onClick={handleOpenCreate}
                disabled={isLoading || isCeilingEmpty}
              >
                <Plus size={15} className="mr-1.5 shrink-0" />
                Create Role
              </Button>
            )}
          </div>
        </div>
        )}

        {pageError && (
          <Alert variant="error" title="Error Loading Roles">
            <div className="flex items-center justify-between gap-4">
              <span>{pageError}</span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadData()}
              >
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {ceilingTier !== 'full' && (
          <CeilingNotice
            rights={effectiveRights}
            subjects={subjects}
            screenTitle="Role Management"
            showModuleBreakdown={ceilingTier === 'limited'}
          />
        )}

        {isCeilingEmpty && ceilingTier === 'full' && (
          <Alert variant="warning" title="No Organization Ceiling Granted">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />

              <span>
                This organization does not currently have any active modules
                in its ceiling. Custom roles cannot be created until modules
                are granted by the platform administrator.
              </span>
            </div>
          </Alert>
        )}

        {statusError && (
          <Alert variant="error" title="Role Update Rejected">
            {statusError}
          </Alert>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-control border border-border/80 bg-surface/70 p-1">
            {(
              [
                { id: 'all', label: 'All Roles', count: roles.length },
                {
                  id: 'custom',
                  label: 'Custom Roles',
                  count: customRoleCount,
                },
                {
                  id: 'system',
                  label: 'System Roles',
                  count: systemRoleCount,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-all ${
                  activeTab === tab.id
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                <span>{tab.label}</span>

                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === tab.id
                      ? 'bg-primary-shade-1 text-primary-foreground'
                      : 'bg-border/60 text-muted'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />

            <Input
              type="text"
              placeholder="Search roles..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-9 pl-9 text-xs"
            />
          </div>
            {embedded && canCreateRole && (
              <Button variant="primary" size="sm" onClick={handleOpenCreate} disabled={isLoading || isCeilingEmpty} className="h-9 shrink-0 whitespace-nowrap px-3.5 text-xs">
                <Plus size={14} className="mr-1.5 shrink-0" />
                Create Role
              </Button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center rounded-card border border-border/80 bg-surface-elevated py-16 shadow-xs">
            <Spinner size="md" className="mr-2.5 text-primary" />

            <span className="text-xs font-medium text-muted">
              Loading organization roles and modules...
            </span>
          </div>
        ) : (
          <RolesTable
            roles={filteredRoles}
            ceilingRights={ceilingModules}
            isSuperAdmin={isSuperAdmin}
            canEdit={canEditRole}
            canToggleStatus={canToggleStatus}
            canDelete={canDeleteRole}
            canViewDetails={canViewDetails}
            lockingRoleId={lockingRoleId}
            onEdit={handleOpenEdit}
            onToggleLock={(role) => void handleToggleLock(role)}
            onToggleStatus={handleRequestStatusChange}
            onDelete={(role) => {
              setStatusError(null)
              setPendingDeleteRole(role)
            }}
            onViewDetails={(role) => void loadRoleDetails(role)}
          />
        )}

        <RoleModal
          open={isModalOpen}
          onClose={() => {
            setIsModalOpen(false)
            setEditingRole(null)
          }}
          onSaved={handleRoleSaved}
          role={editingRole}
          ceilingRights={ceilingModules}
          orgId={orgId}
          readOnlyScopes={isSuperAdmin ? false : platformMode}
          hideAccessLevelSlider={hideAccessLevelSlider}
        />

        <ConfirmDialog
          open={Boolean(pendingStatusRole)}
          onClose={() => {
            if (!isUpdatingStatus) {
              setPendingStatusRole(null)
            }
          }}
          onConfirm={() => void handleConfirmStatusChange()}
          title={
            pendingStatusRole?.is_active
              ? 'Deactivate Role'
              : 'Activate Role'
          }
          message={
            pendingStatusRole?.is_active
              ? `Are you sure you want to deactivate "${pendingStatusRole?.display_name}"?`
              : `Are you sure you want to activate "${pendingStatusRole?.display_name}"?`
          }
          confirmText={
            pendingStatusRole?.is_active ? 'Deactivate Role' : 'Activate Role'
          }
          confirmVariant={pendingStatusRole?.is_active ? 'danger' : 'primary'}
        />

        <ConfirmDialog
          open={Boolean(pendingDeleteRole)}
          onClose={() => {
            if (!isDeletingRole) {
              setPendingDeleteRole(null)
            }
          }}
          onConfirm={() => void handleConfirmDeleteRole()}
          title="Delete Role"
          message={
            pendingDeleteRole
              ? `Permanently delete "${pendingDeleteRole.display_name}"? Users assigned to this role will become unassigned.`
              : ''
          }
          confirmText="Delete Role"
          confirmVariant="danger"
          loading={isDeletingRole}
        />

        <Dialog
          open={Boolean(detailsRole)}
          onClose={() => setDetailsRole(null)}
          title={detailsRole ? `${detailsRole.display_name} \u2014 Role details` : 'Role details'}
          description={
            detailsRole
              ? isRoleLockedForOthers(detailsRole)
                ? isSuperAdmin
                  ? 'Locked for non-Super Admin roles'
                  : 'Locked by Super Admin'
                : detailsRole.description || `Role identifier: ${detailsRole.name}`
              : undefined
          }
          className="max-w-2xl"
        >
          {detailsRole && (
            <div className="space-y-6">
              {isRoleLockedForOthers(detailsRole) && (
                <div className="flex items-center gap-2 rounded-control border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  <Lock size={12} />
                  <span>{isSuperAdmin ? 'Locked for others' : 'Locked by Super Admin'}</span>
                </div>
              )}

              {detailsState === 'loading' && <AsyncState state="loading" />}
              {detailsState === 'forbidden' && <AsyncState state="forbidden" />}
              {detailsState === 'notFound' && <AsyncState state="notFound" />}
              {detailsState === 'empty' && (
                <AsyncState
                  state="empty"
                  title="No role details"
                  description="This role has no granted rights and no assigned users."
                />
              )}
              {detailsState === 'error' && detailsError && (
                <AsyncState
                  state="error"
                  description={detailsError}
                  onRetry={() => void loadRoleDetails(detailsRole)}
                />
              )}
              {detailsState === 'ready' && (
                <>
                  <section className="space-y-2">
                    <h3 className="text-sm font-semibold text-foreground-strong">Role scopes</h3>
                    {detailsRole.scopes.length === 0 ? (
                      <p className="rounded-control border border-border bg-surface p-3 text-xs text-muted">
                        Organization-wide (no department or batch restrictions).
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {detailsRole.scopes.map((scope) => (
                          <span
                            key={`${scope.type}-${scope.id}`}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-foreground"
                          >
                            <span className="font-semibold capitalize">{scope.type}:</span>
                            <span>{scope.name ?? scope.id}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="space-y-3">
                    <h3 className="text-sm font-semibold text-foreground-strong">Rights granted</h3>
                    {detailsRights.length === 0 ? (
                      <AsyncState
                        state="empty"
                        title="No rights granted"
                        description="This role does not grant any rights."
                      />
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {detailsRights.map((group) => {
                          const isFeatureLocked = detailsRole.locked_modules?.includes(group.module.code) ?? false
                          return (
                            <div key={group.module.code} className="rounded-control border border-border bg-surface p-3">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-foreground-strong">
                                  {group.module.display_name}
                                </p>
                                {isFeatureLocked && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                    <Lock size={9} />
                                    {isSuperAdmin ? 'Locked for others' : 'Locked by Super Admin'}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-muted">
                                {group.level?.display_name ?? group.custom_module?.display_name ?? 'Custom access'}
                              </p>
                              <ul className="mt-2 space-y-1 text-xs text-foreground">
                                {group.rights.map((right) => (
                                  <li key={right.code}>{right.display_name}</li>
                                ))}
                              </ul>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </section>

                  <section className="space-y-3">
                    <h3 className="text-sm font-semibold text-foreground-strong">Users with this role</h3>
                    {detailsUsers.length === 0 ? (
                      <AsyncState
                        state="empty"
                        title="No assigned users"
                        description="No users currently hold this role."
                      />
                    ) : (
                      <div className="divide-y divide-border rounded-control border border-border bg-surface">
                        {detailsUsers.map((assignedUser) => (
                          <div key={assignedUser.id} className="flex items-start justify-between gap-3 p-3">
                            <div>
                              <p className="text-sm font-medium text-foreground-strong">
                                {assignedUser.display_name}
                              </p>
                              <p className="text-xs text-muted">{assignedUser.email}</p>
                            </div>
                            <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold capitalize text-muted">
                              {assignedUser.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}
        </Dialog>
        </>}
      </div>
    </>
  )
}