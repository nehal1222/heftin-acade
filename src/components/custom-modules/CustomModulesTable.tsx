
import {
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Pencil,
  Power,
  Trash2,
  Users,
} from 'lucide-react'

import { Button } from '@/components/ui/Button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'

import type { ModuleOut } from '@/types/catalog'
import type { CustomModule } from '@/types/custom-modules'

type CustomModulesTableProps = {
  modules: CustomModule[]
  catalogModules: ModuleOut[]
  canEdit: boolean
  canApprove: boolean
  canDelete?: boolean
  onEdit: (module: CustomModule) => void
  onToggleStatus: (module: CustomModule) => void
  onDelete?: (module: CustomModule) => void
  onReview: (module: CustomModule) => void
}

export function CustomModulesTable({
  modules,
  catalogModules,
  canEdit,
  canApprove,
  canDelete = false,
  onEdit,
  onToggleStatus,
  onDelete,
  onReview,
}: CustomModulesTableProps) {
  const moduleNames = new Map(
    catalogModules.map((item) => [item.code, item.display_name]),
  )

  if (modules.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-card border border-border/80 bg-surface-elevated px-4 py-12 text-center shadow-xs">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft/50 text-primary">
          <Lock size={22} />
        </div>

        <h3 className="mt-3 text-sm font-semibold text-foreground-strong">
          No custom modules found
        </h3>

        <p className="mt-1 max-w-sm text-xs text-muted">
          Create a custom module by selecting one parent module and choosing
          the rights your team needs.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-card border border-border/80 bg-surface-elevated shadow-xs">
      <Table>
        <TableHeader>
          <TableRow className="border-b border-border/70 bg-surface/50 text-xs font-semibold uppercase tracking-wider text-muted">
            <TableHead className="py-3">Custom Module</TableHead>
            <TableHead className="py-3">Parent Module</TableHead>
            <TableHead className="py-3">Audience</TableHead>
            <TableHead className="py-3">Rights</TableHead>
            <TableHead className="py-3">Attached Roles</TableHead>
            <TableHead className="py-3">Status</TableHead>
            <TableHead className="py-3 text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {modules.map((module) => {
            const pendingCount = module.pending_rights
            const roleCount = module.used_by_roles
            const attachedRoles = module.roles || []

            return (
              <TableRow
                key={module.id}
                className="border-b border-border/50 transition-colors hover:bg-surface/40"
              >
                <TableCell className="py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-foreground-strong">
                      {module.display_name || module.name}
                    </p>

                    <p className="mt-0.5 text-xs text-muted">
                      {module.name}
                    </p>

                    {module.description && (
                      <p className="mt-1 max-w-xs line-clamp-2 text-xs text-muted">
                        {module.description}
                      </p>
                    )}
                  </div>
                </TableCell>

                <TableCell className="py-3.5">
                  <span className="text-xs font-medium text-foreground">
                    {moduleNames.get(module.module) || module.module}
                  </span>
                </TableCell>

                <TableCell className="py-3.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      module.audience === 'student'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-primary-tint-4/60 bg-primary-soft/40 text-primary-dark'
                    }`}
                  >
                    {module.audience === 'student' ? 'Student' : 'Staff'}
                  </span>
                </TableCell>

                <TableCell className="py-3.5">
                  <span className="text-xs font-medium text-foreground">
                    {module.rights.length} rights
                  </span>
                </TableCell>

                <TableCell className="py-3.5">
                  <div className="min-w-36 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Users size={13} className="shrink-0 text-muted" />

                      <span className="font-semibold text-foreground">
                        {roleCount}
                      </span>

                      <span className="text-muted">
                        {roleCount === 1 ? 'role' : 'roles'}
                      </span>
                    </div>

                    {attachedRoles.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {attachedRoles.map((role) => (
                          <span
                            key={role.id}
                            title={role.name}
                            className="inline-flex max-w-full items-center rounded-md border border-border/70 bg-surface px-2 py-1 text-[11px] font-medium text-foreground"
                          >
                            <span className="truncate">
                              {role.display_name || role.name}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : roleCount > 0 ? (
                      <p className="text-[11px] text-muted">
                        Role details unavailable
                      </p>
                    ) : (
                      <p className="text-[11px] text-muted">
                        Not assigned
                      </p>
                    )}
                  </div>
                </TableCell>

                <TableCell className="py-3.5">
                  {module.is_active ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 size={11} />
                      Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold text-muted">
                      Inactive
                    </span>
                  )}
                </TableCell>

                <TableCell className="py-3.5">
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {canApprove && pendingCount > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onReview(module)}
                        className="h-8 px-2 text-xs"
                      >
                        <ClipboardCheck size={12} className="mr-1" />
                        Review ({pendingCount})
                      </Button>
                    )}

                    {canEdit && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onEdit(module)}
                          className="h-8 px-2.5 text-xs"
                        >
                          <Pencil size={12} className="mr-1" />
                          Edit
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onToggleStatus(module)}
                          className={`h-8 px-2.5 text-xs ${
                            module.is_active
                              ? 'text-danger hover:bg-danger/10 hover:text-danger'
                              : 'text-primary hover:bg-primary-soft'
                          }`}
                        >
                          <Power size={12} className="mr-1" />
                          {module.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                      </>
                    )}

                    {canDelete && onDelete && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(module)}
                        title="Delete custom module"
                        aria-label={`Delete ${module.display_name || module.name}`}
                        className="h-8 px-2 text-danger hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 size={13} />
                      </Button>
                    )}
                  </div>

                  {!canEdit && !canApprove && !canDelete && (
                    <span className="text-xs text-muted">View only</span>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}