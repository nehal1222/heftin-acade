import type { ModuleOut } from '@/types/catalog'

export type BankQuestionType = 'prelims_mcq' | 'mains_descriptive'
export type BankDifficulty = 'easy' | 'medium' | 'hard'

export interface BankQuestion {
  id: string
  type: BankQuestionType
  subject: string
  topic: string
  difficulty: BankDifficulty
  prompt: string
  options: string[]
  correctIndex: number
  modelAnswer: string
  marks: number
  updatedAt: string
}

export interface ModuleRequestItem {
  id: string
  orgId: string
  orgName: string
  moduleCode: string
  moduleName: string
  requestedBy: string
  reason: string
  status: 'pending' | 'approved' | 'rejected'
  reviewNote: string
  createdAt: string
}

export interface ActivityEntry {
  id: string
  actor: string
  role: string
  action: string
  target: string
  category: 'access' | 'exams' | 'organization' | 'system'
  timestamp: string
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
  designation: string
  scope: 'Full Platform' | 'Academies & Ceilings' | 'Leads & Support' | 'Exam Operations'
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
  QUESTIONS: 'heftin_question_bank_v1',
  REQUESTS: 'heftin_module_requests_v1',
  ACTIVITY: 'heftin_activity_log_v1',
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
]

const DEFAULT_REQUESTS: ModuleRequestItem[] = [
  {
    id: 'mr-201',
    orgId: 'org-apex-civil',
    orgName: 'Apex Civil Services Institute',
    moduleCode: 'csat',
    moduleName: 'CSAT & Aptitude',
    requestedBy: 'admin@apex.edu',
    reason: 'Expanding Prelims 2026 batch to include Paper II CSAT timed drills.',
    status: 'pending',
    reviewNote: '',
    createdAt: 'Today, 10:15 AM',
  },
  {
    id: 'mr-202',
    orgId: 'org-delhi-public',
    orgName: 'Delhi Public Academy',
    moduleCode: 'custom_modules',
    moduleName: 'Custom Modules',
    requestedBy: 'principal@dpa.edu',
    reason: 'Need invigilator-only subset for weekend mock test supervision.',
    status: 'pending',
    reviewNote: '',
    createdAt: 'Yesterday',
  },
]

const DEFAULT_ACTIVITY: ActivityEntry[] = [
  {
    id: 'act-1',
    actor: 'Super Admin Demo',
    role: 'Super Admin',
    action: 'Updated module ceiling (v3)',
    target: 'Heftin Academy Test Organization',
    category: 'organization',
    timestamp: 'Today, 11:20 AM',
  },
  {
    id: 'act-2',
    actor: 'Admin Demo',
    role: 'Organization Admin',
    action: 'Assigned role Faculty Evaluator',
    target: 'Dr. Meera Kapoor',
    category: 'access',
    timestamp: 'Today, 09:45 AM',
  },
  {
    id: 'act-3',
    actor: 'Dr. Meera Kapoor',
    role: 'Faculty Evaluator',
    action: 'Published Prelims Mock 04',
    target: 'UPSC Prelims 2026 — Batch A',
    category: 'exams',
    timestamp: 'Yesterday, 05:10 PM',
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
    fullName: 'Super Admin Demo',
    email: 'superadmin@example.com',
    designation: 'Head of Platform Operations',
    scope: 'Full Platform',
    isActive: true,
    addedAt: 'Jan 2026',
  },
  {
    id: 'pa-2',
    fullName: 'Kavita Nair',
    email: 'kavita.ops@heftin.academy',
    designation: 'Academy Onboarding Lead',
    scope: 'Academies & Ceilings',
    isActive: true,
    addedAt: 'Feb 2026',
  },
  {
    id: 'pa-3',
    fullName: 'Siddharth Rao',
    email: 'siddharth.exams@heftin.academy',
    designation: 'Examination Operations Manager',
    scope: 'Exam Operations',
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
    orgId: 'org-apex-civil',
    orgName: 'Apex Civil Services Institute',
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
    orgId: 'org-delhi-public',
    orgName: 'Delhi Public Academy',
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

export const academyWorkspaceService = {
  listQuestions(): BankQuestion[] {
    return read<BankQuestion[]>(KEYS.QUESTIONS, DEFAULT_QUESTIONS)
  },
  saveQuestion(question: BankQuestion): BankQuestion[] {
    const list = academyWorkspaceService.listQuestions()
    const exists = list.some((q) => q.id === question.id)
    const next = exists ? list.map((q) => (q.id === question.id ? question : q)) : [question, ...list]
    write(KEYS.QUESTIONS, next)
    return next
  },
  deleteQuestion(id: string): BankQuestion[] {
    const next = academyWorkspaceService.listQuestions().filter((q) => q.id !== id)
    write(KEYS.QUESTIONS, next)
    return next
  },

  listModuleRequests(): ModuleRequestItem[] {
    return read<ModuleRequestItem[]>(KEYS.REQUESTS, DEFAULT_REQUESTS)
  },
  createModuleRequest(item: ModuleRequestItem): ModuleRequestItem[] {
    const next = [item, ...academyWorkspaceService.listModuleRequests()]
    write(KEYS.REQUESTS, next)
    return next
  },
  decideModuleRequest(
    id: string,
    status: 'approved' | 'rejected',
    reviewNote: string,
  ): ModuleRequestItem[] {
    const next = academyWorkspaceService.listModuleRequests().map((item) =>
      item.id === id ? { ...item, status, reviewNote } : item,
    )
    write(KEYS.REQUESTS, next)
    return next
  },

  listActivity(): ActivityEntry[] {
    return read<ActivityEntry[]>(KEYS.ACTIVITY, DEFAULT_ACTIVITY)
  },
  logActivity(entry: Omit<ActivityEntry, 'id' | 'timestamp'>): ActivityEntry[] {
    const created: ActivityEntry = {
      ...entry,
      id: `act-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
    }
    const next = [created, ...academyWorkspaceService.listActivity()].slice(0, 100)
    write(KEYS.ACTIVITY, next)
    return next
  },

  getSettings(): WorkspaceSettings {
    return read<WorkspaceSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS)
  },
  saveSettings(settings: WorkspaceSettings): WorkspaceSettings {
    write(KEYS.SETTINGS, settings)
    return settings
  },

  listPlatformAdmins(): PlatformAdminRecord[] {
    return read<PlatformAdminRecord[]>(KEYS.PLATFORM_ADMINS, DEFAULT_PLATFORM_ADMINS)
  },
  savePlatformAdmin(admin: PlatformAdminRecord): PlatformAdminRecord[] {
    const list = academyWorkspaceService.listPlatformAdmins()
    const exists = list.some((a) => a.id === admin.id)
    const next = exists ? list.map((a) => (a.id === admin.id ? admin : a)) : [admin, ...list]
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