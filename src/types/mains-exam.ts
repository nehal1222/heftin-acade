export type MainsExamStatus = 'published' | 'scheduled' | 'closed'

export type MainsSubmissionStatus = 'submitted' | 'under_review' | 'evaluated'

export interface MainsQuestion {
  id: string
  prompt: string
  subject: string
  maxMarks: number
  wordLimit: number
  modelPoints: string
}

export interface MainsExam {
  id: string
  title: string
  paperCode: string
  subject: string
  durationMinutes: number
  totalMarks: number
  dueDate: string
  instructions: string
  status: MainsExamStatus
  questions: MainsQuestion[]
  createdAt: string
}

export interface AnswerSheetFile {
  id: string
  name: string
  mimeType: string
  sizeBytes: number
  uploadedAt: string
  previewUrl?: string
}

export interface MainsSubmission {
  id: string
  examId: string
  studentId: string
  studentName: string
  studentEmail: string
  submittedAt: string
  files: AnswerSheetFile[]
  candidateNotes: string
  status: MainsSubmissionStatus
  questionScores?: Record<string, number>
  totalScore?: number
  evaluatorName?: string
  evaluatorFeedback?: string
  evaluatedAt?: string
}
