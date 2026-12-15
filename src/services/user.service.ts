import api from '@/lib/axios'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  PasswordIn,
  RoleAssignIn,
  RoleBrief,
  UserCreate,
  UserDetail,
  UserListParams,
  UserSummary,
  UserUpdate,
} from '@/types/user'
import { listAll } from '@/lib/pagination'
import { userBasePath } from '@/lib/service-paths'

export const userService = {
  async listUsers(params?: UserListParams, orgId?: string): Promise<UserSummary[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.listUsers(params)
    }

    return listAll(async (skip, limit) => {
      const { data } = await api.get<
        UserSummary[] | { total?: number; items?: UserSummary[]; data?: UserSummary[] }
      >(`${userBasePath(orgId)}${orgId ? '' : '/'}`, {
        params: { ...params, skip, limit },
      })
      const items = Array.isArray(data)
        ? data
        : Array.isArray(data.items)
          ? data.items
          : Array.isArray(data.data)
            ? data.data
            : []
      return {
        items,
        total: Array.isArray(data) ? items.length : data.total ?? items.length,
      }
    })
  },

  async getUser(id: string, orgId?: string): Promise<UserDetail> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.getUser(id)
    }

    const { data } = await api.get<UserDetail | { data: UserDetail }>(
      `${userBasePath(orgId)}/${id}`,
    )
    return data && typeof data === 'object' && 'data' in data
      ? (data.data as UserDetail)
      : (data as UserDetail)
  },

  async createUser(payload: UserCreate, orgId?: string): Promise<UserDetail> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.createUser(payload)
    }

    const { data } = await api.post<UserDetail | { data: UserDetail }>(
      `${userBasePath(orgId)}${orgId ? '' : '/'}`,
      payload,
    )
    return data && typeof data === 'object' && 'data' in data
      ? (data.data as UserDetail)
      : (data as UserDetail)
  },

  async updateUser(id: string, payload: UserUpdate, orgId?: string): Promise<UserDetail> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.updateUser(id, payload)
    }

    const { data } = await api.put<UserDetail | { data: UserDetail }>(
      `${userBasePath(orgId)}/${id}`,
      payload,
    )
    return data && typeof data === 'object' && 'data' in data
      ? (data.data as UserDetail)
      : (data as UserDetail)
  },

  async activateUser(id: string, orgId?: string): Promise<UserDetail> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.activateUser(id)
    }

    const { data } = await api.patch<UserDetail | { data: UserDetail }>(
      `${userBasePath(orgId)}/${id}/activate`,
    )
    return data && typeof data === 'object' && 'data' in data
      ? (data.data as UserDetail)
      : (data as UserDetail)
  },

  async deactivateUser(id: string, orgId?: string): Promise<UserDetail> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.deactivateUser(id)
    }

    const { data } = await api.patch<UserDetail | { data: UserDetail }>(
      `${userBasePath(orgId)}/${id}/deactivate`,
    )
    return data && typeof data === 'object' && 'data' in data
      ? (data.data as UserDetail)
      : (data as UserDetail)
  },

  async setPassword(id: string, password: string, orgId?: string): Promise<void> {
    const payload: PasswordIn = { password }
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.setPassword(id, password)
    }

    await api.put(`${userBasePath(orgId)}/${id}/password`, payload)
  },

  async sendResetLink(id: string, orgId?: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.sendResetLink(id)
    }

    await api.post(`${userBasePath(orgId)}/${id}/reset-password`)
  },

  async getUserRole(id: string, orgId?: string): Promise<RoleBrief | null> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.getUserRole(id)
    }

    const { data } = await api.get<RoleBrief | { data: RoleBrief } | null>(
      `${userBasePath(orgId)}/${id}/role`,
    )
    if (!data) return null
    return typeof data === 'object' && 'data' in data
      ? (data.data as RoleBrief)
      : (data as RoleBrief)
  },

  async assignRole(id: string, roleId: string, orgId?: string): Promise<void> {
    const payload: RoleAssignIn = { role_id: roleId }
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.assignRole(id, roleId)
    }

    await api.put(`${userBasePath(orgId)}/${id}/role`, payload)
  },

  async revokeRole(id: string, orgId?: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.revokeRole(id)
    }

    await api.delete(`${userBasePath(orgId)}/${id}/role`)
  },

  async deleteUser(id: string, orgId?: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/user.mock')
      return mock.deleteUser(id)
    }

    await api.delete(`${userBasePath(orgId)}/${id}`)
  },
}