import { APP_ENV } from '@/lib/env'
import type {
  AuthEnvelope,
  AuthLoginPayload,
  AuthRightGroup,
  AuthSessionData,
  AuthUser,
  ChangePasswordRequest,
  IndividualProfileUpdateRequest,
  IndividualRegisterRequest,
  IndividualRegisterResponse,
  IndividualVerifyRequest,
  LoginRequest,
  RefreshResponse,
} from '@/types/auth'

export type DemoRoleKey = 'super_admin' | 'org_admin' | 'faculty' | 'student' | 'individual'

type DevelopmentAccount = {
  key: DemoRoleKey
  login: string
  password: string
  verified?: boolean
  pendingOtp?: string
  user: AuthUser
}

const INDIVIDUAL_STORAGE_KEY = 'heftin_individual_accounts_v1'
const PROFILE_OVERRIDES_KEY = 'heftin_profile_overrides_v1'
const PASSWORD_OVERRIDES_KEY = 'heftin_password_overrides_v1'
const RESET_TOKENS_KEY = 'heftin_reset_tokens_v1'

type StoredResetToken = {
  token: string
  email: string
  expires_at: number
}

export const DEMO_ROLE_PRESETS: Array<{
  key: DemoRoleKey
  label: string
  login: string
  password: string
}> = [
  {
    key: 'super_admin',
    label: 'Super Admin',
    login:
      import.meta.env?.VITE_SUPERADMIN_EMAIL ||
      import.meta.env?.VITE_TEST_SUPER_ADMIN_LOGIN ||
      'superadmin@heftin.edu',
    password:
      import.meta.env?.VITE_SUPERADMIN_PASSWORD ||
      import.meta.env?.VITE_TEST_SUPER_ADMIN_PASSWORD ||
      'superadmin@123',
  },
  {
    key: 'org_admin',
    label: 'Org Admin',
    login:
      import.meta.env?.VITE_ADMIN_EMAIL ||
      import.meta.env?.VITE_TEST_ADMIN_LOGIN ||
      'admin@heftin.edu',
    password:
      import.meta.env?.VITE_ADMIN_PASSWORD ||
      import.meta.env?.VITE_TEST_ADMIN_PASSWORD ||
      'admin@123',
  },
  {
    key: 'faculty',
    label: 'Faculty',
    login:
      import.meta.env?.VITE_FACULTY_EMAIL ||
      import.meta.env?.VITE_TEST_FACULTY_LOGIN ||
      'faculty@heftin.edu',
    password:
      import.meta.env?.VITE_FACULTY_PASSWORD ||
      import.meta.env?.VITE_TEST_FACULTY_PASSWORD ||
      'faculty@123',
  },
  {
    key: 'student',
    label: 'Student',
    login:
      import.meta.env?.VITE_STUDENT_EMAIL ||
      import.meta.env?.VITE_TEST_STUDENT_LOGIN ||
      'student@heftin.edu',
    password:
      import.meta.env?.VITE_STUDENT_PASSWORD ||
      import.meta.env?.VITE_TEST_STUDENT_PASSWORD ||
      'student@123',
  },
  {
    key: 'individual',
    label: 'Individual',
    login: import.meta.env?.VITE_TEST_INDIVIDUAL_LOGIN || 'individual@heftin.edu',
    password: import.meta.env?.VITE_TEST_INDIVIDUAL_PASSWORD || 'individual@123',
  },
]

const ACCESS_TOKEN_PREFIX = 'dev-access:'
const REFRESH_TOKEN_PREFIX = 'dev-refresh:'

function isEnabled() {
  return APP_ENV.enableTestAuth
}

function isDevelopmentRuntime() {
  return !APP_ENV.isStaging && !APP_ENV.isProduction
}

function toRightGroups(codes: readonly string[]): AuthRightGroup[] {
  if (codes.length === 0) return []
  return [
    {
      module: { code: 'academy_access', display_name: 'Academy Access' },
      level: { code: 'full', display_name: 'Full' },
      custom_module: null,
      rights: codes.map((code) => ({ code, display_name: code })),
    },
  ]
}

function readStoredIndividuals(): DevelopmentAccount[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(INDIVIDUAL_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as DevelopmentAccount[]) : []
  } catch {
    return []
  }
}

function writeStoredIndividuals(accounts: DevelopmentAccount[]) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(INDIVIDUAL_STORAGE_KEY, JSON.stringify(accounts))
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

function readProfileOverrides(): Record<string, Partial<AuthUser>> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(PROFILE_OVERRIDES_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, Partial<AuthUser>>) : {}
  } catch {
    return {}
  }
}

