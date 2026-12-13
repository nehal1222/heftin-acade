import assert from 'node:assert/strict'
import { getApiState } from '../src/lib/api-state.ts'
import { normalizeAuthSessionData } from '../src/lib/auth-envelope.ts'
import { getAvailableCustomModuleRights, validateCustomModuleRights } from '../src/lib/custom-module-utils.ts'
import { ENTITLEMENT_BUNDLES } from '../src/lib/entitlement-bundles.ts'
import { normalizeApiBaseUrl, resolveAppEnv } from '../src/lib/env.ts'
import {
  validateIndividualAccountStep,
  validateLearnerProfileStep,
  validateVerificationCode,
} from '../src/lib/individual-onboarding.ts'
import {
  calculateMainsTotalMarks,
  evaluateMainsRubric,
  validateAnswerSheetFile,
  validateMainsExamInput,
} from '../src/lib/mains-exam-utils.ts'
import { getPasswordChangeHoursLeft, getPasswordChangeState } from '../src/lib/password-change.ts'
import {
  ALL_TENANT_MODULE_CODES,
  canManagePlatformCeilings,
  getCeilingTier,
  RIGHTS,
} from '../src/lib/rights.ts'
import { isReservedRoleName } from '../src/lib/role-name.ts'
import { buildRoleModulesPayload } from '../src/lib/role-payload.ts'
import { getBlockedView } from '../src/lib/route-access.ts'
import { shouldResync } from '../src/lib/session-resync.ts'
import { getSidebarGroups, getVisibleNavItems } from '../src/navigation/navigation-items.ts'
import { RevisionConflictError } from '../src/services/org-normalizers.ts'
import type { AuthAccess } from '../src/types/auth.ts'
import type { RightOut } from '../src/types/catalog.ts'

let passed = 0

function test(name: string, fn: () => void) {
  try {
    fn()
    passed += 1
    console.log(`PASS  ${name}`)
  } catch (error) {
    console.error(`FAIL  ${name}`)
    throw error
  }
}

const superAdminAccess: AuthAccess = {
  heftin_admin: true,
  org_admin: false,
  student: false,
  user: true,
}

const orgAdminAccess: AuthAccess = {
  heftin_admin: false,
  org_admin: true,
  student: false,
  user: true,
}

// 1. Auth /me rights normalization (HAC02-FE-04, HAC03-FE-04)
test('HAC02-FE-04: normalizeAuthSessionData flattens grouped rights onto user.rights', () => {
  const normalized = normalizeAuthSessionData({
    user: {
      id: 'u1',
      email: 'admin@heftin.edu',
      mobile: null,
      full_name: 'Admin',
      status: 'active',
      employee_id: null,
      must_change_password: false,
      password_change_due_at: null,
      role: null,
      scopes: [],
      subjects: [],
      access: orgAdminAccess,
      rights: [],
      organization: null,
    },
    role: null,
    scopes: [],
    subjects: [],
    access: orgAdminAccess,
    rights: [
      {
        module: { code: 'users', display_name: 'Users' },
        level: { code: 'manage', display_name: 'Manage' },
        custom_module: null,
        rights: [
          { code: RIGHTS.USERS_VIEW, display_name: 'View users' },
          { code: RIGHTS.USERS_CREATE, display_name: 'Create users' },
        ],
      },
    ],
  })

  assert.ok(normalized.user.rights.includes(RIGHTS.USERS_VIEW))
  assert.ok(normalized.user.rights.includes(RIGHTS.USERS_CREATE))
})

// 2. Ceiling tiers: empty, limited, full (HAC02-FE-08)
test('HAC02-FE-08: getCeilingTier differentiates empty, limited, and full ceilings', () => {
  assert.equal(getCeilingTier([]), 'empty')
  assert.equal(getCeilingTier([RIGHTS.TESTS_VIEW, RIGHTS.USERS_VIEW]), 'limited')
  const fullModules = ALL_TENANT_MODULE_CODES.map((code) => ({
    id: `mod-${code}`,
    code,
    name: code,
    display_name: code,
    is_active: true,
  }))
  assert.equal(
    getCeilingTier([], { ceilingModules: fullModules, fullCatalogModules: fullModules }),
    'full',
  )
})

// 3. Heftin Admin ceiling permission & bundles (HAC02-FE-01, HAC02-FE-06)
test('HAC02-FE-01 & HAC02-FE-06: platform ceiling guard and entitlement bundles valid', () => {
  assert.equal(canManagePlatformCeilings([RIGHTS.PLATFORM_CEILINGS_EDIT], superAdminAccess), true)
  assert.equal(canManagePlatformCeilings([RIGHTS.PLATFORM_CEILINGS_EDIT], orgAdminAccess), false)
  assert.ok(ENTITLEMENT_BUNDLES.length >= 4)
  for (const bundle of ENTITLEMENT_BUNDLES) {
    assert.ok(bundle.modules.length > 0, `Bundle ${bundle.id} should include modules`)
  }
})

