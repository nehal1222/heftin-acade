import type { ModuleOut } from '@/types/catalog'

export type BankQuestionType = 'prelims_mcq' | 'mains_descriptive'
export type BankDifficulty = 'easy' | 'medium' | 'hard'
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'

export interface BankQuestion {
  id: string
  orgId: string
  orgName: string
  type: BankQuestionType
  subject: string
  topic: string
  difficulty: BankDifficulty
  prompt: string
  options: string[]
  correctIndex: number
  modelAnswer: string
  marks: number
  isPyq?: boolean
  pyqYear?: number | null
  pyqExam?: string | null
  pyqPaper?: string | null
  updatedAt: string
}

export interface ModuleRequestItem {
  id: string
  orgId: string
  orgName: string
  modules: string[]
  moduleCode: string
  moduleName: string
  requestedBy: string
  requestedById?: string
  reason: string
  status: 'open' | 'approved' | 'rejected' | 'withdrawn'
  reviewNote: string
  reviewedBy?: string | null
  reviewedAt?: string | null
  createdAt: string
  updatedAt?: string
}

export interface ModuleRequestExample {
  id: string
  title: string
  moduleCode: string
  moduleName: string
  reason: string
}

export const MODULE_REQUEST_EXAMPLES: readonly ModuleRequestExample[] = [
  {
    id: 'ex-biology',
    title: 'Add Biology for NEET 2027 Cohort',
    moduleCode: 'biology',
    moduleName: 'Biology',
    reason:
      'Launching a 240-student NEET Medical batch next month and need the Biology subject question bank and revision notes unlocked.',
  },
  {
    id: 'ex-attendance',
    title: 'Enable Attendance Tracking for Hybrid Batches',
    moduleCode: 'attendance',
    moduleName: 'Attendance',
    reason:
      'Faculty need daily batch attendance marking and automated student profile attendance summaries for parent/mentor reviews.',
  },
  {
    id: 'ex-custom-modules',
    title: 'Unlock Custom Modules for External Evaluators',
    moduleCode: 'custom_modules',
    moduleName: 'Custom Modules',
    reason:
      'We onboarded 8 part-time Mains evaluators who should grade answer scripts without access to exam publishing or user management.',
  },
  {
    id: 'ex-audit-logs',
    title: 'Enable Audit Logs for Compliance Review',
    moduleCode: 'audit_logs',
    moduleName: 'Audit Logs',
    reason:
      'Internal academic audit requires tracking role modifications, exam publishing events, and user directory updates.',
  },
]

export interface ActivityEntry {
  id: string
  actor: string
  actorId?: string
  actorEmail?: string
  orgId?: string
  role: string
  action: string
  target: string
  category: 'access' | 'exams' | 'organization' | 'system' | 'attendance'
  timestamp: string
}

export interface AttendanceRecord {
  id: string
  orgId: string
  batchId: string
  batchName: string
  studentId: string
  studentEmail: string
  studentName: string
  date: string
  sessionLabel: string
  status: AttendanceStatus
  markedBy: string
  note?: string
  updatedAt: string
}

export interface StudentAttendanceSummary {
  totalSessions: number
  present: number
  late: number
  absent: number
  attendanceRate: number
  records: AttendanceRecord[]
}

export interface WorkspaceSettings {
  academyName: string
  defaultPrelimsMinutes: number
  defaultPositiveMark: number
  defaultNegativeMark: number
  passwordExpiryHours: number
  enforceStrictTimer: boolean
  showExplanationsAfterSubmit: boolean
}

export interface PlatformAdminRecord {
  id: string
  fullName: string
  email: string
  employeeId?: string
  contact?: string
  organizationId?: string
  organizationName?: string
  designation: string
  scope: 'Platform SuperAdmin' | 'Platform Admin' | 'Platform Sales Admin'
  isActive: boolean
  addedAt: string
}

export interface AcademyQuotaRecord {
  orgId: string
  orgName: string
  maxStudents: number
  usedStudents: number
  maxFaculty: number
  usedFaculty: number
  monthlyExams: number
  usedExams: number
  storageGb: number
  usedStorageGb: number
  maxCustomModules: number
}

