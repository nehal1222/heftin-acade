import type {
  ContactFieldErrors,
  ContactIn,
  ContactInquiry,
} from '@/types/contact'

export const CONTACT_LIMITS = {
  name: 200,
  email: 254,
  phone: 32,
  company_name: 200,
  subject: 200,
  message: 5000,
  org_type: 100,
  city: 100,
  expected_students: 10_000_000,
  exam_families: 20,
  exam_family: 50,
  website: 500,
} as const

export const EMPTY_CONTACT_INQUIRY: ContactInquiry = {
  name: '',
  email: '',
  phone: '',
  organization: '',
  category: 'general',
  subject: '',
  message: '',
  org_type: 'coaching',
  city: '',
  expected_students: '',
  exam_families: [],
  consent: false,
  consent_version: '',
  website: '',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[0-9+()\-. ]*$/

export function validateContactInquiry(form: ContactInquiry): ContactFieldErrors {
  const errors: ContactFieldErrors = {}
  const name = form.name.trim()
  const email = form.email.trim()
  const phone = form.phone.trim()
  const organization = form.organization.trim()
  const subject = form.subject.trim()
  const message = form.message.trim()
  const city = form.city.trim()

  if (!name) errors.name = 'Please enter your full name.'
  else if (name.length > CONTACT_LIMITS.name) errors.name = `Name cannot exceed ${CONTACT_LIMITS.name} characters.`

  if (!email) errors.email = 'Please enter your email address.'
  else if (email.length > CONTACT_LIMITS.email) errors.email = `Email cannot exceed ${CONTACT_LIMITS.email} characters.`
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Please enter a valid email address.'

  if (phone.length > CONTACT_LIMITS.phone) errors.phone = `Phone cannot exceed ${CONTACT_LIMITS.phone} characters.`
  else if (phone && !PHONE_PATTERN.test(phone)) errors.phone = 'Use only numbers, spaces, +, -, parentheses or periods.'

  if (organization.length > CONTACT_LIMITS.company_name) {
    errors.organization = `Organization name cannot exceed ${CONTACT_LIMITS.company_name} characters.`
  }
  if (subject.length > CONTACT_LIMITS.subject) errors.subject = `Subject cannot exceed ${CONTACT_LIMITS.subject} characters.`

  if (!message) errors.message = 'Please enter your message or requirements.'
  else if (message.length > CONTACT_LIMITS.message) errors.message = `Message cannot exceed ${CONTACT_LIMITS.message} characters.`

  if (form.category === 'request_access') {
    if (!organization) errors.organization = 'Please enter your organization or institute name.'
    if (city.length > CONTACT_LIMITS.city) errors.city = `City cannot exceed ${CONTACT_LIMITS.city} characters.`

    const expectedStudents = Number(form.expected_students)
    if (form.expected_students && (!Number.isInteger(expectedStudents) || expectedStudents < 1 || expectedStudents > CONTACT_LIMITS.expected_students)) {
      errors.expected_students = `Enter a whole number from 1 to ${CONTACT_LIMITS.expected_students.toLocaleString('en-IN')}.`
    }

    if (form.exam_families.length > CONTACT_LIMITS.exam_families) {
      errors.exam_families = `Choose no more than ${CONTACT_LIMITS.exam_families} exam families.`
    } else if (form.exam_families.some((exam) => !exam.trim() || exam.trim().length > CONTACT_LIMITS.exam_family)) {
      errors.exam_families = `Each exam family must be 1-${CONTACT_LIMITS.exam_family} characters.`
    }
  }

  return errors
}

function optional(value: string): string | null {
  return value.trim() || null
}

export function toContactPayload(form: ContactInquiry): ContactIn {
  const expectedStudents = form.expected_students ? Number(form.expected_students) : null

  return {
    name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    message: form.message.trim(),
    category: form.category,
    phone: optional(form.phone),
    company_name: optional(form.organization),
    subject: optional(form.subject),
    org_type: form.category === 'request_access' ? optional(form.org_type) : null,
    city: form.category === 'request_access' ? optional(form.city) : null,
    expected_students: form.category === 'request_access' && Number.isInteger(expectedStudents)
      ? expectedStudents
      : null,
    exam_families: form.category === 'request_access' && form.exam_families.length
      ? form.exam_families.map((exam) => exam.trim())
      : null,
    consent: form.consent,
    consent_version: form.consent_version,
    utm_source: optional(form.utm_source ?? ''),
    utm_medium: optional(form.utm_medium ?? ''),
    utm_campaign: optional(form.utm_campaign ?? ''),
    website: optional(form.website),
  }
}

const API_TO_FORM_FIELD: Readonly<Record<string, keyof ContactInquiry>> = {
  company_name: 'organization',
}

export function mapContactFieldErrors(errors: Record<string, string>): ContactFieldErrors {
  const mapped: ContactFieldErrors = {}
  for (const [field, message] of Object.entries(errors)) {
    const target = API_TO_FORM_FIELD[field] ?? field
    if (target in EMPTY_CONTACT_INQUIRY) {
      mapped[target as keyof ContactInquiry] = message
    }
  }
  return mapped
}

const NOTICE_TEXT: Readonly<Record<string, string>> = {
  '2026-10': 'We collect your name, email and message, plus any optional contact and institute details you provide, to answer this enquiry. Heftin staff and the hosting and email providers supporting this form may process those details only for that purpose. Closed enquiries that do not proceed are deleted after 12 months; if your organization joins, the enquiry record is kept but its personal details are cleared after that period.',
}

export function getPrivacyNoticeText(version: string, owner: string, ownerEmail: string): string {
  const versionText = NOTICE_TEXT[version]
    ?? 'We use the details you provide to answer this enquiry and retain them only as described by the current privacy notice.'
  return `${versionText} ${owner} is responsible for this form. Contact ${ownerEmail} to request access, correction or erasure, or to withdraw marketing consent.`
}
