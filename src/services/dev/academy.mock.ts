import { RIGHT_SPECIFICATIONS } from '@/lib/rights'
import { RevisionConflictError } from '@/services/org-normalizers'
import type { ModuleOut, RightOut, CatalogFilterParams } from '@/types/catalog'
import type {
  ContactAccepted,
  ContactIn,
  ContactStatus,
  ContactUpdate,
  CreateLeadActivityIn,
  LeadActivityOut,
  LeadAssignee,
  LeadDetail,
  LeadSummary,
  LeadSummaryMetrics,
  PrivacyNoticeOut,
} from '@/types/contact'
import type {
  CustomModule,
  CustomModuleCreatePayload,
  CustomModuleRightsPayload,
  CustomModuleUpdatePayload,
  PendingRightsResponse,
  ReviewCustomModulePayload,
} from '@/types/custom-modules'
import type {
  CeilingIn,
  CeilingOut,
  OrgCreate,
  OrgUpdate,
  OrganizationOut,
} from '@/types/organization'
import type {
  CeilingModule,
  CreateRolePayload,
  Role,
  RoleModule,
  RoleRightsResponse,
  RoleScope,
  RoleUserSummary,
  UpdateRolePayload,
} from '@/types/roles'
import type {
  RoleBrief,
  UserCreate,
  UserDetail,
  UserListParams,
  UserSummary,
  UserUpdate,
} from '@/types/user'
import type { Batch, BatchInput } from '@/services/batch.service'
import type { Department, DepartmentInput } from '@/services/department.service'

const STORAGE_PREFIX = 'heftin_local_backend_v1_'

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeStore<T>(key: string, value: T): T {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value))
  } catch {
    // Ignore quota limits
  }
  return value
}

const DEFAULT_CATALOG_MODULES: ModuleOut[] = [
  {
    code: 'physics',
    kind: 'subject',
    display_name: 'Physics',
    description: 'Mechanics, electromagnetism, optics, and modern physics question banks.',
    subject_bound: true,
    sort_order: 1,
    is_active: true,
    audience_policy: 'both',
    levels: [
      {
        code: 'learner',
        display_name: 'Learner',
        rank: 1,
        audience: 'student',
        adds: [{ code: 'physics.view', display_name: 'View Physics content' }],
      },
      {
        code: 'reviewer',
        display_name: 'Reviewer (View Only)',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'physics.view', display_name: 'View Physics content' }],
      },
      {
        code: 'author',
        display_name: 'Author & Evaluator',
        rank: 2,
        audience: 'staff',
        adds: [{ code: 'physics.edit', display_name: 'Author Physics content' }],
      },
    ],
  },
  {
    code: 'chemistry',
    kind: 'subject',
    display_name: 'Chemistry',
    description: 'Physical, organic, and inorganic chemistry assessments and notes.',
    subject_bound: true,
    sort_order: 2,
    is_active: true,
    audience_policy: 'both',
    levels: [
      {
        code: 'learner',
        display_name: 'Learner',
        rank: 1,
        audience: 'student',
        adds: [{ code: 'chemistry.view', display_name: 'View Chemistry content' }],
      },
      {
        code: 'reviewer',
        display_name: 'Reviewer (View Only)',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'chemistry.view', display_name: 'View Chemistry content' }],
      },
      {
        code: 'author',
        display_name: 'Author & Evaluator',
        rank: 2,
        audience: 'staff',
        adds: [{ code: 'chemistry.edit', display_name: 'Author Chemistry content' }],
      },
    ],
  },
  {
    code: 'mathematics',
    kind: 'subject',
    display_name: 'Mathematics',
    description: 'Calculus, algebra, probability, and CSAT quantitative reasoning.',
    subject_bound: true,
    sort_order: 3,
    is_active: true,
    audience_policy: 'both',
    levels: [
      {
        code: 'learner',
        display_name: 'Learner',
        rank: 1,
        audience: 'student',
        adds: [{ code: 'mathematics.view', display_name: 'View Mathematics content' }],
      },
      {
        code: 'reviewer',
        display_name: 'Reviewer (View Only)',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'mathematics.view', display_name: 'View Mathematics content' }],
      },
      {
        code: 'author',
        display_name: 'Author & Evaluator',
        rank: 2,
        audience: 'staff',
        adds: [{ code: 'mathematics.edit', display_name: 'Author Mathematics content' }],
      },
    ],
  },
  {
    code: 'biology',
    kind: 'subject',
    display_name: 'Biology',
    description: 'Botany, zoology, genetics, and ecology drills.',
    subject_bound: true,
    sort_order: 4,
    is_active: true,
    audience_policy: 'both',
    levels: [
      {
        code: 'learner',
        display_name: 'Learner',
        rank: 1,
        audience: 'student',
        adds: [{ code: 'biology.view', display_name: 'View Biology content' }],
      },
      {
        code: 'reviewer',
        display_name: 'Reviewer (View Only)',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'biology.view', display_name: 'View Biology content' }],
      },
      {
        code: 'author',
        display_name: 'Author & Evaluator',
        rank: 2,
        audience: 'staff',
        adds: [{ code: 'biology.edit', display_name: 'Author Biology content' }],
      },
    ],
  },
  {
    code: 'tests',
    kind: 'capability',
    display_name: 'Tests & Exams',
    description: 'Prelims timed test engine, Mains answer script evaluation, and question banks.',
    subject_bound: false,
    sort_order: 10,
    is_active: true,
    audience_policy: 'both',
    levels: [
      {
        code: 'view',
        display_name: 'Attempt & View',
        rank: 1,
        audience: 'student',
        adds: [{ code: 'tests.view', display_name: 'View & attempt tests' }],
      },
      {
        code: 'staff_view',
        display_name: 'View & Proctoring',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'tests.view', display_name: 'View tests & submissions' }],
      },
      {
        code: 'schedule',
        display_name: 'Schedule',
        rank: 2,
        audience: 'staff',
        adds: [{ code: 'tests.schedule', display_name: 'Schedule exams' }],
      },
      {
        code: 'publish',
        display_name: 'Author & Publish',
        rank: 3,
        audience: 'staff',
        adds: [{ code: 'tests.publish', display_name: 'Author & publish tests' }],
      },
    ],
  },
  {
    code: 'material',
    kind: 'capability',
    display_name: 'Study Material',
    description: 'Curated handbooks, reference digests, and learner revision notes.',
    subject_bound: false,
    sort_order: 11,
    is_active: true,
    audience_policy: 'both',
    levels: [
      {
        code: 'view',
        display_name: 'Read Materials',
        rank: 1,
        audience: 'student',
        adds: [{ code: 'material.view', display_name: 'View study material' }],
      },
      {
        code: 'staff_view',
        display_name: 'Review Materials',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'material.view', display_name: 'View study material' }],
      },
      {
        code: 'edit',
        display_name: 'Publish & Edit',
        rank: 2,
        audience: 'staff',
        adds: [{ code: 'material.edit', display_name: 'Manage study material' }],
      },
    ],
  },
  {
    code: 'attendance',
    kind: 'capability',
    display_name: 'Attendance',
    description: 'Cohort attendance tracking, daily roll-call marking, and student profile records.',
    subject_bound: false,
    sort_order: 12,
    is_active: true,
    audience_policy: 'both',
    levels: [
      {
        code: 'self',
        display_name: 'View Own Attendance',
        rank: 1,
        audience: 'student',
        adds: [{ code: 'attendance.view_self', display_name: 'View own attendance record' }],
      },
      {
        code: 'view',
        display_name: 'View Attendance',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'attendance.view', display_name: 'View attendance logs' }],
      },
      {
        code: 'mark',
        display_name: 'Mark & Manage Attendance',
        rank: 2,
        audience: 'staff',
        adds: [{ code: 'attendance.mark', display_name: 'Mark & update cohort attendance' }],
      },
    ],
  },
  {
    code: 'departments',
    kind: 'capability',
    display_name: 'Departments',
    description: 'Academic department structuring and faculty grouping.',
    subject_bound: false,
    sort_order: 20,
    is_active: true,
    audience_policy: 'staff_only',
    levels: [
      {
        code: 'view',
        display_name: 'View Departments',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'departments.view', display_name: 'View departments' }],
      },
      {
        code: 'manage',
        display_name: 'Manage Departments',
        rank: 2,
        audience: 'staff',
        adds: [
          { code: 'departments.create', display_name: 'Create departments' },
          { code: 'departments.edit', display_name: 'Edit departments' },
          { code: 'departments.deactivate', display_name: 'Deactivate departments' },
          { code: 'departments.delete', display_name: 'Delete departments' },
        ],
      },
    ],
  },
  {
    code: 'batches',
    kind: 'capability',
    display_name: 'Batches & Cohorts',
    description: 'Student cohorts, foundation batches, and exam cycle rosters.',
    subject_bound: false,
    sort_order: 21,
    is_active: true,
    audience_policy: 'staff_only',
    levels: [
      {
        code: 'view',
        display_name: 'View Batches',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'batches.view', display_name: 'View batches' }],
      },
      {
        code: 'manage',
        display_name: 'Manage Batches',
        rank: 2,
        audience: 'staff',
        adds: [
          { code: 'batches.create', display_name: 'Create batches' },
          { code: 'batches.edit', display_name: 'Edit batches' },
          { code: 'batches.deactivate', display_name: 'Deactivate batches' },
          { code: 'batches.delete', display_name: 'Delete batches' },
        ],
      },
    ],
  },
  {
    code: 'users',
    kind: 'capability',
    display_name: 'Users Directory',
    description: 'Academy staff, faculty, and student directory lifecycle management.',
    subject_bound: false,
    sort_order: 22,
    is_active: true,
    audience_policy: 'staff_only',
    levels: [
      {
        code: 'view',
        display_name: 'View Users',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'users.view', display_name: 'View user directory' }],
      },
      {
        code: 'manage',
        display_name: 'Manage Users',
        rank: 2,
        audience: 'staff',
        adds: [
          { code: 'users.create', display_name: 'Create users' },
          { code: 'users.edit', display_name: 'Edit users' },
          { code: 'users.deactivate', display_name: 'Activate / deactivate users' },
          { code: 'users.delete', display_name: 'Delete users' },
          { code: 'users.reset_password', display_name: 'Reset user passwords' },
        ],
      },
    ],
  },
  {
    code: 'roles',
    kind: 'capability',
    display_name: 'Roles & Rights',
    description: 'Granular role definitions, scope assignment, and RBAC ceilings.',
    subject_bound: false,
    sort_order: 23,
    is_active: true,
    audience_policy: 'staff_only',
    levels: [
      {
        code: 'view',
        display_name: 'View Roles',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'roles.view', display_name: 'View roles' }],
      },
      {
        code: 'manage',
        display_name: 'Manage Roles',
        rank: 2,
        audience: 'staff',
        adds: [
          { code: 'roles.create', display_name: 'Create roles' },
          { code: 'roles.edit', display_name: 'Edit roles' },
          { code: 'roles.modules.edit', display_name: 'Edit role modules' },
          { code: 'roles.assign', display_name: 'Assign roles to users' },
          { code: 'roles.deactivate', display_name: 'Deactivate roles' },
          { code: 'roles.delete', display_name: 'Delete roles' },
        ],
      },
    ],
  },
  {
    code: 'custom_modules',
    kind: 'capability',
    display_name: 'Custom Modules',
    description: 'Organization-tailored permission bundles derived from standard modules.',
    subject_bound: false,
    sort_order: 24,
    is_active: true,
    audience_policy: 'staff_only',
    levels: [
      {
        code: 'view',
        display_name: 'View Custom Modules',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'custom_modules.view', display_name: 'View custom modules' }],
      },
      {
        code: 'manage',
        display_name: 'Manage Custom Modules',
        rank: 2,
        audience: 'staff',
        adds: [
          { code: 'custom_modules.create', display_name: 'Create custom modules' },
          { code: 'custom_modules.edit', display_name: 'Edit custom modules' },
          { code: 'custom_modules.delete', display_name: 'Delete custom modules' },
          {
            code: 'custom_modules.approve_additions',
            display_name: 'Approve pending rights additions',
          },
        ],
      },
    ],
  },
  {
    code: 'module_requests',
    kind: 'capability',
    display_name: 'Module Requests',
    description: 'Academy ceiling expansion requests submitted by Org Admins for Super Admin approval.',
    subject_bound: false,
    sort_order: 25,
    is_active: true,
    audience_policy: 'staff_only',
    levels: [
      {
        code: 'request',
        display_name: 'Submit Requests',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'module_requests.create', display_name: 'Request new modules' }],
      },
    ],
  },
  {
    code: 'audit_logs',
    kind: 'capability',
    display_name: 'Audit Logs',
    description: 'Immutable activity history for governance and compliance.',
    subject_bound: false,
    sort_order: 26,
    is_active: true,
    audience_policy: 'staff_only',
    levels: [
      {
        code: 'view',
        display_name: 'View Audit Trail',
        rank: 1,
        audience: 'staff',
        adds: [{ code: 'audit_logs.view', display_name: 'View activity logs' }],
      },
    ],
  },
]