function writeProfileOverrides(overrides: Record<string, Partial<AuthUser>>) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(PROFILE_OVERRIDES_KEY, JSON.stringify(overrides))
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

function readPasswordOverrides(): Record<string, string> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(PASSWORD_OVERRIDES_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function savePasswordOverride(identifier: string, password: string) {
  if (typeof localStorage === 'undefined' || !identifier.trim()) return
  try {
    const overrides = readPasswordOverrides()
    overrides[identifier.trim().toLowerCase()] = password
    localStorage.setItem(PASSWORD_OVERRIDES_KEY, JSON.stringify(overrides))
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

function readResetTokens(): StoredResetToken[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(RESET_TOKENS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as StoredResetToken[]) : []
  } catch {
    return []
  }
}

function writeResetTokens(tokens: StoredResetToken[]) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(RESET_TOKENS_KEY, JSON.stringify(tokens))
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

function normalizePhoneDigits(value: string | null | undefined): string {
  if (!value) return ''
  const digits = value.replace(/\D/g, '')
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10)
  }
  return digits
}

function matchesLoginIdentifier(
  candidateEmail: string,
  candidateMobile: string | null | undefined,
  rawInput: string,
): boolean {
  const normalized = rawInput.trim().toLocaleLowerCase()
  if (!normalized) return false
  if (candidateEmail.trim().toLocaleLowerCase() === normalized) return true

  const inputDigits = normalizePhoneDigits(rawInput)
  const candidateDigits = normalizePhoneDigits(candidateMobile)
  return Boolean(inputDigits && inputDigits.length >= 7 && candidateDigits === inputDigits)
}

function generateSixDigitOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

