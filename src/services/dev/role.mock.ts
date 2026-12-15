import { devAcademyMock } from './academy.mock'
import type {
  CeilingModule,
  CreateRolePayload,
  Role,
  RoleModule,
  RoleRightsResponse,
  RoleScope,
  RoleUserSummary,
  UpdateRolePayload,
} from '@/types/roles'

export async function getRole(id: string): Promise<Role> {
  return devAcademyMock.getRole(id)
}

export async function getOrganizationCeiling(orgId?: string): Promise<CeilingModule[]> {
  return devAcademyMock.getOrganizationCeilingModules(orgId)
}

export async function getRoles(): Promise<Role[]> {
  return devAcademyMock.listRoles()
}

export async function getRoleRights(id: string): Promise<RoleRightsResponse> {
  return devAcademyMock.getRoleRights(id)
}

export async function getRoleUsers(id: string): Promise<RoleUserSummary[]> {
  return devAcademyMock.getRoleUsers(id)
}

export async function createRole(payload: CreateRolePayload): Promise<Role> {
  return devAcademyMock.createRole(payload)
}

export async function updateRole(id: string, payload: UpdateRolePayload): Promise<Role> {
  return devAcademyMock.updateRole(id, payload)
}

export async function updateRoleModules(id: string, modules: RoleModule[]) {
  return devAcademyMock.updateRoleModules(id, modules)
}

export async function updateRoleScopes(id: string, scopes: RoleScope[]): Promise<RoleScope[]> {
  return devAcademyMock.updateRoleScopes(id, scopes)
}

export async function activateRole(id: string): Promise<void> {
  devAcademyMock.setRoleActive(id, true)
}

export async function deactivateRole(id: string): Promise<void> {
  devAcademyMock.setRoleActive(id, false)
}

export async function setRoleLocked(id: string, isLocked: boolean): Promise<Role> {
  return devAcademyMock.setRoleLocked(id, isLocked)
}

export async function updateRoleLockedModules(id: string, lockedModules: string[]): Promise<string[]> {
  return devAcademyMock.updateRoleLockedModules(id, lockedModules)
}

export async function deleteRole(id: string): Promise<void> {
  devAcademyMock.deleteRole(id)
}