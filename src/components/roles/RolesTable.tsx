
import { Eye, Lock, Unlock, Pencil, Shield, Trash2, Users, Power, PowerOff } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import type { CeilingModule, Role } from '@/types/roles'

type RolesTableProps = {
  roles: Role[]
  ceilingRights: CeilingModule[]
  isSuperAdmin?: boolean
  canEdit: boolean
  canToggleStatus: boolean
  canDelete?: boolean
  canViewDetails: boolean
  lockingRoleId?: string | null
  onEdit: (role: Role) => void
  onToggleLock?: (role: Role) => void
  onToggleStatus: (role: Role) => void
  onDelete?: (role: Role) => void
  onViewDetails: (role: Role) => void
}

function getAudienceBadge(audience: Role['audience']) {
  return audience === 'student' ? (
    <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
      Student
    </span>
  ) : (
    <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
      Staff
    </span>
  )
}

export function RolesTable({
  roles,
  ceilingRights,
  isSuperAdmin = false,
  canEdit,
  canToggleStatus,
  canDelete = false,
  canViewDetails,
  lockingRoleId = null,
  onEdit,
  onToggleLock,
  onToggleStatus,
  onDelete,
  onViewDetails,
}: RolesTableProps) {
  const totalCeiling = ceilingRights.length

  if (roles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-card border border-border/80 bg-surface-elevated px-4 py-12 text-center shadow-xs">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft/50 text-primary">
          <Shield size={22} />
        </div>

        <h3 className="mt-3 text-sm font-semibold text-foreground-strong">
          No organization roles found
        </h3>

        <p className="mt-1 max-w-sm text-xs text-muted">
          No roles match your search or filter. Try changing your search or
          create a new role.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-card border border-border/80 bg-surface-elevated shadow-xs">
      <Table>
        <TableHeader>
          <TableRow className="border-b border-border/70 bg-surface/50 text-xs font-semibold uppercase tracking-wider text-muted">
            <TableHead className="w-[26%] py-3">Role Name</TableHead>
            <TableHead className="py-3">Audience</TableHead>
            <TableHead className="py-3">Scope</TableHead>
            <TableHead className="py-3">Modules</TableHead>
            <TableHead className="py-3">Users</TableHead>
            <TableHead className="py-3">Status</TableHead>
            <TableHead className="py-3 text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {roles.map((role) => {
            const isSystemRole =
              role.is_system || role.name === 'org_admin'
            const isLockedForOthers = role.is_locked ?? isSystemRole
            const isLockedForViewer = isSuperAdmin ? false : isLockedForOthers
            const lockedFeatureCount = role.locked_modules?.length ?? 0

            const assignedModules = role.modules?.length ?? 0
            const percentage =
              totalCeiling > 0
                ? Math.min(
                    100,
                    Math.round((assignedModules / totalCeiling) * 100),
                  )
                : 0
            const scopes = role.scopes ?? []
            const deptScopes = scopes.filter((s) => s.type === 'department')
            const batchScopes = scopes.filter((s) => s.type === 'batch')

            return (
              <TableRow
                key={role.id}
                className="border-b border-border/50 transition-colors hover:bg-surface/40"
              >
                <TableCell className="py-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-sm text-foreground-strong">
                      <span>{role.display_name}</span>

                      {isSuperAdmin ? (
                        <>
                          {isLockedForOthers && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                              title="Locked for non-Super Admin roles"
                            >
                              <Lock size={10} />
                              Locked for others
                            </span>
                          )}
                          {lockedFeatureCount > 0 && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-medium text-muted"
                              title={`${lockedFeatureCount} feature${lockedFeatureCount > 1 ? 's' : ''} locked for other roles`}
                            >
                              <Lock size={9} />
                              {lockedFeatureCount} feature{lockedFeatureCount > 1 ? 's' : ''} locked
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          {isLockedForViewer && (
                            <Lock
                              size={12}
                              className="shrink-0 text-muted"
                              aria-label="Locked role"
                            />
                          )}
                          {!isLockedForViewer && lockedFeatureCount > 0 && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800"
                              title={`${lockedFeatureCount} feature${lockedFeatureCount > 1 ? 's' : ''} locked by Super Admin`}
                            >
                              <Lock size={9} />
                              {lockedFeatureCount} locked
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    <p className="mt-0.5 text-xs text-muted">
                      {role.name}
                    </p>

                    {role.description && (
                      <p className="mt-1 line-clamp-1 text-xs text-muted">
                        {role.description}
                      </p>
                    )}
                  </div>
                </TableCell>

                <TableCell className="py-3.5">
                  {getAudienceBadge(role.audience)}
                </TableCell>

                <TableCell className="py-3.5">
                  {scopes.length === 0 ? (
                    <span className="inline-flex rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-foreground">
                      Org-wide
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {deptScopes.length > 0 && (
                        <span
                          className="inline-flex rounded-full border border-primary/25 bg-primary-soft/50 px-2 py-0.5 text-[11px] font-semibold text-primary"
                          title={deptScopes.map((s) => s.name || s.id).join(', ')}
                        >
                          {deptScopes.length} dept{deptScopes.length > 1 ? 's' : ''}
                        </span>
                      )}
                      {batchScopes.length > 0 && (
                        <span
                          className="inline-flex rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold text-foreground"
                          title={batchScopes.map((s) => s.name || s.id).join(', ')}
                        >
                          {batchScopes.length} batch{batchScopes.length > 1 ? 'es' : ''}
                        </span>
                      )}
                    </div>
                  )}
                </TableCell>

                <TableCell className="py-3.5">
                  <div className="flex flex-col gap-1.5 sm:w-32">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">
                        {assignedModules} assigned
                      </span>

                      <span className="font-mono text-[11px] text-muted">
                        {percentage}%
                      </span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/70">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                </TableCell>

                <TableCell className="py-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-muted">
                    <Users size={13} className="shrink-0" />
                    <span className="font-medium text-foreground">
                      {role.user_count}
                    </span>
                    <span>users</span>
                  </div>
                </TableCell>

                <TableCell className="py-3.5">
                  {role.is_active ? (
                    <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      Active
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
                      Inactive
                    </span>
                  )}
                </TableCell>

                <TableCell className="py-3.5 text-right">
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {canViewDetails && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onViewDetails(role)}
                        className="h-8 px-2.5 text-xs font-medium"
                      >
                        <Eye size={12} className="mr-1 shrink-0" />
                        Details
                      </Button>
                    )}
                    {isLockedForViewer ? (
                      <span
                        className="inline-flex items-center gap-1 rounded-control bg-surface px-2.5 py-1 text-xs font-medium text-muted"
                        title="Locked by Super Admin"
                      >
                        <Lock size={11} />
                        Locked
                      </span>
                    ) : (
                      <>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onEdit(role)}
                            className="h-8 px-2.5 text-xs font-medium text-foreground hover:bg-surface hover:text-primary"
                          >
                            <Pencil size={12} className="mr-1 shrink-0" />
                            Edit
                          </Button>
                        )}

                        {isSuperAdmin && onToggleLock && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={lockingRoleId === role.id}
                            onClick={() => onToggleLock(role)}
                            title={
                              isLockedForOthers
                                ? 'Unlock this role so other admins can edit it'
                                : 'Lock this role for non-Super Admin roles'
                            }
                            className={`h-8 px-2.5 text-xs font-medium ${
                              isLockedForOthers
                                ? 'text-amber-700 hover:bg-amber-50 hover:text-amber-800'
                                : 'text-muted hover:bg-surface hover:text-foreground'
                            }`}
                          >
                            {isLockedForOthers ? (
                              <>
                                <Unlock size={12} className="mr-1 shrink-0" />
                                Unlock
                              </>
                            ) : (
                              <>
                                <Lock size={12} className="mr-1 shrink-0" />
                                Lock
                              </>
                            )}
                          </Button>
                        )}

                        {canToggleStatus && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onToggleStatus(role)}
                            className={`h-8 px-2.5 text-xs font-medium ${
                              role.is_active
                                ? 'text-danger hover:bg-danger/10 hover:text-danger'
                                : 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'
                            }`}
                          >
                            {role.is_active ? (
                              <>
                                <PowerOff size={12} className="mr-1 shrink-0" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <Power size={12} className="mr-1 shrink-0" />
                                Activate
                              </>
                            )}
                          </Button>
                        )}

                        {canDelete && onDelete && !isSystemRole && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onDelete(role)}
                            title="Delete role"
                            aria-label={`Delete ${role.display_name}`}
                            className="h-8 px-2 text-danger hover:bg-danger/10 hover:text-danger"
                          >
                            <Trash2 size={13} />
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}