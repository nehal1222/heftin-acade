export const PAPER_CODE_PATTERN = /^[A-Z]{2,8}(?:-[A-Z0-9]{1,8})*$/

export const PAPER_CODE_FORMAT_HINT =
  'Uppercase code with hyphens (e.g. GS-II, OPT-01, CSAT-02)'

export const PAPER_CODE_FORMAT_ERROR =
  'Invalid paper code format. Use uppercase letters/digits with hyphens (e.g. GS-II, OPT-01, ESSAY).'

export const EXAM_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9\s&(),.'\-/:\u2014]{1,119}$/

export const EXAM_NAME_FORMAT_HINT =
  '2-120 characters starting with a letter or number (e.g. Indian Polity & Governance)'

export const EXAM_NAME_FORMAT_ERROR =
  'Use 2-120 valid characters starting with a letter or number (e.g. Indian Polity & Governance).'

export function normalizePaperCode(value: string): string {
  return value.trim().toUpperCase()
}

export function isValidPaperCode(value: string | null | undefined): boolean {
  const clean = normalizePaperCode(value ?? '')
  if (!clean) return false
  return PAPER_CODE_PATTERN.test(clean)
}

export function isValidExamName(value: string | null | undefined): boolean {
  const clean = value?.trim() ?? ''
  if (clean.length < 2 || clean.length > 120) return false
  if (!/[A-Za-z]/.test(clean)) return false
  return EXAM_NAME_PATTERN.test(clean)
}

export function toDateTimeLocalValue(value?: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function isFutureDateTime(value?: string, nowMs = Date.now()): boolean {
  if (!value) return false
  const ts = new Date(value).getTime()
  if (Number.isNaN(ts)) return false
  return ts > nowMs
}

export function formatExamStartDateTime(value?: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatCountdown(
  targetIso?: string,
  nowMs = Date.now(),
): { remainingMs: number; label: string; hasStarted: boolean } {
  if (!targetIso) {
    return { remainingMs: 0, label: '', hasStarted: true }
  }
  const targetMs = new Date(targetIso).getTime()
  if (Number.isNaN(targetMs)) {
    return { remainingMs: 0, label: '', hasStarted: true }
  }
  const remainingMs = targetMs - nowMs
  if (remainingMs <= 0) {
    return { remainingMs: 0, label: 'Started', hasStarted: true }
  }

  const totalSeconds = Math.floor(remainingMs / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')

  const timePart = `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
  const label = days > 0 ? `Starts in ${days}d ${timePart}` : `Starts in ${timePart}`
  return { remainingMs, label, hasStarted: false }
}

export function resolveMainsEffectiveStatus(
  exam: { status: 'published' | 'scheduled' | 'closed'; startAt?: string },
  nowMs = Date.now(),
): 'published' | 'scheduled' | 'closed' {
  if (exam.status === 'closed') return 'closed'
  if (exam.startAt) {
    const startMs = new Date(exam.startAt).getTime()
    if (!Number.isNaN(startMs)) {
      if (startMs > nowMs) return 'scheduled'
      if (exam.status === 'scheduled') return 'published'
    }
  }
  return exam.status
}

export function resolvePrelimsEffectiveStatus(
  exam: { status: 'available' | 'upcoming' | 'completed'; startAt?: string },
  nowMs = Date.now(),
): 'available' | 'upcoming' | 'completed' {
  if (exam.status === 'completed') return 'completed'
  if (exam.startAt) {
    const startMs = new Date(exam.startAt).getTime()
    if (!Number.isNaN(startMs)) {
      if (startMs > nowMs) return 'upcoming'
      if (exam.status === 'upcoming') return 'available'
    }
  }
  return exam.status
}
