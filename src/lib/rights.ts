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
  DEPARTMENTS_DELETE: 'departments.delete',
  BATCHES_VIEW: 'batches.view',
  BATCHES_CREATE: 'batches.create',
  BATCHES_EDIT: 'batches.edit',
  BATCHES_DEACTIVATE: 'batches.deactivate',
  BATCHES_DELETE: 'batches.delete',
  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_EDIT: 'users.edit',
  USERS_DEACTIVATE: 'users.deactivate',
  USERS_DELETE: 'users.delete',
  USERS_RESET_PASSWORD: 'users.reset_password',
  ROLES_VIEW: 'roles.view',
  ROLES_CREATE: 'roles.create',
  ROLES_EDIT: 'roles.edit',
  ROLES_MODULES_EDIT: 'roles.modules.edit',
  ROLES_DEACTIVATE: 'roles.deactivate',
  ROLES_DELETE: 'roles.delete',
  ROLES_ASSIGN: 'roles.assign',
  CUSTOM_MODULES_VIEW: 'custom_modules.view',
  CUSTOM_MODULES_CREATE: 'custom_modules.create',
  CUSTOM_MODULES_EDIT: 'custom_modules.edit',
  CUSTOM_MODULES_DELETE: 'custom_modules.delete',
  CUSTOM_MODULES_APPROVE_ADDITIONS: 'custom_modules.approve_additions',
  ATTENDANCE_VIEW: 'attendance.view',
  ATTENDANCE_MARK: 'attendance.mark',
  ATTENDANCE_VIEW_SELF: 'attendance.view_self',
  MODULE_REQUESTS_CREATE: 'module_requests.create',
  AUDIT_LOGS_VIEW: 'audit_logs.view',

  // Platform admin rights
  PLATFORM_ORGS_VIEW: 'platform.orgs.view',
  PLATFORM_CATALOG_VIEW: 'platform.catalog.view',
  PLATFORM_CEILINGS_EDIT: 'platform.ceilings.edit',
  PLATFORM_MODULE_REQUESTS_REVIEW: 'platform.module_requests.review',
  PLATFORM_ROLES_EDIT: 'platform.roles.edit',
  PLATFORM_ROLES_ASSIGN: 'platform.roles.assign',
  PLATFORM_USERS_EDIT: 'platform.users.edit',
  PLATFORM_CUSTOM_MODULES_EDIT: 'platform.custom_modules.edit',
  PLATFORM_LEADS_VIEW: 'platform.leads.view',
  PLATFORM_LEADS_EDIT: 'platform.leads.edit',
  PLATFORM_LEADS_ERASE: 'platform.leads.erase',
  PLATFORM_PLANS_VIEW: 'platform.plans.view',
  PLATFORM_PLANS_EDIT: 'platform.plans.edit',
  ORG_PROFILE_VIEW: 'org.profile.view',

} as const satisfies Record<string, RightCode>

export type CeilingTier = 'empty' | 'limited' | 'full'

export type ModuleAudiencePolicy = 'staff_only' | 'student_only' | 'both'

export const MODULE_AUDIENCE_POLICY_LABELS: Record<ModuleAudiencePolicy, string> = {
  staff_only: 'Staff Only',
  student_only: 'Student Only',
  both: 'Both Staff & Students',
}

export interface CeilingModuleMeta {
  code: string
  display_name: string
  kind: 'subject' | 'capability'
  category: 'Subjects' | 'Workspace' | 'Administration'
  audience_policy: ModuleAudiencePolicy
}

