import api from '@/lib/axios'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  CeilingModule,
  CreateRolePayload,
  OrganizationModulesResponse,
  Role,
  RoleListFilters,
  RoleModule,
  RoleModulesIn,
  RoleRightsResponse,
  RoleScope,
  RoleUserSummary,
  ScopesIn,
  UpdateRolePayload,
} from '@/types/roles'
import { listAll } from '@/lib/pagination'
import { hydrateRoleWithLockPolicy, saveRoleLockPolicy } from '@/lib/role-locks'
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
  if (Array.isArray(payload)) return payload as Role[]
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
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return hydrateRoleWithLockPolicy(await mock.getRole(id), orgId)
    }
    const { data } = await api.get<unknown>(`${roleBasePath(orgId)}/${id}`)
    return hydrateRoleWithLockPolicy(unwrapData<Role>(data), orgId)
  },

  async getOrganizationCeiling(orgId?: string): Promise<CeilingModule[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.getOrganizationCeiling(orgId)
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

  async getRoles(
    orgId?: string,
    filters: RoleListFilters = {},
  ): Promise<Role[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      const roles = await mock.getRoles()
      return roles
        .filter((role) => {
          if (filters.audience && role.audience !== filters.audience) return false
          if (typeof filters.is_active === 'boolean' && role.is_active !== filters.is_active) {
            return false
          }
          if (
            filters.module &&
            !role.modules.some((m) => m.module === filters.module)
          ) {
            return false
          }
          return true
        })
        .map((role) => hydrateRoleWithLockPolicy(role, orgId))
    }

    const queryParams: Record<string, string | boolean | number> = {}
    if (filters.audience) queryParams.audience = filters.audience
    if (typeof filters.is_active === 'boolean') {
      queryParams.is_active = filters.is_active
    }
    if (filters.module && filters.module.trim().length > 0) {
      queryParams.module = filters.module.trim()
    }
    if (filters.right_code && filters.right_code.trim().length > 0) {
      queryParams.right_code = filters.right_code.trim()
    }

    const roles = await listAll(async (skip, limit) => {
      const { data } = await api.get<unknown>(
        `${roleBasePath(orgId)}${orgId ? '' : '/'}`,
        { params: { skip, limit, ...queryParams } },
      )
      const items = unwrapRoles(data)
      const payload = unwrapData<unknown>(data)
      const total =
        payload &&
        typeof payload === 'object' &&
        'total' in payload &&
        typeof payload.total === 'number'
          ? payload.total
          : items.length
      return { items, total }
    })

    return roles.map((role) => hydrateRoleWithLockPolicy(role, orgId))
  },

  async getRoleModules(id: string, orgId?: string): Promise<RoleModule[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const role = await this.getRole(id, orgId)
      return role.modules
    }

    const { data } = await api.get<unknown>(`${roleBasePath(orgId)}/${id}/modules`)
    const response = unwrapData<RoleModulesResponse | RoleModule[]>(data)
    if (Array.isArray(response)) return response
    return Array.isArray(response?.items) ? response.items : []
  },

  async getRoleScopes(id: string, orgId?: string): Promise<RoleScope[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const role = await this.getRole(id, orgId)
      return role.scopes
    }

    const { data } = await api.get<unknown>(`${roleBasePath(orgId)}/${id}/scopes`)
    const response = unwrapData<RoleScopesResponse | RoleScope[]>(data)
    if (Array.isArray(response)) return response
    if (Array.isArray(response?.items)) return response.items
    return Array.isArray(response?.scopes) ? response.scopes : []
  },

  async getRoleRights(id: string, orgId?: string): Promise<RoleRightsResponse> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.getRoleRights(id)
    }

    const { data } = await api.get<unknown>(`${roleBasePath(orgId)}/${id}/rights`)
    return unwrapData<RoleRightsResponse>(data)
  },

  async getRoleUsers(id: string, orgId?: string): Promise<RoleUserSummary[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.getRoleUsers(id)
    }

    return listAll(async (skip, limit) => {
      const { data } = await api.get<unknown>(`${roleBasePath(orgId)}/${id}/users`, {
        params: { skip, limit },
      })
      const payload = unwrapData<unknown>(data)
      const items =
        payload &&
        typeof payload === 'object' &&
        'items' in payload &&
        Array.isArray(payload.items)
          ? (payload.items as RoleUserSummary[])
          : Array.isArray(payload)
            ? (payload as RoleUserSummary[])
            : []
      const total =
        payload &&
        typeof payload === 'object' &&
        'total' in payload &&
        typeof payload.total === 'number'
          ? payload.total
          : items.length
      return { items, total }
    })
  },

  async createRole(payload: CreateRolePayload, orgId?: string): Promise<Role> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      const created = await mock.createRole(payload)
      saveRoleLockPolicy(
        created.id,
        {
          is_locked: payload.is_locked ?? false,
          locked_modules: payload.locked_modules ?? [],
        },
        { orgId, roleName: created.name },
      )
      return hydrateRoleWithLockPolicy(created, orgId)
    }

    const apiBody = {
      name: payload.name,
      display_name: payload.display_name,
      description: payload.description,
      audience: payload.audience,
      modules: payload.modules,
      scopes: payload.scopes,
    }
    const { data } = await api.post<unknown>(
      `${roleBasePath(orgId)}${orgId ? '' : '/'}`,
      apiBody,
    )
    const created = unwrapData<Role>(data)
    if (payload.is_locked !== undefined || payload.locked_modules !== undefined) {
      saveRoleLockPolicy(
        created.id,
        {
          is_locked: payload.is_locked ?? false,
          locked_modules: payload.locked_modules ?? [],
        },
        { orgId, roleName: created.name },
      )
    }
    return hydrateRoleWithLockPolicy(created, orgId)
  },

  async updateRole(
    id: string,
    payload: UpdateRolePayload,
    orgId?: string,
  ): Promise<Role> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      const updated = await mock.updateRole(id, payload)
      if (payload.is_locked !== undefined || payload.locked_modules !== undefined) {
        saveRoleLockPolicy(
          id,
          {
            ...(payload.is_locked !== undefined ? { is_locked: payload.is_locked } : {}),
            ...(payload.locked_modules !== undefined ? { locked_modules: payload.locked_modules } : {}),
          },
          { orgId, roleName: updated.name },
        )
      }
      return hydrateRoleWithLockPolicy(updated, orgId)
    }

    const body: Record<string, unknown> = {
      display_name: payload.display_name,
      description: payload.description,
    }
    if (payload.name !== undefined) body.name = payload.name
    if (payload.audience !== undefined) body.audience = payload.audience

    const { data } = await api.put<unknown>(`${roleBasePath(orgId)}/${id}`, body)
    const updated = unwrapData<Role>(data)
    if (payload.is_locked !== undefined || payload.locked_modules !== undefined) {
      saveRoleLockPolicy(
        id,
        {
          ...(payload.is_locked !== undefined ? { is_locked: payload.is_locked } : {}),
          ...(payload.locked_modules !== undefined ? { locked_modules: payload.locked_modules } : {}),
        },
        { orgId, roleName: updated.name ?? payload.name },
      )
    }
    return hydrateRoleWithLockPolicy(updated, orgId)
  },

  async updateRoleModules(
    id: string,
    modules: RoleModule[],
    orgId?: string,
  ): Promise<RoleModulesResponse> {
    const payload: RoleModulesIn = { modules }

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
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

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.updateRoleScopes(id, scopes)
    }

    const { data } = await api.put<unknown>(
      `${roleBasePath(orgId)}/${id}/scopes`,
      payload,
    )
    const response = unwrapData<RoleScopesResponse | RoleScope[]>(data)
    if (Array.isArray(response)) return response
    if (Array.isArray(response.items)) return response.items
    return Array.isArray(response.scopes) ? response.scopes : scopes
  },

  async activateRole(id: string, orgId?: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.activateRole(id)
    }

    await api.patch(`${roleBasePath(orgId)}/${id}/activate`)
  },

  async deactivateRole(id: string, orgId?: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      return mock.deactivateRole(id)
    }

    await api.patch(`${roleBasePath(orgId)}/${id}/deactivate`)
  },

  async setRoleLocked(
    id: string,
    isLocked: boolean,
    orgId?: string,
    roleName?: string,
  ): Promise<void> {
    let resolvedName = roleName
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      const updated = await mock.setRoleLocked(id, isLocked)
      resolvedName = resolvedName ?? updated?.name
    }
    saveRoleLockPolicy(id, { is_locked: isLocked }, { orgId, roleName: resolvedName })
  },

  async updateRoleLockedModules(
    id: string,
    lockedModules: string[],
    orgId?: string,
    roleName?: string,
  ): Promise<string[]> {
    const unique = Array.from(new Set(lockedModules))
    let resolvedName = roleName
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/role.mock')
      const role = await mock.getRole(id).catch(() => null)
      resolvedName = resolvedName ?? role?.name
      await mock.updateRoleLockedModules(id, unique)
    }
    saveRoleLockPolicy(id, { locked_modules: unique }, { orgId, roleName: resolvedName })
    return unique
  },
}