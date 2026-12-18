import { organizationService } from '@/services/organization.service'
import { catalogService } from '@/services/catalog.service'
import { contactService } from '@/services/contact.service'
import { userService } from '@/services/user.service'
import { roleService } from '@/services/role.service'
import { departmentService } from '@/services/department.service'
import { batchService } from '@/services/batch.service'
import { customModuleService } from '@/services/custom-module.service'
import { getApiStatus } from '@/lib/api-state'
import { RIGHTS } from '@/lib/rights'
import type { RightCode } from '@/types/auth'
import type {
  DashboardLeadItem,
  FacultyOverviewData,
  MainsSubmission,
  OrgAdminOverviewData,
  PrelimsAttemptRecord,
  PrelimsExam,
  StudentStudyGoal,
  StudyMaterialItem,
  SuperAdminOverviewData,
} from '@/types/dashboard'

const KEYS = {
  MAINS: 'heftin_mains_submissions_v2',
  PRELIMS_EXAMS: 'heftin_prelims_exams_v2',
  PRELIMS_SCORES: 'heftin_prelims_scores_v2',
  PRELIMS_HISTORY: 'heftin_prelims_history_v2',
  MATERIALS: 'heftin_study_materials_v2',
  STUDENT_NOTES: 'heftin_student_notes_v2',
  COMPLETED_MATERIALS: 'heftin_completed_materials_v2',
  STUDENT_GOAL: 'heftin_student_goal_v2',
} as const

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeStore(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota restrictions
  }
}

function toLeadItem(raw: unknown): DashboardLeadItem | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = typeof r.id === 'string' ? r.id : ''
  if (!id) return null

  const erasedAt =
    typeof r.erased_at === 'string' && r.erased_at.trim() ? r.erased_at : null
  const rawName =
    typeof r.name === 'string'
      ? r.name.trim()
      : typeof r.full_name === 'string'
        ? r.full_name.trim()
        : ''
  const rawEmail = typeof r.email === 'string' ? r.email.trim() : ''
  const isErased =
    Boolean(erasedAt) ||
    rawName.toLowerCase() === '[erased]' ||
    (!rawName && !rawEmail)

  return {
    id,
    name: rawName || (isErased ? '[Erased]' : 'Unnamed'),
    email: rawEmail,
    organization:
      typeof r.company_name === 'string' && r.company_name.trim()
        ? r.company_name
        : typeof r.organization === 'string' && r.organization.trim()
          ? r.organization
          : '\u2014',
    category: typeof r.category === 'string' ? r.category : 'general',
    status: typeof r.status === 'string' ? r.status : 'new',
    createdAt: typeof r.created_at === 'string' ? r.created_at : null,
    erasedAt,
    isErased,
  }
}

