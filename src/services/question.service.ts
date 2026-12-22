import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { getAccessToken } from '@/lib/storage'
import { academyWorkspaceService, type BankQuestion } from '@/services/academy-workspace.service'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  QuestionAnswerKeyIn,
  QuestionCreateIn,
  QuestionDifficulty,
  QuestionGroup,
  QuestionGroupCreateIn,
  QuestionGroupPage,
  QuestionGroupUpdateIn,
  QuestionImportIn,
  QuestionImportResult,
  QuestionImportRowError,
  QuestionListParams,
  QuestionPage,
  QuestionPyqPatchIn,
  QuestionRecord,
  QuestionType,
  QuestionUpdateIn,
} from '@/types/question'

const GROUPS_STORAGE_KEY = 'heftin_question_groups_v1'

const DEFAULT_QUESTION_GROUPS: QuestionGroup[] = [
  {
    id: 'grp-polity-1',
    subject_code: 'general_studies',
    subject_name: 'General Studies',
    title: 'Parliamentary Privileges & Separation of Powers',
    passage:
      'Consider the constitutional framework governing legislative privileges under Articles 105 and 194, and the judicial review principles established by the Supreme Court regarding speaker disqualification orders under the Tenth Schedule.',
    created_at: '2026-12-18T10:00:00Z',
    updated_at: '2026-12-18T10:00:00Z',
  },
  {
    id: 'grp-physics-1',
    subject_code: 'physics',
    subject_name: 'Physics',
    title: 'Electromagnetic Induction in Moving Conductors',
    passage:
      'A uniform magnetic field B acts perpendicular to the plane of a frictionless conducting rail setup. A rod of mass m and length L moves along the rails under a constant external force F while connected to a resistor R.',
    created_at: '2026-12-19T09:30:00Z',
    updated_at: '2026-12-19T09:30:00Z',
  },
]

const SYLLABUS_TOPICS_BY_SUBJECT: Record<string, string[]> = {
  physics: ['Mechanics', 'Electrostatics', 'Electromagnetic Induction', 'Optics', 'Modern Physics'],
  chemistry: ['Atomic Structure', 'Chemical Bonding', 'Thermodynamics', 'Organic Mechanisms', 'Electrochemistry'],
  mathematics: ['Calculus', 'Linear Algebra', 'Probability & Statistics', 'Coordinate Geometry', 'Number Theory'],
  biology: ['Cell Biology', 'Genetics & Evolution', 'Human Physiology', 'Ecology & Environment', 'Biotechnology'],
  indian_polity: ['Constitutional Framework', 'Fundamental Rights', 'Parliament & Judiciary', 'Federalism', 'Local Governance'],
  general_studies: ['Indian Polity', 'Indian Economy', 'Modern History', 'Geography & Environment', 'Science & Tech'],
}

export function toSubjectCode(subject: string): string {
  return subject
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'general_studies'
}

function readLocalGroups(): QuestionGroup[] {
  if (typeof localStorage === 'undefined') return DEFAULT_QUESTION_GROUPS
  try {
    const raw = localStorage.getItem(GROUPS_STORAGE_KEY)
    if (!raw) return DEFAULT_QUESTION_GROUPS
    const parsed = JSON.parse(raw) as QuestionGroup[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_QUESTION_GROUPS
  } catch {
    return DEFAULT_QUESTION_GROUPS
  }
}

function writeLocalGroups(groups: QuestionGroup[]): QuestionGroup[] {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(groups))
    } catch {
      // Ignore storage quota limits
    }
  }
  return groups
}

function isDevSession(): boolean {
  return typeof window !== 'undefined' && developmentAuthService.shouldUseLocalStore(getAccessToken())
}

function normalizeType(value: unknown): QuestionType {
  if (typeof value !== 'string') return 'prelims_mcq'
  const lower = value.trim().toLowerCase()
  if (
    lower === 'mains_descriptive' ||
    lower === 'mains' ||
    lower === 'descriptive' ||
    lower === 'subjective' ||
    lower === 'short_answer' ||
    lower === 'long_answer_essay'
  ) {
    return 'mains_descriptive'
  }
  return 'prelims_mcq'
}

