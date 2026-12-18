import type { OrganizationOut } from './organization'
import type { ModuleOut } from './catalog'
import type { UserSummary } from './user'
import type { Role } from './roles'
import type { Department } from '../services/department.service'
import type { Batch } from '../services/batch.service'
import type { CustomModule } from './custom-modules'
import type { ContactCategory, ContactStatus } from './contact'

export type DashboardViewKind = 'super_admin' | 'org_admin' | 'faculty' | 'student'

export interface DashboardLeadItem {
  id: string
  name: string
  email: string
  organization: string
  category: ContactCategory | string
  status: ContactStatus | string
  createdAt: string | null
  erasedAt?: string | null
  isErased?: boolean
}

export interface SuperAdminOverviewData {
  organizations: OrganizationOut[]
  modules: ModuleOut[]
  leads: DashboardLeadItem[]
  leadsTotal: number
  leadsForbidden: boolean
}

export interface OrgAdminOverviewData {
  users: UserSummary[]
  roles: Role[]
  departments: Department[]
  batches: Batch[]
  customModules: CustomModule[]
}

export interface FacultyOverviewData {
  batches: Batch[]
  departments: Department[]
  submissions: MainsSubmission[]
}

export interface PrelimsQuestion {
  id: string
  subject: string
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface PrelimsExam {
  id: string
  orgId?: string
  orgName?: string
  title: string
  subject: string
  durationMinutes: number
  marksPerQuestion: number
  negativeMark: number
  scheduledFor: string
  startAt?: string
  status: 'available' | 'upcoming' | 'completed'
  lastScore?: {
    score: number
    maxScore: number
    accuracyPercent: number
  }
  questions: PrelimsQuestion[]
}

export interface PrelimsExamInput {
  title: string
  subject: string
  durationMinutes: number
  marksPerQuestion: number
  negativeMark: number
  scheduledFor: string
  startAt?: string
  status: 'available' | 'upcoming'
  questions: PrelimsQuestion[]
}

export interface PrelimsAttemptResult {
  score: number
  maxScore: number
  correctCount: number
  incorrectCount: number
  unansweredCount: number
  accuracyPercent: number
}

export interface PrelimsAttemptRecord {
  id: string
  examId: string
  examTitle: string
  submittedAt: string
  score: number
  maxScore: number
  accuracyPercent: number
  subjectResults: Array<{
    subject: string
    correct: number
    attempted: number
  }>
}

export interface SubjectAccuracyStat {
  subject: string
  correct: number
  attempted: number
  accuracyPercent: number
}

export type MainsDifficulty = 'easy' | 'medium' | 'hard'

export interface MainsSubmission {
  id: string
  studentName: string
  batchName: string
  paperTitle: string
  submittedAt: string
  maxMarks: number
  answerSheetRef: string
  answerSheetExcerpt: string
  answerKeyRef: string
  difficulty: MainsDifficulty | ''
  status: 'pending' | 'graded'
  awardedMarks: number | null
  feedback: string
}

export interface MainsValidationInput {
  answerSheetRef: string
  answerKeyRef?: string
  difficulty: MainsDifficulty | ''
  awardedMarks: number | null
  maxMarks: number
}

export interface StudyMaterialItem {
  id: string
  title: string
  subject: string
  pages: number
  updatedAt: string
  summary: string
  sections: string[]
  pdfFileName?: string
  pdfSizeBytes?: number
  pdfMimeType?: string
  pdfUrl?: string
}

export interface StudyMaterialInput {
  title: string
  subject: string
  pages: number
  summary: string
  sections: string[]
  pdfFileName?: string
  pdfSizeBytes?: number
  pdfUrl?: string
  hasPdfFile?: boolean
}

export interface StudentStudyGoal {
  targetExam: string
  dailyMinutes: number
}
