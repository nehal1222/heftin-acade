import api from '@/lib/axios'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  CustomModule,
  CustomModuleCreatePayload,
  CustomModuleListFilters,
  CustomModuleUpdatePayload,
  CustomModuleRightsPayload,
  PaginationParams,
  PendingRightsResponse,
  ReviewCustomModulePayload,
} from '@/types/custom-modules'
import { listAll } from '@/lib/pagination'

type ApiEnvelope<T> = {
  data?: T
}

type RawCustomModule = Omit<CustomModule, 'module'> & {
  module: string | { code: string; display_name: string }
}

function unwrap<T>(response: T | ApiEnvelope<T>): T {
  if (response && typeof response === 'object' && 'data' in response) {
    return (response as ApiEnvelope<T>).data as T
  }
  return response as T
}

function normalizeCustomModule(value: unknown): CustomModule {
  const item = value as RawCustomModule
  return {
    ...item,
    module: typeof item.module === 'string' ? item.module : item.module.code,
  }
}

function normalizeModuleList(response: unknown): CustomModule[] {
  const payload = unwrap(response as ApiEnvelope<unknown>)
  if (Array.isArray(payload)) {
    return payload.map(normalizeCustomModule)
  }
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    if (Array.isArray(record.items)) {
      return record.items.map(normalizeCustomModule)
    }
    if (Array.isArray(record.results)) {
      return record.results.map(normalizeCustomModule)
    }
  }
  return []
}

function normalizePendingRights(response: unknown): PendingRightsResponse {
  const payload = unwrap(response as ApiEnvelope<unknown>)
  const record = payload as {
    total?: number
    items?: PendingRightsResponse['items']
  }
  const items = Array.isArray(record?.items) ? record.items : []
  return {
    total: record?.total ?? items.length,
    items,
  }
}

function customModuleBasePath(orgId?: string): string {
  return orgId
    ? `/orgs/${encodeURIComponent(orgId)}/custom-modules`
    : '/custom-modules'
}

export const customModuleService = {
  async list(
    filters: CustomModuleListFilters = {},
    orgId?: string,
  ): Promise<CustomModule[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.listCustomModules()
    }

    const basePath = customModuleBasePath(orgId)

    return listAll(async (skip, limit) => {
      const { data } = await api.get(`${basePath}/`, {
        params: {
          skip,
          limit,
          ...(filters.module ? { module: filters.module } : {}),
          ...(filters.audience ? { audience: filters.audience } : {}),
          ...(typeof filters.is_active === 'boolean'
            ? { is_active: filters.is_active }
            : {}),
        },
      })
      const items = normalizeModuleList(data)
      const payload = unwrap(data as ApiEnvelope<unknown>) as { total?: number } | unknown[]
      return {
        items,
        total: Array.isArray(payload) ? items.length : payload.total ?? items.length,
      }
    })
  },

  async get(id: string, orgId?: string): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.getCustomModule(id)
    }

    const { data } = await api.get(
      `${customModuleBasePath(orgId)}/${encodeURIComponent(id)}`,
    )
    return normalizeCustomModule(unwrap(data))
  },

  async create(payload: CustomModuleCreatePayload, orgId?: string): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.createCustomModule(payload)
    }

    const { data } = await api.post(`${customModuleBasePath(orgId)}/`, payload)
    return normalizeCustomModule(unwrap(data))
  },

  async update(
    id: string,
    payload: CustomModuleUpdatePayload,
    orgId?: string,
  ): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.updateCustomModule(id, payload)
    }

    const { data } = await api.put(
      `${customModuleBasePath(orgId)}/${encodeURIComponent(id)}`,
      payload,
    )
    return normalizeCustomModule(unwrap(data))
  },

  async updateRights(
    id: string,
    payload: CustomModuleRightsPayload,
    orgId?: string,
  ): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.updateCustomModuleRights(id, payload)
    }

    const { data } = await api.put(
      `${customModuleBasePath(orgId)}/${encodeURIComponent(id)}/rights`,
      payload,
    )
    return normalizeCustomModule(unwrap(data))
  },

  async getPendingRights(
    id: string,
    params: PaginationParams = {},
    orgId?: string,
  ): Promise<PendingRightsResponse> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.getPendingRights(id)
    }

    const { data } = await api.get(
      `${customModuleBasePath(orgId)}/${encodeURIComponent(id)}/pending-rights`,
      {
        params: {
          skip: params.skip ?? 0,
          limit: params.limit ?? 50,
        },
      },
    )
    return normalizePendingRights(data)
  },

  async review(
    id: string,
    payload: ReviewCustomModulePayload,
    orgId?: string,
  ): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.reviewCustomModule(id, payload)
    }

    const { data } = await api.post(
      `${customModuleBasePath(orgId)}/${encodeURIComponent(id)}/review`,
      payload,
    )
    return normalizeCustomModule(unwrap(data))
  },

  async activate(id: string, orgId?: string): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.setCustomModuleActive(id, true)
    }

    const { data } = await api.patch(
      `${customModuleBasePath(orgId)}/${encodeURIComponent(id)}/activate`,
    )
    return normalizeCustomModule(unwrap(data))
  },

  async deactivate(id: string, orgId?: string): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.setCustomModuleActive(id, false)
    }

    const { data } = await api.patch(
      `${customModuleBasePath(orgId)}/${encodeURIComponent(id)}/deactivate`,
    )
    return normalizeCustomModule(unwrap(data))
  },

  // Explicit platform org-scoped aliases (/api/v1/orgs/{org_id}/custom-modules/...)

  async listOrgCustomModules(
    orgId: string,
    filters: CustomModuleListFilters = {},
  ): Promise<CustomModule[]> {
    return this.list(filters, orgId)
  },

  async getOrgPendingRights(
    orgId: string,
    customModuleId: string,
    params: PaginationParams = {},
  ): Promise<PendingRightsResponse> {
    return this.getPendingRights(customModuleId, params, orgId)
  },

  async reviewOrg(
    orgId: string,
    customModuleId: string,
    payload: ReviewCustomModulePayload,
  ): Promise<CustomModule> {
    return this.review(customModuleId, payload, orgId)
  },

  async activateOrg(orgId: string, customModuleId: string): Promise<CustomModule> {
    return this.activate(customModuleId, orgId)
  },

  async deactivateOrg(orgId: string, customModuleId: string): Promise<CustomModule> {
    return this.deactivate(customModuleId, orgId)
  },
}