const DEFAULT_PRELIMS_EXAMS: PrelimsExam[] = [
  {
    id: 'prelims-gs-04',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    title: 'UPSC GS Paper I \u2014 Full Length Mock 04',
    subject: 'General Studies I',
    durationMinutes: 15,
    marksPerQuestion: 2,
    negativeMark: 0.66,
    scheduledFor: 'Open now',
    status: 'available',
    questions: [
      {
        id: 'q1',
        subject: 'Indian Polity',
        prompt:
          'Under Article 76 of the Constitution of India, the Attorney General for India is appointed by the President and must be qualified to be appointed as a Judge of which court?',
        options: [
          'High Court of Delhi',
          'Supreme Court of India',
          'Any State High Court',
          'Central Administrative Tribunal',
        ],
        correctIndex: 1,
        explanation:
          'Article 76(1) mandates that the President appoints a person qualified to be appointed a Judge of the Supreme Court as Attorney General for India.',
      },
      {
        id: 'q2',
        subject: 'Indian Economy',
        prompt: 'Which measure best defines "Core Inflation" in macroeconomic reporting?',
        options: [
          'Wholesale food and primary fuel inflation only',
          'Headline inflation excluding volatile food and energy components',
          'Quarterly industrial production price index',
          'Import tariff adjusted consumer price index',
        ],
        correctIndex: 1,
        explanation:
          'Core inflation removes transitory food and fuel volatility to isolate persistent price pressures.',
      },
      {
        id: 'q3',
        subject: 'Environment & Ecology',
        prompt: 'Floating organic biomass locally termed "Phumdis" is characteristic of which National Park?',
        options: [
          'Keibul Lamjao National Park',
          'Kaziranga National Park',
          'Silent Valley National Park',
          'Namdapha National Park',
        ],
        correctIndex: 0,
        explanation:
          'Keibul Lamjao National Park on Loktak Lake (Manipur) is the world\u2019s only floating national park.',
      },
      {
        id: 'q4',
        subject: 'Modern History',
        prompt: 'Who formally abolished the Dual System of Government in Bengal in 1772?',
        options: ['Lord Cornwallis', 'Warren Hastings', 'Lord Wellesley', 'Robert Clive'],
        correctIndex: 1,
        explanation:
          'Warren Hastings abolished the Dual System introduced by Robert Clive and placed Bengal under direct Company administration.',
      },
    ],
  },
  {
    id: 'prelims-polity-02',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    title: 'Constitutional Framework \u2014 Sectional Drill 02',
    subject: 'Indian Polity',
    durationMinutes: 10,
    marksPerQuestion: 2,
    negativeMark: 0.66,
    scheduledFor: 'Open now',
    status: 'available',
    questions: [
      {
        id: 'p1',
        subject: 'Indian Polity',
        prompt: 'The Finance Commission of India is constituted every fifth year under which Article?',
        options: ['Article 263', 'Article 275', 'Article 280', 'Article 315'],
        correctIndex: 2,
        explanation: 'Article 280 provides for the constitution of a Finance Commission by the President.',
      },
      {
        id: 'p2',
        subject: 'Indian Polity',
        prompt: 'Directive Principles of State Policy (Part IV) are:',
        options: [
          'Justiciable in Supreme Court only',
          'Non-justiciable but fundamental in governance',
          'Enforceable via writs under Article 32',
          'Binding on Union Parliament only',
        ],
        correctIndex: 1,
        explanation: 'Article 37 states DPSPs are not enforceable by any court, yet fundamental in governance.',
      },
    ],
  },
  {
    id: 'prelims-csat-03',
    orgId: 'org-vajra-ias',
    orgName: 'Vajra IAS Academy',
    title: 'CSAT Paper II \u2014 Reading & Quant Timed Set',
    subject: 'CSAT',
    durationMinutes: 60,
    marksPerQuestion: 2.5,
    negativeMark: 0.83,
    scheduledFor: 'Scheduled next week',
    status: 'upcoming',
    questions: [],
  },
  {
    id: 'prelims-vajra-econ-05',
    orgId: 'org-vajra-ias',
    orgName: 'Vajra IAS Academy',
    title: 'Macroeconomics & Union Budget Drill 05',
    subject: 'Indian Economy',
    durationMinutes: 20,
    marksPerQuestion: 2,
    negativeMark: 0.66,
    scheduledFor: 'Open now',
    status: 'available',
    questions: [
      {
        id: 'vj-e1',
        subject: 'Indian Economy',
        prompt: 'Which component forms part of the Capital Account in India\u2019s Balance of Payments?',
        options: [
          'Merchandise trade balance',
          'Foreign Direct Investment (FDI)',
          'Private remittances',
          'Net factor income from abroad',
        ],
        correctIndex: 1,
        explanation: 'FDI, FPI, and external borrowings are recorded under the Capital Account of the BoP.',
      },
    ],
  },
  {
    id: 'prelims-sankalp-phy-01',
    orgId: 'org-sankalp-sci',
    orgName: 'Sankalp JEE & NEET Institute',
    title: 'JEE Electrostatics & Optics Concept Sprint',
    subject: 'Physics',
    durationMinutes: 45,
    marksPerQuestion: 4,
    negativeMark: 1,
    scheduledFor: 'Open now',
    status: 'available',
    questions: [
      {
        id: 'sk-p1',
        subject: 'Physics',
        prompt: 'If a dielectric slab (K = 4) fills a parallel plate capacitor at constant voltage, the stored energy becomes:',
        options: ['1/4 times', '4 times', '16 times', 'Unchanged'],
        correctIndex: 1,
        explanation: 'At constant V, C increases K times so U = (1/2) C V^2 increases 4 times.',
      },
    ],
  },
]