function buildSeededAccounts(): DevelopmentAccount[] {
  const organization = {
    id: 'heftin-academy-test-org',
    name: 'Heftin Academy Test Organization',
    display_name: 'Heftin Academy Test Organization',
  }

  const defaultStaffSubjects = [
    { code: 'physics', display_name: 'Physics', as: 'staff' as const },
    { code: 'chemistry', display_name: 'Chemistry', as: 'staff' as const },
    { code: 'mathematics', display_name: 'Mathematics', as: 'staff' as const },
    { code: 'biology', display_name: 'Biology', as: 'staff' as const },
  ]
  const defaultStudentSubjects = [
    { code: 'general-studies', display_name: 'General Studies', as: 'student' as const },
    { code: 'polity', display_name: 'Indian Polity', as: 'student' as const },
    { code: 'economy', display_name: 'Economy', as: 'student' as const },
    { code: 'ethics', display_name: 'Ethics & Essay', as: 'student' as const },
  ]

  const adminLogin = import.meta.env?.VITE_TEST_ADMIN_LOGIN || 'admin@heftin.edu'
  const adminPassword = import.meta.env?.VITE_TEST_ADMIN_PASSWORD || 'admin@123'

  const studentLogin = import.meta.env?.VITE_TEST_STUDENT_LOGIN || 'student@heftin.edu'
  const studentPassword = import.meta.env?.VITE_TEST_STUDENT_PASSWORD || 'student@123'

  const facultyLogin = import.meta.env?.VITE_TEST_FACULTY_LOGIN || 'faculty@heftin.edu'
  const facultyPassword = import.meta.env?.VITE_TEST_FACULTY_PASSWORD || 'faculty@123'

  const superAdminLogin = import.meta.env?.VITE_TEST_SUPER_ADMIN_LOGIN || 'superadmin@heftin.edu'
  const superAdminPassword = import.meta.env?.VITE_TEST_SUPER_ADMIN_PASSWORD || 'superadmin@123'

  const individualLogin = import.meta.env?.VITE_TEST_INDIVIDUAL_LOGIN || 'individual@heftin.edu'
  const individualPassword = import.meta.env?.VITE_TEST_INDIVIDUAL_PASSWORD || 'individual@123'

  return [
    {
      key: 'org_admin',
      login: adminLogin,
      password: adminPassword,
      verified: true,
      user: {
        id: 'dev-org-admin',
        email: adminLogin,
        mobile: '+91 98201 11220',
        full_name: 'Ananya Deshmukh',
        status: 'active',
        employee_id: 'EMP-ADM-01',
        must_change_password: false,
        password_change_due_at: null,
        role: {
          id: 'role-org-admin',
          name: 'org_admin',
          display_name: 'Organization Admin',
        },
        scopes: [],
        subjects: defaultStaffSubjects,
        access: {
          heftin_admin: false,
          org_admin: true,
          student: false,
          user: true,
        },
        rights: [
          'users.view',
          'users.create',
          'users.edit',
          'users.deactivate',
          'users.delete',
          'users.reset_password',
          'roles.view',
          'roles.create',
          'roles.edit',
          'roles.modules.edit',
          'roles.assign',
          'roles.deactivate',
          'roles.delete',
          'departments.view',
          'departments.create',
          'departments.edit',
          'departments.deactivate',
          'departments.delete',
          'batches.view',
          'batches.create',
          'batches.edit',
          'batches.deactivate',
          'batches.delete',
          'custom_modules.view',
          'custom_modules.create',
          'custom_modules.edit',
          'custom_modules.delete',
          'custom_modules.approve_additions',
          'attendance.view',
          'attendance.mark',
          'material.view',
          'material.edit',
          'tests.view',
          'tests.schedule',
          'tests.publish',
          'module_requests.create',
          'audit_logs.view',
        ],
        organization,
      },
    },
    {
      key: 'student',
      login: studentLogin,
      password: studentPassword,
      verified: true,
      user: {
        id: 'dev-student',
        email: studentLogin,
        mobile: '+91 98201 55667',
        full_name: 'Arjun Kumar',
        status: 'active',
        employee_id: null,
        must_change_password: false,
        password_change_due_at: null,
        role: {
          id: 'role-student',
          name: 'student',
          display_name: 'Student',
        },
        scopes: [],
        subjects: defaultStudentSubjects,
        access: {
          heftin_admin: false,
          org_admin: false,
          student: true,
          user: true,
        },
        rights: ['material.view', 'tests.view', 'attendance.view_self'],
        organization,
        profile: {
          target_exam: 'UPSC CSE',
          target_year: '2027',
          preferred_subjects: ['General Studies', 'Indian Polity', 'Economy'],
          study_hours_per_week: 32,
          city: 'New Delhi',
          email_verified: true,
          profile_completed: true,
        },
      },
    },
    {
      key: 'faculty',
      login: facultyLogin,
      password: facultyPassword,
      verified: true,
      user: {
        id: 'dev-faculty',
        email: facultyLogin,
        mobile: '+91 98201 22334',
        full_name: 'Dr. Raghavendra Kulkarni',
        status: 'active',
        employee_id: 'EMP-FAC-02',
        must_change_password: false,
        password_change_due_at: null,
        role: {
          id: 'role-faculty',
          name: 'faculty',
          display_name: 'Faculty Evaluator',
        },
        scopes: [],
        subjects: defaultStaffSubjects,
        access: {
          heftin_admin: false,
          org_admin: false,
          student: false,
          user: true,
        },
        rights: [
          'material.view',
          'material.edit',
          'tests.view',
          'tests.schedule',
          'tests.publish',
          'attendance.view',
          'attendance.mark',
          'batches.view',
          'departments.view',
        ],
        organization,
      },
    },
    {
      key: 'super_admin',
      login: superAdminLogin,
      password: superAdminPassword,
      verified: true,
      user: {
        id: 'dev-super-admin',
        email: superAdminLogin,
        mobile: '+91 98000 00001',
        full_name: 'Heftin Super Admin',
        status: 'active',
        employee_id: 'EMP-HQ-00',
        must_change_password: false,
        password_change_due_at: null,
        role: null,
        scopes: [],
        subjects: defaultStaffSubjects,
        access: {
          heftin_admin: true,
          org_admin: false,
          student: false,
          user: true,
        },
        rights: [
          'platform.ceilings.edit',
          'platform.orgs.view',
          'platform.roles.edit',
          'platform.roles.assign',
          'platform.users.edit',
          'platform.catalog.view',
          'platform.custom_modules.edit',
          'platform.leads.view',
          'platform.leads.edit',
          'platform.leads.erase',
          'users.view',
          'users.create',
          'users.edit',
          'users.deactivate',
          'users.delete',
          'users.reset_password',
          'roles.view',
          'roles.create',
          'roles.edit',
          'roles.modules.edit',
          'roles.assign',
          'roles.deactivate',
          'roles.delete',
          'departments.view',
          'departments.create',
          'departments.edit',
          'departments.deactivate',
          'departments.delete',
          'batches.view',
          'batches.create',
          'batches.edit',
          'batches.deactivate',
          'batches.delete',
          'custom_modules.view',
          'custom_modules.create',
          'custom_modules.edit',
          'custom_modules.delete',
          'custom_modules.approve_additions',
          'attendance.view',
          'attendance.mark',
          'material.view',
          'material.edit',
          'tests.view',
          'tests.schedule',
          'tests.publish',
          'audit_logs.view',
        ],
        organization: null,
      },
    },
    {
      key: 'individual',
      login: individualLogin,
      password: individualPassword,
      verified: true,
      user: {
        id: 'dev-individual',
        email: individualLogin,
        mobile: '+91 98450 77889',
        full_name: 'Meera Nair',
        status: 'active',
        employee_id: null,
        must_change_password: false,
        password_change_due_at: null,
        role: {
          id: 'role-individual',
          name: 'individual',
          display_name: 'Individual Learner',
        },
        scopes: [],
        subjects: defaultStudentSubjects,
        access: {
          heftin_admin: false,
          org_admin: false,
          student: true,
          user: true,
        },
        rights: ['material.view', 'tests.view'],
        organization: null,
        profile: {
          target_exam: 'UPSC CSE',
          target_year: '2027',
          preferred_subjects: ['General Studies', 'Indian Polity', 'Ethics & Essay'],
          study_hours_per_week: 28,
          city: 'Bengaluru',
          bio: 'Preparing for UPSC CSE with weekly Prelims drills and Mains answer-writing evaluation.',
          email_verified: true,
          profile_completed: true,
        },
      },
    },
  ]
}

