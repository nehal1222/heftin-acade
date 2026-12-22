import assert from 'node:assert/strict'
import { getApiState } from '../src/lib/api-state.ts'
import {
  normalizeAuthSessionData,
  normalizeLoginDataOrEnvelope,
  parseMfaLoginResponse,
} from '../src/lib/auth-envelope.ts'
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
  resolveActorsForModule,
  resolveActorsForModules,
  resolveActorsForRight,
  RIGHTS,
} from '../src/lib/rights.ts'
import { isReservedRoleName } from '../src/lib/role-name.ts'
import { buildRoleModulesPayload } from '../src/lib/role-payload.ts'
import { getBlockedView } from '../src/lib/route-access.ts'
import { shouldResync } from '../src/lib/session-resync.ts'
import { getSidebarGroups, getVisibleNavItems } from '../src/navigation/navigation-items.ts'
import {
  buildAttendanceMarkPayload,
  computeD80Counts,
  getAttendanceRateTone,
  normalizeAttendanceStudentOut,
} from '../src/services/attendance.service.ts'
import {
  buildOpenApiPyqQueryParams,
  normalizeAttemptOut,
  normalizeLearningTest,
} from '../src/services/learning.service.ts'
import { normalizeMyClass } from '../src/services/me.service.ts'
import { resolveServerOrigin } from '../src/services/ops.service.ts'
import {
  buildAuditQueryParams,
  isSuperAdminAuditEntry,
  normalizeAuditLogRecord,
} from '../src/services/audit-log.service.ts'
import { RevisionConflictError } from '../src/services/org-normalizers.ts'
import { normalizeBundle, moduleBundleService } from '../src/services/module-bundle.service.ts'
import { normalizeModuleRequest, moduleRequestService } from '../src/services/module-request.service.ts'
import { organizationService } from '../src/services/organization.service.ts'
import { batchAccessService } from '../src/services/batch-access.service.ts'
import {
  normalizeQuestionGroup,
  normalizeQuestionRecord,
  toSubjectCode,
} from '../src/services/question.service.ts'
import { devAcademyMock } from '../src/services/dev/academy.mock.ts'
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

// 13. OpenAPI Module Requests & Module Bundles normalization & nav permissions
test('Module Requests & Bundles: OpenAPI normalization and review right visibility', () => {
  const normalizedReq = normalizeModuleRequest({
    id: 'req-101',
    organization: { id: 'org-1', display_name: 'Vajra IAS' },
    requested_by: { id: 'u-1', display_name: 'Org Admin' },
    modules: ['biology', 'attendance'],
    description: 'Need Biology & Attendance for NEET batch.',
    status: 'open',
    reviewed_by: null,
    reviewed_at: null,
    review_note: null,
    created_at: '2026-12-18T10:00:00Z',
    updated_at: '2026-12-18T10:00:00Z',
  })
  assert.equal(normalizedReq.orgId, 'org-1')
  assert.equal(normalizedReq.orgName, 'Vajra IAS')
  assert.deepEqual(normalizedReq.modules, ['biology', 'attendance'])
  assert.equal(normalizedReq.status, 'open')
  assert.equal(normalizedReq.requestedBy, 'Org Admin')

  const normalizedBundle = normalizeBundle({
    id: 'b-101',
    name: 'Science Pack',
    description: 'Core STEM modules',
    modules: [
      { code: 'physics', display_name: 'Physics', kind: 'subject' },
      { code: 'chemistry', display_name: 'Chemistry', kind: 'subject' },
    ],
    is_active: true,
    created_at: '2026-12-18T10:00:00Z',
    updated_at: '2026-12-18T10:00:00Z',
  })
  assert.equal(normalizedBundle.id, 'b-101')
  assert.equal(normalizedBundle.modules.length, 2)
  assert.equal(normalizedBundle.is_active, true)

  const reviewerGroups = getSidebarGroups([RIGHTS.PLATFORM_MODULE_REQUESTS_REVIEW], superAdminAccess)
  const reviewerLabels = reviewerGroups.flatMap((g) => g.items.map((i) => i.label))
  assert.ok(reviewerLabels.includes('Module Requests'))
})