const DEFAULT_STUDY_MATERIALS: StudyMaterialItem[] = [
  {
    id: 'mat-polity',
    title: 'Constitutional Bench Rulings Digest',
    subject: 'Indian Polity',
    pages: 24,
    updatedAt: 'Current cycle',
    summary: 'Structured summary of Basic Structure, fiscal federalism, and Article 21 jurisprudence.',
    pdfFileName: 'Constitutional_Bench_Rulings_Digest.pdf',
    pdfMimeType: 'application/pdf',
    pdfSizeBytes: 1_420_000,
    sections: [
      'Basic Structure Doctrine: Kesavananda Bharati (1973) through Minerva Mills and subsequent constitutional benches.',
      'Seventh Schedule & Fiscal Federalism: GST Council recommendations and center-state legislative limits.',
      'Article 21 Scope: Right to privacy, procedural due process, and environmental entitlements.',
    ],
  },
  {
    id: 'mat-economy',
    title: 'Monetary Policy & Inflation Handbook',
    subject: 'Indian Economy',
    pages: 18,
    updatedAt: 'Current cycle',
    summary: 'RBI policy instruments, CPI vs WPI composition, and fiscal deficit accounting.',
    pdfFileName: 'Monetary_Policy_Inflation_Handbook.pdf',
    pdfMimeType: 'application/pdf',
    pdfSizeBytes: 980_000,
    sections: [
      'Liquidity Adjustment Facility: Repo, Standing Deposit Facility, and Open Market Operations.',
      'Headline vs Core Inflation: Weighting structure in CPI Combined.',
      'FRBM Framework: Primary deficit, revenue deficit, and capital expenditure multipliers.',
    ],
  },
  {
    id: 'mat-env',
    title: 'International Environmental Conventions',
    subject: 'Environment & Ecology',
    pages: 20,
    updatedAt: 'Current cycle',
    summary: 'Concise reference covering UNFCCC, CBD, Ramsar wetlands, and Wildlife Protection schedules.',
    pdfFileName: 'International_Environmental_Conventions.pdf',
    pdfMimeType: 'application/pdf',
    pdfSizeBytes: 1_150_000,
    sections: [
      'UNFCCC & Paris Agreement: Article 6 carbon mechanisms and NDC reporting cycles.',
      'Kunming-Montreal Global Biodiversity Framework: 30x30 conservation targets.',
      'Ramsar Criteria & Montreux Record: Indian wetland listings and status changes.',
    ],
  },
]

const DEFAULT_MAINS_SUBMISSIONS: MainsSubmission[] = [
  {
    id: 'sub-101',
    studentName: 'Arjun Kumar',
    batchName: 'Prelims & Mains 2026 \u2014 Batch A',
    paperTitle: 'GS IV \u2014 Ethics Case Study 02',
    submittedAt: 'Today, 10:40 AM',
    maxMarks: 100,
    answerSheetRef: 'uploads/sheets/arjun-gs4-cs02.pdf',
    answerSheetExcerpt:
      'Reconciling administrative hierarchy with constitutional morality requires documented dissent channels, statutory whistle-blower safeguards, and transparent conflict-of-interest disclosures.',
    answerKeyRef: '',
    difficulty: 'medium',
    status: 'pending',
    awardedMarks: null,
    feedback: '',
  },
  {
    id: 'sub-102',
    studentName: 'Priya Sharma',
    batchName: 'Prelims & Mains 2026 \u2014 Batch A',
    paperTitle: 'GS I \u2014 Indian Monsoon Variability',
    submittedAt: 'Today, 09:15 AM',
    maxMarks: 100,
    answerSheetRef: 'uploads/sheets/priya-gs1-geo.pdf',
    answerSheetExcerpt:
      'Southwest monsoon onset and spatial variance are governed by Tibetan Plateau heating, ITCZ migration, Mascarene High intensity, and Indian Ocean Dipole phases.',
    answerKeyRef: 'uploads/keys/gs1-monsoon-model-key.pdf',
    difficulty: 'hard',
    status: 'pending',
    awardedMarks: null,
    feedback: '',
  },
  {
    id: 'sub-103',
    studentName: 'Rahul Verma',
    batchName: 'Foundation 2026 \u2014 Batch B',
    paperTitle: 'GS II \u2014 Cooperative Federalism',
    submittedAt: 'Yesterday',
    maxMarks: 100,
    answerSheetRef: 'uploads/sheets/rahul-gs2-fed.pdf',
    answerSheetExcerpt:
      'Institutionalized intergovernmental coordination via the Inter-State Council and Finance Commission grants strengthens federal trust.',
    answerKeyRef: '',
    difficulty: 'easy',
    status: 'graded',
    awardedMarks: 74,
    feedback: 'Clear constitutional references. Add a short concluding section on municipal fiscal devolution.',
  },
]