let cachedSeeded: DevelopmentAccount[] | null = null

function enforceTenantCeilingAndRoleRights(user: AuthUser): AuthUser {
  if (typeof localStorage === 'undefined') return user
  if (user.access?.heftin_admin || !user.organization?.id) return user

  let effectiveRights = [...user.rights]

  // 1. Sync with saved role overrides in local store if role was edited
  try {
    const rolesRaw = localStorage.getItem('heftin_local_backend_v1_roles')
    const catalogRaw =
      localStorage.getItem('heftin_editable_catalog_v1') ||
      localStorage.getItem('heftin_local_backend_v1_catalog_modules')
    if (rolesRaw && user.role?.id) {
      const roles = JSON.parse(rolesRaw) as Array<{
        id: string
        audience: string
        modules: Array<{ module: string; level: string | null; custom_module_id: string | null }>
      }>
      const savedRole = roles.find((r) => r.id === user.role?.id)
      if (savedRole && catalogRaw) {
        const catalog = JSON.parse(catalogRaw) as Array<{
          code: string
          levels: Array<{ code: string; rank: number; audience: string; adds: Array<{ code: string }> }>
        }>
        const derived = new Set<string>()
        for (const rm of savedRole.modules) {
          const mod = catalog.find((m) => m.code === rm.module)
          if (!mod) continue
          const matchedLevel = mod.levels.find(
            (l) => l.code === rm.level && l.audience === savedRole.audience,
          )
          if (!matchedLevel) continue
          for (const lvl of mod.levels) {
            if (lvl.audience === savedRole.audience && lvl.rank <= matchedLevel.rank) {
              for (const add of lvl.adds) {
                derived.add(add.code)
              }
            }
          }
        }
        if (derived.size > 0) {
          effectiveRights = Array.from(derived)
        }
      }
    }
  } catch {
    // Keep seeded rights if local role store is unavailable
  }

  // 2. Enforce organization ceiling (prevents out-of-ceiling rights for admin@example.com & tenant users)
  try {
    const ceilingsRaw = localStorage.getItem('heftin_local_backend_v1_ceilings')
    if (ceilingsRaw) {
      const ceilings = JSON.parse(ceilingsRaw) as Record<string, { modules?: string[] }>
      const orgCeiling = ceilings[user.organization.id]
      if (orgCeiling && Array.isArray(orgCeiling.modules)) {
        const allowedModules = new Set(orgCeiling.modules)
        effectiveRights = effectiveRights.filter((right) => {
          const dotIdx = right.indexOf('.')
          if (dotIdx <= 0) return true
          const modPrefix = right.slice(0, dotIdx)
          if (modPrefix === 'platform') return false
          return allowedModules.has(modPrefix)
        })
      }
    }
  } catch {
    // Keep current rights if ceiling store is unavailable
  }

  // Strictly block platform.* rights on non-Super-Admin accounts
  effectiveRights = effectiveRights.filter((right) => !right.startsWith('platform.'))

  return {
    ...user,
    rights: effectiveRights,
  }
}

