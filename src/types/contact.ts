export type ContactCategory = 'request_access' | 'demo' | 'support' | 'general'
export type InquiryCategory = ContactCategory
export type OrganizationType = 'coaching' | 'school' | 'institute' | 'other'
export type ContactStatus = 'new' | 'contacted' | 'closed'
export type ContactOutcome = 'approved' | 'rejected' | 'none'
export type LeadActivityKind = 'note' | 'follow_up'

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
  id?: string
  lead_id?: string
}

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

export interface LeadAssignee {
  id: string
  display_name: string
  email?: string | null
}

export interface LeadSummaryMetrics {
  total?: number
  new?: number
  contacted?: number
  closed?: number
  erased?: number
  deleted?: number
  unassigned?: number
  follow_ups_due?: number
  by_status?: Record<string, number>
  [key: string]: unknown
}

export interface LeadSummary {
  id: string
  name: string | null
  email: string | null
  phone: string | null
  company_name: string | null
  category: ContactCategory
  status: ContactStatus
  version?: number
  allowed_transitions?: ContactStatus[]
  erased_at?: string | null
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
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  internal_notes: string | null
  follow_up_at: string | null
  version: number
  allowed_transitions: ContactStatus[]
  outcome: ContactOutcome | null
  created_account_id: string | null
  assigned_to: LeadAssignee | null
  closed_at: string | null
  erased_at: string | null
  updated_at: string
}

export interface ContactUpdate {
  expected_version: number
  status?: ContactStatus | null
  internal_notes?: string | null
  outcome?: ContactOutcome | null
  assigned_to?: string | null
  follow_up_at?: string | null
}

export interface CreateLeadActivityIn {
  kind: LeadActivityKind
  text: string
  follow_up_at?: string | null
  expected_version: number
}

export interface LeadActivityOut {
  id: string
  contact_id: string
  kind: string
  actor_id: string
  actor_name?: string | null
  actor?: {
    id?: string
    display_name?: string | null
    name?: string | null
  } | null
  data: Record<string, unknown>
  created_at: string
}

export interface PrivacyNoticeOut {
  version: string
  owner: string
  owner_email: string
}