function normalizeDifficulty(value: unknown): QuestionDifficulty {
  if (typeof value !== 'string') return 'medium'
  const lower = value.trim().toLowerCase()
  if (lower === 'easy' || lower === 'hard') return lower
  return 'medium'
}

function letterToIndex(letter: string): number {
  const clean = letter.trim().toUpperCase()
  if (/^[A-Z]$/.test(clean)) {
    return clean.charCodeAt(0) - 65
  }
  const parsed = Number(clean)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : -1
}

export function normalizeQuestionRecord(raw: unknown): QuestionRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = typeof r.id === 'string' ? r.id : typeof r.question_id === 'string' ? r.question_id : ''
  if (!id) return null

  const type = normalizeType(r.question_type ?? r.type)
  const difficulty = normalizeDifficulty(r.difficulty)
  const rawOptions = Array.isArray(r.options) ? r.options : []
  const options: string[] = []
  let optionCorrectIdx = -1

  rawOptions.forEach((entry, idx) => {
    if (typeof entry === 'string') {
      options.push(entry)
    } else if (entry && typeof entry === 'object') {
      const optObj = entry as Record<string, unknown>
      const text =
        (typeof optObj.text === 'string' && optObj.text) ||
        (typeof optObj.label === 'string' && optObj.label) ||
        (typeof optObj.value === 'string' && optObj.value) ||
        ''
      options.push(text)
      if (optObj.is_correct === true && optionCorrectIdx === -1) {
        optionCorrectIdx = idx
      }
    }
  })

  const answerKeyObj =
    r.answer_key && typeof r.answer_key === 'object' && !Array.isArray(r.answer_key)
      ? (r.answer_key as Record<string, unknown>)
      : null

  let correctIndex = 0
  if (typeof r.correct_index === 'number') {
    correctIndex = r.correct_index
  } else if (typeof r.correctIndex === 'number') {
    correctIndex = r.correctIndex
  } else if (answerKeyObj && typeof answerKeyObj.correct_index === 'number') {
    correctIndex = answerKeyObj.correct_index
  } else if (typeof r.correct_option === 'string') {
    const idx = letterToIndex(r.correct_option)
    if (idx >= 0) correctIndex = idx
  } else if (typeof r.answer_key === 'string') {
    const idx = letterToIndex(r.answer_key)
    if (idx >= 0) correctIndex = idx
  } else if (answerKeyObj && typeof answerKeyObj.correct_option === 'string') {
    const idx = letterToIndex(answerKeyObj.correct_option)
    if (idx >= 0) correctIndex = idx
  } else if (optionCorrectIdx >= 0) {
    correctIndex = optionCorrectIdx
  }

  const pyqObj =
    r.pyq && typeof r.pyq === 'object' && !Array.isArray(r.pyq)
      ? (r.pyq as Record<string, unknown>)
      : null

  const pyqYearRaw = r.pyq_year ?? r.pyqYear ?? pyqObj?.year
  const pyqYear =
    typeof pyqYearRaw === 'number' && Number.isFinite(pyqYearRaw)
      ? pyqYearRaw
      : typeof pyqYearRaw === 'string' && /^\d{4}$/.test(pyqYearRaw.trim())
        ? Number(pyqYearRaw.trim())
        : null

  const pyqExamRaw = r.pyq_exam ?? r.pyqExam ?? pyqObj?.exam
  const pyqExam =
    typeof pyqExamRaw === 'string' && pyqExamRaw.trim() ? pyqExamRaw.trim() : null

  const pyqPaperRaw = r.pyq_paper ?? r.pyqPaper ?? pyqObj?.paper
  const pyqPaper =
    typeof pyqPaperRaw === 'string' && pyqPaperRaw.trim() ? pyqPaperRaw.trim() : null

  const isPyq = Boolean(r.is_pyq ?? r.isPyq ?? pyqObj?.is_pyq ?? (pyqYear || pyqExam))

  const prompt =
    (typeof r.prompt === 'string' && r.prompt) ||
    (typeof r.question_text === 'string' && r.question_text) ||
    (typeof r.stem === 'string' && r.stem) ||
    (typeof r.text === 'string' && r.text) ||
    ''

  const modelAnswer =
    (typeof r.model_answer === 'string' && r.model_answer) ||
    (typeof r.modelAnswer === 'string' && r.modelAnswer) ||
    (typeof r.rubric === 'string' && r.rubric) ||
    (typeof r.explanation === 'string' && r.explanation) ||
    (answerKeyObj && typeof answerKeyObj.explanation === 'string' && answerKeyObj.explanation) ||
    (answerKeyObj && typeof answerKeyObj.model_answer === 'string' && answerKeyObj.model_answer) ||
    ''

  const subjectObj =
    r.subject && typeof r.subject === 'object' && !Array.isArray(r.subject)
      ? (r.subject as Record<string, unknown>)
      : null
  const subjectName =
    (typeof r.subject === 'string' && r.subject.trim()) ||
    (subjectObj && typeof subjectObj.display_name === 'string' && subjectObj.display_name.trim()) ||
    (subjectObj && typeof subjectObj.name === 'string' && subjectObj.name.trim()) ||
    (subjectObj && typeof subjectObj.code === 'string' && subjectObj.code.trim()) ||
    'General Studies'
  const subjectCode =
    (typeof r.subject_code === 'string' && r.subject_code.trim()) ||
    (subjectObj && typeof subjectObj.code === 'string' && subjectObj.code.trim()) ||
    toSubjectCode(subjectName)

  const groupObj =
    r.group && typeof r.group === 'object' && !Array.isArray(r.group)
      ? (r.group as Record<string, unknown>)
      : null
  const groupId =
    (typeof r.group_id === 'string' && r.group_id) ||
    (groupObj && typeof groupObj.id === 'string' && groupObj.id) ||
    null
  const groupTitle =
    (groupObj && typeof groupObj.title === 'string' && groupObj.title) || null

  const orgId =
    (typeof r.organization_id === 'string' && r.organization_id) ||
    (typeof r.org_id === 'string' && r.org_id) ||
    (typeof r.orgId === 'string' && r.orgId) ||
    'heftin-academy-test-org'

  const orgName =
    (typeof r.organization_name === 'string' && r.organization_name) ||
    (typeof r.org_name === 'string' && r.org_name) ||
    (typeof r.orgName === 'string' && r.orgName) ||
    'Heftin Academy Test Organization'

  return {
    id,
    orgId,
    orgName,
    type,
    subject: subjectName,
    subjectCode,
    topic: typeof r.topic === 'string' && r.topic.trim() ? r.topic : 'General',
    difficulty,
    prompt,
    options,
    correctIndex: Math.max(0, Math.min(correctIndex, Math.max(0, options.length - 1))),
    modelAnswer,
    marks: typeof r.marks === 'number' && Number.isFinite(r.marks) ? r.marks : 2,
    groupId,
    groupTitle,
    isPyq,
    pyqYear,
    pyqExam,
    pyqPaper,
    updatedAt:
      (typeof r.updated_at === 'string' && r.updated_at) ||
      (typeof r.updatedAt === 'string' && r.updatedAt) ||
      'Today',
  }
}

