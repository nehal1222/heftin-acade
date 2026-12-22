import type {
  QuestionDifficulty,
  QuestionRecord,
  QuestionType,
} from '@/types/question'

export interface LearningPyqListParams {
  page?: number
  page_size?: number
  limit?: number
  offset?: number
  skip?: number
  search?: string
  subject?: string
  topic?: string
  difficulty?: QuestionDifficulty | string
  question_type?: QuestionType | string
  pyq_year?: number
  year?: number
  pyq_exam?: string
  exam?: string
  pyq_paper?: string
  paper?: string
  organization_id?: string
}

export interface LearningPyqFacets {
  years: number[]
  exams: string[]
  subjects: string[]
}

export interface LearningPyqPage {
  total: number
  page: number
  pageSize: number
  items: QuestionRecord[]
  facets: LearningPyqFacets
}

export type LearningTestKind = 'sample' | 'combined' | 'mock'

export interface LearningTest {
  test_id: string
  version: number
  title: string
  kind: LearningTestKind
  subject_code: string | null
  opens_at: string
  closes_at: string
  last_start_at: string
  status: string
  duration_minutes: number
  proctoring_level: string
  attempt_status: string | null
  results_released: boolean
}

export interface LearningTestPage {
  total: number
  items: LearningTest[]
}

export interface LearningTestStartIn {
  notice_version?: string | null
}

export interface AttemptProctoring {
  level: string
  snapshot_interval_seconds: number | null
  camera_warnings: number
  warnings_allowed: number
  paused: boolean
}

export interface AttemptQuestion {
  question_id?: string
  id?: string
  order_index?: number
  stem?: string
  prompt?: string
  question_type?: string
  options?: Array<string | { label?: string; text?: string; value?: string }> | null
  marks?: number
  negative_marks?: number
}

export interface AttemptSection {
  order_index: number
  title: string
  kind: string
  subject_code: string
  questions: AttemptQuestion[]
}

export interface SavedAnswer {
  response: unknown
  revision: number
}

export interface AttemptOut {
  attempt_id: string
  attempt_no: number
  status: string
  started_at: string
  deadline_at: string
  submitted_at: string | null
  server_time: string
  proctoring: AttemptProctoring
  sections: AttemptSection[]
  answers: Record<string, SavedAnswer>
}
