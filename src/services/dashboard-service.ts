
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
  PrelimsExam,
  StudyMaterialItem,
  SuperAdminOverviewData,
} from '@/types/dashboard'

const MAINS_STORAGE_KEY = 'heftin_dashboard_mains_submissions_v1'
const PRELIMS_STORAGE_KEY = 'heftin_dashboard_prelims_results_v1'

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
    title: 'UPSC GS Paper I — Full Length Mock 04',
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
          'Keibul Lamjao National Park on Loktak Lake (Manipur) is the world’s only floating national park.',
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
    title: 'Constitutional Framework — Sectional Drill 02',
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
    title: 'CSAT Paper II — Reading & Quant Timed Set',
    subject: 'CSAT',
    durationMinutes: 60,
    marksPerQuestion: 2.5,
    negativeMark: 0.83,
    scheduledFor: 'Scheduled next week',
    status: 'upcoming',
    questions: [],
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
    batchName: 'Prelims & Mains 2026 — Batch A',
    paperTitle: 'GS IV — Ethics Case Study 02',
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
    batchName: 'Prelims & Mains 2026 — Batch A',
    paperTitle: 'GS I — Indian Monsoon Variability',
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
    batchName: 'Foundation 2026 — Batch B',
    paperTitle: 'GS II — Cooperative Federalism',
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

function loadStoredMains(): MainsSubmission[] {
  try {
    const raw = sessionStorage.getItem(MAINS_STORAGE_KEY)
    if (!raw) return DEFAULT_MAINS_SUBMISSIONS
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as MainsSubmission[]) : DEFAULT_MAINS_SUBMISSIONS
  } catch {
    return DEFAULT_MAINS_SUBMISSIONS
  }
}

function saveStoredMains(items: MainsSubmission[]) {
  try {
    sessionStorage.setItem(MAINS_STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Ignore storage quota errors
  }
}

function loadStoredPrelimsScores(): Record<string, PrelimsExam['lastScore']> {
  try {
    const raw = sessionStorage.getItem(PRELIMS_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, PrelimsExam['lastScore']>) : {}
  } catch {
    return {}
  }
}

function saveStoredPrelimsScore(examId: string, result: NonNullable<PrelimsExam['lastScore']>) {
  try {
    const current = loadStoredPrelimsScores()
    current[examId] = result
    sessionStorage.setItem(PRELIMS_STORAGE_KEY, JSON.stringify(current))
  } catch {
    // Ignore storage quota errors
  }
}

export const dashboardService = {
  async loadSuperAdminOverview(rights: readonly RightCode[]): Promise<SuperAdminOverviewData> {
    const has = (code: RightCode) => rights.includes(code)

    const [orgsRes, modulesRes, leadsRes] = await Promise.allSettled([
      has(RIGHTS.PLATFORM_ORGS_VIEW) ? organizationService.listOrgs() : Promise.resolve([]),
      has(RIGHTS.PLATFORM_CATALOG_VIEW) || has(RIGHTS.ROLES_VIEW)
        ? catalogService.listModules()
        : Promise.resolve([]),
      has(RIGHTS.PLATFORM_LEADS_VIEW)
        ? contactService.listLeadsPage({ skip: 0, limit: 8 })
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

    // Re-throw if primary organization list itself failed for an authorized caller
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

    // TODO(backend): Replace loadStoredMains() with evaluationService.listSubmissions() once /evaluations/ ships.
    return {
      batches: batchRes.status === 'fulfilled' ? batchRes.value : [],
      departments: deptRes.status === 'fulfilled' ? deptRes.value : [],
      submissions: loadStoredMains(),
    }
  },

  saveMainsSubmission(updated: MainsSubmission): MainsSubmission[] {
    // TODO(backend): Replace with evaluationService.validateSubmission(updated.id, payload) once /evaluations/ ships.
    const next = loadStoredMains().map((item) => (item.id === updated.id ? updated : item))
    saveStoredMains(next)
    return next
  },

  getPrelimsExams(): PrelimsExam[] {
    // TODO(backend): Replace with examService.listPrelims() once /exams/prelims/ ships.
    const scores = loadStoredPrelimsScores()
    return DEFAULT_PRELIMS_EXAMS.map((exam) => {
      const saved = scores[exam.id]
      if (!saved) return exam
      return {
        ...exam,
        status: 'completed',
        lastScore: saved,
      }
    })
  },

  recordPrelimsScore(examId: string, result: NonNullable<PrelimsExam['lastScore']>): PrelimsExam[] {
    // TODO(backend): Replace with examService.submitAttempt(examId, answers) once /exams/prelims/ ships.
    saveStoredPrelimsScore(examId, result)
    return dashboardService.getPrelimsExams()
  },

  getStudyMaterials(): StudyMaterialItem[] {
    // TODO(backend): Replace with materialService.list() once /materials/ ships.
    return DEFAULT_STUDY_MATERIALS
  },
}