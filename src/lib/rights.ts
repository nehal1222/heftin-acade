import type { AuthAccess, AuthSubject, RightCode } from '@/types/auth'
import type { CeilingModuleItem, ModuleRecord } from '@/types/org'

export const RIGHTS = {
  // Route rights below are from Swagger, unverified against GET /rights/.
  TESTS_VIEW: 'tests.view',
  TESTS_SCHEDULE: 'tests.schedule',
  TESTS_PUBLISH: 'tests.publish',
  MATERIAL_VIEW: 'material.view',
  MATERIAL_EDIT: 'material.edit',
  DEPARTMENTS_VIEW: 'departments.view',
  DEPARTMENTS_CREATE: 'departments.create',
  DEPARTMENTS_EDIT: 'departments.edit',
  DEPARTMENTS_DEACTIVATE: 'departments.deactivate',
  BATCHES_VIEW: 'batches.view',
  BATCHES_CREATE: 'batches.create',
  BATCHES_EDIT: 'batches.edit',
  BATCHES_DEACTIVATE: 'batches.deactivate',
  BATCHES_ENROLL_STUDENTS: 'batches.enroll_students',
  BATCHES_REMOVE_STUDENTS: 'batches.remove_students',
  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_EDIT: 'users.edit',
  USERS_DEACTIVATE: 'users.deactivate',
  USERS_RESET_PASSWORD: 'users.reset_password',
  ROLES_VIEW: 'roles.view',
  ROLES_CREATE: 'roles.create',
  ROLES_EDIT: 'roles.edit',
  ROLES_MODULES_EDIT: 'roles.modules.edit',
  ROLES_DEACTIVATE: 'roles.deactivate',
  ROLES_ASSIGN: 'roles.assign',
  CUSTOM_MODULES_VIEW: 'custom_modules.view',
  CUSTOM_MODULES_CREATE: 'custom_modules.create',
  CUSTOM_MODULES_EDIT: 'custom_modules.edit',
  CUSTOM_MODULES_APPROVE_ADDITIONS: 'custom_modules.approve_additions',
  ATTENDANCE_VIEW: 'attendance.view',
  MODULE_REQUESTS_CREATE: 'module_requests.create',
  AUDIT_LOGS_VIEW: 'audit_logs.view',

  // Platform admin rights
  PLATFORM_ORGS_VIEW: 'platform.orgs.view',
  PLATFORM_CATALOG_VIEW: 'platform.catalog.view',
  PLATFORM_CEILINGS_EDIT: 'platform.ceilings.edit',
  PLATFORM_ROLES_EDIT: 'platform.roles.edit',
  PLATFORM_ROLES_ASSIGN: 'platform.roles.assign',
  PLATFORM_USERS_EDIT: 'platform.users.edit',
  PLATFORM_CUSTOM_MODULES_EDIT: 'platform.custom_modules.edit',
  PLATFORM_LEADS_VIEW: 'platform.leads.view',
  PLATFORM_LEADS_EDIT: 'platform.leads.edit',
  PLATFORM_LEADS_ERASE: 'platform.leads.erase',

} as const satisfies Record<string, RightCode>

export type CeilingTier = 'empty' | 'limited' | 'full'

export interface CeilingModuleMeta {
  code: string
  display_name: string
  kind: 'subject' | 'capability'
  category: 'Subjects' | 'Workspace' | 'Administration'
}

export const TENANT_CEILING_MODULES: readonly CeilingModuleMeta[] = [
  { code: 'physics', display_name: 'Physics', kind: 'subject', category: 'Subjects' },
  { code: 'chemistry', display_name: 'Chemistry', kind: 'subject', category: 'Subjects' },
  { code: 'mathematics', display_name: 'Mathematics', kind: 'subject', category: 'Subjects' },
  { code: 'biology', display_name: 'Biology', kind: 'subject', category: 'Subjects' },
  { code: 'tests', display_name: 'Tests & Exams', kind: 'capability', category: 'Workspace' },
  { code: 'material', display_name: 'Study Material', kind: 'capability', category: 'Workspace' },
  { code: 'attendance', display_name: 'Attendance', kind: 'capability', category: 'Workspace' },
  { code: 'departments', display_name: 'Departments', kind: 'capability', category: 'Administration' },
  { code: 'batches', display_name: 'Batches & Cohorts', kind: 'capability', category: 'Administration' },
  { code: 'users', display_name: 'Users Directory', kind: 'capability', category: 'Administration' },
  { code: 'roles', display_name: 'Roles & Rights', kind: 'capability', category: 'Administration' },
  { code: 'custom_modules', display_name: 'Custom Modules', kind: 'capability', category: 'Administration' },
  { code: 'module_requests', display_name: 'Module Requests', kind: 'capability', category: 'Administration' },
  { code: 'audit_logs', display_name: 'Audit Logs', kind: 'capability', category: 'Administration' },
]

export const ALL_TENANT_MODULE_CODES: readonly string[] = TENANT_CEILING_MODULES.map(
  (module) => module.code,
)

/** @deprecated Prefer TENANT_CEILING_MODULES */
export const CEILING_MODULES = TENANT_CEILING_MODULES