export function normalizeQuestionGroup(raw: unknown): QuestionGroup | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = typeof r.id === 'string' ? r.id : ''
  const title = typeof r.title === 'string' ? r.title : ''
  if (!id || !title) return null
  const subjectObj =
    r.subject && typeof r.subject === 'object' && !Array.isArray(r.subject)
      ? (r.subject as Record<string, unknown>)
      : null
  const subjectCode =
    (typeof r.subject_code === 'string' && r.subject_code) ||
    (subjectObj && typeof subjectObj.code === 'string' && subjectObj.code) ||
    'general_studies'
  const subjectName =
    (typeof r.subject_name === 'string' && r.subject_name) ||
    (subjectObj && typeof subjectObj.display_name === 'string' && subjectObj.display_name) ||
    subjectCode
  return {
    id,
    subject_code: subjectCode,
    subject_name: subjectName,
    title,
    passage: typeof r.passage === 'string' ? r.passage : '',
    created_at: typeof r.created_at === 'string' ? r.created_at : new Date().toISOString(),
    updated_at: typeof r.updated_at === 'string' ? r.updated_at : new Date().toISOString(),
  }
}

function toApiCreatePayload(payload: QuestionCreateIn): Record<string, unknown> {
  const isMcq = payload.question_type === 'prelims_mcq'
  const subjectCode = payload.subject_code?.trim() || toSubjectCode(payload.subject)
  return {
    subject_code: subjectCode,
    question_type: isMcq ? 'single_correct_mcq' : 'long_answer_essay',
    stem: payload.prompt.trim(),
    options: isMcq
      ? (payload.options ?? []).map((text, idx) => ({
          label: String.fromCharCode(65 + idx),
          text,
          is_correct: idx === (payload.correct_index ?? 0),
        }))
      : null,
    answer_key: isMcq
      ? {
          correct_index: payload.correct_index ?? 0,
          correct_option: String.fromCharCode(65 + (payload.correct_index ?? 0)),
          ...(payload.model_answer?.trim() ? { explanation: payload.model_answer.trim() } : {}),
        }
      : payload.model_answer?.trim()
        ? { model_answer: payload.model_answer.trim() }
        : null,
    rubric: !isMcq && payload.model_answer?.trim() ? payload.model_answer.trim() : null,
    difficulty: payload.difficulty,
    language: 'en',
    group_id: payload.group_id ?? null,
    topic: payload.topic?.trim() || null,
  }
}