export const TENANT_CEILING_MODULES: readonly CeilingModuleMeta[] = [
  { code: 'physics', display_name: 'Physics', kind: 'subject', category: 'Subjects', audience_policy: 'both' },
  { code: 'chemistry', display_name: 'Chemistry', kind: 'subject', category: 'Subjects', audience_policy: 'both' },
  { code: 'mathematics', display_name: 'Mathematics', kind: 'subject', category: 'Subjects', audience_policy: 'both' },
  { code: 'biology', display_name: 'Biology', kind: 'subject', category: 'Subjects', audience_policy: 'both' },
  { code: 'tests', display_name: 'Tests & Exams', kind: 'capability', category: 'Workspace', audience_policy: 'both' },
  { code: 'material', display_name: 'Study Material', kind: 'capability', category: 'Workspace', audience_policy: 'both' },
  { code: 'attendance', display_name: 'Attendance', kind: 'capability', category: 'Workspace', audience_policy: 'both' },
  { code: 'departments', display_name: 'Departments', kind: 'capability', category: 'Administration', audience_policy: 'staff_only' },
  { code: 'batches', display_name: 'Batches & Cohorts', kind: 'capability', category: 'Administration', audience_policy: 'staff_only' },
  { code: 'users', display_name: 'Users Directory', kind: 'capability', category: 'Administration', audience_policy: 'staff_only' },
  { code: 'roles', display_name: 'Roles & Rights', kind: 'capability', category: 'Administration', audience_policy: 'staff_only' },
  { code: 'custom_modules', display_name: 'Custom Modules', kind: 'capability', category: 'Administration', audience_policy: 'staff_only' },
  { code: 'module_requests', display_name: 'Module Requests', kind: 'capability', category: 'Administration', audience_policy: 'staff_only' },
  { code: 'audit_logs', display_name: 'Audit Logs', kind: 'capability', category: 'Administration', audience_policy: 'staff_only' },
]

export interface RightSpecification {
  code: RightCode
  label: string
  description: string
  audiences: ReadonlyArray<'super_admin' | 'org_admin' | 'faculty' | 'student' | 'individual'>
}

