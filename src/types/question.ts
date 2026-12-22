export type QuestionType = 'prelims_mcq' | 'mains_descriptive'
export type QuestionDifficulty = 'easy' | 'medium' | 'hard'

export interface QuestionOptionInput {
  label?: string
  text: string
  is_correct?: boolean
}

export interface QuestionListParams {
  page?: number
  page_size?: number
  search?: string
  subject?: string
  topic?: string
  difficulty?: QuestionDifficulty | string
  question_type?: QuestionType | string
  is_pyq?: boolean
  pyq_year?: number
  pyq_exam?: string
  organization_id?: string
}

export interface QuestionCreateIn {
  organization_id?: string
  subject_code?: string
  question_type: QuestionType
  subject: string
  topic?: string
  difficulty: QuestionDifficulty
  marks: number
  prompt: string
  options?: string[]
  correct_index?: number
  model_answer?: string
  group_id?: string | null
  is_pyq?: boolean
  pyq_year?: number | null
  pyq_exam?: string | null
  pyq_paper?: string | null
}

export interface QuestionUpdateIn {
  organization_id?: string
  subject_code?: string
  question_type: QuestionType
  subject: string
  topic?: string
  difficulty: QuestionDifficulty
  marks: number
  prompt: string
  options?: string[]
  correct_index?: number
  model_answer?: string
  group_id?: string | null
}

export interface QuestionAnswerKeyIn {
  correct_index?: number | null
  correct_option?: string | null
  answer_key?: string | null
  model_answer?: string | null
  explanation?: string | null
}

export interface QuestionPyqPatchIn {
  is_pyq: boolean
  pyq_year?: number | null
  pyq_exam?: string | null
  pyq_paper?: string | null
}

export interface QuestionRecord {
  id: string
  orgId: string
  orgName: string
  type: QuestionType
  subject: string
  subjectCode?: string
  topic: string
  difficulty: QuestionDifficulty
  prompt: string
  options: string[]
  correctIndex: number
  modelAnswer: string
  marks: number
  groupId?: string | null
  groupTitle?: string | null
  isPyq: boolean
  pyqYear: number | null
  pyqExam: string | null
  pyqPaper: string | null
  updatedAt: string
}

export interface QuestionPage {
  total: number
  items: QuestionRecord[]
}

export interface QuestionGroup {
  id: string
  subject_code: string
  subject_name: string
  title: string
  passage: string
  created_at: string
  updated_at: string
}

export interface QuestionGroupPage {
  total: number
  items: QuestionGroup[]
}

export interface QuestionGroupCreateIn {
  subject_code: string
  title: string
  passage: string
}

export interface QuestionGroupUpdateIn {
  title: string
  passage: string
}

export interface QuestionImportItem {
  question_type: string
  stem: string
  options?: unknown[] | Record<string, unknown> | null
  answer_key?: Record<string, unknown> | null
  rubric?: string | null
  difficulty?: QuestionDifficulty | 'very_hard'
  language?: string
  pyq_exam?: string | null
  pyq_year?: number | null
  topic?: string | null
}

export interface QuestionImportIn {
  subject_code: string
  dry_run?: boolean
  questions: QuestionImportItem[]
}

export interface QuestionImportRowError {
  row: number
  fields: Record<string, string>
}

export interface QuestionImportResult {
  dry_run: boolean
  total: number
  valid: number
  invalid: number
  errors: QuestionImportRowError[]
  created: number
}