const KEYS = {
  QUESTIONS: 'heftin_question_bank_v2',
  LEGACY_QUESTIONS: 'heftin_question_bank_v1',
  REQUESTS: 'heftin_module_requests_v1',
  ACTIVITY: 'heftin_activity_log_v1',
  ATTENDANCE: 'heftin_attendance_records_v1',
  SETTINGS: 'heftin_workspace_settings_v1',
  PLATFORM_ADMINS: 'heftin_platform_admins_v1',
  QUOTAS: 'heftin_academy_quotas_v1',
  CUSTOM_CATALOG: 'heftin_editable_catalog_v1',
} as const

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors
  }
}

const DEFAULT_QUESTIONS: BankQuestion[] = [
  {
    id: 'qb-101',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    type: 'prelims_mcq',
    subject: 'Indian Polity',
    topic: 'Constitutional Bodies',
    difficulty: 'medium',
    prompt: 'Under Article 280 of the Constitution of India, the Finance Commission is constituted by:',
    options: ['Prime Minister', 'President of India', 'Parliament', 'NITI Aayog'],
    correctIndex: 1,
    modelAnswer: 'Under Article 280(1), the President constitutes the Finance Commission every fifth year or earlier.',
    marks: 2,
    updatedAt: 'Today',
  },
  {
    id: 'qb-102',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    type: 'prelims_mcq',
    subject: 'Indian Economy',
    topic: 'Monetary Policy',
    difficulty: 'easy',
    prompt: 'Which rate is used by the RBI to absorb overnight excess liquidity without collateral?',
    options: ['Bank Rate', 'Standing Deposit Facility (SDF)', 'Marginal Standing Facility', 'Cash Reserve Ratio'],
    correctIndex: 1,
    modelAnswer: 'The Standing Deposit Facility (SDF) absorbs liquidity without requiring government securities as collateral.',
    marks: 2,
    updatedAt: 'Today',
  },
  {
    id: 'qb-103',
    orgId: 'org-vajra-ias',
    orgName: 'Vajra IAS Academy',
    type: 'mains_descriptive',
    subject: 'Governance & Ethics',
    topic: 'Civil Service Values',
    difficulty: 'hard',
    prompt: 'Discuss how institutional transparency and constitutional morality resolve conflicts between administrative hierarchy and public interest. (250 words)',
    options: [],
    correctIndex: 0,
    modelAnswer: 'Address statutory dissent recording, RTI proactive disclosure, and code-of-conduct safeguards with examples.',
    marks: 15,
    updatedAt: 'Yesterday',
  },
  {
    id: 'qb-104',
    orgId: 'org-sankalp-sci',
    orgName: 'Sankalp JEE & NEET Institute',
    type: 'prelims_mcq',
    subject: 'Physics',
    topic: 'Electromagnetism',
    difficulty: 'medium',
    prompt: 'In an LCR series circuit at resonance, the phase difference between applied voltage and current is:',
    options: ['90 degrees', '45 degrees', '0 degrees', '180 degrees'],
    correctIndex: 2,
    modelAnswer: 'At resonance XL = XC, so impedance is purely resistive and voltage and current are in phase (0 degrees).',
    marks: 4,
    updatedAt: '2 days ago',
  },
  {
    id: 'qb-105',
    orgId: 'org-nalanda-prep',
    orgName: 'Nalanda Civil Services Center',
    type: 'mains_descriptive',
    subject: 'Modern Indian History',
    topic: 'Constitutional Reforms',
    difficulty: 'medium',
    prompt: 'Examine the structural limitations of the Government of India Act, 1935 in fostering provincial autonomy. (150 words)',
    options: [],
    correctIndex: 0,
    modelAnswer: 'Highlight governor discretionary powers, reserved subjects, communal electorates, and non-implementation of the All-India Federation.',
    marks: 10,
    updatedAt: '3 days ago',
  },
]