function toApiUpdatePayload(payload: QuestionUpdateIn): Record<string, unknown> {
  const isMcq = payload.question_type === 'prelims_mcq'
  return {
    stem: payload.prompt.trim(),
    options: isMcq
      ? (payload.options ?? []).map((text, idx) => ({
          label: String.fromCharCode(65 + idx),
          text,
          is_correct: idx === (payload.correct_index ?? 0),
        }))
      : null,
    rubric: !isMcq && payload.model_answer?.trim() ? payload.model_answer.trim() : null,
    difficulty: payload.difficulty,
    language: 'en',
    group_id: payload.group_id ?? null,
    topic: payload.topic?.trim() || null,
  }
}

function toBankQuestion(record: QuestionRecord): BankQuestion {
  return {
    id: record.id,
    orgId: record.orgId,
    orgName: record.orgName,
    type: record.type,
    subject: record.subject,
    topic: record.topic,
    difficulty: record.difficulty,
    prompt: record.prompt,
    options: record.options,
    correctIndex: record.correctIndex,
    modelAnswer: record.modelAnswer,
    marks: record.marks,
    isPyq: record.isPyq,
    pyqYear: record.pyqYear,
    pyqExam: record.pyqExam,
    pyqPaper: record.pyqPaper,
    updatedAt: record.updatedAt,
  }
}

function fromBankQuestion(q: BankQuestion): QuestionRecord {
  return {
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
    isPyq: Boolean(q.isPyq),
    pyqYear: q.pyqYear ?? null,
    pyqExam: q.pyqExam ?? null,
    pyqPaper: q.pyqPaper ?? null,
    updatedAt: q.updatedAt,
  }
}