// 4. Rights-based navigation & route access (HAC02-FE-03, HAC03-FE-03)
test('HAC02-FE-03 & HAC03-FE-03: getSidebarGroups, getVisibleNavItems, and getBlockedView enforce rights', () => {
  const minimalSuperAdminGroups = getSidebarGroups([RIGHTS.PLATFORM_ORGS_VIEW], superAdminAccess)
  const minimalLabels = minimalSuperAdminGroups.flatMap((g) => g.items.map((i) => i.label))
  assert.ok(minimalLabels.includes('Academies'))
  assert.equal(minimalLabels.includes('Leads'), false)
  assert.equal(minimalLabels.includes('Rights Catalog'), false)
  assert.equal(minimalLabels.includes('Module Requests'), false)

  const minimalOrgGroups = getSidebarGroups([RIGHTS.USERS_VIEW], orgAdminAccess)
  const orgLabels = minimalOrgGroups.flatMap((g) => g.items.map((i) => i.label))
  assert.ok(orgLabels.includes('Users'))
  assert.equal(orgLabels.includes('Roles & rights'), false)
  assert.equal(orgLabels.includes('Exam Operations'), false)
  assert.equal(orgLabels.includes('Module Requests'), false)

  const visibleNav = getVisibleNavItems([RIGHTS.ROLES_VIEW], orgAdminAccess)
  assert.ok(visibleNav.some((i) => i.label === 'Roles & rights'))
  assert.equal(visibleNav.some((i) => i.label === 'Users'), false)

  assert.equal(getBlockedView({ isHeftinAdmin: false, rights: [] }), 'empty')
  assert.equal(getBlockedView({ isHeftinAdmin: false, rights: [RIGHTS.TESTS_VIEW] }), 'forbidden')
  assert.equal(getBlockedView({ isHeftinAdmin: true, rights: [] }), 'forbidden')
})

// 5. Forbidden UI right_denied classification (HAC02-FE-07, HAC03-FE-07)
test('HAC02-FE-07 & HAC03-FE-07: getApiState classifies 403 right_denied as forbidden', () => {
  assert.equal(getApiState({ response: { status: 403, data: { code: 'right_denied' } } }), 'forbidden')
  assert.equal(getApiState({ response: { status: 404 } }), 'notFound')
  assert.equal(getApiState({ response: { status: 500 } }), 'error')
})

// 6. Role payload & reserved role names (HAC02-FE-02, HAC03-FE-02)
test('HAC02-FE-02 & HAC03-FE-02: reserved role names blocked and custom/standard role modules preserved', () => {
  assert.equal(isReservedRoleName('org_admin'), true)
  assert.equal(isReservedRoleName('heftin_admin'), true)
  assert.equal(isReservedRoleName('exam_coordinator'), false)

  const payload = buildRoleModulesPayload(
    [
      { module: 'tests', level: null, custom_module_id: 'cm-1' },
      { module: 'material', level: 'view', custom_module_id: null },
    ],
    [{ module: 'users', level: 'manage', custom_module_id: null }],
  )
  assert.equal(payload.length, 2)
  assert.equal(payload[0].custom_module_id, 'cm-1')
  assert.equal(payload[1].module, 'users')
})

// 7. Custom Modules single-parent & ceiling validation (HAC03-FE-05, HAC04-FE-05)
test('HAC03-FE-05 & HAC04-FE-05: custom module rights stay bounded to parent module & audience', () => {
  const sampleRights: RightOut[] = [
    {
      code: 'tests.view',
      display_name: 'View tests',
      description: null,
      module: 'tests',
      level: 'view',
      audience: 'student',
      subject_bound: false,
      is_platform: false,
      is_active: true,
    },
    {
      code: 'tests.schedule',
      display_name: 'Schedule tests',
      description: null,
      module: 'tests',
      level: 'schedule',
      audience: 'staff',
      subject_bound: false,
      is_platform: false,
      is_active: true,
    },
    {
      code: 'platform.orgs.view',
      display_name: 'Platform orgs',
      description: null,
      module: 'tests',
      level: 'manage',
      audience: 'staff',
      subject_bound: false,
      is_platform: true,
      is_active: true,
    },
  ]

  const available = getAvailableCustomModuleRights({
    rights: sampleRights,
    moduleCode: 'tests',
    audience: 'staff',
    isOrgAdmin: true,
    rightsSet: new Set(['tests.schedule']),
  })
  assert.deepEqual(
    available.map((r) => r.code),
    ['tests.schedule'],
  )

  const validation = validateCustomModuleRights({
    rights: sampleRights,
    moduleCode: 'tests',
    selectedRights: ['tests.schedule'],
    audience: 'staff',
    isOrgAdmin: true,
    rightsSet: new Set(['tests.schedule']),
    isEdit: false,
  })
  assert.equal(validation.valid, true)
})