const DEFAULT_REQUESTS: ModuleRequestItem[] = [
  {
    id: 'mr-201',
    orgId: 'org-vajra-ias',
    orgName: 'Vajra IAS Academy',
    modules: ['biology'],
    moduleCode: 'biology',
    moduleName: 'Biology',
    requestedBy: 'admin@vajraias.edu',
    reason: 'Expanding Science & Tech Prelims 2026 batch to include Biology & Ecology timed drills.',
    status: 'open',
    reviewNote: '',
    createdAt: 'Today, 10:15 AM',
  },
  {
    id: 'mr-202',
    orgId: 'org-sankalp-sci',
    orgName: 'Sankalp JEE & NEET Institute',
    modules: ['custom_modules'],
    moduleCode: 'custom_modules',
    moduleName: 'Custom Modules',
    requestedBy: 'principal@sankalp.edu',
    reason: 'Need invigilator-only subset for weekend mock test supervision.',
    status: 'open',
    reviewNote: '',
    createdAt: 'Yesterday',
  },
  {
    id: 'mr-203',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    modules: ['attendance'],
    moduleCode: 'attendance',
    moduleName: 'Attendance',
    requestedBy: 'admin@heftin.edu',
    reason: 'Enabled cohort attendance registers and student profile attendance sync.',
    status: 'approved',
    reviewNote: 'Approved and unlocked in org ceiling v3.',
    createdAt: '3 days ago',
  },
]

const DEFAULT_ACTIVITY: ActivityEntry[] = [
  {
    id: 'act-1',
    actor: 'Heftin Super Admin',
    actorId: 'dev-super-admin',
    actorEmail: 'superadmin@heftin.edu',
    orgId: 'heftin-academy-test-org',
    role: 'Super Admin',
    action: 'Updated enabled modules (v3)',
    target: 'Heftin Academy Test Organization',
    category: 'organization',
    timestamp: 'Today, 11:20 AM',
  },
  {
    id: 'act-2',
    actor: 'Ananya Deshmukh',
    actorId: 'dev-org-admin',
    actorEmail: 'admin@heftin.edu',
    orgId: 'heftin-academy-test-org',
    role: 'Organization Admin',
    action: 'Assigned role Faculty Evaluator',
    target: 'Dr. Raghavendra Kulkarni',
    category: 'access',
    timestamp: 'Today, 09:45 AM',
  },
  {
    id: 'act-3',
    actor: 'Dr. Raghavendra Kulkarni',
    actorId: 'dev-faculty',
    actorEmail: 'faculty@heftin.edu',
    orgId: 'heftin-academy-test-org',
    role: 'Faculty Evaluator',
    action: 'Published Prelims Mock 04',
    target: 'Prelims & Mains 2026 — Batch A',
    category: 'exams',
    timestamp: 'Yesterday, 05:10 PM',
  },
  {
    id: 'act-4',
    actor: 'Dr. Raghavendra Kulkarni',
    actorId: 'dev-faculty',
    actorEmail: 'faculty@heftin.edu',
    orgId: 'heftin-academy-test-org',
    role: 'Faculty Evaluator',
    action: 'Recorded batch attendance',
    target: 'Prelims & Mains 2026 — Batch A (Polity Seminar)',
    category: 'attendance',
    timestamp: 'Yesterday, 11:05 AM',
  },
  {
    id: 'act-5',
    actor: 'Arjun Kumar',
    actorId: 'dev-student',
    actorEmail: 'student@heftin.edu',
    orgId: 'heftin-academy-test-org',
    role: 'Student',
    action: 'Submitted Prelims Mock 04 attempt',
    target: 'GS Paper I — Constitutional Bodies',
    category: 'exams',
    timestamp: '2 days ago, 04:30 PM',
  },
  {
    id: 'act-6',
    actor: 'Meera Nair',
    actorId: 'dev-individual',
    actorEmail: 'individual@heftin.edu',
    role: 'Individual Learner',
    action: 'Updated target exam preparation profile',
    target: 'UPSC CSE 2027',
    category: 'system',
    timestamp: '2 days ago, 01:15 PM',
  },
]