async function runAsyncTests() {
  const makeStorage = (): Storage => {
    const store = new Map<string, string>()
    return {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => store.clear(),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size
      },
    } as Storage
  }
  if (typeof globalThis.localStorage === 'undefined') {
    globalThis.localStorage = makeStorage()
  }
  if (typeof globalThis.sessionStorage === 'undefined') {
    globalThis.sessionStorage = makeStorage()
  }

  // 14. Dynamic Module Requests lifecycle (create, list, get, approve, reject, withdraw)
  const createdReq = await moduleRequestService.create({
    modules: ['biology', 'attendance'],
    description: 'Launch NEET hybrid batch',
    org_id: 'heftin-academy-test-org',
    org_name: 'Heftin Academy Test Organization',
  })
  assert.equal(createdReq.status, 'open')
  assert.deepEqual(createdReq.modules, ['biology', 'attendance'])

  const fetchedReq = await moduleRequestService.get(createdReq.id)
  assert.equal(fetchedReq.id, createdReq.id)

  const openPage = await moduleRequestService.listPage({ status: 'open' })
  assert.ok(openPage.items.some((r) => r.id === createdReq.id))

  const withdrawnReq = await moduleRequestService.withdraw(createdReq.id)
  assert.equal(withdrawnReq.status, 'withdrawn')

  const secondReq = await moduleRequestService.create({
    modules: ['custom_modules'],
    description: 'Custom modules access',
    org_id: 'heftin-academy-test-org',
  })
  const approvedReq = await moduleRequestService.approve(secondReq, 'Approved for Q1')
  assert.equal(approvedReq.status, 'approved')
  assert.equal(approvedReq.reviewNote, 'Approved for Q1')

  const thirdReq = await moduleRequestService.create({
    modules: ['audit_logs'],
    description: 'Audit logs request',
    org_id: 'heftin-academy-test-org',
  })
  const rejectedReq = await moduleRequestService.reject(thirdReq, 'Not in current plan')
  assert.equal(rejectedReq.status, 'rejected')
  passed += 1
  console.log('PASS  Module Requests lifecycle (create/list/get/approve/reject/withdraw)')

  // 15. Dynamic Module Bundles lifecycle & apply-bundle (replace/merge)
  const bundlesPage = await moduleBundleService.listBundles({ is_active: true })
  assert.ok(bundlesPage.items.length >= 4)

  const createdBundle = await moduleBundleService.createBundle({
    name: 'Test STEM Bundle',
    description: 'Physics + Chemistry',
    module_codes: ['physics', 'chemistry'],
  })
  assert.equal(createdBundle.modules.length, 2)
  assert.equal(createdBundle.is_active, true)

  const gotBundle = await moduleBundleService.getBundle(createdBundle.id)
  assert.equal(gotBundle.name, 'Test STEM Bundle')

  const updatedBundle = await moduleBundleService.updateBundle(createdBundle.id, {
    name: 'Test STEM Bundle v2',
    description: 'Physics + Chemistry + Maths',
    module_codes: ['physics', 'chemistry', 'mathematics'],
  })
  assert.equal(updatedBundle.modules.length, 3)

  const copiedBundle = await moduleBundleService.copyBundle(updatedBundle.id, {
    name: 'Test STEM Copy',
  })
  assert.equal(copiedBundle.name, 'Test STEM Copy')
  assert.equal(copiedBundle.modules.length, 3)

  const deactivated = await moduleBundleService.deactivateBundle(copiedBundle.id)
  assert.equal(deactivated.is_active, false)
  const reactivated = await moduleBundleService.activateBundle(copiedBundle.id)
  assert.equal(reactivated.is_active, true)

  const orgs = await organizationService.listOrgs()
  assert.ok(orgs.length > 0)
  const targetOrg = orgs[0]
  const fromOrgBundle = await moduleBundleService.bundleFromOrg(targetOrg.id, {
    name: 'Captured Org Bundle',
    description: 'Snapshot from org ceiling',
  })
  assert.ok(fromOrgBundle.modules.length > 0)

  const ceilingBefore = await organizationService.getCeiling(targetOrg.id)
  const appliedReplace = await organizationService.applyBundle(targetOrg.id, {
    bundle_id: updatedBundle.id,
    expected_revision: ceilingBefore.revision,
    mode: 'replace',
  })
  assert.deepEqual(
    appliedReplace.modules.slice().sort(),
    ['chemistry', 'mathematics', 'physics'],
  )

  const extraBundle = await moduleBundleService.createBundle({
    name: 'Biology Addon',
    module_codes: ['biology'],
  })
  const appliedMerge = await organizationService.applyBundle(targetOrg.id, {
    bundle_id: extraBundle.id,
    expected_revision: appliedReplace.revision,
    mode: 'merge',
  })
  assert.ok(appliedMerge.modules.includes('biology'))
  assert.ok(appliedMerge.modules.includes('physics'))
  passed += 1
  console.log('PASS  Module Bundles lifecycle & apply-bundle (replace/merge)')

  // 16. Attendance color thresholds (>75 green, ===75 orange, <75 red) & org activity log filtering
  assert.ok(getAttendanceRateTone(76, 4).textClass.includes('emerald'))
  assert.ok(getAttendanceRateTone(75, 4).textClass.includes('orange'))
  assert.ok(getAttendanceRateTone(74, 4).textClass.includes('red'))
  assert.ok(getAttendanceRateTone(0, 0).textClass.includes('muted'))

  assert.equal(isSuperAdminAuditEntry({ role: 'Super Admin', actor: 'Alice' }), true)
  assert.equal(isSuperAdminAuditEntry({ role: 'super_admin', actor: 'Bob' }), true)
  assert.equal(isSuperAdminAuditEntry({ role: 'Org Admin', actor: 'Priya' }), false)

  const parsedAudit = normalizeAuditLogRecord({
    id: 'aud-1',
    action: 'role.updated',
    entity_type: 'role',
    entity_id: 'role-42',
    actor: { id: 'usr-1', display_name: 'Priya Sharma' },
    account_id: 'org-1',
    before: { display_name: 'Evaluator' },
    after: { display_name: 'Mains Evaluator' },
    created_at: '2026-12-18T08:00:00Z',
  })
  assert.ok(parsedAudit)
  assert.equal(parsedAudit.target, 'role: role-42')
  assert.equal(parsedAudit.source, 'audit')
  assert.deepEqual(parsedAudit.after, { display_name: 'Mains Evaluator' })

  assert.deepEqual(
    buildAuditQueryParams({ page: 2, page_size: 25, org_id: 'org-1', actor_id: 'usr-1' }),
    { skip: 25, limit: 25, org_id: 'org-1', actor_id: 'usr-1' },
  )

  // 17. Merged Rights Catalog nav item & actor access resolution
  const bundleNavGroups = getSidebarGroups([RIGHTS.PLATFORM_CATALOG_VIEW], superAdminAccess)
  const bundleNavLabels = bundleNavGroups.flatMap((g) => g.items.map((i) => i.label))
  assert.ok(bundleNavLabels.includes('Rights Catalog'))
  assert.ok(!bundleNavLabels.includes('Rights Bundles'))

  assert.deepEqual(resolveActorsForModule('physics'), ['Org Admin', 'Faculty', 'Student'])
  assert.deepEqual(resolveActorsForModule('users'), ['Super Admin', 'Org Admin'])
  assert.deepEqual(resolveActorsForModules(['users', 'tests']), [
    'Super Admin',
    'Org Admin',
    'Faculty',
    'Student',
  ])
  assert.deepEqual(resolveActorsForRight('platform.catalog.view', { isPlatform: true }), [
    'Super Admin',
  ])
  assert.deepEqual(resolveActorsForRight('tests.view', { audience: 'student' }), ['Student'])
  passed += 1
  console.log('PASS  Attendance threshold colors, Super Admin audit exclusion & merged Rights Catalog actors')

  // 18. Lead version conflict handling & fallback resolution in devAcademyMock
  const leadsList = devAcademyMock.listLeads()
  assert.ok(leadsList.items.length > 0)
  const leadBefore = devAcademyMock.getLead(leadsList.items[0].id)
  assert.equal(typeof leadBefore.version, 'number')

  // Missing/undefined expected_version should resolve cleanly without "expected undefined" error
  const leadAfterUndefinedVersion = devAcademyMock.updateLead(leadBefore.id, {
    expected_version: undefined as unknown as number,
    internal_notes: 'Updated without explicit version',
  })
  assert.equal(leadAfterUndefinedVersion.version, leadBefore.version + 1)

  // Stale explicit expected_version should raise a 409 Error
  let conflictStatus: number | undefined
  try {
    devAcademyMock.updateLead(leadBefore.id, {
      expected_version: leadBefore.version,
      internal_notes: 'Stale update attempt',
    })
  } catch (err) {
    conflictStatus = (err as { status?: number }).status
  }
  assert.equal(conflictStatus, 409)

  // Activity creation with undefined expected_version should succeed and bump version
  const activity = devAcademyMock.createLeadActivity(leadBefore.id, {
    kind: 'note',
    text: 'Follow-up note logged',
    expected_version: undefined as unknown as number,
  })
  assert.equal(activity.data.text, 'Follow-up note logged')
  const leadAfterActivity = devAcademyMock.getLead(leadBefore.id)
  assert.equal(leadAfterActivity.version, leadAfterUndefinedVersion.version + 1)
  passed += 1
  console.log('PASS  Lead version conflict handling (undefined fallback & 409 mismatch status)')

  // 18. Question Bank access scoped strictly to organizations (excluded from Super Admin)
  const superAdminWithTestRights = getSidebarGroups(
    [RIGHTS.PLATFORM_ORGS_VIEW, RIGHTS.TESTS_PUBLISH, RIGHTS.MATERIAL_EDIT],
    superAdminAccess,
  ).flatMap((g) => g.items.map((i) => i.label))
  assert.equal(superAdminWithTestRights.includes('Question Bank'), false)

  const orgAdminWithTestView = getSidebarGroups([RIGHTS.TESTS_VIEW], orgAdminAccess).flatMap((g) =>
    g.items.map((i) => i.label),
  )
  assert.ok(orgAdminWithTestView.includes('Question Bank'))

  const facultyAccess: AuthAccess = {
    heftin_admin: false,
    org_admin: false,
    student: false,
    user: true,
  }
  const facultyNav = getSidebarGroups([RIGHTS.TESTS_PUBLISH], facultyAccess).flatMap((g) =>
    g.items.map((i) => i.label),
  )
  assert.ok(facultyNav.includes('Question Bank'))

  const studentAccess: AuthAccess = {
    heftin_admin: false,
    org_admin: false,
    student: true,
    user: true,
  }
  const studentNav = getSidebarGroups([RIGHTS.TESTS_VIEW, RIGHTS.MATERIAL_VIEW], studentAccess).flatMap(
    (g) => g.items.map((i) => i.label),
  )
  assert.equal(studentNav.includes('Question Bank'), false)
  passed += 1
  console.log('PASS  Question Bank navigation scoped to organization admins & staff')

  // 19. MFA login challenge / enrolment detection & session normalization
  const parsedChallenge = parseMfaLoginResponse({
    success: true,
    message: 'Two-step verification required',
    data: {
      mfa_required: true,
      mfa_challenge: 'chal-123',
      mfa_enrolment_required: false,
      enrolment_token: null,
    },
  })
  assert.ok(parsedChallenge)
  assert.equal(parsedChallenge.mfa_challenge, 'chal-123')
  assert.equal(parsedChallenge.mfa_enrolment_required, false)

  const parsedEnrolment = parseMfaLoginResponse({
    success: true,
    message: 'Two-step verification required',
    data: {
      mfa_required: true,
      mfa_challenge: null,
      mfa_enrolment_required: true,
      enrolment_token: 'enrol-jwt-token',
    },
  })
  assert.ok(parsedEnrolment)
  assert.equal(parsedEnrolment.mfa_enrolment_required, true)
  assert.equal(parsedEnrolment.enrolment_token, 'enrol-jwt-token')

  const normalizedEnableSession = normalizeLoginDataOrEnvelope({
    user: {
      id: 'sa-1',
      email: 'superadmin@heftinacademy.com',
      display_name: 'Heftin Super Admin',
      status: 'active',
      must_change_password: false,
      organization: null,
    },
    role: null,
    scopes: [],
    subjects: [],
    access: superAdminAccess,
    rights: [],
    token: {
      access_token: 'jwt-access',
      refresh_token: 'jwt-refresh',
      token_type: 'Bearer',
      expires_in: 900,
    },
  })
  assert.equal(normalizedEnableSession.user.id, 'sa-1')
  assert.equal(normalizedEnableSession.token.access_token, 'jwt-access')
  passed += 1
  console.log('PASS  MFA login challenge / enrolment parsing & session normalization')

  // 20. Single-org faculty profile, batch/cohort teaching & schedule isolation
  const memStore = new Map<string, string>()
  const prevStorage = (globalThis as { localStorage?: unknown }).localStorage
  ;(globalThis as { localStorage?: Storage }).localStorage = {
    get length() {
      return memStore.size
    },
    clear: () => memStore.clear(),
    getItem: (key: string) => memStore.get(key) ?? null,
    key: (index: number) => Array.from(memStore.keys())[index] ?? null,
    removeItem: (key: string) => {
      memStore.delete(key)
    },
    setItem: (key: string, value: string) => {
      memStore.set(key, value)
    },
  }
  try {
    // An organization with no batches must not inherit another org's batches
    assert.deepEqual(batchAccessService.listAll('org-isolated-empty'), [])

    const syncedAlpha = batchAccessService.syncWithLiveBatches(
      [{ id: 'alpha-b1', name: 'Alpha UPSC Batch', department_id: 'd1', is_active: true }],
      [{ id: 'd1', name: 'Polity', is_active: true }],
      { id: 'org-alpha', name: 'Alpha Academy' },
    )
    assert.equal(syncedAlpha.length, 1)
    assert.equal(syncedAlpha[0].orgId, 'org-alpha')
    assert.equal(batchAccessService.listAll('org-beta').length, 0)

    batchAccessService.saveFacultyProfile({
      orgId: 'org-alpha',
      userId: 'fac-alpha-1',
      email: 'anita@alpha.edu',
      displayName: 'Prof. Anita Rao',
      employeeId: 'EMP-91',
      designation: 'Teacher',
      departmentName: 'Polity',
      qualification: 'M.A. Political Science',
      experience: '8 years',
      subjects: ['Polity'],
      teachingSchedules: { 'alpha-b1': 'Mon-Wed | 10:00 AM - 12:00 PM' },
      updatedAt: new Date().toISOString(),
    })

    const updatedAlphaBatches = batchAccessService.setFacultyTeachingAssignments({
      orgId: 'org-alpha',
      faculty: {
        id: 'fac-alpha-1',
        email: 'anita@alpha.edu',
        fullName: 'Prof. Anita Rao',
        roleLabel: 'Teacher',
        subjects: ['Polity'],
      },
      assignments: [{ batchId: 'alpha-b1', schedule: 'Mon-Wed | 10:00 AM - 12:00 PM' }],
    })
    assert.equal(updatedAlphaBatches[0].schedule, 'Mon-Wed | 10:00 AM - 12:00 PM')
    assert.equal(updatedAlphaBatches[0].faculty[0].email, 'anita@alpha.edu')
    assert.equal(batchAccessService.getFacultyProfiles('org-beta').length, 0)
    assert.equal(batchAccessService.getFacultyProfiles('org-alpha').length, 1)

    const unassigned = batchAccessService.saveFacultyProfile({
      profileTitle: 'Senior CSAT Faculty',
      assigned: false,
      orgId: 'org-alpha',
      userId: '',
      email: '',
      displayName: 'Senior CSAT Faculty',
      designation: 'Teacher',
      departmentName: 'Polity',
      subjects: ['CSAT'],
      teachingSchedules: { 'alpha-b1': 'Sat-Sun | 09:00 AM - 12:00 PM' },
      updatedAt: new Date().toISOString(),
    })
    assert.equal(unassigned.assigned, false)
    assert.ok(unassigned.profileId)

    const bound = batchAccessService.assignProfileToFacultyUser({
      orgId: 'org-alpha',
      profileId: unassigned.profileId!,
      user: {
        id: 'fac-alpha-2',
        email: 'vikram@alpha.edu',
        display_name: 'Prof. Vikram Joshi',
        employee_id: 'EMP-92',
        roleLabel: 'Teacher',
      },
    })
    assert.ok(bound)
    assert.equal(bound.assigned, true)
    assert.equal(bound.userId, 'fac-alpha-2')
    assert.equal(batchAccessService.listAll('org-alpha')[0].faculty.some((f) => f.id === 'fac-alpha-2'), true)
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as { localStorage?: unknown }).localStorage
    } else {
      ;(globalThis as { localStorage?: unknown }).localStorage = prevStorage
    }
  }
  passed += 1
  console.log('PASS  Single-org faculty profile, batch/cohort teaching & schedule isolation')

  // 21. Question Bank OpenAPI group, question & subject-code normalization
  assert.equal(toSubjectCode('Indian Polity'), 'indian_polity')
  const normalizedApiQ = normalizeQuestionRecord({
    id: 'q-api-1',
    subject: { code: 'indian_polity', display_name: 'Indian Polity' },
    question_type: 'long_answer_essay',
    stem: 'Discuss cooperative federalism under the Indian Constitution.',
    options: null,
    rubric: 'Mention Article 280, GST Council, and Inter-State Council.',
    difficulty: 'medium',
    topic: 'Federalism',
    group: { id: 'grp-1', title: 'Constitutional Design Passage' },
    is_pyq: true,
    pyq_exam: 'UPSC Mains',
    pyq_year: 2024,
  })
  assert.ok(normalizedApiQ)
  assert.equal(normalizedApiQ.type, 'mains_descriptive')
  assert.equal(normalizedApiQ.subject, 'Indian Polity')
  assert.equal(normalizedApiQ.subjectCode, 'indian_polity')
  assert.equal(normalizedApiQ.groupId, 'grp-1')
  assert.equal(normalizedApiQ.groupTitle, 'Constitutional Design Passage')
  assert.equal(normalizedApiQ.modelAnswer, 'Mention Article 280, GST Council, and Inter-State Council.')

  const normalizedGroup = normalizeQuestionGroup({
    id: 'grp-1',
    subject: { code: 'general_studies', display_name: 'General Studies' },
    subject_code: 'general_studies',
    title: 'Parliamentary Privileges',
    passage: 'Sample passage text',
    created_at: '2026-12-22T00:00:00Z',
    updated_at: '2026-12-22T00:00:00Z',
  })
  assert.ok(normalizedGroup)
  assert.equal(normalizedGroup.subject_name, 'General Studies')
  assert.equal(normalizedGroup.title, 'Parliamentary Privileges')
  passed += 1
  console.log('PASS  Question Bank OpenAPI group, import/topic helpers & SubjectBrief normalization')

  // 22. Attendance OpenAPI payload builder, D80 formula & roster normalization
  const markPayload = buildAttendanceMarkPayload({
    session_label: 'Morning GS Session',
    entries: [
      { student_id: 'usr-1', status: 'present' },
      { student_id: 'usr-2', status: 'excused' },
    ],
  })
  assert.equal(markPayload.session, 'Morning GS Session')
  assert.deepEqual(markPayload.records, [
    { user_id: 'usr-1', status: 'present' },
    { user_id: 'usr-2', status: 'excused' },
  ])

  const d80 = computeD80Counts([
    { status: 'present' },
    { status: 'present' },
    { status: 'late' },
    { status: 'absent' },
    { status: 'excused' },
  ])
  assert.equal(d80.held, 5)
  assert.equal(d80.excused, 1)
  assert.equal(d80.percentage, 75)
  assert.equal(d80.below_threshold, false)

  const studentRosterRow = normalizeAttendanceStudentOut({
    user_id: 'usr-9',
    display_name: 'Meera Nair',
    employee_id: null,
    status: 'excused',
    marked_at: '2026-12-22T06:00:00Z',
    record_id: 'rec-9',
  })
  assert.ok(studentRosterRow)
  assert.equal(studentRosterRow.record_id, 'rec-9')
  assert.equal(studentRosterRow.status, 'excused')
  passed += 1
  console.log('PASS  Attendance OpenAPI mark payload, D80 counts & student roster normalization')

  // 23. Learning tests, attempt normalization & PYQ OpenAPI query params
  const lTest = normalizeLearningTest({
    test_id: 'tst-101',
    version: 2,
    title: 'CSAT Mock 02',
    kind: 'mock',
    subject_code: 'csat',
    opens_at: '2026-12-22T08:00:00Z',
    closes_at: '2026-12-25T08:00:00Z',
    last_start_at: '2026-12-25T07:00:00Z',
    status: 'published',
    duration_minutes: 120,
    proctoring_level: 'standard',
    attempt_status: null,
    results_released: false,
  })
  assert.ok(lTest)
  assert.equal(lTest.version, 2)
  assert.equal(lTest.kind, 'mock')

  const attempt = normalizeAttemptOut({
    attempt_id: 'att-500',
    attempt_no: 1,
    status: 'in_progress',
    started_at: '2026-12-22T08:00:00Z',
    deadline_at: '2026-12-22T10:00:00Z',
    submitted_at: null,
    server_time: '2026-12-22T08:00:01Z',
    proctoring: { level: 'none', snapshot_interval_seconds: null, camera_warnings: 0, warnings_allowed: 0, paused: false },
    sections: [{ order_index: 0, title: 'GS I', kind: 'mcq', subject_code: 'gs', questions: [] }],
    answers: {},
  })
  assert.ok(attempt)
  assert.equal(attempt.attempt_id, 'att-500')
  assert.equal(attempt.sections.length, 1)

  const pyqQuery = buildOpenApiPyqQueryParams({
    pyq_exam: 'UPSC Prelims',
    pyq_year: 2024,
    page: 2,
    page_size: 10,
  })
  assert.deepEqual(pyqQuery, { exam: 'UPSC Prelims', year: 2024, skip: 10, limit: 10 })
  passed += 1
  console.log('PASS  Learning tests, attempt start normalization & OpenAPI PYQ query params')

  // 24. Me classes normalizer & Ops root origin resolution
  const myCls = normalizeMyClass({
    id: 'batch-1',
    name: 'Prelims 2026 A',
    department: 'General Studies',
    subjects: ['Polity', 'Economy'],
    teachers: ['Dr. Rao'],
    student_count: 42,
    attendance_percent_30d: 88.5,
  })
  assert.ok(myCls)
  assert.equal(myCls.student_count, 42)
  assert.equal(myCls.attendance_percent_30d, 88.5)
  assert.equal(
    resolveServerOrigin('https://heftin-academy-staging.duckdns.org/api/v1'),
    'https://heftin-academy-staging.duckdns.org',
  )
  assert.equal(resolveServerOrigin(''), '')
  passed += 1
  console.log('PASS  Me /classes normalization & Ops /health /ready origin resolution')
}

await runAsyncTests()

console.log(`\nAll ${passed} Sprint 2/3/4 contract verification checks passed!`)
