export const EXAM_FAMILIES = [
  'UPSC CSE',
  'State PSC',
  'JEE Main & Advanced',
  'NEET UG',
  'SSC CGL',
  'Banking & RBI',
] as const

export const TARGET_YEARS = ['2026', '2027', '2028', '2029'] as const

export const INDIVIDUAL_SUBJECT_OPTIONS = [
  'General Studies',
  'Indian Polity',
  'Economy',
  'History & Culture',
  'Geography & Environment',
  'Science & Tech',
  'Ethics & Essay',
  'CSAT / Aptitude',
] as const

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateIndividualAccountStep(input: {
  full_name: string
  email: string
  mobile?: string
  password: string
  confirm_password: string
  accepted_terms: boolean
}): Record<string, string> {
  const errors: Record<string, string> = {}

  if (input.full_name.trim().length < 2) {
    errors.full_name = 'Enter your full name (at least 2 characters).'
  }

  if (!input.email.trim() || !EMAIL_PATTERN.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }

  if (input.mobile && input.mobile.trim()) {
    const digits = input.mobile.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 15) {
      errors.mobile = 'Enter a valid 10 to 15 digit mobile number.'
    }
  }

  if (input.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.'
  } else if (!/[A-Za-z]/.test(input.password) || !/\d/.test(input.password)) {
    errors.password = 'Password must include both a letter and a number.'
  }

  if (input.confirm_password !== input.password) {
    errors.confirm_password = 'Passwords do not match.'
  }

  if (!input.accepted_terms) {
    errors.accepted_terms = 'Accept the Terms of Service and Privacy Policy to continue.'
  }

  return errors
}

export function validateVerificationCode(code: string): string | null {
  const cleaned = code.trim()
  if (!/^\d{6}$/.test(cleaned)) {
    return 'Enter the 6-digit verification code sent to your email.'
  }
  return null
}

export function validateLearnerProfileStep(input: {
  target_exam: string
  target_year: string
  preferred_subjects: readonly string[]
  study_hours_per_week: number
  city: string
}): Record<string, string> {
  const errors: Record<string, string> = {}

  if (!input.target_exam.trim()) {
    errors.target_exam = 'Select your target examination.'
  }
  if (!input.target_year.trim()) {
    errors.target_year = 'Select your target attempt year.'
  }
  if (input.preferred_subjects.length === 0) {
    errors.preferred_subjects = 'Pick at least one subject area.'
  }
  if (
    !Number.isFinite(input.study_hours_per_week) ||
    input.study_hours_per_week < 1 ||
    input.study_hours_per_week > 100
  ) {
    errors.study_hours_per_week = 'Weekly study hours must be between 1 and 100.'
  }
  if (input.city.trim().length < 2) {
    errors.city = 'Enter your city or town.'
  }

  return errors
}
