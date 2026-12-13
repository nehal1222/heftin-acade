
import { KeyRound, Shield, ShieldAlert, UserCheck, Users } from 'lucide-react'
import type { CeilingModule, Role } from '@/types/roles'

type CeilingSummaryCardProps = {
  ceilingRights: CeilingModule[]
  roles: Role[]
}

export function CeilingSummaryCard({
  ceilingRights,
  roles,
}: CeilingSummaryCardProps) {
  const dynamicRolesCount = roles.filter((role) => !role.is_system).length
  const systemRolesCount = roles.filter((role) => role.is_system).length

  const totalAssignedUsers = roles.reduce(
    (total, role) => total + (role.user_count || 0),
    0,
  )

  const isCeilingActive = ceilingRights.some((module) => module.is_active)

  return (
    <div className="rounded-card border border-border/70 bg-surface-elevated p-5 shadow-xs">
      <div className="space-y-1">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            isCeilingActive
              ? 'border border-primary-tint-4/60 bg-primary-soft/40 text-primary-dark'
              : 'border border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {isCeilingActive ? (
            <>
              <Shield size={12} />
              Ceiling Active
            </>
          ) : (
            <>
              <ShieldAlert size={12} />
              Ceiling Pending
            </>
          )}
        </span>

        <h2 className="text-base font-semibold text-foreground-strong">
          Organization Modules Ceiling
        </h2>

        <p className="text-xs text-muted">
          Org Admins can assign only modules and levels permitted by the
          organization's ceiling.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryItem
          label="Active Modules"
          value={ceilingRights.filter((module) => module.is_active).length}
          description="Permitted modules"
          icon={<KeyRound size={15} className="text-primary" />}
        />

        <SummaryItem
          label="Custom Roles"
          value={dynamicRolesCount}
          description="Organization roles"
          icon={<Users size={15} className="text-primary" />}
        />

        <SummaryItem
          label="System Roles"
          value={systemRolesCount}
          description="Protected roles"
          icon={<UserCheck size={15} className="text-primary" />}
        />

        <SummaryItem
          label="Assigned Users"
          value={totalAssignedUsers}
          description="Users across roles"
          icon={<Users size={15} className="text-primary" />}
        />
      </div>
    </div>
  )
}

type SummaryItemProps = {
  label: string
  value: number
  description: string
  icon: React.ReactNode
}

function SummaryItem({
  label,
  value,
  description,
  icon,
}: SummaryItemProps) {
  return (
    <div className="rounded-control border border-border/60 bg-surface/60 p-3">
      <div className="flex items-center justify-between text-muted">
        <span className="text-xs font-medium">{label}</span>
        {icon}
      </div>

      <p className="mt-2 text-2xl font-bold text-foreground-strong">
        {value}
      </p>

      <p className="mt-0.5 text-[11px] text-muted">{description}</p>
    </div>
  )
}
