export type BundleModule = {
  code: string
  display_name: string
  kind: string
}

export type BundleOut = {
  id: string
  name: string
  description: string | null
  modules: BundleModule[]
  is_active: boolean
  created_at: string
  updated_at: string
}

export type BundleIn = {
  name: string
  description?: string | null
  module_codes: string[]
}

export type BundleCopyIn = {
  name: string
}

export type BundleFromOrgIn = {
  name: string
  description?: string | null
}

export type BundleListParams = {
  is_active?: boolean
  search?: string
  skip?: number
  limit?: number
}

export type BundlePage = {
  total: number
  items: BundleOut[]
}

export type ApplyBundleMode = 'replace' | 'merge'

export type ApplyBundleIn = {
  bundle_id: string
  expected_revision: number
  mode: ApplyBundleMode
}
