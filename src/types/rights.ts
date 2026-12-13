export type PlatformOrganization = {
  id: string
  account_id: string
  name: string
}

export type PlatformModule = {
  code: string
  kind: string
  display_name: string
  description: string | null
  subject_bound: boolean
  sort_order: number
  is_active: boolean
  levels: Array<{
    code: string
    display_name: string
    rank: number
    audience: string
    adds: Array<{
      code: string
      display_name: string
    }>
  }>
}

export type OrganizationCeiling = {
  org_id: string
  modules: string[]
  revision: number
}

export type ReplaceOrganizationCeilingRequest = {
  modules: string[]
  expected_revision: number
}