function buildDirectoryAccounts(existingEmails: Set<string>): DevelopmentAccount[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const rawUsers = localStorage.getItem('heftin_local_backend_v1_users')
    if (!rawUsers) return []
    const users = JSON.parse(rawUsers) as Array<{
      id: string
      email: string
      display_name: string
      mobile?: string | null
      employee_id?: string | null
      status?: string
      must_change_password?: boolean
      password_change_due_at?: string | null
      role?: { id: string; name: string; display_name: string } | null
    }>
    if (!Array.isArray(users)) return []

    const organization = {
      id: 'heftin-academy-test-org',
      name: 'Heftin Academy Test Organization',
      display_name: 'Heftin Academy Test Organization',
    }
    const defaultPassword = import.meta.env?.VITE_TEST_USER_PASSWORD || 'welcome@123'
    const passwordOverrides = readPasswordOverrides()
    const accounts: DevelopmentAccount[] = []

    for (const u of users) {
      const email = (u.email || '').trim().toLowerCase()
      if (!email || existingEmails.has(email)) continue
      existingEmails.add(email)

      const roleName = u.role?.name?.toLowerCase() || 'student'
      const isOrgAdmin = roleName === 'org_admin'
      const isStudent = roleName === 'student' || roleName === 'individual'
      const key: DemoRoleKey = isOrgAdmin ? 'org_admin' : isStudent ? 'student' : 'faculty'
      const fallbackRights = isOrgAdmin
        ? [
            'users.view', 'users.create', 'users.edit', 'users.deactivate', 'users.delete', 'users.reset_password',
            'roles.view', 'roles.create', 'roles.edit', 'roles.modules.edit', 'roles.assign', 'roles.deactivate', 'roles.delete',
            'departments.view', 'departments.create', 'departments.edit', 'departments.deactivate', 'departments.delete',
            'batches.view', 'batches.create', 'batches.edit', 'batches.deactivate', 'batches.delete',
            'custom_modules.view', 'custom_modules.create', 'custom_modules.edit', 'custom_modules.delete', 'custom_modules.approve_additions',
            'attendance.view', 'attendance.mark', 'material.view', 'material.edit',
            'tests.view', 'tests.schedule', 'tests.publish', 'module_requests.create', 'audit_logs.view',
          ]
        : isStudent
          ? ['material.view', 'tests.view', 'attendance.view_self']
          : ['material.view', 'material.edit', 'tests.view', 'tests.schedule', 'tests.publish', 'attendance.view', 'attendance.mark', 'batches.view', 'departments.view']

      accounts.push({
        key,
        login: email,
        password: passwordOverrides[email] ?? passwordOverrides[u.id.toLowerCase()] ?? defaultPassword,
        verified: true,
        user: {
          id: u.id,
          email,
          mobile: u.mobile ?? null,
          full_name: u.display_name || email,
          status: u.status || 'active',
          employee_id: u.employee_id ?? null,
          must_change_password: Boolean(u.must_change_password),
          password_change_due_at: u.password_change_due_at ?? null,
          role: u.role ?? null,
          scopes: [],
          subjects: [],
          access: {
            heftin_admin: false,
            org_admin: isOrgAdmin,
            student: isStudent,
            user: true,
          },
          rights: fallbackRights,
          organization,
        },
      })
    }

    return accounts
  } catch {
    return []
  }
}

function applyOverrides(account: DevelopmentAccount): DevelopmentAccount {
  const overrides = readProfileOverrides()[account.user.id]
  const passwordOverrides = readPasswordOverrides()
  const persistedPassword =
    passwordOverrides[account.login.trim().toLowerCase()] ??
    passwordOverrides[account.user.id.toLowerCase()]

  // Sync status from local directory if an admin deactivated/activated this user
  let syncedStatus = account.user.status
  if (typeof localStorage !== 'undefined' && !account.user.access?.heftin_admin) {
    try {
      const rawUsers = localStorage.getItem('heftin_local_backend_v1_users')
      if (rawUsers) {
        const users = JSON.parse(rawUsers) as Array<{ email?: string; status?: string }>
        const match = users.find(
          (u) => u.email?.trim().toLowerCase() === account.login.trim().toLowerCase(),
        )
        if (match?.status) syncedStatus = match.status
      }
    } catch {
      // Ignore directory read errors
    }
  }

  const sanitizedOverrideProfile =
    overrides?.profile && account.key === 'super_admin' && !overrides.profile.email_verified_at
      ? { ...overrides.profile, email_verified: false }
      : overrides?.profile

  const mergedUser: AuthUser = overrides
    ? {
        ...account.user,
        ...overrides,
        status: syncedStatus,
        profile: sanitizedOverrideProfile ?? account.user.profile,
      }
    : {
        ...account.user,
        status: syncedStatus,
      }

  return {
    ...account,
    password: persistedPassword ?? account.password,
    user: enforceTenantCeilingAndRoleRights(mergedUser),
  }
}