export const questionService = {
  async listQuestionsPage(params?: QuestionListParams): Promise<QuestionPage> {
    if (isDevSession()) {
      let items = academyWorkspaceService.listQuestions(params?.organization_id).map(fromBankQuestion)
      if (params?.subject && params.subject !== 'all') {
        items = items.filter((q) => q.subject === params.subject)
      }
      if (params?.question_type && params.question_type !== 'all') {
        items = items.filter((q) => q.type === params.question_type)
      }
      if (params?.difficulty && params.difficulty !== 'all') {
        items = items.filter((q) => q.difficulty === params.difficulty)
      }
      if (typeof params?.is_pyq === 'boolean') {
        items = items.filter((q) => q.isPyq === params.is_pyq)
      }
      if (params?.search?.trim()) {
        const qLower = params.search.trim().toLowerCase()
        items = items.filter(
          (item) =>
            item.prompt.toLowerCase().includes(qLower) ||
            item.subject.toLowerCase().includes(qLower) ||
            item.topic.toLowerCase().includes(qLower) ||
            item.orgName.toLowerCase().includes(qLower) ||
            (item.pyqExam?.toLowerCase().includes(qLower) ?? false),
        )
      }
      return { total: items.length, items }
    }

    const { data } = await api.get<unknown>('/questions/', { params })
    const unwrapped = unwrapApiData<unknown>(data)
    if (
      unwrapped &&
      typeof unwrapped === 'object' &&
      !Array.isArray(unwrapped) &&
      Array.isArray((unwrapped as { questions?: unknown }).questions)
    ) {
      const obj = unwrapped as { questions: unknown[]; total?: unknown }
      const items = obj.questions
        .map(normalizeQuestionRecord)
        .filter((item): item is QuestionRecord => item !== null)
      return {
        total: typeof obj.total === 'number' ? obj.total : items.length,
        items,
      }
    }
    const paged = extractPagedItems<unknown>(data)
    const items = paged.items
      .map(normalizeQuestionRecord)
      .filter((item): item is QuestionRecord => item !== null)
    return { total: paged.total, items }
  },

  async listQuestions(params?: QuestionListParams): Promise<QuestionRecord[]> {
    const page = await questionService.listQuestionsPage(params)
    return page.items
  },

  async createQuestion(
    payload: QuestionCreateIn,
    localMeta?: { orgId?: string; orgName?: string },
  ): Promise<QuestionRecord> {
    if (isDevSession()) {
      const created: BankQuestion = {
        id: `qb-${Date.now()}`,
        orgId: localMeta?.orgId || payload.organization_id || 'heftin-academy-test-org',
        orgName: localMeta?.orgName || 'Heftin Academy Test Organization',
        type: payload.question_type,
        subject: payload.subject.trim(),
        topic: payload.topic?.trim() || 'General',
        difficulty: payload.difficulty,
        prompt: payload.prompt.trim(),
        options: payload.question_type === 'prelims_mcq' ? (payload.options ?? []) : [],
        correctIndex: payload.correct_index ?? 0,
        modelAnswer: payload.model_answer?.trim() ?? '',
        marks: payload.marks,
        isPyq: Boolean(payload.is_pyq),
        pyqYear: payload.is_pyq ? (payload.pyq_year ?? null) : null,
        pyqExam: payload.is_pyq ? (payload.pyq_exam ?? null) : null,
        pyqPaper: payload.is_pyq ? (payload.pyq_paper ?? null) : null,
        updatedAt: 'Created today',
      }
      academyWorkspaceService.saveQuestion(created)
      return fromBankQuestion(created)
    }

    const { data } = await api.post<unknown>('/questions/', toApiCreatePayload(payload))
    const normalized = normalizeQuestionRecord(unwrapApiData<unknown>(data))
    if (!normalized) {
      throw new Error('Question API response did not include a valid question record.')
    }
    return normalized
  },

  async getQuestion(questionId: string): Promise<QuestionRecord> {
    if (isDevSession()) {
      const found = academyWorkspaceService.getQuestion(questionId)
      if (!found) {
        throw new Error('Question not found.')
      }
      return fromBankQuestion(found)
    }

    const { data } = await api.get<unknown>(`/questions/${encodeURIComponent(questionId)}`)
    const normalized = normalizeQuestionRecord(unwrapApiData<unknown>(data))
    if (!normalized) {
      throw new Error('Question not found.')
    }
    return normalized
  },

  async updateQuestion(
    questionId: string,
    payload: QuestionUpdateIn,
    localMeta?: { orgId?: string; orgName?: string },
  ): Promise<QuestionRecord> {
    if (isDevSession()) {
      const existing = academyWorkspaceService.getQuestion(questionId)
      const updated: BankQuestion = {
        id: questionId,
        orgId: localMeta?.orgId || existing?.orgId || payload.organization_id || 'heftin-academy-test-org',
        orgName: localMeta?.orgName || existing?.orgName || 'Heftin Academy Test Organization',
        type: payload.question_type,
        subject: payload.subject.trim(),
        topic: payload.topic?.trim() || 'General',
        difficulty: payload.difficulty,
        prompt: payload.prompt.trim(),
        options: payload.question_type === 'prelims_mcq' ? (payload.options ?? []) : [],
        correctIndex: payload.correct_index ?? existing?.correctIndex ?? 0,
        modelAnswer:
          payload.model_answer !== undefined
            ? payload.model_answer.trim()
            : (existing?.modelAnswer ?? ''),
        marks: payload.marks,
        isPyq: existing?.isPyq ?? false,
        pyqYear: existing?.pyqYear ?? null,
        pyqExam: existing?.pyqExam ?? null,
        pyqPaper: existing?.pyqPaper ?? null,
        updatedAt: 'Updated today',
      }
      academyWorkspaceService.saveQuestion(updated)
      return fromBankQuestion(updated)
    }

    const { data } = await api.put<unknown>(
      `/questions/${encodeURIComponent(questionId)}`,
      toApiUpdatePayload(payload),
    )
    const normalized = normalizeQuestionRecord(unwrapApiData<unknown>(data))
    if (!normalized) {
      throw new Error('Updated question response was invalid.')
    }
    return normalized
  },

  async deleteQuestion(questionId: string): Promise<void> {
    if (isDevSession()) {
      academyWorkspaceService.deleteQuestion(questionId)
      return
    }
    await api.delete(`/questions/${encodeURIComponent(questionId)}`)
  },

  async setAnswerKey(
    questionId: string,
    payload: QuestionAnswerKeyIn,
  ): Promise<QuestionRecord> {
    if (isDevSession()) {
      const updated = academyWorkspaceService.setAnswerKey(questionId, {
        correctIndex:
          typeof payload.correct_index === 'number' ? payload.correct_index : undefined,
        modelAnswer:
          typeof payload.model_answer === 'string'
            ? payload.model_answer
            : typeof payload.explanation === 'string'
              ? payload.explanation
              : undefined,
      })
      if (!updated) {
        throw new Error('Question not found.')
      }
      return fromBankQuestion(updated)
    }

    const { data } = await api.put<unknown>(
      `/questions/${encodeURIComponent(questionId)}/answer-key`,
      payload,
    )
    const normalized = normalizeQuestionRecord(unwrapApiData<unknown>(data))
    if (!normalized) {
      return questionService.getQuestion(questionId)
    }
    return normalized
  },

  async markPyq(questionId: string, payload: QuestionPyqPatchIn): Promise<QuestionRecord> {
    if (isDevSession()) {
      const updated = academyWorkspaceService.markPyq(questionId, {
        isPyq: payload.is_pyq,
        pyqYear: payload.pyq_year,
        pyqExam: payload.pyq_exam,
        pyqPaper: payload.pyq_paper,
      })
      if (!updated) {
        throw new Error('Question not found.')
      }
      return fromBankQuestion(updated)
    }

    const { data } = await api.patch<unknown>(
      `/questions/${encodeURIComponent(questionId)}/pyq`,
      payload,
    )
    const normalized = normalizeQuestionRecord(unwrapApiData<unknown>(data))
    if (!normalized) {
      return questionService.getQuestion(questionId)
    }
    return normalized
  },

  /** GET /api/v1/questions/groups -- Required right: questions.view */
  async listGroups(params?: {
    subject?: string
    skip?: number
    limit?: number
  }): Promise<QuestionGroupPage> {
    if (isDevSession()) {
      let items = readLocalGroups()
      if (params?.subject && params.subject !== 'all') {
        const sub = params.subject.trim().toLowerCase()
        items = items.filter(
          (g) =>
            g.subject_code.toLowerCase() === sub ||
            g.subject_name.toLowerCase() === sub,
        )
      }
      return { total: items.length, items }
    }

    const { data } = await api.get<unknown>('/questions/groups', { params })
    const paged = extractPagedItems<unknown>(data)
    const items = paged.items
      .map(normalizeQuestionGroup)
      .filter((item): item is QuestionGroup => item !== null)
    return { total: paged.total, items }
  },

  /** POST /api/v1/questions/groups -- Required right: questions.create */
  async createGroup(payload: QuestionGroupCreateIn): Promise<QuestionGroup> {
    if (isDevSession()) {
      const now = new Date().toISOString()
      const created: QuestionGroup = {
        id: `grp-${Date.now()}`,
        subject_code: payload.subject_code.trim(),
        subject_name: payload.subject_code
          .split(/[_-]+/)
          .filter(Boolean)
          .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
          .join(' '),
        title: payload.title.trim(),
        passage: payload.passage.trim(),
        created_at: now,
        updated_at: now,
      }
      writeLocalGroups([created, ...readLocalGroups()])
      return created
    }

    const { data } = await api.post<unknown>('/questions/groups', payload)
    const normalized = normalizeQuestionGroup(unwrapApiData<unknown>(data))
    if (!normalized) {
      throw new Error('Create group response was invalid.')
    }
    return normalized
  },

  /** GET /api/v1/questions/groups/{group_id} -- Required right: questions.view */
  async getGroup(groupId: string): Promise<QuestionGroup> {
    if (isDevSession()) {
      const found = readLocalGroups().find((g) => g.id === groupId)
      if (!found) throw new Error('Question group not found.')
      return found
    }

    const { data } = await api.get<unknown>(
      `/questions/groups/${encodeURIComponent(groupId)}`,
    )
    const normalized = normalizeQuestionGroup(unwrapApiData<unknown>(data))
    if (!normalized) throw new Error('Question group not found.')
    return normalized
  },

  /** PUT /api/v1/questions/groups/{group_id} -- Required right: questions.edit */
  async updateGroup(
    groupId: string,
    payload: QuestionGroupUpdateIn,
  ): Promise<QuestionGroup> {
    if (isDevSession()) {
      const all = readLocalGroups()
      const idx = all.findIndex((g) => g.id === groupId)
      if (idx === -1) throw new Error('Question group not found.')
      const updated: QuestionGroup = {
        ...all[idx],
        title: payload.title.trim(),
        passage: payload.passage.trim(),
        updated_at: new Date().toISOString(),
      }
      const next = [...all]
      next[idx] = updated
      writeLocalGroups(next)
      return updated
    }

    const { data } = await api.put<unknown>(
      `/questions/groups/${encodeURIComponent(groupId)}`,
      payload,
    )
    const normalized = normalizeQuestionGroup(unwrapApiData<unknown>(data))
    if (!normalized) throw new Error('Update group response was invalid.')
    return normalized
  },

  /** POST /api/v1/questions/import -- Required right: questions.import */
  async importQuestions(
    payload: QuestionImportIn,
    localMeta?: { orgId?: string; orgName?: string; subjectLabel?: string },
  ): Promise<QuestionImportResult> {
    if (isDevSession()) {
      const errors: QuestionImportRowError[] = []
      const validRows: Array<{ index: number; item: QuestionImportIn['questions'][number] }> = []

      payload.questions.forEach((item, idx) => {
        const fields: Record<string, string> = {}
        if (!item.stem || !item.stem.trim()) {
          fields.stem = 'Stem / question text is required.'
        }
        if (!item.question_type || !item.question_type.trim()) {
          fields.question_type = 'Question type is required.'
        }
        if (Object.keys(fields).length > 0) {
          errors.push({ row: idx + 1, fields })
        } else {
          validRows.push({ index: idx, item })
        }
      })

      let created = 0
      if (!payload.dry_run && errors.length === 0) {
        const subjectDisplay =
          localMeta?.subjectLabel ||
          payload.subject_code
            .split(/[_-]+/)
            .filter(Boolean)
            .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
            .join(' ')

        for (const { index, item } of validRows) {
          const normalizedType = normalizeType(item.question_type)
          const rawOpts = Array.isArray(item.options)
            ? item.options.map((opt) =>
                typeof opt === 'string'
                  ? opt
                  : opt && typeof opt === 'object' && 'text' in opt
                    ? String((opt as { text: unknown }).text ?? '')
                    : String(opt ?? ''),
              )
            : []
          const ak = item.answer_key ?? {}
          const akIdx =
            typeof ak.correct_index === 'number'
              ? ak.correct_index
              : typeof ak.correct_option === 'string'
                ? Math.max(0, letterToIndex(ak.correct_option))
                : 0
          academyWorkspaceService.saveQuestion({
            id: `qb-imp-${Date.now()}-${index}`,
            orgId: localMeta?.orgId || 'heftin-academy-test-org',
            orgName: localMeta?.orgName || 'Heftin Academy Test Organization',
            type: normalizedType,
            subject: subjectDisplay,
            topic: item.topic?.trim() || 'General',
            difficulty: item.difficulty === 'very_hard' ? 'hard' : (item.difficulty ?? 'medium'),
            prompt: item.stem.trim(),
            options: normalizedType === 'prelims_mcq' ? rawOpts : [],
            correctIndex: akIdx,
            modelAnswer:
              typeof item.rubric === 'string'
                ? item.rubric
                : typeof ak.explanation === 'string'
                  ? ak.explanation
                  : '',
            marks: normalizedType === 'prelims_mcq' ? 2 : 10,
            isPyq: Boolean(item.pyq_exam || item.pyq_year),
            pyqExam: item.pyq_exam ?? null,
            pyqYear: item.pyq_year ?? null,
            pyqPaper: null,
            updatedAt: 'Imported today',
          })
          created += 1
        }
      }

      return {
        dry_run: Boolean(payload.dry_run ?? true),
        total: payload.questions.length,
        valid: validRows.length,
        invalid: errors.length,
        errors,
        created,
      }
    }

    const { data } = await api.post<unknown>('/questions/import', payload)
    const unwrapped = unwrapApiData<QuestionImportResult>(data)
    return unwrapped
  },

  /** GET /api/v1/questions/topics -- Required right: questions.view */
  async listTopics(subjectCode: string): Promise<string[]> {
    const cleanCode = subjectCode.trim()
    if (!cleanCode) return []

    if (isDevSession()) {
      const bankTopics = academyWorkspaceService
        .listQuestions()
        .filter((q) => toSubjectCode(q.subject) === cleanCode.toLowerCase())
        .map((q) => q.topic.trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
      const syllabusTopics = SYLLABUS_TOPICS_BY_SUBJECT[cleanCode.toLowerCase()] ?? []
      return Array.from(new Set([...bankTopics, ...syllabusTopics]))
    }

    const { data } = await api.get<unknown>('/questions/topics', {
      params: { subject_code: cleanCode },
    })
    const unwrapped = unwrapApiData<unknown>(data)
    return Array.isArray(unwrapped)
      ? unwrapped.filter((item): item is string => typeof item === 'string')
      : []
  },

  toBankQuestion,
}