import api from '@/lib/axios'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  CustomModule,
  CustomModuleCreatePayload,
  CustomModuleUpdatePayload,
  CustomModuleRightsPayload,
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

export const customModuleService = {
  async list(): Promise<CustomModule[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.listCustomModules()
    }

    return listAll(async (skip, limit) => {
      const { data } = await api.get('/custom-modules/', { params: { skip, limit } })
      const items = normalizeModuleList(data)
      const payload = unwrap(data as ApiEnvelope<unknown>) as { total?: number } | unknown[]
      return {
        items,
        total: Array.isArray(payload) ? items.length : payload.total ?? items.length,
      }
    })
  },

  async get(id: string): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.getCustomModule(id)
    }

    const { data } = await api.get(`/custom-modules/${id}`)
    return normalizeCustomModule(unwrap(data))
  },

  async create(payload: CustomModuleCreatePayload): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.createCustomModule(payload)
    }

    const { data } = await api.post('/custom-modules/', payload)
    return normalizeCustomModule(unwrap(data))
  },

  async update(id: string, payload: CustomModuleUpdatePayload): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.updateCustomModule(id, payload)
    }

    const { data } = await api.put(`/custom-modules/${id}`, payload)
    return normalizeCustomModule(unwrap(data))
  },

  async updateRights(id: string, payload: CustomModuleRightsPayload): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.updateCustomModuleRights(id, payload)
    }

    const { data } = await api.put(`/custom-modules/${id}/rights`, payload)
    return normalizeCustomModule(unwrap(data))
  },

  async getPendingRights(id: string): Promise<PendingRightsResponse> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.getPendingRights(id)
    }

    const { data } = await api.get(`/custom-modules/${id}/pending-rights`)
    return normalizePendingRights(data)
  },

  async review(id: string, payload: ReviewCustomModulePayload): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.reviewCustomModule(id, payload)
    }

    const { data } = await api.post(`/custom-modules/${id}/review`, payload)
    return normalizeCustomModule(unwrap(data))
  },

  async activate(id: string): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.setCustomModuleActive(id, true)
    }

    const { data } = await api.patch(`/custom-modules/${id}/activate`)
    return normalizeCustomModule(unwrap(data))
  },

  async deactivate(id: string): Promise<CustomModule> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.setCustomModuleActive(id, false)
    }

    const { data } = await api.patch(`/custom-modules/${id}/deactivate`)
    return normalizeCustomModule(unwrap(data))
  },

  async delete(id: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      devAcademyMock.deleteCustomModule(id)
      return
    }

    await api.delete(`/custom-modules/${id}`)
  },
}