const ALL_MODULE_CODES = DEFAULT_CATALOG_MODULES.map((m) => m.code)

const DEFAULT_ORGS: OrganizationOut[] = [
  {
    id: 'heftin-academy-test-org',
    account_id: 'ACC-1001',
    name: 'Heftin Academy Test Organization',
    slug: 'heftin-academy-test',
    org_type: 'coaching',
    is_active: true,
    ceiling_revision: 3,
    modules: { standard: 14, custom: 2 },
    created_at: '2026-01-12T08:00:00Z',
    updated_at: '2026-04-02T11:20:00Z',
  },
  {
    id: 'org-vajra-ias',
    account_id: 'ACC-1002',
    name: 'Vajra IAS Academy',
    slug: 'vajra-ias-academy',
    org_type: 'coaching',
    is_active: true,
    ceiling_revision: 5,
    modules: { standard: 11, custom: 1 },
    created_at: '2026-01-25T09:15:00Z',
    updated_at: '2026-04-06T14:10:00Z',
  },
  {
    id: 'org-sankalp-sci',
    account_id: 'ACC-1003',
    name: 'Sankalp JEE & NEET Institute',
    slug: 'sankalp-jee-neet',
    org_type: 'institute',
    is_active: true,
    ceiling_revision: 2,
    modules: { standard: 10, custom: 0 },
    created_at: '2026-02-14T10:30:00Z',
    updated_at: '2026-04-04T09:45:00Z',
  },
  {
    id: 'org-nalanda-prep',
    account_id: 'ACC-1004',
    name: 'Nalanda Civil Services Center',
    slug: 'nalanda-civil-services',
    org_type: 'school',
    is_active: true,
    ceiling_revision: 1,
    modules: { standard: 8, custom: 0 },
    created_at: '2026-03-01T12:00:00Z',
    updated_at: '2026-03-29T16:00:00Z',
  },
]

const DEFAULT_CEILINGS: Record<string, { revision: number; modules: string[] }> = {
  'heftin-academy-test-org': {
    revision: 3,
    modules: [...ALL_MODULE_CODES],
  },
  'org-vajra-ias': {
    revision: 5,
    modules: [
      'physics',
      'chemistry',
      'mathematics',
      'tests',
      'material',
      'attendance',
      'departments',
      'batches',
      'users',
      'roles',
      'custom_modules',
    ],
  },
  'org-sankalp-sci': {
    revision: 2,
    modules: [
      'physics',
      'chemistry',
      'mathematics',
      'biology',
      'tests',
      'material',
      'departments',
      'batches',
      'users',
      'roles',
    ],
  },
  'org-nalanda-prep': {
    revision: 1,
    modules: [
      'tests',
      'material',
      'attendance',
      'departments',
      'batches',
      'users',
      'roles',
      'audit_logs',
    ],
  },
}

