
import api from '@/lib/axios'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  CeilingModule,
  CreateRolePayload,
  OrganizationModulesResponse,
  Role,
  RoleModule,
  RoleModulesIn,
  RoleRightsResponse,
  RoleScope,
  RoleUserSummary,
  ScopesIn,
  UpdateRolePayload,
} from '@/types/roles'
import { listAll } from '@/lib/pagination'
import { roleBasePath } from '@/lib/service-paths'

type RoleModulesResponse = {
  role: {
    id: string
    name: string
    display_name: string
  }
  items: RoleModule[]
}

type RoleScopesResponse = {
  role?: {
    id: string
    name: string
    display_name: string
  }
  items?: RoleScope[]
  scopes?: RoleScope[]
}

function unwrapData<T>(response: unknown): T {
  if (
    response &&
    typeof response === 'object' &&
    'data' in response &&
    response.data !== null
  ) {
    return response.data as T
  }

  return response as T
}

function unwrapRoles(response: unknown): Role[] {
  const payload = unwrapData<unknown>(response)

  if (Array.isArray(payload)) {
    return payload as Role[]
  }

  if (payload && typeof payload === 'object') {
    if ('items' in payload && Array.isArray(payload.items)) {
      return payload.items as Role[]
    }

    if ('roles' in payload && Array.isArray(payload.roles)) {
      return payload.roles as Role[]
    }
  }

  return []
}

export const roleService = {
  async getRole(id: string, orgId?: string): Promise<Role> {
    if (import.meta.env.DEV && developmentAuthService.isAccessToken((await import('@/lib/storage')).getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.getRole(id)
    }
    const { data } = await api.get<unknown>(`${roleBasePath(orgId)}/${id}`)
    return unwrapData<Role>(data)
  },
  async getOrganizationCeiling(orgId?: string): Promise<CeilingModule[]> {
    if (import.meta.env.DEV && developmentAuthService.isAccessToken((await import('@/lib/storage')).getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.getOrganizationCeiling()
    }

    const { data } = await api.get<
      OrganizationModulesResponse | { data: OrganizationModulesResponse }
    >(orgId ? `/orgs/${orgId}/modules` : '/modules/')

    const response = unwrapData<OrganizationModulesResponse>(data)

    if (Array.isArray(response?.items)) return response.items
    const ceiling = response as OrganizationModulesResponse & {
      subjects?: CeilingModule[]
      capabilities?: CeilingModule[]
    }
    return [...(ceiling.subjects ?? []), ...(ceiling.capabilities ?? [])]
  },

  async getRoles(orgId?: string): Promise<Role[]> {
    if (import.meta.env.DEV && developmentAuthService.isAccessToken((await import('@/lib/storage')).getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.getRoles()
    }

    return listAll(async (skip, limit) => {
      const { data } = await api.get<unknown>(`${roleBasePath(orgId)}${orgId ? '' : '/'}`, { params: { skip, limit } })
      const items = unwrapRoles(data)
      const payload = unwrapData<unknown>(data)
      const total = payload && typeof payload === 'object' && 'total' in payload && typeof payload.total === 'number' ? payload.total : items.length
      return { items, total }
    })
  },

  async getRoleRights(id: string, orgId?: string): Promise<RoleRightsResponse> {
    const { data } = await api.get<unknown>(`${roleBasePath(orgId)}/${id}/rights`)
    return unwrapData<RoleRightsResponse>(data)
  },

  async getRoleUsers(id: string, orgId?: string): Promise<RoleUserSummary[]> {
    return listAll(async (skip, limit) => {
      const { data } = await api.get<unknown>(`${roleBasePath(orgId)}/${id}/users`, {
        params: { skip, limit },
      })
      const payload = unwrapData<unknown>(data)
      const items = payload && typeof payload === 'object' && 'items' in payload && Array.isArray(payload.items)
        ? payload.items as RoleUserSummary[]
        : Array.isArray(payload) ? payload as RoleUserSummary[] : []
      const total = payload && typeof payload === 'object' && 'total' in payload && typeof payload.total === 'number'
        ? payload.total
        : items.length
      return { items, total }
    })
  },

  async createRole(payload: CreateRolePayload, orgId?: string): Promise<Role> {
    if (import.meta.env.DEV && developmentAuthService.isAccessToken((await import('@/lib/storage')).getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.createRole(payload)
    }

    const { data } = await api.post<unknown>(`${roleBasePath(orgId)}${orgId ? '' : '/'}`, payload)

    return unwrapData<Role>(data)
  },

  async updateRole(
    id: string,
    payload: UpdateRolePayload,
    orgId?: string,
  ): Promise<Role> {
    if (import.meta.env.DEV && developmentAuthService.isAccessToken((await import('@/lib/storage')).getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.updateRole(id, payload)
    }

    // Only display_name and description are allowed in this request.
    const body: UpdateRolePayload = {
      display_name: payload.display_name,
      description: payload.description,
    }

    const { data } = await api.put<unknown>(`${roleBasePath(orgId)}/${id}`, body)

    return unwrapData<Role>(data)
  },

  async updateRoleModules(
    id: string,
    modules: RoleModule[],
    orgId?: string,
  ): Promise<RoleModulesResponse> {
    const payload: RoleModulesIn = { modules }

    if (import.meta.env.DEV && developmentAuthService.isAccessToken((await import('@/lib/storage')).getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.updateRoleModules(id, modules)
    }

    const { data } = await api.put<unknown>(
      `${roleBasePath(orgId)}/${id}/modules`,
      payload,
    )

    return unwrapData<RoleModulesResponse>(data)
  },

  async updateRoleScopes(
    id: string,
    scopes: RoleScope[],
    orgId?: string,
  ): Promise<RoleScope[]> {
    const payload: ScopesIn = { scopes }

    if (import.meta.env.DEV && developmentAuthService.isAccessToken((await import('@/lib/storage')).getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.updateRoleScopes(id, scopes)
    }

    const { data } = await api.put<unknown>(
      `${roleBasePath(orgId)}/${id}/scopes`,
      payload,
    )

    const response = unwrapData<RoleScopesResponse | RoleScope[]>(data)

    if (Array.isArray(response)) {
      return response
    }

    if (Array.isArray(response.items)) {
      return response.items
    }

    return Array.isArray(response.scopes) ? response.scopes : scopes
  },

  async activateRole(id: string, orgId?: string): Promise<void> {
    if (import.meta.env.DEV && developmentAuthService.isAccessToken((await import('@/lib/storage')).getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.activateRole(id)
    }

    await api.patch(`${roleBasePath(orgId)}/${id}/activate`)
  },

  async deactivateRole(id: string, orgId?: string): Promise<void> {
    if (import.meta.env.DEV && developmentAuthService.isAccessToken((await import('@/lib/storage')).getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.deactivateRole(id)
    }

    // Backend handles protected roles and roles currently assigned to users.
    await api.patch(`${roleBasePath(orgId)}/${id}/deactivate`)
  },
}