export const dashboardService = {
  async loadSuperAdminOverview(rights: readonly RightCode[]): Promise<SuperAdminOverviewData> {
    const has = (code: RightCode) => rights.includes(code)

    const [orgsRes, modulesRes, leadsRes] = await Promise.allSettled([
      has(RIGHTS.PLATFORM_ORGS_VIEW) ? organizationService.listOrgs() : Promise.resolve([]),
      has(RIGHTS.PLATFORM_CATALOG_VIEW) || has(RIGHTS.ROLES_VIEW)
        ? catalogService.listModules()
        : Promise.resolve([]),
      has(RIGHTS.PLATFORM_LEADS_VIEW)
        ? contactService.listLeadsPage({ skip: 0, limit: 20 })
        : Promise.resolve({ total: 0, items: [] }),
    ])

    const organizations = orgsRes.status === 'fulfilled' ? orgsRes.value : []
    const modules = modulesRes.status === 'fulfilled' ? modulesRes.value : []

    let leads: DashboardLeadItem[] = []
    let leadsTotal = 0
    let leadsForbidden = false

    if (leadsRes.status === 'fulfilled') {
      leads = leadsRes.value.items
        .map(toLeadItem)
        .filter((item): item is DashboardLeadItem => item !== null)
      leadsTotal = leadsRes.value.total
    } else if (getApiStatus(leadsRes.reason) === 403) {
      leadsForbidden = true
    }

    if (orgsRes.status === 'rejected' && has(RIGHTS.PLATFORM_ORGS_VIEW)) {
      throw orgsRes.reason
    }

    return { organizations, modules, leads, leadsTotal, leadsForbidden }
  },

  async loadOrgAdminOverview(rights: readonly RightCode[]): Promise<OrgAdminOverviewData> {
    const has = (code: RightCode) => rights.includes(code)

    const [usersRes, rolesRes, deptRes, batchRes, customRes] = await Promise.allSettled([
      has(RIGHTS.USERS_VIEW) ? userService.listUsers() : Promise.resolve([]),
      has(RIGHTS.ROLES_VIEW) ? roleService.getRoles() : Promise.resolve([]),
      has(RIGHTS.DEPARTMENTS_VIEW) ? departmentService.getDepartments() : Promise.resolve([]),
      has(RIGHTS.BATCHES_VIEW) ? batchService.getBatches() : Promise.resolve([]),
      has(RIGHTS.CUSTOM_MODULES_VIEW) ? customModuleService.list() : Promise.resolve([]),
    ])

    return {
      users: usersRes.status === 'fulfilled' ? usersRes.value : [],
      roles: rolesRes.status === 'fulfilled' ? rolesRes.value : [],
      departments: deptRes.status === 'fulfilled' ? deptRes.value : [],
      batches: batchRes.status === 'fulfilled' ? batchRes.value : [],
      customModules: customRes.status === 'fulfilled' ? customRes.value : [],
    }
  },

  async loadFacultyOverview(rights: readonly RightCode[]): Promise<FacultyOverviewData> {
    const has = (code: RightCode) => rights.includes(code)

    const [batchRes, deptRes] = await Promise.allSettled([
      has(RIGHTS.BATCHES_VIEW) ? batchService.getBatches() : Promise.resolve([]),
      has(RIGHTS.DEPARTMENTS_VIEW) ? departmentService.getDepartments() : Promise.resolve([]),
    ])

    return {
      batches: batchRes.status === 'fulfilled' ? batchRes.value : [],
      departments: deptRes.status === 'fulfilled' ? deptRes.value : [],
      submissions: readStore<MainsSubmission[]>(KEYS.MAINS, DEFAULT_MAINS_SUBMISSIONS),
    }
  },

  createMainsSubmission(submission: MainsSubmission): MainsSubmission[] {
    const current = readStore<MainsSubmission[]>(KEYS.MAINS, DEFAULT_MAINS_SUBMISSIONS)
    const next = [submission, ...current]
    writeStore(KEYS.MAINS, next)
    return next
  },

  saveMainsSubmission(updated: MainsSubmission): MainsSubmission[] {
    const current = readStore<MainsSubmission[]>(KEYS.MAINS, DEFAULT_MAINS_SUBMISSIONS)
    const next = current.map((item) => (item.id === updated.id ? updated : item))
    writeStore(KEYS.MAINS, next)
    return next
  },

  getPrelimsExams(orgId?: string): PrelimsExam[] {
    const baseExams = readStore<PrelimsExam[]>(KEYS.PRELIMS_EXAMS, DEFAULT_PRELIMS_EXAMS)
    const defaultsById = new Map(DEFAULT_PRELIMS_EXAMS.map((e) => [e.id, e]))
    const normalized = baseExams.map((exam) => {
      const def = defaultsById.get(exam.id)
      return {
        ...exam,
        orgId: exam.orgId || def?.orgId || 'heftin-academy-test-org',
        orgName: exam.orgName || def?.orgName || 'Heftin Academy Test Organization',
      }
    })
    const scores = readStore<Record<string, PrelimsExam['lastScore']>>(KEYS.PRELIMS_SCORES, {})
    const hydrated = normalized.map((exam) => {
      const saved = scores[exam.id]
      if (!saved) return exam
      return {
        ...exam,
        status: 'completed' as const,
        lastScore: saved,
      }
    })
    if (!orgId || orgId === 'all') return hydrated
    return hydrated.filter((exam) => (exam.orgId || 'heftin-academy-test-org') === orgId)
  },

  savePrelimsExam(exam: PrelimsExam, filterOrgId?: string): PrelimsExam[] {
    const current = dashboardService.getPrelimsExams()
    const normalized: PrelimsExam = {
      ...exam,
      orgId: exam.orgId || 'heftin-academy-test-org',
      orgName: exam.orgName || 'Heftin Academy Test Organization',
    }
    const exists = current.some((item) => item.id === normalized.id)
    const next = exists
      ? current.map((item) => (item.id === normalized.id ? normalized : item))
      : [normalized, ...current]
    writeStore(KEYS.PRELIMS_EXAMS, next)
    return dashboardService.getPrelimsExams(filterOrgId)
  },

  deletePrelimsExam(examId: string, filterOrgId?: string): PrelimsExam[] {
    const current = dashboardService.getPrelimsExams()
    const next = current.filter((item) => item.id !== examId)
    writeStore(KEYS.PRELIMS_EXAMS, next)
    return dashboardService.getPrelimsExams(filterOrgId)
  },

  recordPrelimsScore(examId: string, result: NonNullable<PrelimsExam['lastScore']>): PrelimsExam[] {
    const current = readStore<Record<string, PrelimsExam['lastScore']>>(KEYS.PRELIMS_SCORES, {})
    current[examId] = result
    writeStore(KEYS.PRELIMS_SCORES, current)
    return dashboardService.getPrelimsExams()
  },

  getStudentAttemptHistory(): PrelimsAttemptRecord[] {
    return readStore<PrelimsAttemptRecord[]>(KEYS.PRELIMS_HISTORY, [])
  },

  recordPrelimsAttempt(record: PrelimsAttemptRecord): PrelimsAttemptRecord[] {
    const current = readStore<PrelimsAttemptRecord[]>(KEYS.PRELIMS_HISTORY, [])
    const next = [record, ...current].slice(0, 30)
    writeStore(KEYS.PRELIMS_HISTORY, next)
    return next
  },

  getStudyMaterials(): StudyMaterialItem[] {
    return readStore<StudyMaterialItem[]>(KEYS.MATERIALS, DEFAULT_STUDY_MATERIALS)
  },

  saveStudyMaterial(material: StudyMaterialItem): StudyMaterialItem[] {
    const current = readStore<StudyMaterialItem[]>(KEYS.MATERIALS, DEFAULT_STUDY_MATERIALS)
    const exists = current.some((item) => item.id === material.id)
    const next = exists
      ? current.map((item) => (item.id === material.id ? material : item))
      : [material, ...current]
    writeStore(KEYS.MATERIALS, next)
    return next
  },

  deleteStudyMaterial(materialId: string): StudyMaterialItem[] {
    const current = readStore<StudyMaterialItem[]>(KEYS.MATERIALS, DEFAULT_STUDY_MATERIALS)
    const next = current.filter((item) => item.id !== materialId)
    writeStore(KEYS.MATERIALS, next)
    return next
  },

  getStudentNotes(): Record<string, string> {
    return readStore<Record<string, string>>(KEYS.STUDENT_NOTES, {})
  },

  saveStudentNote(materialId: string, text: string): Record<string, string> {
    const current = readStore<Record<string, string>>(KEYS.STUDENT_NOTES, {})
    current[materialId] = text
    writeStore(KEYS.STUDENT_NOTES, current)
    return { ...current }
  },

  getCompletedMaterialIds(): string[] {
    return readStore<string[]>(KEYS.COMPLETED_MATERIALS, [])
  },

  toggleMaterialCompleted(materialId: string): string[] {
    const current = readStore<string[]>(KEYS.COMPLETED_MATERIALS, [])
    const next = current.includes(materialId)
      ? current.filter((id) => id !== materialId)
      : [...current, materialId]
    writeStore(KEYS.COMPLETED_MATERIALS, next)
    return next
  },

  getStudentGoal(): StudentStudyGoal {
    return readStore<StudentStudyGoal>(KEYS.STUDENT_GOAL, {
      targetExam: 'UPSC Civil Services Prelims 2026',
      dailyMinutes: 60,
    })
  },

  saveStudentGoal(goal: StudentStudyGoal): StudentStudyGoal {
    writeStore(KEYS.STUDENT_GOAL, goal)
    return goal
  },
}