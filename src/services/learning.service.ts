import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { getAccessToken } from '@/lib/storage'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { dashboardService } from '@/services/dashboard.service'
import { developmentAuthService } from '@/services/development-auth.service'
import { normalizeQuestionRecord } from '@/services/question.service'
import type {
  AttemptOut,
  LearningPyqFacets,
  LearningPyqListParams,
  LearningPyqPage,
  LearningTest,
  LearningTestKind,
  LearningTestPage,
  LearningTestStartIn,
} from '@/types/learning'
import type { QuestionRecord } from '@/types/question'

function isDevSession(): boolean {
  return (
    typeof window !== 'undefined' &&
    developmentAuthService.shouldUseLocalStore(getAccessToken())
  )
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function normalizeTestKind(value: unknown): LearningTestKind {
  if (value === 'sample' || value === 'combined' || value === 'mock') return value
  return 'mock'
}

export function normalizeLearningTest(raw: unknown, index = 0): LearningTest | null {
  const r = asRecord(raw)
  if (!r) return null
  const testId = asString(r.test_id) || asString(r.id)
  if (!testId) return null
  const nowIso = new Date().toISOString()

  return {
    test_id: testId,
    version: typeof r.version === 'number' && Number.isFinite(r.version) ? r.version : 1,
    title: asString(r.title) || `Assigned Test ${index + 1}`,
    kind: normalizeTestKind(r.kind),
    subject_code: typeof r.subject_code === 'string' ? r.subject_code : null,
    opens_at: asString(r.opens_at, nowIso),
    closes_at: asString(r.closes_at, nowIso),
    last_start_at: asString(r.last_start_at, nowIso),
    status: asString(r.status, 'published'),
    duration_minutes:
      typeof r.duration_minutes === 'number' && Number.isFinite(r.duration_minutes)
        ? r.duration_minutes
        : 60,
    proctoring_level: asString(r.proctoring_level, 'none'),
    attempt_status: typeof r.attempt_status === 'string' ? r.attempt_status : null,
    results_released: Boolean(r.results_released),
  }
}

export function normalizeAttemptOut(raw: unknown): AttemptOut | null {
  const r = asRecord(raw)
  if (!r) return null
  const attemptId = asString(r.attempt_id) || asString(r.id)
  if (!attemptId) return null
  const nowIso = new Date().toISOString()
  const proc = asRecord(r.proctoring) ?? {}
  const sectionsRaw = Array.isArray(r.sections) ? r.sections : []
  const answersObj = asRecord(r.answers) ?? {}

  const answers: AttemptOut['answers'] = {}
  for (const [k, v] of Object.entries(answersObj)) {
    const entry = asRecord(v)
    if (entry) {
      answers[k] = {
        response: entry.response ?? null,
        revision: typeof entry.revision === 'number' ? entry.revision : 1,
      }
    }
  }

  return {
    attempt_id: attemptId,
    attempt_no: typeof r.attempt_no === 'number' ? r.attempt_no : 1,
    status: asString(r.status, 'in_progress'),
    started_at: asString(r.started_at, nowIso),
    deadline_at: asString(r.deadline_at, nowIso),
    submitted_at: typeof r.submitted_at === 'string' ? r.submitted_at : null,
    server_time: asString(r.server_time, nowIso),
    proctoring: {
      level: asString(proc.level, 'none'),
      snapshot_interval_seconds:
        typeof proc.snapshot_interval_seconds === 'number'
          ? proc.snapshot_interval_seconds
          : null,
      camera_warnings: typeof proc.camera_warnings === 'number' ? proc.camera_warnings : 0,
      warnings_allowed: typeof proc.warnings_allowed === 'number' ? proc.warnings_allowed : 0,
      paused: Boolean(proc.paused),
    },
    sections: sectionsRaw.map((sec, idx) => {
      const s = asRecord(sec) ?? {}
      return {
        order_index: typeof s.order_index === 'number' ? s.order_index : idx,
        title: asString(s.title, `Section ${idx + 1}`),
        kind: asString(s.kind, 'mcq'),
        subject_code: asString(s.subject_code, 'general_studies'),
        questions: Array.isArray(s.questions) ? s.questions : [],
      }
    }),
    answers,
  }
}

const DEFAULT_DEV_PYQS: QuestionRecord[] = [
  {
    id: 'pyq-upsc-2024-pol-1',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    type: 'prelims_mcq',
    subject: 'Indian Polity',
    topic: 'Parliament & Money Bills',
    difficulty: 'medium',
    prompt:
      'With reference to Money Bills under Article 110 of the Constitution of India, which one of the following statements is correct regarding the Rajya Sabha?',
    options: [
      'The Rajya Sabha can amend a Money Bill directly by a special majority.',
      'The Rajya Sabha must return a Money Bill to the Lok Sabha within 14 days with or without recommendations.',
      'A joint sitting of both Houses is summoned if the Rajya Sabha rejects a Money Bill.',
      'The Chairman of the Rajya Sabha certifies whether a bill is a Money Bill.',
    ],
    correctIndex: 1,
    modelAnswer:
      'Under Article 109, the Rajya Sabha cannot amend or reject a Money Bill; it must return it within 14 days, and only the Speaker of the Lok Sabha certifies a Money Bill.',
    marks: 2,
    isPyq: true,
    pyqYear: 2024,
    pyqExam: 'UPSC Prelims',
    pyqPaper: 'GS Paper I',
    updatedAt: 'PYQ 2024',
  },
  {
    id: 'pyq-upsc-2023-econ-1',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    type: 'prelims_mcq',
    subject: 'Indian Economy',
    topic: 'Monetary Policy & Central Banking',
    difficulty: 'easy',
    prompt:
      'In India, which one of the following is responsible for maintaining price stability while keeping in mind the objective of growth?',
    options: [
      'Department of Economic Affairs',
      'Reserve Bank of India',
      'Fifteenth Finance Commission',
      'Securities and Exchange Board of India',
    ],
    correctIndex: 1,
    modelAnswer:
      'The Preamble to the RBI Act, 1934 (as amended in 2016) mandates the Reserve Bank of India to operate the monetary policy framework to maintain price stability while keeping growth in mind.',
    marks: 2,
    isPyq: true,
    pyqYear: 2023,
    pyqExam: 'UPSC Prelims',
    pyqPaper: 'GS Paper I',
    updatedAt: 'PYQ 2023',
  },
  {
    id: 'pyq-upsc-2023-mains-hist-1',
    orgId: 'heftin-academy-test-org',
    orgName: 'Heftin Academy Test Organization',
    type: 'mains_descriptive',
    subject: 'Modern Indian History',
    topic: 'Socio-Religious Reform Movements',
    difficulty: 'hard',
    prompt:
      'Why did nineteenth-century socio-religious reform movements emphasize both rationalism and scriptural reinterpretation in colonial India? Discuss with examples. (150 words)',
    options: [],
    correctIndex: 0,
    modelAnswer:
      'Reformers such as Raja Rammohun Roy, Ishwar Chandra Vidyasagar, and Jyotiba Phule combined Enlightenment rationalism with selective appeals to foundational texts to establish social legitimacy while challenging orthodoxy, caste hierarchy, and gender injustice.',
    marks: 10,
    isPyq: true,
    pyqYear: 2023,
    pyqExam: 'UPSC Mains',
    pyqPaper: 'GS Paper I',
    updatedAt: 'PYQ 2023',
  },
  {
    id: 'pyq-jee-2024-phy-1',
    orgId: 'org-sankalp-sci',
    orgName: 'Sankalp JEE & NEET Institute',
    type: 'prelims_mcq',
    subject: 'Physics',
    topic: 'Electrostatics & Capacitance',
    difficulty: 'medium',
    prompt:
      'A parallel plate capacitor with air between the plates has capacitance C. If a dielectric slab of dielectric constant K = 4 completely fills the space between the plates while battery remains connected, the new stored energy becomes:',
    options: ['C/4 times', '4 times', '16 times', 'Unchanged'],
    correctIndex: 1,
    modelAnswer:
      'With the battery connected, potential difference V stays constant. Capacitance becomes KC = 4C, so stored energy U = (1/2) C_new V^2 becomes 4 times the original energy.',
    marks: 4,
    isPyq: true,
    pyqYear: 2024,
    pyqExam: 'JEE Main',
    pyqPaper: 'Shift 1',
    updatedAt: 'PYQ 2024',
  },
]

function buildFacets(items: QuestionRecord[], rawPayload?: unknown): LearningPyqFacets {
  const years = new Set<number>()
  const exams = new Set<string>()
  const subjects = new Set<string>()

  if (rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)) {
    const record = rawPayload as Record<string, unknown>
    const facetsObj =
      record.facets && typeof record.facets === 'object'
        ? (record.facets as Record<string, unknown>)
        : record

    if (Array.isArray(facetsObj.years)) {
      facetsObj.years.forEach((y) => {
        const n = Number(y)
        if (Number.isFinite(n) && n > 1900) years.add(n)
      })
    }
    if (Array.isArray(facetsObj.exams)) {
      facetsObj.exams.forEach((e) => {
        if (typeof e === 'string' && e.trim()) exams.add(e.trim())
      })
    }
    if (Array.isArray(facetsObj.subjects)) {
      facetsObj.subjects.forEach((s) => {
        if (typeof s === 'string' && s.trim()) subjects.add(s.trim())
      })
    }
  }

  for (const item of items) {
    if (typeof item.pyqYear === 'number' && Number.isFinite(item.pyqYear)) {
      years.add(item.pyqYear)
    }
    if (item.pyqExam?.trim()) exams.add(item.pyqExam.trim())
    if (item.subject.trim()) subjects.add(item.subject.trim())
  }

  return {
    years: Array.from(years).sort((a, b) => b - a),
    exams: Array.from(exams).sort((a, b) => a.localeCompare(b)),
    subjects: Array.from(subjects).sort((a, b) => a.localeCompare(b)),
  }
}

