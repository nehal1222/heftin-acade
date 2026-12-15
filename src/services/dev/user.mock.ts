import { devAcademyMock } from './academy.mock'
import type {
  RoleBrief,
  UserCreate,
  UserDetail,
  UserListParams,
  UserSummary,
  UserUpdate,
} from '@/types/user'

export async function listUsers(params?: UserListParams): Promise<UserSummary[]> {
  return devAcademyMock.listUsers(params)
}

export async function getUser(id: string): Promise<UserDetail> {
  return devAcademyMock.getUser(id)
}

export async function createUser(payload: UserCreate): Promise<UserDetail> {
  return devAcademyMock.createUser(payload)
}

export async function updateUser(id: string, payload: UserUpdate): Promise<UserDetail> {
  return devAcademyMock.updateUser(id, payload)
}

export async function activateUser(id: string): Promise<UserDetail> {
  return devAcademyMock.setUserStatus(id, 'active')
}

export async function deactivateUser(id: string): Promise<UserDetail> {
  return devAcademyMock.setUserStatus(id, 'inactive')
}

export async function setPassword(id: string, password: string): Promise<void> {
  devAcademyMock.setUserPassword(id, password)
}

export async function sendResetLink(_id: string): Promise<void> {
  // Handled locally in standalone frontend mode
}

export async function getUserRole(id: string): Promise<RoleBrief | null> {
  return devAcademyMock.getUserRole(id)
}

export async function assignRole(id: string, roleId: string): Promise<void> {
  devAcademyMock.assignUserRole(id, roleId)
}

export async function revokeRole(id: string): Promise<void> {
  devAcademyMock.revokeUserRole(id)
}

export async function deleteUser(id: string): Promise<void> {
  devAcademyMock.deleteUser(id)
}