const DEFAULT_ATTENDANCE: AttendanceRecord[] = [
  {
    id: 'att-101',
    orgId: 'heftin-academy-test-org',
    batchId: 'batch-2026-a',
    batchName: 'Prelims & Mains 2026 — Batch A',
    studentId: 'usr-105',
    studentEmail: 'student@heftin.edu',
    studentName: 'Arjun Kumar',
    date: '2026-04-08',
    sessionLabel: 'Indian Polity — Constitutional Bodies',
    status: 'present',
    markedBy: 'Dr. Raghavendra Kulkarni',
    note: 'Participated in case-law drill',
    updatedAt: '2026-04-08T10:05:00Z',
  },
  {
    id: 'att-102',
    orgId: 'heftin-academy-test-org',
    batchId: 'batch-2026-a',
    batchName: 'Prelims & Mains 2026 — Batch A',
    studentId: 'usr-105',
    studentEmail: 'student@heftin.edu',
    studentName: 'Arjun Kumar',
    date: '2026-04-06',
    sessionLabel: 'Indian Economy — Monetary Policy & RBI Tools',
    status: 'present',
    markedBy: 'Dr. Raghavendra Kulkarni',
    updatedAt: '2026-04-06T10:02:00Z',
  },
  {
    id: 'att-103',
    orgId: 'heftin-academy-test-org',
    batchId: 'batch-2026-a',
    batchName: 'Prelims & Mains 2026 — Batch A',
    studentId: 'usr-105',
    studentEmail: 'student@heftin.edu',
    studentName: 'Arjun Kumar',
    date: '2026-04-04',
    sessionLabel: 'Mains Answer Writing Workshop — GS II',
    status: 'late',
    markedBy: 'Prof. Meera Iyer',
    note: 'Joined 10 minutes after start',
    updatedAt: '2026-04-04T09:15:00Z',
  },
  {
    id: 'att-104',
    orgId: 'heftin-academy-test-org',
    batchId: 'batch-2026-a',
    batchName: 'Prelims & Mains 2026 — Batch A',
    studentId: 'usr-105',
    studentEmail: 'student@heftin.edu',
    studentName: 'Arjun Kumar',
    date: '2026-04-02',
    sessionLabel: 'Prelims Test 03 Debrief',
    status: 'absent',
    markedBy: 'Dr. Raghavendra Kulkarni',
    note: 'Medical leave',
    updatedAt: '2026-04-02T11:00:00Z',
  },
  {
    id: 'att-105',
    orgId: 'heftin-academy-test-org',
    batchId: 'batch-2026-a',
    batchName: 'Prelims & Mains 2026 — Batch A',
    studentId: 'usr-105',
    studentEmail: 'student@heftin.edu',
    studentName: 'Arjun Kumar',
    date: '2026-03-31',
    sessionLabel: 'Ethics Case Studies — Public Integrity',
    status: 'present',
    markedBy: 'Prof. Meera Iyer',
    updatedAt: '2026-03-31T10:00:00Z',
  },
  {
    id: 'att-106',
    orgId: 'heftin-academy-test-org',
    batchId: 'batch-2026-a',
    batchName: 'Prelims & Mains 2026 — Batch A',
    studentId: 'usr-106',
    studentEmail: 'priya.sharma@heftin.edu',
    studentName: 'Priya Sharma',
    date: '2026-04-08',
    sessionLabel: 'Indian Polity — Constitutional Bodies',
    status: 'present',
    markedBy: 'Dr. Raghavendra Kulkarni',
    updatedAt: '2026-04-08T10:05:00Z',
  },
  {
    id: 'att-107',
    orgId: 'heftin-academy-test-org',
    batchId: 'batch-2026-a',
    batchName: 'Prelims & Mains 2026 — Batch A',
    studentId: 'usr-106',
    studentEmail: 'priya.sharma@heftin.edu',
    studentName: 'Priya Sharma',
    date: '2026-04-06',
    sessionLabel: 'Indian Economy — Monetary Policy & RBI Tools',
    status: 'present',
    markedBy: 'Dr. Raghavendra Kulkarni',
    updatedAt: '2026-04-06T10:02:00Z',
  },
]

const DEFAULT_SETTINGS: WorkspaceSettings = {
  academyName: 'Heftin Academy',
  defaultPrelimsMinutes: 120,
  defaultPositiveMark: 2,
  defaultNegativeMark: 0.66,
  passwordExpiryHours: 48,
  enforceStrictTimer: true,
  showExplanationsAfterSubmit: true,
}