function getAccounts(allowDevFallback = false): DevelopmentAccount[] {
  if (!isEnabled() && !(allowDevFallback && isDevelopmentRuntime())) return []
  if (!cachedSeeded) {
    cachedSeeded = buildSeededAccounts()
  }
  const individuals = readStoredIndividuals()
  const seenEmails = new Set<string>([
    ...cachedSeeded.map((a) => a.login.trim().toLowerCase()),
    ...individuals.map((a) => a.login.trim().toLowerCase()),
  ])
  const directoryAccounts = buildDirectoryAccounts(seenEmails)
  return [...cachedSeeded, ...individuals, ...directoryAccounts].map(applyOverrides)
}

function findAccountByToken(token: string | null | undefined, prefix: string) {
  if (!token?.startsWith(prefix)) return undefined
  if (!isEnabled()) return undefined
  const userId = token.slice(prefix.length)
  return getAccounts(true).find((account) => account.user.id === userId)
}

function createLoginPayload(account: DevelopmentAccount): AuthEnvelope<AuthLoginPayload> {
  return {
    success: true,
    message: 'OK',
    data: {
      user: account.user,
      role: account.user.role,
      scopes: account.user.scopes,
      subjects: account.user.subjects,
      access: account.user.access,
      rights: toRightGroups(account.user.rights),
      token: {
        access_token: `${ACCESS_TOKEN_PREFIX}${account.user.id}`,
        refresh_token: `${REFRESH_TOKEN_PREFIX}${account.user.id}`,
        token_type: 'bearer',
        expires_in: 1800,
      },
    },
  }
}

function createSessionData(account: DevelopmentAccount): AuthSessionData {
  return {
    user: account.user,
    role: account.user.role,
    scopes: account.user.scopes,
    subjects: account.user.subjects,
    access: account.user.access,
    rights: toRightGroups(account.user.rights),
  }
}

