import { APP_ENV } from './env.ts'
import type { MainsQuestion } from '../types/mains-exam.ts'

export const ALLOWED_ANSWER_SHEET_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export const ALLOWED_ANSWER_SHEET_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'] as const

export const MAX_ANSWER_SHEET_FILES = 12

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function validateAnswerSheetFile(
  file: { name: string; type: string; size: number },
  maxMb = APP_ENV.maxUploadMb,
): string | null {
  const name = file.name.trim().toLowerCase()
  const mime = file.type.trim().toLowerCase()
  const hasAllowedExtension = ALLOWED_ANSWER_SHEET_EXTENSIONS.some((ext) => name.endsWith(ext))
  const hasAllowedMime = (ALLOWED_ANSWER_SHEET_MIME_TYPES as readonly string[]).includes(mime)

  if (!hasAllowedMime && !hasAllowedExtension) {
    return `"${file.name}" is not supported. Upload PDF, JPG, PNG, or WEBP answer sheets.`
  }

  if (file.size <= 0) {
    return `"${file.name}" is empty.`
  }

  const maxBytes = maxMb * 1024 * 1024
  if (file.size > maxBytes) {
    return `"${file.name}" exceeds the ${maxMb} MB per-file upload limit.`
  }

  return null
}

export function calculateMainsTotalMarks(questions: readonly Pick<MainsQuestion, 'maxMarks'>[]): number {
  return questions.reduce((sum, q) => sum + (Number.isFinite(q.maxMarks) && q.maxMarks > 0 ? q.maxMarks : 0), 0)
}

export function validateMainsExamInput(input: {
  title: string
  paperCode: string
  subject: string
  durationMinutes: number
  questions: readonly MainsQuestion[]
}): Record<string, string> {
  const errors: Record<string, string> = {}

  if (!input.title.trim()) errors.title = 'Enter a Mains paper title.'
  if (!input.paperCode.trim()) errors.paperCode = 'Enter a paper code (e.g. GS-II).'
  if (!input.subject.trim()) errors.subject = 'Enter a subject or paper theme.'
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes < 15) {
    errors.durationMinutes = 'Duration must be at least 15 minutes.'
  }

  if (!input.questions.length) {
    errors.questions = 'Add at least one subjective question.'
  } else {
    for (let i = 0; i < input.questions.length; i += 1) {
      const q = input.questions[i]
      if (!q.prompt.trim()) {
        errors.questions = `Question ${i + 1} needs a question statement.`
        break
      }
      if (!Number.isFinite(q.maxMarks) || q.maxMarks <= 0) {
        errors.questions = `Question ${i + 1} must have positive maximum marks.`
        break
      }
      if (!Number.isFinite(q.wordLimit) || q.wordLimit < 50) {
        errors.questions = `Question ${i + 1} word limit must be at least 50 words.`
        break
      }
    }
  }

  return errors
}

export function evaluateMainsRubric(
  questions: readonly Pick<MainsQuestion, 'id' | 'maxMarks'>[],
  scores: Record<string, number>,
): { total: number; maxTotal: number; percentage: number; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  let total = 0
  const maxTotal = calculateMainsTotalMarks(questions)

  for (const q of questions) {
    const raw = scores[q.id]
    if (raw === undefined || !Number.isFinite(raw)) {
      errors[q.id] = 'Enter marks for this question.'
      continue
    }
    if (raw < 0 || raw > q.maxMarks) {
      errors[q.id] = `Marks must be between 0 and ${q.maxMarks}.`
      continue
    }
    total += raw
  }

  const roundedTotal = Math.round(total * 100) / 100
  const percentage = maxTotal > 0 ? Math.round((roundedTotal / maxTotal) * 1000) / 10 : 0

  return {
    total: roundedTotal,
    maxTotal,
    percentage,
    errors,
  }
}