export function buildOpenApiPyqQueryParams(
  params?: LearningPyqListParams,
): Record<string, unknown> | undefined {
  if (!params) return undefined
  const clean: Record<string, unknown> = {}
  if (params.subject && params.subject !== 'all') clean.subject = params.subject
  const exam = (params.exam ?? params.pyq_exam)?.trim()
  if (exam && exam !== 'all') clean.exam = exam
  const year = params.year ?? params.pyq_year
  if (typeof year === 'number' && Number.isFinite(year)) clean.year = year

  const limit = params.limit ?? params.page_size ?? 50
  const skip =
    typeof params.skip === 'number'
      ? Math.max(0, params.skip)
      : typeof params.offset === 'number'
        ? Math.max(0, params.offset)
        : typeof params.page === 'number' && params.page > 1
          ? (params.page - 1) * limit
          : 0

  clean.skip = skip
  clean.limit = Math.min(200, Math.max(1, limit))
  return clean
}

export const learningService = {
  /** GET /api/v1/learning/tests - Learning Tests */
  async listTests(orgId?: string): Promise<LearningTestPage> {
    if (isDevSession()) {
      const exams = dashboardService.getPrelimsExams(orgId)
      const now = Date.now()
      const items: LearningTest[] = exams.map((exam) => {
        const opensAt = exam.startAt || new Date(now - 3600_000).toISOString()
        const closesAt = new Date(new Date(opensAt).getTime() + 7 * 86400_000).toISOString()
        return {
          test_id: exam.id,
          version: 1,
          title: exam.title,
          kind: 'mock',
          subject_code: exam.subject.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          opens_at: opensAt,
          closes_at: closesAt,
          last_start_at: closesAt,
          status: exam.status === 'completed' ? 'completed' : 'published',
          duration_minutes: exam.durationMinutes,
          proctoring_level: 'none',
          attempt_status: exam.lastScore ? 'submitted' : null,
          results_released: Boolean(exam.lastScore),
        }
      })
      return { total: items.length, items }
    }

    const { data } = await api.get<unknown>('/learning/tests')
    const unwrapped = unwrapApiData<unknown>(data)
    const obj = asRecord(unwrapped)
    const rawItems =
      obj && Array.isArray(obj.items)
        ? obj.items
        : Array.isArray(unwrapped)
          ? unwrapped
          : extractPagedItems<unknown>(data).items
    const items = rawItems
      .map((item, idx) => normalizeLearningTest(item, idx))
      .filter((item): item is LearningTest => item !== null)
    return {
      total: obj && typeof obj.total === 'number' ? obj.total : items.length,
      items,
    }
  },

  /** POST /api/v1/learning/tests/{test_id}/versions/{version}/attempts - Start Attempt */
  async startAttempt(
    testId: string,
    version = 1,
    payload?: LearningTestStartIn | null,
  ): Promise<AttemptOut> {
    if (isDevSession()) {
      const now = new Date()
      const exams = dashboardService.getPrelimsExams()
      const matched = exams.find((e) => e.id === testId)
      const durationMs = (matched?.durationMinutes ?? 15) * 60_000
      return {
        attempt_id: `dev-attempt-${testId}-${Date.now()}`,
        attempt_no: 1,
        status: 'in_progress',
        started_at: now.toISOString(),
        deadline_at: new Date(now.getTime() + durationMs).toISOString(),
        submitted_at: null,
        server_time: now.toISOString(),
        proctoring: {
          level: 'none',
          snapshot_interval_seconds: null,
          camera_warnings: 0,
          warnings_allowed: 0,
          paused: false,
        },
        sections: [
          {
            order_index: 0,
            title: matched?.subject || 'General Studies',
            kind: 'mcq',
            subject_code: (matched?.subject || 'general_studies')
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '_'),
            questions: (matched?.questions ?? []).map((q, idx) => ({
              question_id: q.id,
              order_index: idx,
              stem: q.prompt,
              question_type: 'mcq_single',
              options: q.options,
              marks: matched?.marksPerQuestion ?? 2,
              negative_marks: matched?.negativeMark ?? 0.66,
            })),
          },
        ],
        answers: {},
      }
    }

    const body = payload && payload.notice_version !== undefined ? payload : undefined
    const { data } = await api.post<unknown>(
      `/learning/tests/${encodeURIComponent(testId)}/versions/${encodeURIComponent(String(version))}/attempts`,
      body,
    )
    const normalized = normalizeAttemptOut(unwrapApiData<unknown>(data))
    if (!normalized) {
      throw new Error('Unexpected attempt payload returned by learning API.')
    }
    return normalized
  },

  /** GET /api/v1/learning/pyqs - List Pyqs */
  async listPyqsPage(params?: LearningPyqListParams): Promise<LearningPyqPage> {
    const requestedPage = Math.max(1, params?.page ?? 1)
    const requestedPageSize = Math.max(1, params?.page_size ?? params?.limit ?? 20)

    if (isDevSession()) {
      const bankPyqs: QuestionRecord[] = academyWorkspaceService
        .listQuestions(params?.organization_id)
        .filter((q) => Boolean(q.isPyq))
        .map((q) => ({
          id: q.id,
          orgId: q.orgId,
          orgName: q.orgName,
          type: q.type,
          subject: q.subject,
          topic: q.topic,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          modelAnswer: q.modelAnswer,
          marks: q.marks,
          isPyq: true,
          pyqYear: q.pyqYear ?? null,
          pyqExam: q.pyqExam ?? null,
          pyqPaper: q.pyqPaper ?? null,
          updatedAt: q.updatedAt,
        }))

      const seenIds = new Set(bankPyqs.map((item) => item.id))
      const allDevPyqs = [
        ...bankPyqs,
        ...DEFAULT_DEV_PYQS.filter((item) => !seenIds.has(item.id)),
      ]

      const facets = buildFacets(allDevPyqs)
      let filtered = [...allDevPyqs]

      const targetYear = params?.pyq_year ?? params?.year
      if (typeof targetYear === 'number' && Number.isFinite(targetYear)) {
        filtered = filtered.filter((item) => item.pyqYear === targetYear)
      }
      const targetExam = (params?.pyq_exam ?? params?.exam)?.trim()
      if (targetExam && targetExam !== 'all') {
        const lowerExam = targetExam.toLowerCase()
        filtered = filtered.filter(
          (item) => (item.pyqExam ?? '').toLowerCase() === lowerExam,
        )
      }
      const targetPaper = (params?.pyq_paper ?? params?.paper)?.trim()
      if (targetPaper && targetPaper !== 'all') {
        const lowerPaper = targetPaper.toLowerCase()
        filtered = filtered.filter((item) =>
          (item.pyqPaper ?? '').toLowerCase().includes(lowerPaper),
        )
      }
      if (params?.subject && params.subject !== 'all') {
        filtered = filtered.filter((item) => item.subject === params.subject)
      }
      if (params?.topic?.trim()) {
        const lowerTopic = params.topic.trim().toLowerCase()
        filtered = filtered.filter((item) => item.topic.toLowerCase().includes(lowerTopic))
      }
      if (params?.question_type && params.question_type !== 'all') {
        filtered = filtered.filter((item) => item.type === params.question_type)
      }
      if (params?.difficulty && params.difficulty !== 'all') {
        filtered = filtered.filter((item) => item.difficulty === params.difficulty)
      }
      if (params?.search?.trim()) {
        const qLower = params.search.trim().toLowerCase()
        filtered = filtered.filter(
          (item) =>
            item.prompt.toLowerCase().includes(qLower) ||
            item.subject.toLowerCase().includes(qLower) ||
            item.topic.toLowerCase().includes(qLower) ||
            (item.pyqExam?.toLowerCase().includes(qLower) ?? false) ||
            (item.pyqPaper?.toLowerCase().includes(qLower) ?? false) ||
            (item.pyqYear ? String(item.pyqYear).includes(qLower) : false),
        )
      }

      const start = (requestedPage - 1) * requestedPageSize
      const sliced = filtered.slice(start, start + requestedPageSize)
      return {
        total: filtered.length,
        page: requestedPage,
        pageSize: requestedPageSize,
        items: sliced,
        facets,
      }
    }

    const cleanParams = buildOpenApiPyqQueryParams(params)
    const { data } = await api.get<unknown>('/learning/pyqs', {
      params: cleanParams,
    })
    const unwrapped = unwrapApiData<unknown>(data)

    let rawList: unknown[] = []
    let total = 0
    let page = requestedPage
    let pageSize = requestedPageSize

    if (Array.isArray(unwrapped)) {
      rawList = unwrapped
      total = unwrapped.length
    } else if (unwrapped && typeof unwrapped === 'object') {
      const obj = unwrapped as Record<string, unknown>
      if (Array.isArray(obj.pyqs)) {
        rawList = obj.pyqs
      } else if (Array.isArray(obj.questions)) {
        rawList = obj.questions
      } else if (Array.isArray(obj.items)) {
        rawList = obj.items
      } else if (Array.isArray(obj.results)) {
        rawList = obj.results
      } else {
        const paged = extractPagedItems<unknown>(data)
        rawList = paged.items
      }

      total =
        typeof obj.total === 'number'
          ? obj.total
          : typeof obj.count === 'number'
            ? obj.count
            : rawList.length
      if (typeof obj.page === 'number' && obj.page > 0) page = obj.page
      if (typeof obj.page_size === 'number' && obj.page_size > 0) {
        pageSize = obj.page_size
      } else if (typeof obj.limit === 'number' && obj.limit > 0) {
        pageSize = obj.limit
      }
    }

    const items = rawList
      .map(normalizeQuestionRecord)
      .filter((item): item is QuestionRecord => item !== null)
      .map((item) => ({ ...item, isPyq: true }))

    return {
      total,
      page,
      pageSize,
      items,
      facets: buildFacets(items, unwrapped),
    }
  },

  async listPyqs(params?: LearningPyqListParams): Promise<QuestionRecord[]> {
    const result = await learningService.listPyqsPage(params)
    return result.items
  },
}