const DEFAULT_DEPARTMENTS: Department[] = [
  { id: 'dept-gs', name: 'General Studies & Polity', is_active: true },
  { id: 'dept-sci', name: 'Sciences & Environment', is_active: true },
  { id: 'dept-quant', name: 'CSAT & Quantitative Reasoning', is_active: true },
  { id: 'dept-ethics', name: 'Ethics, Essay & Mains Mentorship', is_active: true },
]

const DEFAULT_BATCHES: Batch[] = [
  {
    id: 'batch-2026-a',
    name: 'Prelims & Mains 2026 — Batch A',
    department_id: 'dept-gs',
    is_active: true,
  },
  {
    id: 'batch-2026-b',
    name: 'Foundation 2026 — Batch B',
    department_id: 'dept-sci',
    is_active: true,
  },
  {
    id: 'batch-csat-wknd',
    name: 'Weekend CSAT Sprint 2026',
    department_id: 'dept-quant',
    is_active: true,
  },
  {
    id: 'batch-ethics-01',
    name: 'Mains Ethics & Essay Cohort',
    department_id: 'dept-ethics',
    is_active: true,
  },
]

const DEFAULT_ROLES: Role[] = [
  {
    id: 'role-org-admin',
    name: 'org_admin',
    display_name: 'Organization Admin',
    description: 'Full tenant governance across users, roles, cohorts, and exams.',
    audience: 'staff',
    is_system: true,
    is_active: true,
    is_locked: true,
    locked_modules: [],
    modules: [
      { module: 'users', level: 'manage', custom_module_id: null },
      { module: 'roles', level: 'manage', custom_module_id: null },
      { module: 'departments', level: 'manage', custom_module_id: null },
      { module: 'batches', level: 'manage', custom_module_id: null },
      { module: 'tests', level: 'publish', custom_module_id: null },
      { module: 'material', level: 'edit', custom_module_id: null },
      { module: 'attendance', level: 'mark', custom_module_id: null },
      { module: 'custom_modules', level: 'manage', custom_module_id: null },
      { module: 'module_requests', level: 'request', custom_module_id: null },
      { module: 'audit_logs', level: 'view', custom_module_id: null },
    ],
    scopes: [],
    user_count: 2,
    created_at: '2026-01-12T08:00:00Z',
    updated_at: '2026-03-10T10:00:00Z',
  },
  {
    id: 'role-faculty',
    name: 'faculty',
    display_name: 'Faculty Evaluator',
    description: 'Authors Prelims/Mains tests, grades answer scripts, marks attendance, and curates materials.',
    audience: 'staff',
    is_system: false,
    is_active: true,
    is_locked: false,
    locked_modules: [],
    modules: [
      { module: 'tests', level: 'publish', custom_module_id: null },
      { module: 'material', level: 'edit', custom_module_id: null },
      { module: 'attendance', level: 'mark', custom_module_id: null },
      { module: 'batches', level: 'view', custom_module_id: null },
      { module: 'departments', level: 'view', custom_module_id: null },
    ],
    scopes: [{ type: 'department', id: 'dept-gs', name: 'General Studies & Polity' }],
    user_count: 3,
    created_at: '2026-01-15T08:00:00Z',
    updated_at: '2026-03-18T11:30:00Z',
  },
  {
    id: 'role-exam-coord',
    name: 'exam_coordinator',
    display_name: 'Exam Coordinator',
    description: 'Schedules test cycles and coordinates cohort exam calendars.',
    audience: 'staff',
    is_system: false,
    is_active: true,
    is_locked: false,
    locked_modules: [],
    modules: [
      { module: 'tests', level: 'schedule', custom_module_id: null },
      { module: 'batches', level: 'view', custom_module_id: null },
    ],
    scopes: [{ type: 'batch', id: 'batch-2026-a', name: 'Prelims & Mains 2026 — Batch A' }],
    user_count: 1,
    created_at: '2026-02-01T09:00:00Z',
    updated_at: '2026-03-20T09:15:00Z',
  },
  {
    id: 'role-student',
    name: 'student',
    display_name: 'Student',
    description: 'Standard enrolled learner with access to tests, study materials, and personal attendance.',
    audience: 'student',
    is_system: true,
    is_active: true,
    is_locked: true,
    locked_modules: [],
    modules: [
      { module: 'tests', level: 'view', custom_module_id: null },
      { module: 'material', level: 'view', custom_module_id: null },
      { module: 'attendance', level: 'self', custom_module_id: null },
    ],
    scopes: [{ type: 'batch', id: 'batch-2026-a', name: 'Prelims & Mains 2026 — Batch A' }],
    user_count: 4,
    created_at: '2026-01-12T08:00:00Z',
    updated_at: '2026-03-01T14:00:00Z',
  },
]

const DEFAULT_USERS: UserDetail[] = [
  {
    id: 'usr-101',
    email: 'admin@heftin.edu',
    display_name: 'Ananya Deshmukh',
    mobile: '+91 98201 11220',
    employee_id: 'EMP-ADM-01',
    status: 'active',
    must_change_password: false,
    password_change_due_at: null,
    role: { id: 'role-org-admin', name: 'org_admin', display_name: 'Organization Admin' },
    created_at: '2026-01-12T08:05:00Z',
    updated_at: '2026-03-21T09:00:00Z',
  },
  {
    id: 'usr-102',
    email: 'faculty@heftin.edu',
    display_name: 'Dr. Raghavendra Kulkarni',
    mobile: '+91 98201 22334',
    employee_id: 'EMP-FAC-02',
    status: 'active',
    must_change_password: false,
    password_change_due_at: null,
    role: { id: 'role-faculty', name: 'faculty', display_name: 'Faculty Evaluator' },
    created_at: '2026-01-16T10:15:00Z',
    updated_at: '2026-03-22T15:10:00Z',
  },
  {
    id: 'usr-103',
    email: 'meera.iyer@heftin.edu',
    display_name: 'Prof. Meera Iyer',
    mobile: '+91 98201 33445',
    employee_id: 'EMP-FAC-03',
    status: 'active',
    must_change_password: false,
    password_change_due_at: null,
    role: { id: 'role-faculty', name: 'faculty', display_name: 'Faculty Evaluator' },
    created_at: '2026-01-20T11:30:00Z',
    updated_at: '2026-03-25T11:45:00Z',
  },
  {
    id: 'usr-104',
    email: 'rohan.nair@heftin.edu',
    display_name: 'Rohan Nair',
    mobile: '+91 98201 44556',
    employee_id: 'EMP-EXM-04',
    status: 'active',
    must_change_password: false,
    password_change_due_at: null,
    role: { id: 'role-exam-coord', name: 'exam_coordinator', display_name: 'Exam Coordinator' },
    created_at: '2026-02-02T09:00:00Z',
    updated_at: '2026-03-28T10:00:00Z',
  },
  {
    id: 'usr-105',
    email: 'student@heftin.edu',
    display_name: 'Arjun Kumar',
    mobile: '+91 98201 55667',
    employee_id: null,
    status: 'active',
    must_change_password: false,
    password_change_due_at: null,
    role: { id: 'role-student', name: 'student', display_name: 'Student' },
    created_at: '2026-02-08T12:00:00Z',
    updated_at: '2026-04-01T08:30:00Z',
  },
  {
    id: 'usr-106',
    email: 'priya.sharma@heftin.edu',
    display_name: 'Priya Sharma',
    mobile: '+91 98201 66778',
    employee_id: null,
    status: 'active',
    must_change_password: false,
    password_change_due_at: null,
    role: { id: 'role-student', name: 'student', display_name: 'Student' },
    created_at: '2026-02-10T14:20:00Z',
    updated_at: '2026-04-01T08:35:00Z',
  },
]

