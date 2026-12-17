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