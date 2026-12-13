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

export const DEMO_ROLE_PRESETS: Array<{
  key: DemoRoleKey
  label: string
  login: string
  password: string
}> = [
  {
    key: 'super_admin',
    label: 'Super Admin',
    login: import.meta.env.VITE_TEST_SUPER_ADMIN_LOGIN || 'superadmin@heftin.edu',
    password: import.meta.env.VITE_TEST_SUPER_ADMIN_PASSWORD || 'superadmin@123',
  },
  {
    key: 'org_admin',
    label: 'Org Admin',
    login: import.meta.env.VITE_TEST_ADMIN_LOGIN || 'admin@heftin.edu',
    password: import.meta.env.VITE_TEST_ADMIN_PASSWORD || 'admin@123',
  },
  {
    key: 'faculty',
    label: 'Faculty',
    login: import.meta.env.VITE_TEST_FACULTY_LOGIN || 'faculty@heftin.edu',
    password: import.meta.env.VITE_TEST_FACULTY_PASSWORD || 'faculty@123',
  },
  {
    key: 'student',
    label: 'Student',
    login: import.meta.env.VITE_TEST_STUDENT_LOGIN || 'student@heftin.edu',
    password: import.meta.env.VITE_TEST_STUDENT_PASSWORD || 'student@123',
  },
  {
    key: 'individual',
    label: 'Individual',
    login: import.meta.env.VITE_TEST_INDIVIDUAL_LOGIN || 'individual@heftin.edu',
    password: import.meta.env.VITE_TEST_INDIVIDUAL_PASSWORD || 'individual@123',
  },
]

const ACCESS_TOKEN_PREFIX = 'dev-access:'
const REFRESH_TOKEN_PREFIX = 'dev-refresh:'

function isEnabled() {
  return APP_ENV.enableTestAuth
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

  const adminLogin = import.meta.env.VITE_TEST_ADMIN_LOGIN || 'admin@heftin.edu'
  const adminPassword = import.meta.env.VITE_TEST_ADMIN_PASSWORD || 'admin@123'

  const studentLogin = import.meta.env.VITE_TEST_STUDENT_LOGIN || 'student@heftin.edu'
  const studentPassword = import.meta.env.VITE_TEST_STUDENT_PASSWORD || 'student@123'

  const facultyLogin = import.meta.env.VITE_TEST_FACULTY_LOGIN || 'faculty@heftin.edu'
  const facultyPassword = import.meta.env.VITE_TEST_FACULTY_PASSWORD || 'faculty@123'

  const superAdminLogin = import.meta.env.VITE_TEST_SUPER_ADMIN_LOGIN || 'superadmin@heftin.edu'
  const superAdminPassword = import.meta.env.VITE_TEST_SUPER_ADMIN_PASSWORD || 'superadmin@123'

  const individualLogin = import.meta.env.VITE_TEST_INDIVIDUAL_LOGIN || 'individual@heftin.edu'
  const individualPassword = import.meta.env.VITE_TEST_INDIVIDUAL_PASSWORD || 'individual@123'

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
          'users.reset_password',
          'roles.view',
          'roles.create',
          'roles.edit',
          'roles.modules.edit',
          'roles.assign',
          'roles.deactivate',
          'departments.view',
          'departments.create',
          'departments.edit',
          'departments.deactivate',
          'batches.view',
          'batches.create',
          'batches.edit',
          'batches.deactivate',
          'custom_modules.view',
          'custom_modules.create',
          'custom_modules.edit',
          'custom_modules.approve_additions',
          'attendance.view',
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
        rights: ['material.view', 'tests.view'],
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
          'users.reset_password',
          'roles.view',
          'roles.create',
          'roles.edit',
          'roles.modules.edit',
          'roles.assign',
          'roles.deactivate',
          'departments.view',
          'departments.create',
          'departments.edit',
          'departments.deactivate',
          'batches.view',
          'batches.create',
          'batches.edit',
          'batches.deactivate',
          'custom_modules.view',
          'custom_modules.create',
          'custom_modules.edit',
          'custom_modules.approve_additions',
          'attendance.view',
          'material.view',
          'material.edit',
          'tests.view',
          'tests.schedule',
          'tests.publish',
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

function applyOverrides(account: DevelopmentAccount): DevelopmentAccount {
  const overrides = readProfileOverrides()[account.user.id]
  if (!overrides) return account
  return {
    ...account,
    user: {
      ...account.user,
      ...overrides,
      profile: overrides.profile ?? account.user.profile,
    },
  }
}

function getAccounts(): DevelopmentAccount[] {
  if (!isEnabled()) return []
  if (!cachedSeeded) {
    cachedSeeded = buildSeededAccounts()
  }
  const individuals = readStoredIndividuals()
  return [...cachedSeeded, ...individuals].map(applyOverrides)
}

function findAccountByToken(token: string | null | undefined, prefix: string) {
  if (!token?.startsWith(prefix)) return undefined
  const userId = token.slice(prefix.length)
  return getAccounts().find((account) => account.user.id === userId)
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

  login(payload: LoginRequest): AuthEnvelope<AuthLoginPayload> | null {
    const normalizedLogin = payload.login.trim().toLocaleLowerCase()
    const accounts = getAccounts()
    const exactMatch = accounts.find(
      (candidate) =>
        candidate.login.toLocaleLowerCase() === normalizedLogin &&
        candidate.password === payload.password,
    )
    if (exactMatch) {
      if (exactMatch.verified === false) {
        throw new Error('Please verify your email address before signing in.')
      }
      return createLoginPayload(exactMatch)
    }

    const aliasMap: Record<string, DemoRoleKey> = {
      'superadmin@example.com': 'super_admin',
      'admin@example.com': 'org_admin',
      'faculty@example.com': 'faculty',
      'student@example.com': 'student',
      'individual@example.com': 'individual',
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

    const updatedUser: AuthUser = {
      ...account.user,
      full_name: payload.full_name?.trim() || account.user.full_name,
      mobile: payload.mobile !== undefined ? payload.mobile : account.user.mobile,
      subjects:
        payload.preferred_subjects.length > 0
          ? payload.preferred_subjects.map((subj) => ({
              code: subj.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
              display_name: subj,
              as: 'student',
            }))
          : account.user.subjects,
      profile: {
        target_exam: payload.target_exam,
        target_year: payload.target_year,
        preferred_subjects: payload.preferred_subjects,
        study_hours_per_week: payload.study_hours_per_week,
        city: payload.city.trim(),
        bio: payload.bio?.trim() || '',
        email_verified: true,
        profile_completed: true,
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