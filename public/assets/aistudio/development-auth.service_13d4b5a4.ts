import type {
  AuthLoginPayload,
  AuthEnvelope,
  AuthRightGroup,
  AuthSessionData,
  AuthUser,
  LoginRequest,
  RefreshResponse,
} from '@/types/auth'

type DevelopmentAccount = {
  login: string
  password: string
  user: AuthUser
}

const ACCESS_TOKEN_PREFIX = 'dev-access:'
const REFRESH_TOKEN_PREFIX = 'dev-refresh:'
const LOCAL_TEST_HOSTS = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0']
const IS_LOCAL_DEVELOPMENT_BUILD = import.meta.env.DEV
const IS_FIREBASE_DEVELOPMENT_BUILD =
  import.meta.env.MODE === 'firebase-development' &&
  import.meta.env.VITE_DEPLOYMENT_ENV === 'firebase-development'
const IS_TEST_AUTH_BUILD =
  import.meta.env.VITE_ENABLE_TEST_AUTH === 'true' ||
  (IS_LOCAL_DEVELOPMENT_BUILD && import.meta.env.VITE_ENABLE_TEST_AUTH !== 'false') ||
  IS_FIREBASE_DEVELOPMENT_BUILD

function isEnabled() {
  if (!IS_TEST_AUTH_BUILD) return false

  const currentHost = window.location.hostname.toLocaleLowerCase()
  if (
    IS_LOCAL_DEVELOPMENT_BUILD &&
    (LOCAL_TEST_HOSTS.includes(currentHost) ||
      currentHost.startsWith('192.168.') ||
      currentHost.startsWith('10.') ||
      currentHost.startsWith('172.') ||
      currentHost.endsWith('.local'))
  ) {
    return true
  }

  const configuredHosts = (import.meta.env.VITE_TEST_AUTH_ALLOWED_HOSTS ?? '')
    .split(',')
    .map((host) => host.trim().toLocaleLowerCase())
    .filter(Boolean)

  return (
    IS_FIREBASE_DEVELOPMENT_BUILD &&
    window.location.protocol === 'https:' &&
    configuredHosts.includes(currentHost)
  )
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

function buildAccounts(): DevelopmentAccount[] {
  const organization = {
    id: 'heftin-academy-test-org',
    name: 'Heftin Academy Test Organization',
    display_name: 'Heftin Academy Test Organization',
  }

  const accounts: DevelopmentAccount[] = [
    {
      login: import.meta.env.VITE_TEST_ADMIN_LOGIN ?? '',
      password: import.meta.env.VITE_TEST_ADMIN_PASSWORD ?? '',
      user: {
        id: 'dev-org-admin',
        email: import.meta.env.VITE_TEST_ADMIN_LOGIN ?? '',
        mobile: null,
        full_name: 'Admin Demo',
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
        subjects: [],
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
          'material.view',
          'tests.view',
          'tests.publish',
        ],
        organization,
      },
    },
    {
      login: import.meta.env.VITE_TEST_STUDENT_LOGIN ?? '',
      password: import.meta.env.VITE_TEST_STUDENT_PASSWORD ?? '',
      user: {
        id: 'dev-student',
        email: import.meta.env.VITE_TEST_STUDENT_LOGIN ?? '',
        mobile: null,
        full_name: 'Student Demo',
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
        subjects: [],
        access: {
          heftin_admin: false,
          org_admin: false,
          student: true,
          user: true,
        },
        rights: ['material.view', 'tests.view'],
        organization,
      },
    },
    {
      login: import.meta.env.VITE_TEST_FACULTY_LOGIN ?? 'faculty@example.com',
      password: import.meta.env.VITE_TEST_FACULTY_PASSWORD ?? '',
      user: {
        id: 'dev-faculty',
        email: import.meta.env.VITE_TEST_FACULTY_LOGIN ?? 'faculty@example.com',
        mobile: null,
        full_name: 'Faculty Evaluator Demo',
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
        subjects: [],
        access: {
          heftin_admin: false,
          org_admin: false,
          student: false,
          user: true,
        },
        rights: [
          'material.view',
          'tests.view',
          'tests.publish',
          'batches.view',
          'departments.view',
        ],
        organization,
      },
    },
    {
      login: import.meta.env.VITE_TEST_SUPER_ADMIN_LOGIN ?? '',
      password: import.meta.env.VITE_TEST_SUPER_ADMIN_PASSWORD ?? '',
      user: {
        id: 'dev-super-admin',
        email: import.meta.env.VITE_TEST_SUPER_ADMIN_LOGIN ?? '',
        mobile: null,
        full_name: 'Super Admin Demo',
        status: 'active',
        employee_id: 'EMP-HQ-00',
        must_change_password: false,
        password_change_due_at: null,
        role: null,
        scopes: [],
        subjects: [],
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
          'platform.leads.view',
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
          'material.view',
          'tests.view',
          'tests.publish',
        ],
        organization: null,
      },
    },
    {
      login: import.meta.env.VITE_TEST_INDIVIDUAL_LOGIN ?? '',
      password: import.meta.env.VITE_TEST_INDIVIDUAL_PASSWORD ?? '',
      user: {
        id: 'dev-individual',
        email: import.meta.env.VITE_TEST_INDIVIDUAL_LOGIN ?? 'individual@example.com',
        mobile: null,
        full_name: 'Individual Learner Demo',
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
        subjects: [],
        access: {
          heftin_admin: false,
          org_admin: false,
          student: true,
          user: true,
        },
        rights: ['material.view', 'tests.view'],
        organization: null,
      },
    },
  ]

  return accounts.filter((account) => account.login.trim().length > 0 && account.password.length > 0)
}

let cachedAccounts: DevelopmentAccount[] | null = null

function getAccounts(): DevelopmentAccount[] {
  if (!isEnabled()) return []
  if (!cachedAccounts) {
    cachedAccounts = buildAccounts()
  }
  return cachedAccounts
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

  login(payload: LoginRequest): AuthEnvelope<AuthLoginPayload> | null {
    const normalizedLogin = payload.login.trim().toLocaleLowerCase()
    const account = getAccounts().find(
      (candidate) =>
        candidate.login.toLocaleLowerCase() === normalizedLogin &&
        candidate.password === payload.password,
    )
    return account ? createLoginPayload(account) : null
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

  isAccessToken(accessToken: string | null | undefined) {
    return Boolean(findAccountByToken(accessToken, ACCESS_TOKEN_PREFIX))
  },
}