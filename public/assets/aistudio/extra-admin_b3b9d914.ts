export type ExtraAdminType =
  | 'exam_admin'
  | 'evaluation_admin'
  | 'user_admin'

// Organization ceiling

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
  kind: 'subject' | 'capability' | 'platform'
  display_name: string
  description: string | null
  subject_bound: boolean
  sort_order: number
  is_active: boolean
  levels: CeilingLevel[]
}

// OrganizationAdmin tenant ceiling response
export type OrganizationCeiling = {
  total: number
  items: CeilingModule[]
}

// Platform-admin organization ceiling response
export type PlatformOrganizationCeiling = {
  revision: number
  subjects: CeilingModule[]
  capabilities: CeilingModule[]
}

// Organization list

export type OrganizationListItem = {
  id: string
  account_id: string
  name: string
  slug: string
  org_type: string
  is_active: boolean
  ceiling_revision: number
  modules: {
    subjects: number
    capabilities: number
  }
  created_at: string
  updated_at: string
}
export type OrganizationListResponse = {
  total: number
  items: OrganizationListItem[]
}

// Role creation request

export type RoleModuleIn =
  | {
      module: string
      level: string
      custom_module_id: null
    }
  | {
      module: string
      level: null
      custom_module_id: string
    }

export type RoleScopeIn = {
  type: string
  id: string
}

export type CreateExtraAdminRoleRequest = {
  name: string
  display_name: string
  description: string | null
  audience: 'staff'
  modules: RoleModuleIn[]
  scopes: RoleScopeIn[]
}

// Role creation response

export type CreateExtraAdminRoleResponse = {
  id: string
  name?: string
  display_name?: string
  description?: string
  audience?: 'staff' | 'student'
  is_system?: boolean
  is_active?: boolean
  modules?: RoleModuleIn[]
  scopes?: RoleScopeIn[]
  user_count?: number
  rights?: CeilingRight[]
  created_at?: string
  updated_at?: string
}

// User creation request

export type CreateExtraAdminUserRequest = {
  display_name: string
  email: string
  mobile?: string | null
  employee_id?: string | null
  password: string
  role_id: string
}

// User creation response

export type CreateExtraAdminUserResponse = {
  id: string
  email: string
  display_name: string
  mobile: string | null
  employee_id: string | null
  status: string
  must_change_password: boolean
  password_change_due_at: string | null
  role: {
    id: string
    name: string
    display_name: string
  } | null
  created_at: string
  updated_at: string
}