const DEFAULT_PLATFORM_ADMINS: PlatformAdminRecord[] = [
  {
    id: 'pa-1',
    fullName: 'Heftin Super Admin',
    email: 'superadmin@heftin.edu',
    employeeId: 'EMP-HQ-01',
    contact: '+91 98100 10001',
    organizationId: 'platform',
    organizationName: 'All Academies (Platform)',
    designation: 'Platform Operations',
    scope: 'Platform SuperAdmin',
    isActive: true,
    addedAt: 'Jan 2026',
  },
  {
    id: 'pa-2',
    fullName: 'Kavita Nair',
    email: 'kavita.ops@heftin.academy',
    employeeId: 'EMP-OPS-02',
    contact: '+91 98201 44120',
    organizationId: 'org-vajra-ias',
    organizationName: 'Vajra IAS Academy',
    designation: 'Institute Onboarding Lead',
    scope: 'Platform Admin',
    isActive: true,
    addedAt: 'Feb 2026',
  },
  {
    id: 'pa-3',
    fullName: 'Siddharth Rao',
    email: 'siddharth.sales@heftin.academy',
    employeeId: 'EMP-SLS-03',
    contact: '+91 98450 77890',
    organizationId: 'heftin-academy-test-org',
    organizationName: 'Heftin Academy Test Organization',
    designation: 'Sales & Request-Access Leads',
    scope: 'Platform Sales Admin',
    isActive: true,
    addedAt: 'Mar 2026',
  },
]

const DEFAULT_QUOTAS: AcademyQuotaRecord[] = [
  {
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    maxStudents: 1500,
    usedStudents: 482,
    maxFaculty: 40,
    usedFaculty: 14,
    monthlyExams: 120,
    usedExams: 38,
    storageGb: 100,
    usedStorageGb: 24,
    maxCustomModules: 15,
  },
  {
    orgId: 'org-vajra-ias',
    orgName: 'Vajra IAS Academy',
    maxStudents: 1000,
    usedStudents: 710,
    maxFaculty: 25,
    usedFaculty: 18,
    monthlyExams: 80,
    usedExams: 61,
    storageGb: 50,
    usedStorageGb: 31,
    maxCustomModules: 10,
  },
  {
    orgId: 'org-sankalp-sci',
    orgName: 'Sankalp JEE & NEET Institute',
    maxStudents: 500,
    usedStudents: 195,
    maxFaculty: 15,
    usedFaculty: 6,
    monthlyExams: 40,
    usedExams: 12,
    storageGb: 25,
    usedStorageGb: 8,
    maxCustomModules: 5,
  },
]

function normalizeQuestion(q: Partial<BankQuestion>): BankQuestion {
  return {
    id: q.id ?? `qb-${Date.now()}`,
    orgId: q.orgId || 'heftin-academy-test-org',
    orgName: q.orgName || 'Heftin Academy Test Organization',
    type: q.type ?? 'prelims_mcq',
    subject: q.subject ?? 'General Studies',
    topic: q.topic ?? 'General',
    difficulty: q.difficulty ?? 'medium',
    prompt: q.prompt ?? '',
    options: Array.isArray(q.options) ? q.options : [],
    correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
    modelAnswer: q.modelAnswer ?? '',
    marks: typeof q.marks === 'number' ? q.marks : 2,
    isPyq: Boolean(q.isPyq),
    pyqYear: typeof q.pyqYear === 'number' ? q.pyqYear : null,
    pyqExam: typeof q.pyqExam === 'string' && q.pyqExam.trim() ? q.pyqExam.trim() : null,
    pyqPaper: typeof q.pyqPaper === 'string' && q.pyqPaper.trim() ? q.pyqPaper.trim() : null,
    updatedAt: q.updatedAt ?? 'Today',
  }
}