export const RIGHT_SPECIFICATIONS: Record<string, RightSpecification> = {
  'tests.view': {
    code: 'tests.view',
    label: 'View & Attempt Tests',
    description: 'Access scheduled Prelims & Mains tests, attempt exams, and view results.',
    audiences: ['super_admin', 'org_admin', 'faculty', 'student', 'individual'],
  },
  'tests.schedule': {
    code: 'tests.schedule',
    label: 'Schedule Exams',
    description: 'Assign test windows to cohorts and manage exam calendars.',
    audiences: ['super_admin', 'org_admin', 'faculty'],
  },
  'tests.publish': {
    code: 'tests.publish',
    label: 'Author & Publish Tests',
    description: 'Create question papers, evaluate Mains scripts, and publish grades.',
    audiences: ['super_admin', 'org_admin', 'faculty'],
  },
  'material.view': {
    code: 'material.view',
    label: 'Read Study Material',
    description: 'Browse reference handbooks, syllabus notes, and revision digests.',
    audiences: ['super_admin', 'org_admin', 'faculty', 'student', 'individual'],
  },
  'material.edit': {
    code: 'material.edit',
    label: 'Manage Study Material',
    description: 'Upload, organize, and update academic notes for assigned batches.',
    audiences: ['super_admin', 'org_admin', 'faculty'],
  },
  'attendance.view_self': {
    code: 'attendance.view_self',
    label: 'View Own Attendance',
    description: 'Inspect personal session attendance logs and attendance rate in profile.',
    audiences: ['student'],
  },
  'attendance.view': {
    code: 'attendance.view',
    label: 'View Cohort Attendance',
    description: 'Review cohort attendance history and participation metrics.',
    audiences: ['super_admin', 'org_admin', 'faculty'],
  },
  'attendance.mark': {
    code: 'attendance.mark',
    label: 'Mark & Update Attendance',
    description: 'Record present, absent, or late attendance for students in a batch.',
    audiences: ['super_admin', 'org_admin', 'faculty'],
  },
  'departments.view': {
    code: 'departments.view',
    label: 'View Departments',
    description: 'Inspect academy department hierarchy and faculty allocation.',
    audiences: ['super_admin', 'org_admin', 'faculty'],
  },
  'departments.create': {
    code: 'departments.create',
    label: 'Create Departments',
    description: 'Add new academic departments inside the organization.',
    audiences: ['super_admin', 'org_admin'],
  },
  'departments.edit': {
    code: 'departments.edit',
    label: 'Edit Departments',
    description: 'Rename or update academic department metadata.',
    audiences: ['super_admin', 'org_admin'],
  },
  'departments.deactivate': {
    code: 'departments.deactivate',
    label: 'Activate / Deactivate Departments',
    description: 'Toggle department active status.',
    audiences: ['super_admin', 'org_admin'],
  },
  'departments.delete': {
    code: 'departments.delete',
    label: 'Delete Departments',
    description: 'Permanently remove unused academic departments.',
    audiences: ['super_admin', 'org_admin'],
  },
  'batches.view': {
    code: 'batches.view',
    label: 'View Batches',
    description: 'View active student cohorts and roster summaries.',
    audiences: ['super_admin', 'org_admin', 'faculty'],
  },
  'batches.create': {
    code: 'batches.create',
    label: 'Create Batches',
    description: 'Create new student batches linked to academic departments.',
    audiences: ['super_admin', 'org_admin'],
  },
  'batches.edit': {
    code: 'batches.edit',
    label: 'Edit Batches',
    description: 'Rename batches and change department assignment.',
    audiences: ['super_admin', 'org_admin'],
  },
  'batches.deactivate': {
    code: 'batches.deactivate',
    label: 'Activate / Deactivate Batches',
    description: 'Pause or resume batch enrollment status.',
    audiences: ['super_admin', 'org_admin'],
  },
  'batches.delete': {
    code: 'batches.delete',
    label: 'Delete Batches',
    description: 'Permanently remove archived or empty batches.',
    audiences: ['super_admin', 'org_admin'],
  },
  'users.view': {
    code: 'users.view',
    label: 'View Users Directory',
    description: 'Search and inspect staff, faculty, and student accounts.',
    audiences: ['super_admin', 'org_admin'],
  },
  'users.create': {
    code: 'users.create',
    label: 'Create Users',
    description: 'Onboard staff, faculty, and student users with initial roles.',
    audiences: ['super_admin', 'org_admin'],
  },
  'users.edit': {
    code: 'users.edit',
    label: 'Edit Users',
    description: 'Update user contact info, display name, and employee ID.',
    audiences: ['super_admin', 'org_admin'],
  },
  'users.deactivate': {
    code: 'users.deactivate',
    label: 'Activate / Deactivate Users',
    description: 'Suspend or restore user sign-in access.',
    audiences: ['super_admin', 'org_admin'],
  },
  'users.delete': {
    code: 'users.delete',
    label: 'Delete Users',
    description: 'Permanently remove user records from the directory.',
    audiences: ['super_admin', 'org_admin'],
  },
  'users.reset_password': {
    code: 'users.reset_password',
    label: 'Reset User Passwords',
    description: 'Issue temporary passwords or password reset links.',
    audiences: ['super_admin', 'org_admin'],
  },
  'roles.view': {
    code: 'roles.view',
    label: 'View Roles & Rights',
    description: 'Inspect configured staff and student roles and effective rights.',
    audiences: ['super_admin', 'org_admin'],
  },
  'roles.create': {
    code: 'roles.create',
    label: 'Create Roles',
    description: 'Define new organization roles within module ceiling boundaries.',
    audiences: ['super_admin', 'org_admin'],
  },
  'roles.edit': {
    code: 'roles.edit',
    label: 'Edit Roles',
    description: 'Update role metadata, scopes, and assigned levels.',
    audiences: ['super_admin', 'org_admin'],
  },
  'roles.modules.edit': {
    code: 'roles.modules.edit',
    label: 'Edit Role Modules',
    description: 'Adjust module access tiers assigned to a role.',
    audiences: ['super_admin', 'org_admin'],
  },
  'roles.assign': {
    code: 'roles.assign',
    label: 'Assign Roles',
    description: 'Assign or revoke organization roles on user accounts.',
    audiences: ['super_admin', 'org_admin'],
  },
  'roles.deactivate': {
    code: 'roles.deactivate',
    label: 'Deactivate Roles',
    description: 'Disable custom roles without deleting historical references.',
    audiences: ['super_admin', 'org_admin'],
  },
  'roles.delete': {
    code: 'roles.delete',
    label: 'Delete Roles',
    description: 'Permanently delete unused non-system roles.',
    audiences: ['super_admin', 'org_admin'],
  },
  'custom_modules.view': {
    code: 'custom_modules.view',
    label: 'View Custom Modules',
    description: 'Browse organization-specific right bundles.',
    audiences: ['super_admin', 'org_admin'],
  },
  'custom_modules.create': {
    code: 'custom_modules.create',
    label: 'Create Custom Modules',
    description: 'Build tailored permission bundles from standard module rights.',
    audiences: ['super_admin', 'org_admin'],
  },
  'custom_modules.edit': {
    code: 'custom_modules.edit',
    label: 'Edit Custom Modules',
    description: 'Modify display names, descriptions, and right selections.',
    audiences: ['super_admin', 'org_admin'],
  },
  'custom_modules.delete': {
    code: 'custom_modules.delete',
    label: 'Delete Custom Modules',
    description: 'Permanently delete unused custom modules.',
    audiences: ['super_admin', 'org_admin'],
  },
  'custom_modules.approve_additions': {
    code: 'custom_modules.approve_additions',
    label: 'Approve Pending Rights Additions',
    description: 'Review and adopt newly introduced standard rights into custom modules.',
    audiences: ['super_admin', 'org_admin'],
  },
  'module_requests.create': {
    code: 'module_requests.create',
    label: 'Submit Module Requests',
    description: 'Org Admins submit module ceiling expansion requests to Super Admin for review.',
    audiences: ['org_admin'],
  },
  'audit_logs.view': {
    code: 'audit_logs.view',
    label: 'View Audit Logs',
    description: 'Inspect organization and per-profile governance activity logs.',
    audiences: ['super_admin', 'org_admin'],
  },
  'platform.orgs.view': {
    code: 'platform.orgs.view',
    label: 'View Organizations',
    description: 'Browse all onboarded academies, quotas, and tenant ceiling states.',
    audiences: ['super_admin'],
  },
  'platform.catalog.view': {
    code: 'platform.catalog.view',
    label: 'View Rights Catalog',
    description: 'Inspect platform-wide rights, modules, and reusable entitlement bundles.',
    audiences: ['super_admin'],
  },
  'platform.ceilings.edit': {
    code: 'platform.ceilings.edit',
    label: 'Manage Organization Ceilings & Bundles',
    description: 'Provision academies, configure module ceilings, and create or apply rights bundles.',
    audiences: ['super_admin'],
  },
  'platform.module_requests.review': {
    code: 'platform.module_requests.review',
    label: 'Review Module Requests',
    description: 'Approve or reject academy ceiling expansion requests from Org Admins.',
    audiences: ['super_admin'],
  },
  'platform.roles.edit': {
    code: 'platform.roles.edit',
    label: 'Edit Platform & Tenant Roles',
    description: 'Inspect and adjust cross-tenant role configurations and access levels.',
    audiences: ['super_admin'],
  },
  'platform.roles.assign': {
    code: 'platform.roles.assign',
    label: 'Assign Organization Roles',
    description: 'Grant or update organization role assignments during support interventions.',
    audiences: ['super_admin'],
  },
  'platform.users.edit': {
    code: 'platform.users.edit',
    label: 'Manage Platform & Tenant Users',
    description: 'Provision academy admins and update cross-tenant user directory accounts.',
    audiences: ['super_admin'],
  },
  'platform.custom_modules.edit': {
    code: 'platform.custom_modules.edit',
    label: 'Manage Tenant Custom Modules',
    description: 'Review and govern organization custom modules across the platform.',
    audiences: ['super_admin'],
  },
  'platform.leads.view': {
    code: 'platform.leads.view',
    label: 'View Onboarding Leads',
    description: 'Inspect institutional inquiry submissions and onboarding pipeline status.',
    audiences: ['super_admin'],
  },
  'platform.leads.edit': {
    code: 'platform.leads.edit',
    label: 'Manage Onboarding Leads',
    description: 'Update lead stages, assign owners, and log institutional follow-ups.',
    audiences: ['super_admin'],
  },
  'platform.leads.erase': {
    code: 'platform.leads.erase',
    label: 'Erase Lead Records',
    description: 'Permanently delete institutional lead contact records for compliance.',
    audiences: ['super_admin'],
  },
  'platform.plans.view': {
    code: 'platform.plans.view',
    label: 'View Plans',
    description: 'View and inspect platform subscription plans.',
    audiences: ['super_admin'],
  },
  'platform.plans.edit': {
    code: 'platform.plans.edit',
    label: 'Manage Plans',
    description: 'Create plans, create plan versions, and activate plans.',
    audiences: ['super_admin'],
  },
    'org.profile.view': {
    code: 'org.profile.view',
    label: 'View Organization Profile',
    description: 'View the organization profile, current subscription plan, feature limits and usage.',
    audiences: ['org_admin'],
  },
}

