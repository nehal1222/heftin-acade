import type { ModuleOut } from '@/types/catalog'

export type OrgType = 'coaching' | 'school' | 'institute'

export const ORG_TYPES: ReadonlyArray<{ value: OrgType; label: string }> = [
  { value: 'coaching', label: 'Coaching' },
  { value: 'school', label: 'School' },
  { value: 'institute', label: 'Institute' },
]

export type ModuleCounts = {
  standard: number
  custom: number
}

export type OrganizationOut = {
  id: string
  account_id: string
  name: string
  slug: string
  org_type: OrgType
  is_active: boolean
  ceiling_revision: number
  modules: ModuleCounts
  created_at: string
  updated_at: string
}

export type OrgAdminIn = {
  email: string
  display_name: string
  password: string
  mobile?: string | null
  employee_id?: string | null
}

export type OrgAdminOut = {
  id?: string
  email: string
  display_name: string
  is_active?: boolean
}

export type OrgCreate = {
  name: string
  slug: string
  org_type: OrgType
  org_admin: OrgAdminIn
}

export type OrgUpdate = {
  name: string
  slug: string
  org_type: OrgType
}

export type CreateOrgResponse = {
  organization: OrganizationOut
  org_admin?: OrgAdminOut
}

export type CeilingIn = {
  expected_revision: number
  modules: string[]
}

export type CeilingOut = {
  revision: number
  subjects: ModuleOut[]
  capabilities: ModuleOut[]
  modules: string[]
}

export type ApplyBundleMode = 'replace' | 'merge'

export type ApplyBundleIn = {
  bundle_id: string
  expected_revision: number
  mode: ApplyBundleMode
}

export const ORG_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function isValidOrgSlug(slug: string): boolean {
  return ORG_SLUG_REGEX.test(slug.trim())
}