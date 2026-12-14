import type { AuthSessionData, RightCode } from '@/types/auth'
import type { Role } from '@/types/roles'

const ROLE_LOCK_POLICY_KEY = 'heftin_role_lock_policies_v1'
export const ROLE_LOCKS_CHANGED_EVENT = 'heftin:role-locks-changed'

export type RoleLockPolicy = {
  is_locked?: boolean
  locked_modules?: string[]
}

function lockPolicyKey(roleId: string, orgId?: string) {
  return `${orgId ?? 'default'}:${roleId}`
}

function roleNamePolicyKey(roleName: string) {
  return `role_name:${roleName.trim().toLowerCase()}`
}

function readLockPolicies(): Record<string, RoleLockPolicy> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(ROLE_LOCK_POLICY_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, RoleLockPolicy>)
      : {}
  } catch {
    return {}
  }
}

function writeLockPolicies(policies: Record<string, RoleLockPolicy>) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(ROLE_LOCK_POLICY_KEY, JSON.stringify(policies))
    window.dispatchEvent(new CustomEvent(ROLE_LOCKS_CHANGED_EVENT))
  } catch {
    // Ignore storage quota or restricted storage errors.
  }
}

export function saveRoleLockPolicy(
  roleId: string,
  patch: RoleLockPolicy,
  options?: { orgId?: string; roleName?: string },
) {
  const all = readLockPolicies()
  const key = lockPolicyKey(roleId, options?.orgId)
  const merged: RoleLockPolicy = { ...all[key], ...patch }
  all[key] = merged

  if (options?.roleName) {
    const nameKey = roleNamePolicyKey(options.roleName)
    all[nameKey] = { ...all[nameKey], ...patch }
  }

  writeLockPolicies(all)
}

export function hydrateRoleWithLockPolicy(role: Role, orgId?: string): Role {
  const all = readLockPolicies()
  const byId = all[lockPolicyKey(role.id, orgId)]
  const byName = role.name ? all[roleNamePolicyKey(role.name)] : undefined
  const policy = byId ?? byName
  const defaultLocked = role.is_system || role.name === 'org_admin'

  return {
    ...role,
    is_locked: policy?.is_locked ?? role.is_locked ?? defaultLocked,
    locked_modules: policy?.locked_modules ?? role.locked_modules ?? [],
  }
}

export function getRightModuleCode(rightCode: RightCode): string | null {
  const dotIndex = rightCode.indexOf('.')
  if (dotIndex <= 0) return null
  return rightCode.slice(0, dotIndex)
}

export function isRightLockedBySuperAdmin(
  rightCode: RightCode,
  lockedModules: readonly string[],
): boolean {
  if (lockedModules.length === 0) return false
  const moduleCode = getRightModuleCode(rightCode)
  if (!moduleCode) return false
  return lockedModules.includes(moduleCode)
}

export function getLockedModulesForSession(
  session: AuthSessionData | null,
): string[] {
  if (!session || session.access?.heftin_admin) {
    return []
  }

  const all = readLockPolicies()
  const locked = new Set<string>()

  const roleId = session.role?.id ?? session.user.role?.id
  const roleName =
    session.role?.name ??
    session.user.role?.name ??
    (session.access.org_admin
      ? 'org_admin'
      : session.access.student
        ? 'student'
        : undefined)

  if (roleId) {
    for (const [key, policy] of Object.entries(all)) {
      if (key.endsWith(`:${roleId}`) && Array.isArray(policy.locked_modules)) {
        for (const mod of policy.locked_modules) locked.add(mod)
      }
    }
  }

  if (roleName) {
    const byName = all[roleNamePolicyKey(roleName)]
    if (Array.isArray(byName?.locked_modules)) {
      for (const mod of byName.locked_modules) locked.add(mod)
    }
  }

  return Array.from(locked)
}
