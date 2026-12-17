import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { getAccessToken } from '@/lib/storage'
import { academyWorkspaceService, type BankQuestion } from '@/services/academy-workspace.service'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  QuestionAnswerKeyIn,
  QuestionCreateIn,
  QuestionDifficulty,
  QuestionListParams,
  QuestionPage,
  QuestionPyqPatchIn,
  QuestionRecord,
  QuestionType,
  QuestionUpdateIn,
} from '@/types/question'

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
    lower === 'subjective'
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
    (typeof r.explanation === 'string' && r.explanation) ||
    (answerKeyObj && typeof answerKeyObj.explanation === 'string' && answerKeyObj.explanation) ||
    (answerKeyObj && typeof answerKeyObj.model_answer === 'string' && answerKeyObj.model_answer) ||
    ''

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
    subject: typeof r.subject === 'string' && r.subject.trim() ? r.subject : 'General Studies',
    topic: typeof r.topic === 'string' && r.topic.trim() ? r.topic : 'General',
    difficulty,
    prompt,
    options,
    correctIndex: Math.max(0, Math.min(correctIndex, Math.max(0, options.length - 1))),
    modelAnswer,
    marks: typeof r.marks === 'number' && Number.isFinite(r.marks) ? r.marks : 2,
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

    const { data } = await api.post<unknown>('/questions/', payload)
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
      payload,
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

  toBankQuestion,
}