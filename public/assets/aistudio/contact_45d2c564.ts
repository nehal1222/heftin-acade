export type ContactCategory = 'request_access' | 'demo' | 'support' | 'general'
export type InquiryCategory = ContactCategory
export type OrganizationType = 'coaching' | 'school' | 'institute' | 'other'
export type ContactStatus = 'new' | 'contacted' | 'closed'
export type ContactOutcome = 'approved' | 'rejected' | 'none'

export interface ContactIn {
  name: string
  email: string
  message: string
  category: ContactCategory
  phone?: string | null
  company_name?: string | null
  subject?: string | null
  org_type?: string | null
  city?: string | null
  expected_students?: number | null
  exam_families?: string[] | null
  consent: boolean
  consent_version: string
  utm_source?: string | null
  utm_medium?: string | null
  utm_campaign?: string | null
  website?: string | null
}

export interface ContactAccepted {
  message: string
}

/** UI state for the public enquiry form. */
export interface ContactInquiry {
  name: string
  email: string
  phone: string
  organization: string
  category: ContactCategory
  subject: string
  message: string
  org_type: OrganizationType
  city: string
  expected_students: string
  exam_families: string[]
  consent: boolean
  consent_version: string
  website: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
}

export type ContactResponse = ContactAccepted

export type ContactFieldErrors = Partial<Record<keyof ContactInquiry, string>>

export interface LeadSummary {
  id: string
  name: string | null
  email: string | null
  phone: string | null
  company_name: string | null
  category: ContactCategory
  status: ContactStatus
  created_at: string
}

export interface LeadDetail extends LeadSummary {
  subject: string | null
  message: string | null
  org_type: string | null
  city: string | null
  expected_students: number | null
  exam_families: string[] | null
  consent: boolean
  consent_version: string | null
  internal_notes: string | null
  outcome: ContactOutcome | null
  created_account_id: string | null
  closed_at: string | null
  erased_at: string | null
  updated_at: string
}

export interface ContactUpdate {
  status?: ContactStatus | null
  internal_notes?: string | null
  outcome?: ContactOutcome | null
}

export interface PrivacyNoticeOut {
  version: string
  owner: string
  owner_email: string
}