export const academyWorkspaceService = {
  listQuestions(orgId?: string): BankQuestion[] {
    const storedV2 = read<BankQuestion[] | null>(KEYS.QUESTIONS, null)
    const rawList =
      storedV2 ??
      read<Partial<BankQuestion>[]>(KEYS.LEGACY_QUESTIONS, DEFAULT_QUESTIONS).map(normalizeQuestion)
    const normalized = rawList.map(normalizeQuestion)
    if (!orgId || orgId === 'all') return normalized
    return normalized.filter((q) => q.orgId === orgId)
  },
  getQuestion(id: string): BankQuestion | null {
    return academyWorkspaceService.listQuestions().find((q) => q.id === id) ?? null
  },
  saveQuestion(question: BankQuestion): BankQuestion[] {
    const list = academyWorkspaceService.listQuestions()
    const normalized = normalizeQuestion(question)
    const exists = list.some((q) => q.id === normalized.id)
    const next = exists
      ? list.map((q) => (q.id === normalized.id ? normalized : q))
      : [normalized, ...list]
    write(KEYS.QUESTIONS, next)
    return next
  },
  setAnswerKey(
    id: string,
    payload: { correctIndex?: number; modelAnswer?: string },
  ): BankQuestion | null {
    const existing = academyWorkspaceService.getQuestion(id)
    if (!existing) return null
    const updated = normalizeQuestion({
      ...existing,
      correctIndex:
        payload.correctIndex !== undefined ? payload.correctIndex : existing.correctIndex,
      modelAnswer:
        payload.modelAnswer !== undefined ? payload.modelAnswer : existing.modelAnswer,
      updatedAt: 'Answer key updated today',
    })
    academyWorkspaceService.saveQuestion(updated)
    return updated
  },
  markPyq(
    id: string,
    payload: {
      isPyq: boolean
      pyqYear?: number | null
      pyqExam?: string | null
      pyqPaper?: string | null
    },
  ): BankQuestion | null {
    const existing = academyWorkspaceService.getQuestion(id)
    if (!existing) return null
    const updated = normalizeQuestion({
      ...existing,
      isPyq: payload.isPyq,
      pyqYear: payload.isPyq ? (payload.pyqYear ?? existing.pyqYear ?? null) : null,
      pyqExam: payload.isPyq ? (payload.pyqExam ?? existing.pyqExam ?? null) : null,
      pyqPaper: payload.isPyq ? (payload.pyqPaper ?? existing.pyqPaper ?? null) : null,
      updatedAt: payload.isPyq ? 'Marked PYQ today' : 'Updated today',
    })
    academyWorkspaceService.saveQuestion(updated)
    return updated
  },
  deleteQuestion(id: string): BankQuestion[] {
    const next = academyWorkspaceService.listQuestions().filter((q) => q.id !== id)
    write(KEYS.QUESTIONS, next)
    return next
  },

  listModuleRequests(): ModuleRequestItem[] {
    const raw = read<Array<Omit<ModuleRequestItem, 'status'> & { status?: string; modules?: string[] }>>(
      KEYS.REQUESTS,
      DEFAULT_REQUESTS,
    )
    return raw.map((item) => {
      const normalizedStatus =
        item.status === 'pending'
          ? 'open'
          : item.status === 'approved' ||
              item.status === 'rejected' ||
              item.status === 'withdrawn' ||
              item.status === 'open'
            ? item.status
            : 'open'
      const modules =
        Array.isArray(item.modules) && item.modules.length > 0
          ? item.modules
          : item.moduleCode
            ? [item.moduleCode]
            : []
      return {
        ...item,
        modules,
        moduleCode: item.moduleCode || modules[0] || '',
        status: normalizedStatus,
      }
    })
  },
  createModuleRequest(item: ModuleRequestItem): ModuleRequestItem[] {
    const next = [item, ...academyWorkspaceService.listModuleRequests()]
    write(KEYS.REQUESTS, next)
    return next
  },
  decideModuleRequest(
    id: string,
    status: 'approved' | 'rejected' | 'withdrawn',
    reviewNote: string,
    reviewedBy?: string | null,
  ): ModuleRequestItem[] {
    const now = new Date().toISOString()
    const next = academyWorkspaceService.listModuleRequests().map((item) =>
      item.id === id
        ? {
            ...item,
            status,
            reviewNote,
            reviewedBy: reviewedBy ?? item.reviewedBy ?? null,
            reviewedAt: now,
            updatedAt: now,
          }
        : item,
    )
    write(KEYS.REQUESTS, next)
    return next
  },
  deleteModuleRequest(id: string): ModuleRequestItem[] {
    const next = academyWorkspaceService.listModuleRequests().filter((item) => item.id !== id)
    write(KEYS.REQUESTS, next)
    return next
  },

  listActivity(): ActivityEntry[] {
    return read<ActivityEntry[]>(KEYS.ACTIVITY, DEFAULT_ACTIVITY)
  },
  listActivityForUser(params: {
    userId?: string | null
    email?: string | null
    fullName?: string | null
  }): ActivityEntry[] {
    const all = academyWorkspaceService.listActivity()
    const emailNorm = params.email?.trim().toLowerCase()
    const nameNorm = params.fullName?.trim().toLowerCase()
    return all.filter((entry) => {
      if (params.userId && entry.actorId && entry.actorId === params.userId) return true
      if (emailNorm && entry.actorEmail && entry.actorEmail.toLowerCase() === emailNorm) return true
      if (nameNorm && entry.actor.toLowerCase() === nameNorm) return true
      if (nameNorm && entry.target.toLowerCase().includes(nameNorm)) return true
      if (emailNorm && entry.target.toLowerCase().includes(emailNorm)) return true
      return false
    })
  },
  logActivity(entry: Omit<ActivityEntry, 'id' | 'timestamp'>): ActivityEntry[] {
    const created: ActivityEntry = {
      ...entry,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleString(),
    }
    const next = [created, ...academyWorkspaceService.listActivity()].slice(0, 200)
    write(KEYS.ACTIVITY, next)
    return next
  },

  // ---- Attendance ----
  listAttendance(filters?: {
    batchId?: string
    studentId?: string
    studentEmail?: string
    date?: string
  }): AttendanceRecord[] {
    let records = read<AttendanceRecord[]>(KEYS.ATTENDANCE, DEFAULT_ATTENDANCE)
    if (filters?.batchId) {
      records = records.filter((r) => r.batchId === filters.batchId)
    }
    if (filters?.studentId || filters?.studentEmail) {
      const emailNorm = filters.studentEmail?.trim().toLowerCase()
      records = records.filter(
        (r) =>
          (filters.studentId && r.studentId === filters.studentId) ||
          (emailNorm && r.studentEmail.toLowerCase() === emailNorm),
      )
    }
    if (filters?.date) {
      records = records.filter((r) => r.date === filters.date)
    }
    return [...records].sort((a, b) => b.date.localeCompare(a.date))
  },

  saveBatchAttendance(params: {
    orgId: string
    batchId: string
    batchName: string
    date: string
    sessionLabel: string
    markedBy: string
    entries: Array<{
      studentId: string
      studentEmail: string
      studentName: string
      status: AttendanceStatus
      note?: string
    }>
  }): AttendanceRecord[] {
    const existing = read<AttendanceRecord[]>(KEYS.ATTENDANCE, DEFAULT_ATTENDANCE)
    const now = new Date().toISOString()
    const studentKeys = new Set(params.entries.map((e) => e.studentEmail.toLowerCase()))

    // Replace existing rows for the same batch + date + student
    const retained = existing.filter(
      (r) =>
        !(
          r.batchId === params.batchId &&
          r.date === params.date &&
          studentKeys.has(r.studentEmail.toLowerCase())
        ),
    )

    const added: AttendanceRecord[] = params.entries.map((entry, idx) => ({
      id: `att-${Date.now()}-${idx}`,
      orgId: params.orgId,
      batchId: params.batchId,
      batchName: params.batchName,
      studentId: entry.studentId,
      studentEmail: entry.studentEmail,
      studentName: entry.studentName,
      date: params.date,
      sessionLabel: params.sessionLabel.trim() || 'Regular Cohort Session',
      status: entry.status,
      markedBy: params.markedBy,
      note: entry.note?.trim() || undefined,
      updatedAt: now,
    }))

    const next = [...added, ...retained]
    write(KEYS.ATTENDANCE, next)
    return next
  },

  correctAttendanceRecord(id: string, status: AttendanceStatus): AttendanceRecord | null {
    const existing = read<AttendanceRecord[]>(KEYS.ATTENDANCE, DEFAULT_ATTENDANCE)
    let updatedRecord: AttendanceRecord | null = null
    const now = new Date().toISOString()
    const next = existing.map((r) => {
      if (r.id !== id) return r
      updatedRecord = { ...r, status, updatedAt: now }
      return updatedRecord
    })
    if (updatedRecord) write(KEYS.ATTENDANCE, next)
    return updatedRecord
  },

  deleteAttendanceRecord(id: string): AttendanceRecord[] {
    const next = read<AttendanceRecord[]>(KEYS.ATTENDANCE, DEFAULT_ATTENDANCE).filter(
      (r) => r.id !== id,
    )
    write(KEYS.ATTENDANCE, next)
    return next
  },

  getStudentAttendanceSummary(params: {
    studentId?: string | null
    studentEmail?: string | null
  }): StudentAttendanceSummary {
    const records = academyWorkspaceService.listAttendance({
      studentId: params.studentId ?? undefined,
      studentEmail: params.studentEmail ?? undefined,
    })
    const present = records.filter((r) => r.status === 'present').length
    const late = records.filter((r) => r.status === 'late').length
    const absent = records.filter((r) => r.status === 'absent').length
    const totalSessions = records.length
    const attendanceRate =
      totalSessions > 0 ? Math.round(((present + late * 0.5) / totalSessions) * 100) : 0

    return {
      totalSessions,
      present,
      late,
      absent,
      attendanceRate,
      records,
    }
  },

  getSettings(): WorkspaceSettings {
    return read<WorkspaceSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS)
  },
  saveSettings(settings: WorkspaceSettings): WorkspaceSettings {
    write(KEYS.SETTINGS, settings)
    return settings
  },

  listPlatformAdmins(): PlatformAdminRecord[] {
    const stored = read<PlatformAdminRecord[]>(KEYS.PLATFORM_ADMINS, DEFAULT_PLATFORM_ADMINS)
    const defaultsById = new Map(DEFAULT_PLATFORM_ADMINS.map((d) => [d.id, d]))
    const normalizeScope = (
      rawScope: string | undefined,
      fallbackScope: PlatformAdminRecord['scope'],
    ): PlatformAdminRecord['scope'] => {
      if (rawScope === 'Platform SuperAdmin' || rawScope === 'Full Platform') {
        return 'Platform SuperAdmin'
      }
      if (rawScope === 'Platform Sales Admin' || rawScope === 'Leads & Support') {
        return 'Platform Sales Admin'
      }
      if (
        rawScope === 'Platform Admin' ||
        rawScope === 'Academies & Ceilings' ||
        rawScope === 'Exam Operations'
      ) {
        return 'Platform Admin'
      }
      return fallbackScope
    }
    return stored.map((item) => {
      const fallback = defaultsById.get(item.id)
      return {
        ...item,
        employeeId: item.employeeId ?? fallback?.employeeId ?? '',
        contact: item.contact ?? fallback?.contact ?? '',
        organizationId: item.organizationId ?? fallback?.organizationId ?? 'platform',
        organizationName:
          item.organizationName ?? fallback?.organizationName ?? 'All Academies (Platform)',
      }
    })
  },
  savePlatformAdmin(admin: PlatformAdminRecord): PlatformAdminRecord[] {
    const list = academyWorkspaceService.listPlatformAdmins()
    const normalized: PlatformAdminRecord = {
      ...admin,
      employeeId: admin.employeeId?.trim() || '',
      contact: admin.contact?.trim() || '',
      organizationId: admin.organizationId || 'platform',
      organizationName: admin.organizationName || 'All Academies (Platform)',
    }
    const exists = list.some((a) => a.id === normalized.id)
    const next = exists
      ? list.map((a) => (a.id === normalized.id ? normalized : a))
      : [normalized, ...list]
    write(KEYS.PLATFORM_ADMINS, next)
    return next
  },
  togglePlatformAdmin(id: string): PlatformAdminRecord[] {
    const next = academyWorkspaceService
      .listPlatformAdmins()
      .map((a) => (a.id === id ? { ...a, isActive: !a.isActive } : a))
    write(KEYS.PLATFORM_ADMINS, next)
    return next
  },
  deletePlatformAdmin(id: string): PlatformAdminRecord[] {
    const next = academyWorkspaceService.listPlatformAdmins().filter((a) => a.id !== id)
    write(KEYS.PLATFORM_ADMINS, next)
    return next
  },

  listQuotas(): AcademyQuotaRecord[] {
    return read<AcademyQuotaRecord[]>(KEYS.QUOTAS, DEFAULT_QUOTAS)
  },
  saveQuota(quota: AcademyQuotaRecord): AcademyQuotaRecord[] {
    const list = academyWorkspaceService.listQuotas()
    const exists = list.some((q) => q.orgId === quota.orgId)
    const next = exists ? list.map((q) => (q.orgId === quota.orgId ? quota : q)) : [quota, ...list]
    write(KEYS.QUOTAS, next)
    return next
  },

  getCustomCatalog(fallback: ModuleOut[]): ModuleOut[] {
    return read<ModuleOut[]>(KEYS.CUSTOM_CATALOG, fallback)
  },
  saveCustomCatalog(modules: ModuleOut[]): ModuleOut[] {
    write(KEYS.CUSTOM_CATALOG, modules)
    return modules
  },
}