const DEFAULT_CUSTOM_MODULES: CustomModule[] = [
  {
    id: 'cm-mains-eval',
    module: 'tests',
    name: 'mains_evaluator_bundle',
    display_name: 'Mains Evaluation Suite',
    description: 'Scoped rights for external Mains answer sheet evaluators without publishing access.',
    audience: 'staff',
    rights: [
      { code: 'tests.view', display_name: 'View & attempt tests' },
      { code: 'tests.schedule', display_name: 'Schedule exams' },
    ],
    is_active: true,
    pending_rights: 1,
    used_by_roles: 1,
    reviewed_at: '2026-03-18T10:00:00Z',
    created_at: '2026-02-12T09:00:00Z',
    updated_at: '2026-03-28T11:15:00Z',
    roles: [{ id: 'role-faculty', name: 'faculty', display_name: 'Faculty Evaluator' }],
  },
  {
    id: 'cm-cohort-mentor',
    module: 'batches',
    name: 'cohort_mentor_view',
    display_name: 'Cohort Mentor View',
    description: 'Read-only visibility over assigned cohorts and attendance rosters.',
    audience: 'staff',
    rights: [{ code: 'batches.view', display_name: 'View batches' }],
    is_active: true,
    pending_rights: 0,
    used_by_roles: 1,
    reviewed_at: '2026-03-25T16:00:00Z',
    created_at: '2026-03-02T11:00:00Z',
    updated_at: '2026-03-25T16:00:00Z',
    roles: [{ id: 'role-exam-coord', name: 'exam_coordinator', display_name: 'Exam Coordinator' }],
  },
]

function allowedTransitionsForLead(status: ContactStatus): ContactStatus[] {
  if (status === 'new') return ['contacted']
  if (status === 'contacted') return ['closed']
  return ['contacted']
}

const DEFAULT_LEADS: LeadDetail[] = [
  {
    id: 'lead-101',
    name: 'Vikramaditya Rao',
    email: 'vikram@chanakyaiashub.in',
    phone: '+91 98110 44210',
    company_name: 'Chanakya IAS Hub',
    category: 'request_access',
    status: 'new',
    subject: 'Onboarding 1,200 UPSC Prelims & Mains learners',
    message: 'Looking for multi-branch Prelims mock tests, Mains PDF evaluation, and granular faculty roles.',
    org_type: 'coaching',
    city: 'New Delhi',
    expected_students: 1200,
    exam_families: ['UPSC', 'State exams'],
    consent: true,
    consent_version: 'v1.2',
    utm_source: 'website',
    utm_medium: 'organic',
    utm_campaign: 'academy-onboarding',
    internal_notes: 'High-priority institute onboarding inquiry.',
    follow_up_at: null,
    version: 1,
    allowed_transitions: ['contacted'],
    outcome: 'none',
    created_account_id: null,
    assigned_to: null,
    closed_at: null,
    erased_at: null,
    created_at: '2026-04-08T09:20:00Z',
    updated_at: '2026-04-08T09:20:00Z',
  },
  {
    id: 'lead-102',
    name: 'Dr. Kavitha Menon',
    email: 'kmenon@apexmedprep.org',
    phone: '+91 98450 77821',
    company_name: 'Apex MedPrep Academy',
    category: 'demo',
    status: 'contacted',
    subject: 'Demo request for NEET 2027 question bank & analytics',
    message: 'Need a walkthrough of the question bank authoring workflow and negative-marking simulation engine.',
    org_type: 'institute',
    city: 'Bengaluru',
    expected_students: 650,
    exam_families: ['NEET', 'JEE'],
    consent: true,
    consent_version: 'v1.2',
    utm_source: 'linkedin',
    utm_medium: 'referral',
    utm_campaign: 'neet-2027',
    internal_notes: 'Product demo scheduled for Thursday 3 PM IST.',
    follow_up_at: '2026-12-18T09:30:00Z',
    version: 2,
    allowed_transitions: ['closed'],
    outcome: 'none',
    created_account_id: null,
    assigned_to: { id: 'usr-super-1', display_name: 'Platform Admin' },
    closed_at: null,
    erased_at: null,
    created_at: '2026-04-06T14:45:00Z',
    updated_at: '2026-04-07T10:15:00Z',
  },
  {
    id: 'lead-103',
    name: 'Sandeep Chatterjee',
    email: 'sandeep@meritschool.edu.in',
    phone: '+91 98300 66109',
    company_name: 'Merit Public Senior Secondary',
    category: 'request_access',
    status: 'closed',
    subject: 'Foundation Olympiad & JEE batch access',
    message: 'Migrating from spreadsheets to Heftin Academy for grades 11 and 12.',
    org_type: 'school',
    city: 'Kolkata',
    expected_students: 400,
    exam_families: ['JEE', 'NEET'],
    consent: true,
    consent_version: 'v1.2',
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    internal_notes: 'Approved and provisioned.',
    follow_up_at: null,
    version: 3,
    allowed_transitions: ['contacted'],
    outcome: 'approved',
    created_account_id: 'ACC-1003',
    assigned_to: { id: 'usr-super-1', display_name: 'Platform Admin' },
    closed_at: '2026-04-03T16:00:00Z',
    erased_at: null,
    created_at: '2026-03-30T11:00:00Z',
    updated_at: '2026-04-03T16:00:00Z',
  },
]

const DEFAULT_LEAD_ASSIGNEES: LeadAssignee[] = [
  { id: 'usr-super-1', display_name: 'Platform Admin', email: 'superadmin@heftin.edu' },
  { id: 'usr-101', display_name: 'Ananya Deshmukh', email: 'admin@heftin.edu' },
  { id: 'usr-104', display_name: 'Rohan Nair', email: 'rohan.nair@heftin.edu' },
]

const DEFAULT_LEAD_ACTIVITIES: LeadActivityOut[] = [
  {
    id: 'act-102-1',
    contact_id: 'lead-102',
    kind: 'follow_up',
    actor_id: 'usr-super-1',
    actor_name: 'Platform Admin',
    data: {
      text: 'Scheduled initial walkthrough call for NEET 2027 question bank demo.',
      follow_up_at: '2026-12-18T09:30:00Z',
    },
    created_at: '2026-04-07T10:15:00Z',
  },
  {
    id: 'act-103-1',
    contact_id: 'lead-103',
    kind: 'note',
    actor_id: 'usr-super-1',
    actor_name: 'Platform Admin',
    data: {
      text: 'Account provisioned and onboarding credentials shared.',
    },
    created_at: '2026-04-03T16:00:00Z',
  },
]

function buildRightsFromModules(modules: ModuleOut[]): RightOut[] {
  const byKey = new Map<string, RightOut>()
  for (const mod of modules) {
    for (const lvl of mod.levels) {
      for (const add of lvl.adds) {
        const key = `${mod.code}:${add.code}`
        const spec = RIGHT_SPECIFICATIONS[add.code]
        const existing = byKey.get(key)
        if (existing) {
          if (existing.audience !== lvl.audience) {
            existing.audience = 'both'
          }
          continue
        }
        byKey.set(key, {
          code: add.code,
          display_name: add.display_name || spec?.label || add.code,
          description: spec?.description ?? `${mod.display_name} — ${lvl.display_name}`,
          module: mod.code,
          level: lvl.code,
          audience: lvl.audience,
          subject_bound: mod.subject_bound,
          is_platform: false,
          is_active: mod.is_active,
        })
      }
    }
  }

  for (const spec of Object.values(RIGHT_SPECIFICATIONS)) {
    if (!spec.code.startsWith('platform.')) continue
    byKey.set(`platform:${spec.code}`, {
      code: spec.code,
      display_name: spec.label,
      description: spec.description,
      module: 'platform',
      level: 'platform_admin',
      audience: 'staff',
      subject_bound: false,
      is_platform: true,
      is_active: true,
    })
  }

  return Array.from(byKey.values())
}

function buildCeilingOut(orgId: string): CeilingOut {
  const ceilings = readStore('ceilings', DEFAULT_CEILINGS)
  const entry = ceilings[orgId] ?? { revision: 1, modules: [...ALL_MODULE_CODES] }
  const codeSet = new Set(entry.modules)
  const catalog = devAcademyMock.listCatalogModules()
  const subjects = catalog.filter((m) => m.kind === 'subject' && codeSet.has(m.code))
  const capabilities = catalog.filter((m) => m.kind !== 'subject' && codeSet.has(m.code))

  return {
    revision: entry.revision,
    subjects,
    capabilities,
    modules: [...entry.modules],
  }
}

