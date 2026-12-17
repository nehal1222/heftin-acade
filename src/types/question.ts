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
  question_type: QuestionType
  subject: string
  topic?: string
  difficulty: QuestionDifficulty
  marks: number
  prompt: string
  options?: string[]
  correct_index?: number
  model_answer?: string
  is_pyq?: boolean
  pyq_year?: number | null
  pyq_exam?: string | null
  pyq_paper?: string | null
}

export interface QuestionUpdateIn {
  organization_id?: string
  question_type: QuestionType
  subject: string
  topic?: string
  difficulty: QuestionDifficulty
  marks: number
  prompt: string
  options?: string[]
  correct_index?: number
  model_answer?: string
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
  topic: string
  difficulty: QuestionDifficulty
  prompt: string
  options: string[]
  correctIndex: number
  modelAnswer: string
  marks: number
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