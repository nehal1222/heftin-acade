export type RoleAudience = 'staff' | 'student'

export type ScopeType = 'department' | 'batch'

export type RoleListFilters = {
  audience?: RoleAudience | ''
  is_active?: boolean | ''
  module?: string
  right_code?: string
}

export type RoleScope = {
  type: ScopeType
  id: string
  name?: string | null
}

export type RoleScopeInput = RoleScope

export type ScopesIn = {
  scopes: RoleScope[]
}

export type RoleModule = {
  module: string
  level: string | null
  custom_module_id: string | null
}

export type RoleModulesIn = {
  modules: RoleModule[]
}

export type CeilingRight = {
  code: string
  display_name: string
}

export type CeilingLevel = {
  code: string
  display_name: string
  rank: number
  audience: string
  adds: CeilingRight[]
}

export type CeilingModule = {
  code: string
  kind: string
  display_name: string
  description: string | null
  subject_bound: boolean
  sort_order: number
  is_active: boolean
  levels: CeilingLevel[]
}

export type OrganizationCeiling = {
  revision: number
  subjects: CeilingModule[]
  capabilities: CeilingModule[]
}

export type OrganizationModulesResponse = {
  total: number
  items: CeilingModule[]
}

export type Role = {
  id: string
  name: string
  display_name: string
  description: string | null
  audience: RoleAudience
  is_system: boolean
  is_active: boolean
  is_locked?: boolean
  locked_modules?: string[]
  modules: RoleModule[]
  scopes: RoleScope[]
  user_count: number
  created_at: string
  updated_at: string
}

export type RoleDetail = Role & {
  rights: RoleRightGroup[]
}

export type RoleBrief = {
  id: string
  name: string
  display_name: string
}

export type RoleRightBrief = {
  code: string
  display_name: string
}

export type RoleRightGroup = {
  module: {
    code: string
    display_name: string
  }
  level: {
    code: string
    display_name: string
  } | null
  custom_module: {
    id: string
    name: string
    display_name: string
  } | null
  rights: RoleRightBrief[]
}

export type RoleRightsResponse = {
  role: RoleBrief
  items: RoleRightGroup[]
}

export type RoleUserSummary = {
  id: string
  email: string
  display_name: string
  employee_id: string | null
  status: string
  role: RoleBrief | null
}

export type CreateRolePayload = {
  name: string
  display_name: string
  description?: string | null
  audience: RoleAudience
  modules: RoleModule[]
  scopes: RoleScope[]
  is_locked?: boolean
  locked_modules?: string[]
}

export type UpdateRolePayload = {
  name?: string
  display_name: string
  description?: string | null
  audience?: RoleAudience
  is_locked?: boolean
  locked_modules?: string[]
}

export type RoleTemplate = {
  id: string
  title: string
  name: string
  display_name: string
  description: string
  recommendedModules: RoleModule[]
}