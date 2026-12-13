import api from '@/lib/axios'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  OrganizationCeiling,
  PlatformOrganizationCeiling,
  OrganizationListResponse,
  CreateExtraAdminRoleRequest,
  CreateExtraAdminRoleResponse,
  CreateExtraAdminUserRequest,
  CreateExtraAdminUserResponse,
  CeilingModule,
} from '@/types/extra-admin'

export const extraAdminService = {
  async getOrganizations(): Promise<OrganizationListResponse> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      const orgs = devAcademyMock.listOrgs().filter((o) => o.is_active)
      return {
        total: orgs.length,
        items: orgs.map((org) => {
          const ceiling = devAcademyMock.getCeiling(org.id)
          return {
            id: org.id,
            account_id: org.account_id,
            name: org.name,
            slug: org.slug,
            org_type: org.org_type,
            is_active: org.is_active,
            ceiling_revision: org.ceiling_revision,
            modules: {
              subjects: ceiling.subjects.length,
              capabilities: ceiling.capabilities.length,
            },
            created_at: org.created_at,
            updated_at: org.updated_at,
          }
        }),
      }
    }

    const { data } = await api.get<OrganizationListResponse>('/orgs/', {
      params: { is_active: true, skip: 0, limit: 200 },
    })
    return data
  },

  async getTenantCeiling(): Promise<OrganizationCeiling> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      const items = devAcademyMock.listCatalogModules() as CeilingModule[]
      return { total: items.length, items }
    }

    const { data } = await api.get<OrganizationCeiling>('/modules/')
    return data
  },

  async getPlatformCeiling(orgId: string): Promise<PlatformOrganizationCeiling> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      const ceiling = devAcademyMock.getCeiling(orgId)
      return {
        revision: ceiling.revision,
        subjects: ceiling.subjects as CeilingModule[],
        capabilities: ceiling.capabilities as CeilingModule[],
      }
    }

    const { data } = await api.get<PlatformOrganizationCeiling>(`/orgs/${orgId}/modules`)
    return data
  },

  async createTenantRole(
    payload: CreateExtraAdminRoleRequest,
  ): Promise<CreateExtraAdminRoleResponse> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      const created = devAcademyMock.createRole({
        name: payload.name,
        display_name: payload.display_name,
        description: payload.description,
        audience: payload.audience,
        modules: payload.modules,
        scopes: payload.scopes.map((s) => ({
          type: s.type === 'batch' ? 'batch' : 'department',
          id: s.id,
        })),
      })
      return {
        id: created.id,
        name: created.name,
        display_name: created.display_name,
        description: created.description ?? undefined,
        audience: created.audience,
        is_system: created.is_system,
        is_active: created.is_active,
        user_count: created.user_count,
        created_at: created.created_at,
        updated_at: created.updated_at,
      }
    }

    const { data } = await api.post<CreateExtraAdminRoleResponse>('/roles/', payload)
    return data
  },

  async createPlatformRole(
    orgId: string,
    payload: CreateExtraAdminRoleRequest,
  ): Promise<CreateExtraAdminRoleResponse> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      return extraAdminService.createTenantRole(payload)
    }

    const { data } = await api.post<CreateExtraAdminRoleResponse>(
      `/orgs/${orgId}/roles`,
      payload,
    )
    return data
  },

  async createTenantUser(
    payload: CreateExtraAdminUserRequest,
  ): Promise<CreateExtraAdminUserResponse> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.createUser(payload)
    }

    const { data } = await api.post<CreateExtraAdminUserResponse>('/users/', payload)
    return data
  },

  async createPlatformUser(
    orgId: string,
    payload: CreateExtraAdminUserRequest,
  ): Promise<CreateExtraAdminUserResponse> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      return extraAdminService.createTenantUser(payload)
    }

    const { data } = await api.post<CreateExtraAdminUserResponse>(
      `/orgs/${orgId}/users`,
      payload,
    )
    return data
  },
}
