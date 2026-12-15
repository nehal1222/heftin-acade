
import type {
  RightOut,
  ModuleOut,
  RightBrief,
} from '@/types/catalog'

export type CustomModuleAudience = 'staff' | 'student'

export type CustomModuleStatus = 'active' | 'inactive'

export interface CustomModuleRole {
  id: string
  name: string
  display_name: string
}

export interface CustomModule {
  id: string
  module: string
  name: string
  display_name: string
  description: string | null
  audience: CustomModuleAudience
  rights: RightBrief[]
  is_active: boolean
  pending_rights: number
  used_by_roles: number
  reviewed_at?: string | null
  created_at?: string
  updated_at?: string
  roles?: CustomModuleRole[]
}

export interface CustomModuleCreatePayload {
  module: string
  name: string
  display_name: string
  description?: string | null
  audience?: CustomModuleAudience
  rights: string[]
}

export interface CustomModuleUpdatePayload {
  name?: string
  display_name: string
  description?: string | null
}

export interface CustomModuleRightsPayload {
  rights: string[]
}

export interface PendingRightsResponse {
  total: number
  items: RightOut[]
}

export interface ReviewCustomModulePayload {
  add: string[]
}

export interface CustomModuleListResponse {
  data?: CustomModule[]
  items?: CustomModule[]
}

export interface CustomModuleCatalog {
  modules: ModuleOut[]
  rights: RightOut[]
}