export function resolveModuleAudiencePolicy(
  module: { code?: string; audience_policy?: ModuleAudiencePolicy; levels?: ReadonlyArray<{ audience: string }> },
): ModuleAudiencePolicy {
  if (module.audience_policy) return module.audience_policy
  const levels = module.levels ?? []
  const hasStaff = levels.some((lvl) => lvl.audience.toLowerCase() === 'staff')
  const hasStudent = levels.some((lvl) => lvl.audience.toLowerCase() === 'student')
  if (hasStaff && hasStudent) return 'both'
  if (hasStudent && !hasStaff) return 'student_only'
  if (hasStaff && !hasStudent) return 'staff_only'
  const meta = TENANT_CEILING_MODULES.find((m) => m.code === module.code)
  return meta?.audience_policy ?? 'staff_only'
}

export function moduleAllowsRoleAudience(
  policy: ModuleAudiencePolicy,
  audience: 'staff' | 'student',
): boolean {
  if (policy === 'both') return true
  if (policy === 'staff_only') return audience === 'staff'
  return audience === 'student'
}

export const ACTOR_DISPLAY_ORDER = ['Super Admin', 'Org Admin', 'Faculty', 'Student'] as const

const AUDIENCE_LABEL_MAP: Record<string, string> = {
  super_admin: 'Super Admin',
  org_admin: 'Org Admin',
  faculty: 'Faculty',
  student: 'Student',
}