/** @deprecated Prefer ALL_TENANT_MODULE_CODES */
export const ALL_MODULE_RIGHTS: readonly RightCode[] = [
  RIGHTS.TESTS_VIEW,
  RIGHTS.MATERIAL_VIEW,
  RIGHTS.ATTENDANCE_VIEW,
  RIGHTS.DEPARTMENTS_VIEW,
  RIGHTS.BATCHES_VIEW,
  RIGHTS.USERS_VIEW,
  RIGHTS.ROLES_VIEW,
  RIGHTS.CUSTOM_MODULES_VIEW,
]

export function hasRight(rights: readonly RightCode[], required: RightCode): boolean {
  return rights.includes(required)
}

export function canManagePlatformCeilings(
  rights: readonly RightCode[],
  access?: AuthAccess | null,
): boolean {
  return (
    access?.heftin_admin === true &&
    hasRight(rights, RIGHTS.PLATFORM_CEILINGS_EDIT)
  )
}

export function extractTenantModuleCodesFromRights(rights: readonly RightCode[]): string[] {
  const codes = new Set<string>()
  for (const right of rights) {
    const dotIndex = right.indexOf('.')
    if (dotIndex <= 0) continue
    const prefix = right.slice(0, dotIndex)
    if (prefix === 'platform') continue
    codes.add(prefix)
  }
  return Array.from(codes)
}

export interface ResolveCeilingParams {
  rights?: readonly RightCode[]
  subjects?: readonly AuthSubject[]
  ceilingModules?: readonly (CeilingModuleItem | ModuleRecord)[]
  visibleModules?: readonly ModuleRecord[]
  fullCatalogModules?: readonly ModuleRecord[]
}

export interface ResolvedCeilingState {
  tier: CeilingTier
  grantedCount: number
  totalCount: number
  grantedModuleCodes: string[]
  displayModules: Array<{
    code: string
    display_name: string
    is_granted: boolean
  }>
}

export function resolveCeilingState({
  rights = [],
  subjects = [],
  ceilingModules,
  visibleModules,
  fullCatalogModules,
}: ResolveCeilingParams): ResolvedCeilingState {
  const grantedCodes = new Set<string>()

  if (ceilingModules) {
    for (const mod of ceilingModules) {
      if (mod.is_active !== false && mod.code !== 'platform') {
        grantedCodes.add(mod.code)
      }
    }
  } else {
    if (visibleModules) {
      for (const mod of visibleModules) {
        if (mod.is_active !== false && mod.code !== 'platform') {
          grantedCodes.add(mod.code)
        }
      }
    }

    for (const subj of subjects) {
      if (subj.code && subj.code !== 'platform') {
        grantedCodes.add(subj.code)
      }
    }
    for (const code of extractTenantModuleCodesFromRights(rights)) {
      grantedCodes.add(code)
    }
  }

  // IMPORTANT: Never use a tenant's filtered GET /modules/ list as the full catalog,
  // because GET /modules/ for tenant callers only returns ceiling-visible modules.
  const catalogMap = new Map<string, { code: string; display_name: string }>()

  if (fullCatalogModules && fullCatalogModules.length > 0) {
    for (const mod of fullCatalogModules) {
      if (mod.is_active !== false && mod.code !== 'platform') {
        catalogMap.set(mod.code, {
          code: mod.code,
          display_name: mod.display_name || mod.name || mod.code,
        })
      }
    }
  } else {
    for (const mod of [...(ceilingModules ?? []), ...(visibleModules ?? [])]) {
      if (mod.is_active !== false && mod.code !== 'platform' && !catalogMap.has(mod.code)) {
        catalogMap.set(mod.code, {
          code: mod.code,
          display_name: mod.display_name || mod.code,
        })
      }
    }
    for (const subj of subjects) {
      if (subj.code && subj.code !== 'platform' && !catalogMap.has(subj.code)) {
        catalogMap.set(subj.code, {
          code: subj.code,
          display_name: subj.display_name || subj.code,
        })
      }
    }

    for (const code of grantedCodes) {
      if (!catalogMap.has(code)) {
        catalogMap.set(code, { code, display_name: code })
      }
    }

    if (!ceilingModules && grantedCodes.size > 0) {
      for (const meta of TENANT_CEILING_MODULES) {
        if (!catalogMap.has(meta.code)) {
          catalogMap.set(meta.code, {
            code: meta.code,
            display_name: meta.display_name,
          })
        } else {
          const existing = catalogMap.get(meta.code)!
          if (existing.display_name === existing.code) {
            catalogMap.set(meta.code, {
              code: meta.code,
              display_name: meta.display_name,
            })
          }
        }
      }
    }
  }

  const displayModules = Array.from(catalogMap.values()).map((item) => ({
    code: item.code,
    display_name: item.display_name,
    is_granted: grantedCodes.has(item.code),
  }))

  const totalCount = displayModules.length
  const grantedCount = displayModules.filter((item) => item.is_granted).length

  let tier: CeilingTier
  if (grantedCount === 0) {
    tier = 'empty'
  } else if (grantedCount >= totalCount) {
    tier = 'full'
  } else {
    tier = 'limited'
  }

  return {
    tier,
    grantedCount,
    totalCount,
    grantedModuleCodes: Array.from(grantedCodes),
    displayModules,
  }
}

export function getGrantedModuleRights(rights: readonly RightCode[]): RightCode[] {
  return ALL_MODULE_RIGHTS.filter((code) => hasRight(rights, code))
}

export function getCeilingTier(
  rights: readonly RightCode[],
  options?: Omit<ResolveCeilingParams, 'rights'>,
): CeilingTier {
  return resolveCeilingState({ rights, ...options }).tier
}