// 8. Password reminder & forced overdue transition (HAC03-FE-01, HAC04-FE-01)
test('HAC03-FE-01 & HAC04-FE-01: password change reminder vs overdue states', () => {
  const now = new Date('2026-06-01T12:00:00Z')
  assert.equal(
    getPasswordChangeState({ must_change_password: false, password_change_due_at: null }, now),
    'none',
  )
  assert.equal(
    getPasswordChangeState(
      { must_change_password: true, password_change_due_at: '2026-06-01T18:00:00Z' },
      now,
    ),
    'reminder',
  )
  assert.equal(
    getPasswordChangeHoursLeft(
      { must_change_password: true, password_change_due_at: '2026-06-01T18:00:00Z' },
      now,
    ),
    6,
  )
  assert.equal(
    getPasswordChangeState(
      { must_change_password: true, password_change_due_at: '2026-06-01T11:00:00Z' },
      now,
    ),
    'overdue',
  )
})

// 9. Session refresh resync throttle & revision conflict (HAC02-FE-09, HAC03-FE-09, HAC04-FE-16)
test('HAC02-FE-09 & HAC03-FE-09: session resync throttle & RevisionConflictError contract', () => {
  assert.equal(shouldResync(100_000, 90_000, 60_000, false, true), false)
  assert.equal(shouldResync(160_000, 90_000, 60_000, false, true), true)
  assert.equal(shouldResync(160_000, 90_000, 60_000, true, true), false)
  const conflict = new RevisionConflictError()
  assert.equal(conflict.code, 'revision_conflict')
  assert.equal(conflict.status, 409)
})

// 10. Staging env hygiene & API URL normalization (HAC04-FE-09)
test('HAC04-FE-09: staging & production disable test auth by default and normalize API base URL', () => {
  assert.equal(normalizeApiBaseUrl(' https://staging-api.heftin.edu/// '), 'https://staging-api.heftin.edu')
  const stagingEnv = resolveAppEnv({
    VITE_APP_ENV: 'staging',
    VITE_API_BASE_URL: 'https://staging-api.heftin.edu/',
  })
  assert.equal(stagingEnv.isStaging, true)
  assert.equal(stagingEnv.enableTestAuth, false)
  assert.equal(stagingEnv.apiBaseUrl, 'https://staging-api.heftin.edu')

  const devEnv = resolveAppEnv({ VITE_APP_ENV: 'development' })
  assert.equal(devEnv.enableTestAuth, true)
  assert.equal(devEnv.maxUploadMb, 15)
})

// 11. Mains subjective exam authoring, answer-sheet upload validation & rubric scoring (HAC04-FE-05)
test('HAC04-FE-05: Mains answer-sheet file validation and rubric evaluation contracts', () => {
  assert.equal(
    validateAnswerSheetFile({ name: 'gs2_answers.pdf', type: 'application/pdf', size: 1_500_000 }, 15),
    null,
  )
  assert.ok(
    validateAnswerSheetFile({ name: 'script.exe', type: 'application/x-msdownload', size: 1024 }, 15),
  )
  assert.ok(
    validateAnswerSheetFile({ name: 'huge.pdf', type: 'application/pdf', size: 20 * 1024 * 1024 }, 15),
  )

  const questions = [
    { id: 'q1', prompt: 'Examine federalism.', subject: 'Polity', maxMarks: 15, wordLimit: 250, modelPoints: '' },
    { id: 'q2', prompt: 'Discuss DPI.', subject: 'Governance', maxMarks: 10, wordLimit: 150, modelPoints: '' },
  ]
  assert.deepEqual(
    validateMainsExamInput({ title: 'GS-II Drill', paperCode: 'GS-II', subject: 'Polity', durationMinutes: 90, questions }),
    {},
  )
  assert.equal(calculateMainsTotalMarks(questions), 25)

  const rubricOk = evaluateMainsRubric(questions, { q1: 11.5, q2: 7.5 })
  assert.equal(Object.keys(rubricOk.errors).length, 0)
  assert.equal(rubricOk.total, 19)
  assert.equal(rubricOk.percentage, 76)

  const rubricBad = evaluateMainsRubric(questions, { q1: 20, q2: 7 })
  assert.ok(rubricBad.errors.q1)
})

// 12. Individual account creation, 6-digit verification & learner profile setup (HAC04-FE-10)
test('HAC04-FE-10: Individual signup, OTP verification, and learner profile validation', () => {
  assert.deepEqual(
    validateIndividualAccountStep({
      full_name: 'Aarav Sharma',
      email: 'aarav@example.com',
      mobile: '+91 9876543210',
      password: 'Password123',
      confirm_password: 'Password123',
      accepted_terms: true,
    }),
    {},
  )
  assert.equal(validateVerificationCode('482910'), null)
  assert.ok(validateVerificationCode('12ab'))

  assert.deepEqual(
    validateLearnerProfileStep({
      target_exam: 'UPSC CSE',
      target_year: '2027',
      preferred_subjects: ['General Studies', 'Indian Polity'],
      study_hours_per_week: 28,
      city: 'Bengaluru',
    }),
    {},
  )
})

console.log(`\nAll ${passed} Sprint 2/3/4 contract verification checks passed!`)