export const devAcademyMock = {
  // ---- Catalog ----
  listCatalogModules(): ModuleOut[] {
    try {
      const customRaw = localStorage.getItem('heftin_editable_catalog_v1')
      if (customRaw) {
        const parsed = JSON.parse(customRaw) as ModuleOut[]
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Ensure every default module's latest levels/policies exist if missing
          const byCode = new Map(parsed.map((m) => [m.code, m]))
          const merged = DEFAULT_CATALOG_MODULES.map((def) => {
            const override = byCode.get(def.code)
            if (!override) return def
            return {
              ...def,
              ...override,
              levels: override.levels?.length ? override.levels : def.levels,
              audience_policy: override.audience_policy ?? def.audience_policy,
            }
          })
          const extra = parsed.filter((m) => !DEFAULT_CATALOG_MODULES.some((d) => d.code === m.code))
          return [...merged, ...extra]
        }
      }
    } catch {
      // Fall back to default catalog
    }
    return readStore<ModuleOut[]>('catalog_modules', DEFAULT_CATALOG_MODULES)
  },

  saveCatalogModules(modules: ModuleOut[]): ModuleOut[] {
    writeStore('catalog_modules', modules)
    try {
      localStorage.setItem('heftin_editable_catalog_v1', JSON.stringify(modules))
    } catch {
      // Ignore storage quota errors
    }
    return modules
  },

  listCatalogRights(params?: CatalogFilterParams): RightOut[] {
    let rights = buildRightsFromModules(devAcademyMock.listCatalogModules())
    if (params?.module) {
      rights = rights.filter((r) => r.module === params.module)
    }
    if (params?.audience) {
      rights = rights.filter((r) => r.audience === params.audience || r.audience === 'both')
    }
    return rights
  },

  // ---- Organizations & Ceilings ----
  listOrgs(search?: string): OrganizationOut[] {
    const orgs = readStore<OrganizationOut[]>('orgs', DEFAULT_ORGS)
    const q = search?.trim().toLowerCase()
    if (!q) return orgs
    return orgs.filter(
      (org) =>
        org.name.toLowerCase().includes(q) ||
        org.slug.toLowerCase().includes(q) ||
        org.account_id.toLowerCase().includes(q) ||
        org.org_type.toLowerCase().includes(q),
    )
  },

  getOrg(orgId: string): OrganizationOut {
    const orgs = readStore<OrganizationOut[]>('orgs', DEFAULT_ORGS)
    return orgs.find((o) => o.id === orgId) ?? orgs[0]
  },

  createOrg(payload: OrgCreate): OrganizationOut {
    const orgs = readStore<OrganizationOut[]>('orgs', DEFAULT_ORGS)
    const ceilings = readStore('ceilings', DEFAULT_CEILINGS)
    const now = new Date().toISOString()
    const id = `org-${Date.now()}`
    const created: OrganizationOut = {
      id,
      account_id: `ACC-${1005 + orgs.length}`,
      name: payload.name.trim(),
      slug: payload.slug.trim(),
      org_type: payload.org_type,
      is_active: true,
      ceiling_revision: 1,
      modules: { standard: 6, custom: 0 },
      created_at: now,
      updated_at: now,
    }
    writeStore('orgs', [created, ...orgs])
    ceilings[id] = {
      revision: 1,
      modules: ['tests', 'material', 'departments', 'batches', 'users', 'roles'],
    }
    writeStore('ceilings', ceilings)

    // Also add the primary Org Admin into the user directory
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    if (payload.org_admin?.email && !users.some((u) => u.email === payload.org_admin.email)) {
      const adminUser: UserDetail = {
        id: `usr-${Date.now()}`,
        email: payload.org_admin.email.trim(),
        display_name: payload.org_admin.display_name.trim(),
        mobile: payload.org_admin.mobile ?? null,
        employee_id: payload.org_admin.employee_id ?? 'EMP-ADM-NEW',
        status: 'active',
        must_change_password: false,
        password_change_due_at: null,
        role: { id: 'role-org-admin', name: 'org_admin', display_name: 'Organization Admin' },
        created_at: now,
        updated_at: now,
      }
      writeStore('users', [adminUser, ...users])
      if (payload.org_admin.password) {
        try {
          const raw = localStorage.getItem('heftin_password_overrides_v1')
          const map = raw ? (JSON.parse(raw) as Record<string, string>) : {}
          map[adminUser.email.toLowerCase()] = payload.org_admin.password
          map[adminUser.id.toLowerCase()] = payload.org_admin.password
          localStorage.setItem('heftin_password_overrides_v1', JSON.stringify(map))
        } catch {
          // Ignore storage errors
        }
      }
    }

    return created
  },

  updateOrg(orgId: string, payload: OrgUpdate): OrganizationOut {
    const orgs = readStore<OrganizationOut[]>('orgs', DEFAULT_ORGS)
    const now = new Date().toISOString()
    let updatedOrg: OrganizationOut | undefined
    const next = orgs.map((org) => {
      if (org.id !== orgId) return org
      updatedOrg = {
        ...org,
        name: payload.name.trim(),
        slug: payload.slug.trim(),
        org_type: payload.org_type,
        updated_at: now,
      }
      return updatedOrg
    })
    writeStore('orgs', next)
    return updatedOrg ?? next[0]
  },

  deleteOrg(orgId: string): void {
    const orgs = readStore<OrganizationOut[]>('orgs', DEFAULT_ORGS)
    writeStore('orgs', orgs.filter((org) => org.id !== orgId))
  },

  setOrgActive(orgId: string, isActive: boolean): OrganizationOut {
    const orgs = readStore<OrganizationOut[]>('orgs', DEFAULT_ORGS)
    const now = new Date().toISOString()
    let updatedOrg: OrganizationOut | undefined
    const next = orgs.map((org) => {
      if (org.id !== orgId) return org
      updatedOrg = { ...org, is_active: isActive, updated_at: now }
      return updatedOrg
    })
    writeStore('orgs', next)
    return updatedOrg ?? next[0]
  },

  getCeiling(orgId: string): CeilingOut {
    return buildCeilingOut(orgId)
  },

  replaceCeiling(orgId: string, payload: CeilingIn): CeilingOut {
    const ceilings = readStore('ceilings', DEFAULT_CEILINGS)
    const current = ceilings[orgId] ?? { revision: 1, modules: [...ALL_MODULE_CODES] }
    if (
      typeof payload.expected_revision === 'number' &&
      payload.expected_revision >= 0 &&
      payload.expected_revision !== current.revision
    ) {
      throw new RevisionConflictError()
    }

    const nextRevision = current.revision + 1
    const deduped = Array.from(new Set(payload.modules))
    ceilings[orgId] = { revision: nextRevision, modules: deduped }
    writeStore('ceilings', ceilings)

    const orgs = readStore<OrganizationOut[]>('orgs', DEFAULT_ORGS)
    const now = new Date().toISOString()
    writeStore(
      'orgs',
      orgs.map((org) =>
        org.id === orgId
          ? {
              ...org,
              ceiling_revision: nextRevision,
              modules: { ...org.modules, standard: deduped.length },
              updated_at: now,
            }
          : org,
      ),
    )

    return buildCeilingOut(orgId)
  },

  // ---- Roles ----
  getOrganizationCeilingModules(orgId?: string): CeilingModule[] {
    const resolvedOrgId = orgId || 'heftin-academy-test-org'
    const ceiling = buildCeilingOut(resolvedOrgId)
    return [...ceiling.subjects, ...ceiling.capabilities] as CeilingModule[]
  },

  listRoles(): Role[] {
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    return roles.map((role) => ({
      ...role,
      user_count: users.filter((u) => u.role?.id === role.id).length || role.user_count,
    }))
  },

  getRole(id: string): Role {
    const roles = devAcademyMock.listRoles()
    return roles.find((r) => r.id === id) ?? roles[0]
  },

  getRoleRights(id: string): RoleRightsResponse {
    const role = devAcademyMock.getRole(id)
    const catalog = devAcademyMock.listCatalogModules()
    const customModules = devAcademyMock.listCustomModules()

    const items = role.modules.map((rm) => {
      const mod = catalog.find((m) => m.code === rm.module)
      const custom = rm.custom_module_id
        ? customModules.find((cm) => cm.id === rm.custom_module_id)
        : undefined
      const level = mod?.levels.find((l) => l.code === rm.level)
      const levelRights = mod
        ? mod.levels
            .filter((l) => (level ? l.rank <= level.rank && l.audience === level.audience : false))
            .flatMap((l) => l.adds)
        : []

      return {
        module: { code: rm.module, display_name: mod?.display_name ?? rm.module },
        level: level ? { code: level.code, display_name: level.display_name } : null,
        custom_module: custom
          ? { id: custom.id, name: custom.name, display_name: custom.display_name }
          : null,
        rights: custom ? custom.rights : levelRights,
      }
    })

    return {
      role: { id: role.id, name: role.name, display_name: role.display_name },
      items,
    }
  },

  getRoleUsers(id: string): RoleUserSummary[] {
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    return users
      .filter((u) => u.role?.id === id)
      .map((u) => ({
        id: u.id,
        email: u.email,
        display_name: u.display_name,
        employee_id: u.employee_id,
        status: u.status,
        role: u.role,
      }))
  },

  createRole(payload: CreateRolePayload): Role {
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const now = new Date().toISOString()
    const created: Role = {
      id: `role-${Date.now()}`,
      name: payload.name,
      display_name: payload.display_name,
      description: payload.description ?? null,
      audience: payload.audience,
      is_system: false,
      is_active: true,
      is_locked: payload.is_locked ?? false,
      locked_modules: payload.locked_modules ?? [],
      modules: payload.modules ?? [],
      scopes: payload.scopes ?? [],
      user_count: 0,
      created_at: now,
      updated_at: now,
    }
    writeStore('roles', [created, ...roles])
    return created
  },

  updateRole(id: string, payload: UpdateRolePayload): Role {
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const now = new Date().toISOString()
    let updated: Role | undefined
    const next = roles.map((r) => {
      if (r.id !== id) return r
      updated = {
        ...r,
        name: payload.name ?? r.name,
        display_name: payload.display_name,
        description: payload.description ?? null,
        audience: payload.audience ?? r.audience,
        is_locked: payload.is_locked ?? r.is_locked,
        locked_modules: payload.locked_modules ?? r.locked_modules ?? [],
        updated_at: now,
      }
      return updated
    })
    writeStore('roles', next)
    return updated ?? next[0]
  },

  updateRoleModules(id: string, modules: RoleModule[]) {
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const now = new Date().toISOString()
    let target: Role | undefined
    const next = roles.map((r) => {
      if (r.id !== id) return r
      target = { ...r, modules, updated_at: now }
      return target
    })
    writeStore('roles', next)
    const resolved = target ?? next[0]
    return {
      role: { id: resolved.id, name: resolved.name, display_name: resolved.display_name },
      items: resolved.modules,
    }
  },

  updateRoleScopes(id: string, scopes: RoleScope[]): RoleScope[] {
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const now = new Date().toISOString()
    writeStore(
      'roles',
      roles.map((r) => (r.id === id ? { ...r, scopes, updated_at: now } : r)),
    )
    return scopes
  },

  setRoleActive(id: string, isActive: boolean): void {
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const now = new Date().toISOString()
    writeStore(
      'roles',
      roles.map((r) => (r.id === id ? { ...r, is_active: isActive, updated_at: now } : r)),
    )
  },

  setRoleLocked(id: string, isLocked: boolean): Role {
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const now = new Date().toISOString()
    let updated: Role | undefined
    const next = roles.map((r) => {
      if (r.id !== id) return r
      updated = { ...r, is_locked: isLocked, updated_at: now }
      return updated
    })
    writeStore('roles', next)
    return updated ?? next[0]
  },

  updateRoleLockedModules(id: string, lockedModules: string[]): string[] {
    const unique = Array.from(new Set(lockedModules))
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const now = new Date().toISOString()
    writeStore(
      'roles',
      roles.map((r) => (r.id === id ? { ...r, locked_modules: unique, updated_at: now } : r)),
    )
    return unique
  },

  deleteRole(id: string): void {
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const target = roles.find((r) => r.id === id)
    if (target?.is_system) {
      throw new Error('System roles cannot be permanently deleted.')
    }
    writeStore('roles', roles.filter((r) => r.id !== id))
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    writeStore(
      'users',
      users.map((u) => (u.role?.id === id ? { ...u, role: null } : u)),
    )
  },

  // ---- Users ----
  listUsers(params?: UserListParams): UserSummary[] {
    let users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase()
      users = users.filter(
        (u) =>
          u.display_name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.employee_id ?? '').toLowerCase().includes(q),
      )
    }
    if (params?.status) {
      users = users.filter((u) => u.status === params.status)
    }
    if (params?.role_id) {
      users = users.filter((u) => u.role?.id === params.role_id)
    }
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      display_name: u.display_name,
      employee_id: u.employee_id,
      status: u.status,
      role: u.role,
    }))
  },

  getUser(id: string): UserDetail {
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    return users.find((u) => u.id === id) ?? users[0]
  },

  createUser(payload: UserCreate): UserDetail {
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const assigned = payload.role_id ? roles.find((r) => r.id === payload.role_id) : undefined
    const now = new Date().toISOString()
    const created: UserDetail = {
      id: `usr-${Date.now()}`,
      email: payload.email.trim(),
      display_name: payload.display_name.trim(),
      mobile: payload.mobile ?? null,
      employee_id: payload.employee_id ?? null,
      status: 'active',
      must_change_password: false,
      password_change_due_at: null,
      role: assigned
        ? { id: assigned.id, name: assigned.name, display_name: assigned.display_name }
        : null,
      created_at: now,
      updated_at: now,
    }
    writeStore('users', [created, ...users])
    if (payload.password) {
      try {
        const raw = localStorage.getItem('heftin_password_overrides_v1')
        const map = raw ? (JSON.parse(raw) as Record<string, string>) : {}
        map[created.email.toLowerCase()] = payload.password
        map[created.id.toLowerCase()] = payload.password
        localStorage.setItem('heftin_password_overrides_v1', JSON.stringify(map))
      } catch {
        // Ignore storage errors
      }
    }
    return created
  },

  setUserPassword(id: string, password: string): void {
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    const target = users.find((u) => u.id === id)
    try {
      const raw = localStorage.getItem('heftin_password_overrides_v1')
      const map = raw ? (JSON.parse(raw) as Record<string, string>) : {}
      map[id.toLowerCase()] = password
      if (target?.email) {
        map[target.email.toLowerCase()] = password
      }
      localStorage.setItem('heftin_password_overrides_v1', JSON.stringify(map))
    } catch {
      // Ignore storage errors
    }
  },

  updateUser(id: string, payload: UserUpdate): UserDetail {
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    const now = new Date().toISOString()
    let updated: UserDetail | undefined
    const next = users.map((u) => {
      if (u.id !== id) return u
      updated = {
        ...u,
        display_name: payload.display_name,
        email: payload.email,
        mobile: payload.mobile ?? null,
        employee_id: payload.employee_id ?? null,
        updated_at: now,
      }
      return updated
    })
    writeStore('users', next)
    return updated ?? next[0]
  },

  setUserStatus(id: string, status: 'active' | 'inactive'): UserDetail {
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    const now = new Date().toISOString()
    let updated: UserDetail | undefined
    const next = users.map((u) => {
      if (u.id !== id) return u
      updated = { ...u, status, updated_at: now }
      return updated
    })
    writeStore('users', next)
    return updated ?? next[0]
  },

  getUserRole(id: string): RoleBrief | null {
    return devAcademyMock.getUser(id).role
  },

  assignUserRole(id: string, roleId: string): void {
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    const roles = readStore<Role[]>('roles', DEFAULT_ROLES)
    const role = roles.find((r) => r.id === roleId)
    const now = new Date().toISOString()
    writeStore(
      'users',
      users.map((u) =>
        u.id === id
          ? {
              ...u,
              role: role
                ? { id: role.id, name: role.name, display_name: role.display_name }
                : u.role,
              updated_at: now,
            }
          : u,
      ),
    )
  },

  revokeUserRole(id: string): void {
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    const now = new Date().toISOString()
    writeStore(
      'users',
      users.map((u) => (u.id === id ? { ...u, role: null, updated_at: now } : u)),
    )
  },

  deleteUser(id: string): void {
    const users = readStore<UserDetail[]>('users', DEFAULT_USERS)
    writeStore('users', users.filter((u) => u.id !== id))
  },

  // ---- Departments ----
  listDepartments(isActive?: boolean): Department[] {
    const list = readStore<Department[]>('departments', DEFAULT_DEPARTMENTS)
    return isActive === undefined ? list : list.filter((d) => d.is_active === isActive)
  },

  createDepartment(payload: DepartmentInput): Department {
    const list = readStore<Department[]>('departments', DEFAULT_DEPARTMENTS)
    const created: Department = {
      id: `dept-${Date.now()}`,
      name: payload.name.trim(),
      is_active: true,
    }
    writeStore('departments', [created, ...list])
    return created
  },

  updateDepartment(id: string, payload: DepartmentInput): Department {
    const list = readStore<Department[]>('departments', DEFAULT_DEPARTMENTS)
    let updated: Department | undefined
    const next = list.map((d) => {
      if (d.id !== id) return d
      updated = { ...d, name: payload.name.trim() }
      return updated
    })
    writeStore('departments', next)
    return updated ?? next[0]
  },

  setDepartmentActive(id: string, isActive: boolean): Department {
    const list = readStore<Department[]>('departments', DEFAULT_DEPARTMENTS)
    let updated: Department | undefined
    const next = list.map((d) => {
      if (d.id !== id) return d
      updated = { ...d, is_active: isActive }
      return updated
    })
    writeStore('departments', next)
    return updated ?? next[0]
  },

  deleteDepartment(id: string): void {
    const list = readStore<Department[]>('departments', DEFAULT_DEPARTMENTS)
    writeStore('departments', list.filter((d) => d.id !== id))
    const batches = readStore<Batch[]>('batches', DEFAULT_BATCHES)
    writeStore(
      'batches',
      batches.map((b) => (b.department_id === id ? { ...b, department_id: null } : b)),
    )
  },

  // ---- Batches ----
  listBatches(filters?: { department_id?: string; is_active?: boolean }): Batch[] {
    let list = readStore<Batch[]>('batches', DEFAULT_BATCHES)
    if (filters?.department_id) {
      list = list.filter((b) => b.department_id === filters.department_id)
    }
    if (filters?.is_active !== undefined) {
      list = list.filter((b) => b.is_active === filters.is_active)
    }
    return list
  },

  createBatch(payload: BatchInput): Batch {
    const list = readStore<Batch[]>('batches', DEFAULT_BATCHES)
    const created: Batch = {
      id: `batch-${Date.now()}`,
      name: payload.name.trim(),
      department_id: payload.department_id ?? null,
      is_active: true,
    }
    writeStore('batches', [created, ...list])
    return created
  },

  updateBatch(id: string, payload: BatchInput): Batch {
    const list = readStore<Batch[]>('batches', DEFAULT_BATCHES)
    let updated: Batch | undefined
    const next = list.map((b) => {
      if (b.id !== id) return b
      updated = {
        ...b,
        name: payload.name.trim(),
        department_id: payload.department_id ?? null,
      }
      return updated
    })
    writeStore('batches', next)
    return updated ?? next[0]
  },

  setBatchActive(id: string, isActive: boolean): Batch {
    const list = readStore<Batch[]>('batches', DEFAULT_BATCHES)
    let updated: Batch | undefined
    const next = list.map((b) => {
      if (b.id !== id) return b
      updated = { ...b, is_active: isActive }
      return updated
    })
    writeStore('batches', next)
    return updated ?? next[0]
  },

  deleteBatch(id: string): void {
    const list = readStore<Batch[]>('batches', DEFAULT_BATCHES)
    writeStore('batches', list.filter((b) => b.id !== id))
  },

  // ---- Custom Modules ----
  listCustomModules(): CustomModule[] {
    return readStore<CustomModule[]>('custom_modules', DEFAULT_CUSTOM_MODULES)
  },

  getCustomModule(id: string): CustomModule {
    const list = devAcademyMock.listCustomModules()
    return list.find((item) => item.id === id) ?? list[0]
  },

  createCustomModule(payload: CustomModuleCreatePayload): CustomModule {
    const list = devAcademyMock.listCustomModules()
    const allRights = devAcademyMock.listCatalogRights({ module: payload.module })
    const now = new Date().toISOString()
    const selected = payload.rights.map((code) => {
      const found = allRights.find((r) => r.code === code)
      return { code, display_name: found?.display_name ?? code }
    })
    const created: CustomModule = {
      id: `cm-${Date.now()}`,
      module: payload.module,
      name: payload.name,
      display_name: payload.display_name,
      description: payload.description ?? null,
      audience: payload.audience ?? 'staff',
      rights: selected,
      is_active: true,
      pending_rights: 0,
      used_by_roles: 0,
      reviewed_at: now,
      created_at: now,
      updated_at: now,
      roles: [],
    }
    writeStore('custom_modules', [created, ...list])
    return created
  },

  updateCustomModule(id: string, payload: CustomModuleUpdatePayload): CustomModule {
    const list = devAcademyMock.listCustomModules()
    const now = new Date().toISOString()
    let updated: CustomModule | undefined
    const next = list.map((item) => {
      if (item.id !== id) return item
      updated = {
        ...item,
        name: payload.name?.trim() ? payload.name.trim() : item.name,
        display_name: payload.display_name,
        description: payload.description ?? null,
        updated_at: now,
      }
      return updated
    })
    writeStore('custom_modules', next)
    return updated ?? next[0]
  },

  updateCustomModuleRights(id: string, payload: CustomModuleRightsPayload): CustomModule {
    const list = devAcademyMock.listCustomModules()
    const allRights = devAcademyMock.listCatalogRights()
    const now = new Date().toISOString()
    let updated: CustomModule | undefined
    const next = list.map((item) => {
      if (item.id !== id) return item
      updated = {
        ...item,
        rights: payload.rights.map((code) => {
          const found = allRights.find((r) => r.code === code)
          return { code, display_name: found?.display_name ?? code }
        }),
        updated_at: now,
      }
      return updated
    })
    writeStore('custom_modules', next)
    return updated ?? next[0]
  },

  getPendingRights(id: string): PendingRightsResponse {
    const mod = devAcademyMock.getCustomModule(id)
    const existing = new Set(mod.rights.map((r) => r.code))
    const pending = devAcademyMock
      .listCatalogRights({ module: mod.module })
      .filter((r) => !existing.has(r.code))
    return { total: pending.length, items: pending }
  },

  reviewCustomModule(id: string, payload: ReviewCustomModulePayload): CustomModule {
    const list = devAcademyMock.listCustomModules()
    const allRights = devAcademyMock.listCatalogRights()
    const now = new Date().toISOString()
    let updated: CustomModule | undefined
    const next = list.map((item) => {
      if (item.id !== id) return item
      const mergedCodes = Array.from(
        new Set([...item.rights.map((r) => r.code), ...payload.add]),
      )
      updated = {
        ...item,
        rights: mergedCodes.map((code) => {
          const found = allRights.find((r) => r.code === code)
          return { code, display_name: found?.display_name ?? code }
        }),
        pending_rights: 0,
        reviewed_at: now,
        updated_at: now,
      }
      return updated
    })
    writeStore('custom_modules', next)
    return updated ?? next[0]
  },

  setCustomModuleActive(id: string, isActive: boolean): CustomModule {
    const list = devAcademyMock.listCustomModules()
    const now = new Date().toISOString()
    let updated: CustomModule | undefined
    const next = list.map((item) => {
      if (item.id !== id) return item
      updated = { ...item, is_active: isActive, updated_at: now }
      return updated
    })
    writeStore('custom_modules', next)
    return updated ?? next[0]
  },

  deleteCustomModule(id: string): void {
    const list = devAcademyMock.listCustomModules()
    writeStore('custom_modules', list.filter((item) => item.id !== id))
  },

  getLeadSummary(): LeadSummaryMetrics {
    const leads = readStore<LeadDetail[]>('leads', DEFAULT_LEADS)
    const active = leads.filter((l) => !l.erased_at)
    const erased = leads.filter((l) => Boolean(l.erased_at)).length
    const newCount = active.filter((l) => l.status === 'new').length
    const contactedCount = active.filter((l) => l.status === 'contacted').length
    const closedCount = active.filter((l) => l.status === 'closed').length
    const unassignedCount = active.filter((l) => !l.assigned_to).length
    return {
      total: leads.length,
      new: newCount,
      contacted: contactedCount,
      closed: closedCount,
      erased,
      unassigned: unassignedCount,
      by_status: {
        new: newCount,
        contacted: contactedCount,
        closed: closedCount,
      },
    }
  },

  getLeadAssignees(): LeadAssignee[] {
    return DEFAULT_LEAD_ASSIGNEES
  },

  listLeadActivities(leadId: string): LeadActivityOut[] {
    const all = readStore<LeadActivityOut[]>('lead_activities', DEFAULT_LEAD_ACTIVITIES)
    return all
      .filter((item) => item.contact_id === leadId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  },

  // ---- Leads & Enquiries ----
  listLeads(status?: string): { total: number; items: LeadSummary[] } {
    let leads = readStore<LeadDetail[]>('leads', DEFAULT_LEADS)
    if (status && status !== 'all') {
      leads = leads.filter((l) => l.status === status)
    }
    return { total: leads.length, items: leads }
  },

  getLead(leadId: string): LeadDetail {
    const leads = readStore<LeadDetail[]>('leads', DEFAULT_LEADS)
    const found = leads.find((l) => l.id === leadId) ?? leads[0]
    return {
      ...found,
      version: typeof found.version === 'number' ? found.version : 1,
    }
  },

  createLead(payload: ContactIn): ContactAccepted {
    const leads = readStore<LeadDetail[]>('leads', DEFAULT_LEADS)
    const now = new Date().toISOString()
    const dateStamp = now.slice(0, 10).replace(/-/g, '')
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase()
    const leadId = `LEAD-${dateStamp}-${suffix}`
    const created: LeadDetail = {
      id: leadId,
      name: payload.name.trim(),
      email: payload.email.trim(),
      phone: payload.phone ?? null,
      company_name: payload.company_name ?? null,
      category: payload.category,
      status: 'new',
      subject: payload.subject ?? null,
      message: payload.message.trim(),
      org_type: payload.org_type ?? null,
      city: payload.city ?? null,
      expected_students: payload.expected_students ?? null,
      exam_families: payload.exam_families ?? null,
      consent: payload.consent,
      consent_version: payload.consent_version,
      utm_source: payload.utm_source ?? null,
      utm_medium: payload.utm_medium ?? null,
      utm_campaign: payload.utm_campaign ?? null,
      internal_notes: null,
      follow_up_at: null,
      version: 1,
      allowed_transitions: allowedTransitionsForLead('new'),
      outcome: 'none',
      created_account_id: null,
      assigned_to: null,
      closed_at: null,
      erased_at: null,
      created_at: now,
      updated_at: now,
    }
    writeStore('leads', [created, ...leads])
    return {
      message: 'Thank you! Your request has been recorded by the Heftin Academy team.',
      id: leadId,
      lead_id: leadId,
    }
  },

  updateLead(leadId: string, payload: ContactUpdate): LeadDetail {
    const leads = readStore<LeadDetail[]>('leads', DEFAULT_LEADS)
    const now = new Date().toISOString()
    let updated: LeadDetail | undefined
    const next = leads.map((l) => {
      if (l.id !== leadId) return l
      const currentVersion = typeof l.version === 'number' ? l.version : 1
      if (
        typeof payload.expected_version === 'number' &&
        payload.expected_version !== currentVersion
      ) {
        const conflictErr = new Error(
          `Lead version conflict: expected ${payload.expected_version}, current is ${currentVersion}. Reload and retry.`,
        ) as Error & { status?: number }
        conflictErr.status = 409
        throw conflictErr
      }
      const nextStatus = payload.status ?? l.status
      if (nextStatus !== l.status) {
        const allowed = allowedTransitionsForLead(l.status)
        if (!allowed.includes(nextStatus)) {
          throw new Error(`Invalid status transition from "${l.status}" to "${nextStatus}".`)
        }
      }
      if (nextStatus === 'closed' && payload.outcome && payload.outcome !== 'rejected' && payload.outcome !== 'none') {
        throw new Error('Closing a lead only accepts outcome "rejected" or "none".')
      }
      const matchedAssignee = payload.assigned_to
        ? DEFAULT_LEAD_ASSIGNEES.find((a) => a.id === payload.assigned_to)
        : undefined
      const nextAssignee =
        payload.assigned_to === undefined
          ? l.assigned_to ?? null
          : payload.assigned_to
            ? matchedAssignee ?? { id: payload.assigned_to, display_name: payload.assigned_to }
            : null
      updated = {
        ...l,
        status: nextStatus,
        allowed_transitions: allowedTransitionsForLead(nextStatus),
        internal_notes:
          payload.internal_notes !== undefined ? payload.internal_notes : l.internal_notes,
        outcome: payload.outcome ?? l.outcome,
        assigned_to: nextAssignee,
        follow_up_at:
          payload.follow_up_at !== undefined ? payload.follow_up_at : (l.follow_up_at ?? null),
        version: currentVersion + 1,
        closed_at: nextStatus === 'closed' ? now : nextStatus === 'contacted' ? null : l.closed_at,
        updated_at: now,
      }
      return updated
    })
    writeStore('leads', next)
    return updated ?? next[0]
  },

  createLeadActivity(leadId: string, payload: CreateLeadActivityIn): LeadActivityOut {
    const leads = readStore<LeadDetail[]>('leads', DEFAULT_LEADS)
    const now = new Date().toISOString()
    const target = leads.find((l) => l.id === leadId)
    if (!target) {
      throw new Error('Lead not found.')
    }
    const currentVersion = typeof target.version === 'number' ? target.version : 1
    if (
      typeof payload.expected_version === 'number' &&
      payload.expected_version !== currentVersion
    ) {
      const conflictErr = new Error(
        `Lead version conflict: expected ${payload.expected_version}, current is ${currentVersion}. Reload and retry.`,
      ) as Error & { status?: number }
      conflictErr.status = 409
      throw conflictErr
    }

    writeStore(
      'leads',
      leads.map((l) =>
        l.id === leadId
          ? {
              ...l,
              version: currentVersion + 1,
              follow_up_at: payload.follow_up_at ?? l.follow_up_at ?? null,
              updated_at: now,
            }
          : l,
      ),
    )

    const activity: LeadActivityOut = {
      id: `act-${Date.now()}`,
      contact_id: leadId,
      kind: payload.kind,
      actor_id: 'usr-super-1',
      actor_name: 'Platform Admin',
      data: {
        text: payload.text.trim(),
        ...(payload.follow_up_at ? { follow_up_at: payload.follow_up_at } : {}),
      },
      created_at: now,
    }
    const existingActivities = readStore<LeadActivityOut[]>(
      'lead_activities',
      DEFAULT_LEAD_ACTIVITIES,
    )
    writeStore('lead_activities', [activity, ...existingActivities])
    return activity
  },

  eraseLead(leadId: string): void {
    const leads = readStore<LeadDetail[]>('leads', DEFAULT_LEADS)
    const now = new Date().toISOString()
    writeStore(
      'leads',
      leads.map((l) =>
        l.id === leadId
          ? {
              ...l,
              name: null,
              email: null,
              phone: null,
              company_name: null,
              message: null,
              erased_at: now,
              updated_at: now,
            }
          : l,
      ),
    )
  },
  getNotice(): PrivacyNoticeOut {
    return {
      version: 'v1.2',
      owner: 'Heftin Academy Privacy Office',
      owner_email: 'privacy@heftin.edu',
    }
  },
}
