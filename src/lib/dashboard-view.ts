import { RIGHTS } from './rights.ts'
import { EXAM_NAME_FORMAT_ERROR, isValidExamName } from './exam-timer.ts'
import type { AuthAccess, RightCode } from '../types/auth.ts'
import type {
  DashboardViewKind,
  MainsValidationInput,
  PrelimsAttemptRecord,
  PrelimsAttemptResult,
  PrelimsExamInput,
  PrelimsQuestion,
  StudyMaterialInput,
  SubjectAccuracyStat,
} from '../types/dashboard.ts'

const ORG_ADMIN_MANAGEMENT_RIGHTS: readonly RightCode[] = [
  RIGHTS.USERS_VIEW,
  RIGHTS.ROLES_VIEW,
  RIGHTS.CUSTOM_MODULES_VIEW,
]

const FACULTY_STAFF_RIGHTS: readonly RightCode[] = [
  RIGHTS.TESTS_PUBLISH,
  RIGHTS.BATCHES_VIEW,
  RIGHTS.DEPARTMENTS_VIEW,
]

export function resolveDashboardView(
  access: AuthAccess,
  rights: readonly RightCode[],
): DashboardViewKind {
  if (access.heftin_admin) return 'super_admin'
  if (access.org_admin) return 'org_admin'
  if (access.student) return 'student'

  const has = (code: RightCode) => rights.includes(code)
  if (ORG_ADMIN_MANAGEMENT_RIGHTS.some(has)) return 'org_admin'
  if (FACULTY_STAFF_RIGHTS.some(has)) return 'faculty'

  return 'student'
}

export function scorePrelimsAttempt(
  questions: readonly PrelimsQuestion[],
  answers: Readonly<Record<string, number>>,
  marksPerQuestion = 2,
  negativeMark = 0.66,
): PrelimsAttemptResult {
  let correctCount = 0
  let incorrectCount = 0
  let unansweredCount = 0

  for (const question of questions) {
    const selected = answers[question.id]
    if (selected === undefined) {
      unansweredCount += 1
    } else if (selected === question.correctIndex) {
      correctCount += 1
    } else {
      incorrectCount += 1
    }
  }

  const rawScore = correctCount * marksPerQuestion - incorrectCount * negativeMark
  const score = Math.round(rawScore * 100) / 100
  const maxScore = Math.round(questions.length * marksPerQuestion * 100) / 100
  const attempted = correctCount + incorrectCount
  const accuracyPercent =
    attempted > 0 ? Math.round((correctCount / attempted) * 100) : 0

  return {
    score,
    maxScore,
    correctCount,
    incorrectCount,
    unansweredCount,
    accuracyPercent,
  }
}

export function validateMainsEvaluation(
  input: MainsValidationInput,
): Record<string, string> {
  const errors: Record<string, string> = {}

  if (!input.answerSheetRef.trim()) {
    errors.answerSheetRef = 'Answer sheet is required for validation.'
  }

  if (
    input.difficulty !== 'easy' &&
    input.difficulty !== 'medium' &&
    input.difficulty !== 'hard'
  ) {
    errors.difficulty = 'Difficulty is required (easy, medium, or hard).'
  }

  if (
    input.awardedMarks === null ||
    Number.isNaN(input.awardedMarks) ||
    input.awardedMarks < 0 ||
    input.awardedMarks > input.maxMarks
  ) {
    errors.awardedMarks = `Marks must be between 0 and ${input.maxMarks}.`
  }

  return errors
}

export function validatePrelimsExamInput(
  input: PrelimsExamInput,
): Record<string, string> {
  const errors: Record<string, string> = {}

  if (!input.title.trim()) {
    errors.title = 'Exam title is required.'
  } else if (!isValidExamName(input.title)) {
    errors.title = EXAM_NAME_FORMAT_ERROR
  }
  if (!input.subject.trim()) {
    errors.subject = 'Subject is required.'
  } else if (!isValidExamName(input.subject)) {
    errors.subject = EXAM_NAME_FORMAT_ERROR
  }
  if (input.startAt && Number.isNaN(new Date(input.startAt).getTime())) {
    errors.startAt = 'Enter a valid start date and time.'
  }
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes <= 0) {
    errors.durationMinutes = 'Duration must be greater than 0 minutes.'
  }
  if (!Number.isFinite(input.marksPerQuestion) || input.marksPerQuestion <= 0) {
    errors.marksPerQuestion = 'Marks per question must be greater than 0.'
  }
  if (!Number.isFinite(input.negativeMark) || input.negativeMark < 0) {
    errors.negativeMark = 'Negative mark cannot be negative.'
  }
  if (input.status === 'available' && input.questions.length === 0) {
    errors.questions = 'Add at least one question before making an exam available.'
  }
  for (const q of input.questions) {
    const filledOptions = q.options.filter((opt) => opt.trim().length > 0)
    if (!q.prompt.trim() || filledOptions.length < 2) {
      errors.questions = 'Every question needs a prompt and at least 2 options.'
      break
    }
    if (q.correctIndex < 0 || q.correctIndex >= q.options.length || !q.options[q.correctIndex]?.trim()) {
      errors.questions = 'Every question must have a valid correct option selected.'
      break
    }
  }

  return errors
}

export function validateStudyMaterialInput(
  input: StudyMaterialInput,
): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!input.title.trim()) errors.title = 'Title is required.'
  if (!input.subject.trim()) errors.subject = 'Subject is required.'
  if (!Number.isFinite(input.pages) || input.pages <= 0) {
    errors.pages = 'Pages must be at least 1.'
  }
  if (!input.summary.trim()) errors.summary = 'Summary is required.'
  const hasPdf = Boolean(input.hasPdfFile || input.pdfFileName || input.pdfUrl)
  if (!hasPdf) {
    errors.pdf = 'Please upload a PDF file (.pdf).'
  }
  return errors
}

export function computeSubjectAccuracy(
  attempts: readonly PrelimsAttemptRecord[],
): SubjectAccuracyStat[] {
  const totals = new Map<string, { correct: number; attempted: number }>()

  for (const attempt of attempts) {
    for (const item of attempt.subjectResults) {
      const current = totals.get(item.subject) ?? { correct: 0, attempted: 0 }
      current.correct += item.correct
      current.attempted += item.attempted
      totals.set(item.subject, current)
    }
  }

  return Array.from(totals.entries())
    .map(([subject, stat]) => ({
      subject,
      correct: stat.correct,
      attempted: stat.attempted,
      accuracyPercent:
        stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0,
    }))
    .sort((a, b) => a.accuracyPercent - b.accuracyPercent)
}