export function resolveActorsForModule(
  moduleCode: string,
  catalogModules?: ReadonlyArray<{
    code?: string
    audience_policy?: ModuleAudiencePolicy
    levels?: ReadonlyArray<{ audience: string }>
  }>,
): string[] {
  const found = new Set<string>()
  const prefix = `${moduleCode}.`
  for (const spec of Object.values(RIGHT_SPECIFICATIONS)) {
    if (spec.code.startsWith(prefix)) {
      for (const audience of spec.audiences) {
        const label = AUDIENCE_LABEL_MAP[audience]
        if (label) found.add(label)
      }
    }
  }

  if (found.size === 0) {
    const match = catalogModules?.find((m) => m.code === moduleCode)
    const policy = resolveModuleAudiencePolicy(match ?? { code: moduleCode })
    if (policy === 'staff_only' || policy === 'both') {
      found.add('Org Admin')
      found.add('Faculty')
    }
    if (policy === 'student_only' || policy === 'both') {
      found.add('Student')
    }
  }

  return ACTOR_DISPLAY_ORDER.filter((actor) => found.has(actor))
}

export function resolveActorsForModules(
  moduleCodes: readonly string[],
  catalogModules?: ReadonlyArray<{
    code?: string
    audience_policy?: ModuleAudiencePolicy
    levels?: ReadonlyArray<{ audience: string }>
  }>,
): string[] {
  const combined = new Set<string>()
  for (const code of moduleCodes) {
    for (const actor of resolveActorsForModule(code, catalogModules)) {
      combined.add(actor)
    }
  }
  return ACTOR_DISPLAY_ORDER.filter((actor) => combined.has(actor))
}

export function resolveActorsForRight(
  rightCode: string,
  options?: {
    audience?: string
    isPlatform?: boolean
    moduleCode?: string | null
    catalogModules?: ReadonlyArray<{
      code?: string
      audience_policy?: ModuleAudiencePolicy
      levels?: ReadonlyArray<{ audience: string }>
    }>
  },
): string[] {
  if (options?.isPlatform || rightCode.startsWith('platform.')) {
    return ['Super Admin']
  }

  const spec = RIGHT_SPECIFICATIONS[rightCode]
  if (spec) {
    const labels = new Set<string>()
    for (const aud of spec.audiences) {
      if (options?.audience === 'student' && aud !== 'student') continue
      const label = AUDIENCE_LABEL_MAP[aud]
      if (label) labels.add(label)
    }
    if (labels.size > 0) {
      return ACTOR_DISPLAY_ORDER.filter((actor) => labels.has(actor))
    }
  }

  if (options?.audience?.toLowerCase() === 'student') {
    return ['Student']
  }

  const inferredModule =
    options?.moduleCode ??
    (rightCode.includes('.') ? rightCode.slice(0, rightCode.indexOf('.')) : null)
  if (inferredModule) {
    const modActors = resolveActorsForModule(inferredModule, options?.catalogModules)
    if (options?.audience?.toLowerCase() === 'staff') {
      const staffOnly = modActors.filter((actor) => actor !== 'Student')
      if (staffOnly.length > 0) return staffOnly
    }
    if (modActors.length > 0) return modActors
  }

  return ['Org Admin', 'Faculty']
}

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