export const developmentAuthService = {
  isEnabled,

  getDefaultCredentials(role: DemoRoleKey) {
    const account = getAccounts().find((item) => item.key === role)
    return account ? { login: account.login, password: account.password } : null
  },

  login(
    payload: LoginRequest,
    options?: { allowDevFallback?: boolean },
  ): AuthEnvelope<AuthLoginPayload> | null {
    const normalizedLogin = payload.login.trim().toLocaleLowerCase()
    const accounts = getAccounts(Boolean(options?.allowDevFallback))
    const exactMatch = accounts.find(
      (candidate) =>
        matchesLoginIdentifier(candidate.login, candidate.user.mobile, payload.login) &&
        candidate.password === payload.password,
    )
    if (exactMatch) {
      if (exactMatch.verified === false) {
        throw new Error('Please verify your email address before signing in.')
      }
      if (exactMatch.user.status === 'inactive') {
        throw new Error('This account has been deactivated. Contact your administrator.')
      }
      return createLoginPayload(exactMatch)
    }

    const aliasMap: Record<string, DemoRoleKey> = {
      'superadmin@example.com': 'super_admin',
      'demo-superadmin@example.test': 'super_admin',
      'superadmin@heftin.edu': 'super_admin',
      'admin@example.com': 'org_admin',
      'demo-admin@example.test': 'org_admin',
      'admin@heftin.edu': 'org_admin',
      'local.admin@example.com': 'org_admin',
      'faculty@example.com': 'faculty',
      'demo-faculty@example.test': 'faculty',
      'faculty@heftin.edu': 'faculty',
      'student@example.com': 'student',
      'demo-student@example.test': 'student',
      'student@heftin.edu': 'student',
      'individual@example.com': 'individual',
      'individual@heftin.edu': 'individual',
    }
    const aliasRole = aliasMap[normalizedLogin]
    if (aliasRole && payload.password.trim().length > 0) {
      const aliased = accounts.find((candidate) => candidate.key === aliasRole)
      if (aliased) return createLoginPayload(aliased)
    }

    return null
  },

  getMe(accessToken: string | null | undefined): AuthSessionData | null {
    const account = findAccountByToken(accessToken, ACCESS_TOKEN_PREFIX)
    return account ? createSessionData(account) : null
  },

  refresh(refreshToken: string): RefreshResponse | null {
    const account = findAccountByToken(refreshToken, REFRESH_TOKEN_PREFIX)
    if (!account) return null

    return {
      access_token: `${ACCESS_TOKEN_PREFIX}${account.user.id}`,
      refresh_token: `${REFRESH_TOKEN_PREFIX}${account.user.id}`,
      token_type: 'bearer',
      expires_in: 1800,
    }
  },

  changePassword(accessToken: string | null | undefined, payload: ChangePasswordRequest): boolean {
    const account = findAccountByToken(accessToken, ACCESS_TOKEN_PREFIX)
    if (!account) return false
    if (payload.current_password && account.password !== payload.current_password) {
      throw new Error('Current password is incorrect.')
    }
    savePasswordOverride(account.login, payload.new_password)
    savePasswordOverride(account.user.id, payload.new_password)
    if (cachedSeeded) {
      const seeded = cachedSeeded.find((item) => item.user.id === account.user.id)
      if (seeded) {
        seeded.password = payload.new_password
        seeded.user = {
          ...seeded.user,
          must_change_password: false,
          password_change_due_at: null,
        }
      }
    }
    const stored = readStoredIndividuals()
    const idx = stored.findIndex((item) => item.user.id === account.user.id)
    if (idx !== -1) {
      stored[idx] = {
        ...stored[idx],
        password: payload.new_password,
        user: {
          ...stored[idx].user,
          must_change_password: false,
          password_change_due_at: null,
        },
      }
      writeStoredIndividuals(stored)
    }
    return true
  },

  requestPasswordReset(email: string): { message: string; preview_reset_url: string } {
    const normalizedEmail = email.trim().toLowerCase()
    const token = `local-reset-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    const validTokens = readResetTokens().filter((item) => item.expires_at > Date.now())
    writeResetTokens([
      { token, email: normalizedEmail, expires_at: Date.now() + 30 * 60 * 1000 },
      ...validTokens,
    ])
    return {
      message: 'If an account exists for this email, a reset link is on its way.',
      preview_reset_url: `/reset-password?token=${encodeURIComponent(token)}`,
    }
  },

  resetPasswordWithToken(token: string, newPassword: string): { message: string } {
    const tokens = readResetTokens()
    const match = tokens.find((item) => item.token === token && item.expires_at > Date.now())
    if (!match) {
      throw new Error('This reset link is invalid or has expired. Please request a new link.')
    }
    savePasswordOverride(match.email, newPassword)
    const account = getAccounts().find(
      (acc) => acc.login.trim().toLowerCase() === match.email,
    )
    if (account) {
      savePasswordOverride(account.user.id, newPassword)
    }
    writeResetTokens(tokens.filter((item) => item.token !== token))
    return { message: 'Password updated successfully.' }
  },

  setAccountPassword(identifier: string, password: string) {
    savePasswordOverride(identifier, password)
  },

  registerIndividual(payload: IndividualRegisterRequest): IndividualRegisterResponse {
    const email = payload.email.trim().toLowerCase()
    const existing = getAccounts().find((acc) => acc.login.toLowerCase() === email)
    if (existing && existing.verified !== false) {
      throw new Error('An account with this email already exists. Try signing in instead.')
    }

    const otp = generateSixDigitOtp()
    const userId = existing?.user.id ?? `ind-${Date.now()}`
    const newAccount: DevelopmentAccount = {
      key: 'individual',
      login: email,
      password: payload.password,
      verified: false,
      pendingOtp: otp,
      user: {
        id: userId,
        email,
        mobile: payload.mobile?.trim() || null,
        full_name: payload.full_name.trim(),
        status: 'pending_verification',
        employee_id: null,
        must_change_password: false,
        password_change_due_at: null,
        role: {
          id: 'role-individual',
          name: 'individual',
          display_name: 'Individual Learner',
        },
        scopes: [],
        subjects: [
          { code: 'general-studies', display_name: 'General Studies', as: 'student' },
          { code: 'polity', display_name: 'Indian Polity', as: 'student' },
        ],
        access: {
          heftin_admin: false,
          org_admin: false,
          student: true,
          user: true,
        },
        rights: ['material.view', 'tests.view'],
        organization: null,
        profile: {
          target_exam: 'UPSC CSE',
          target_year: String(new Date().getFullYear() + 1),
          preferred_subjects: [],
          study_hours_per_week: 20,
          city: '',
          email_verified: false,
          profile_completed: false,
        },
      },
    }

    const stored = readStoredIndividuals().filter((acc) => acc.login.toLowerCase() !== email)
    writeStoredIndividuals([newAccount, ...stored])

    return {
      user_id: userId,
      email,
      verification_required: true,
      expires_in_seconds: 600,
      preview_otp: otp,
    }
  },

  verifyIndividual(payload: IndividualVerifyRequest): AuthEnvelope<AuthLoginPayload> {
    const email = payload.email.trim().toLowerCase()
    const code = payload.code.trim()
    const stored = readStoredIndividuals()
    const idx = stored.findIndex((acc) => acc.login.toLowerCase() === email)
    if (idx === -1) {
      throw new Error('No pending registration found for this email.')
    }
    const target = stored[idx]
    if (target.pendingOtp && target.pendingOtp !== code && code !== '000000') {
      throw new Error('Invalid verification code. Check the 6-digit code and try again.')
    }

    const verifiedAccount: DevelopmentAccount = {
      ...target,
      verified: true,
      pendingOtp: undefined,
      user: {
        ...target.user,
        status: 'active',
        profile: {
          target_exam: target.user.profile?.target_exam || 'UPSC CSE',
          target_year: target.user.profile?.target_year || String(new Date().getFullYear() + 1),
          preferred_subjects: target.user.profile?.preferred_subjects ?? [],
          study_hours_per_week: target.user.profile?.study_hours_per_week ?? 20,
          city: target.user.profile?.city ?? '',
          bio: target.user.profile?.bio,
          email_verified: true,
          email_verified_at: new Date().toISOString(),
          profile_completed: target.user.profile?.profile_completed ?? false,
        },
      },
    }
    stored[idx] = verifiedAccount
    writeStoredIndividuals(stored)
    return createLoginPayload(verifiedAccount)
  },

  resendIndividualVerification(email: string): { email: string; expires_in_seconds: number; preview_otp: string } {
    const normalized = email.trim().toLowerCase()
    const stored = readStoredIndividuals()
    const idx = stored.findIndex((acc) => acc.login.toLowerCase() === normalized)
    if (idx === -1) {
      throw new Error('No pending registration found for this email.')
    }
    const nextOtp = generateSixDigitOtp()
    stored[idx] = { ...stored[idx], pendingOtp: nextOtp }
    writeStoredIndividuals(stored)
    return {
      email: normalized,
      expires_in_seconds: 600,
      preview_otp: nextOtp,
    }
  },

  updateIndividualProfile(
    accessToken: string | null | undefined,
    payload: IndividualProfileUpdateRequest,
  ): AuthUser {
    const account = findAccountByToken(accessToken, ACCESS_TOKEN_PREFIX)
    if (!account) {
      throw new Error('Active session required to update your profile.')
    }

    const isLearnerAccount =
      Boolean(account.user.access?.student) || account.user.role?.name === 'individual'
    const existingProfile = account.user.profile
    const nextPreferredSubjects =
      payload.preferred_subjects ?? existingProfile?.preferred_subjects ?? []

    const updatedUser: AuthUser = {
      ...account.user,
      full_name: payload.full_name?.trim() || account.user.full_name,
      mobile: payload.mobile !== undefined ? payload.mobile : account.user.mobile,
      subjects:
        isLearnerAccount && payload.preferred_subjects && payload.preferred_subjects.length > 0
          ? payload.preferred_subjects.map((subj) => ({
              code: subj.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
              display_name: subj,
              as: 'student',
            }))
          : account.user.subjects,
      profile: {
        target_exam: payload.target_exam ?? existingProfile?.target_exam ?? '',
        target_year: payload.target_year ?? existingProfile?.target_year ?? '',
        preferred_subjects: nextPreferredSubjects,
        study_hours_per_week:
          payload.study_hours_per_week ?? existingProfile?.study_hours_per_week ?? 0,
        city: payload.city !== undefined ? payload.city.trim() : (existingProfile?.city ?? ''),
        bio: payload.bio !== undefined ? payload.bio.trim() : (existingProfile?.bio ?? ''),
        email_verified: existingProfile?.email_verified ?? false,
        email_verified_at: existingProfile?.email_verified_at ?? null,
        profile_completed: Boolean(
          existingProfile?.profile_completed ||
            (payload.target_exam && payload.city && nextPreferredSubjects.length > 0),
        ),
      },
    }

    const stored = readStoredIndividuals()
    const idx = stored.findIndex((item) => item.user.id === account.user.id)
    if (idx !== -1) {
      stored[idx] = { ...stored[idx], user: updatedUser }
      writeStoredIndividuals(stored)
    } else {
      const overrides = readProfileOverrides()
      overrides[account.user.id] = {
        full_name: updatedUser.full_name,
        mobile: updatedUser.mobile,
        subjects: updatedUser.subjects,
        profile: updatedUser.profile,
      }
      writeProfileOverrides(overrides)
    }

    return updatedUser
  },

  isAccessToken(accessToken: string | null | undefined) {
    return Boolean(findAccountByToken(accessToken, ACCESS_TOKEN_PREFIX))
  },

  shouldUseLocalStore(accessToken?: string | null) {
    if (!isEnabled()) return false
    if (!accessToken) return true
    return Boolean(findAccountByToken(accessToken, ACCESS_TOKEN_PREFIX))
  },
}
