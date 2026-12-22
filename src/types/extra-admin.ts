export type ExtraAdminType =
  | 'hod'
  | 'teacher'
  | 'invigilator'
  | 'exam_coordinator'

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

export type OrganizationCeiling = {
  total: number
  items: CeilingModule[]
}

export type PlatformOrganizationCeiling = {
  revision: number
  subjects: CeilingModule[]
  capabilities: CeilingModule[]
}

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

export type CreateExtraAdminUserRequest = {
  display_name: string
  email: string
  mobile?: string | null
  employee_id?: string | null
  password: string
  role_id: string
}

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

export type StaffTeachingAssignment = {
  batchId: string
  schedule: string
}

export type StaffFacultyMeta = {
  qualification?: string
  experience?: string
  departmentName?: string
  teachingAssignments: StaffTeachingAssignment[]
}