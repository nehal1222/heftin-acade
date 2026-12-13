export type OrganizationRecord = {
  id: string
  account_id?: string
  name: string
  slug?: string
  org_type?: string
  is_active?: boolean
  ceiling_revision?: number
  status?: string
  exam_focus?: string
}

export type ModuleRecord = {
  id: string
  code: string
  display_name: string
  kind?: 'subject' | 'capability' | string
  description?: string | null
  subject_bound?: boolean
  sort_order?: number
  is_active: boolean
  category?: string | null
  /** @deprecated Legacy alias preserved for compatibility; prefer display_name */
  name?: string
  /** @deprecated Legacy alias preserved for compatibility; prefer is_active */
  enabled?: boolean
}

export type CeilingModuleItem = {
  code: string
  display_name: string
  kind: 'subject' | 'capability' | string
  is_active: boolean
}

export type OrganizationCeiling = {
  org_id: string
  revision: number
  subjects: CeilingModuleItem[]
  capabilities: CeilingModuleItem[]
  modules: CeilingModuleItem[]
}
