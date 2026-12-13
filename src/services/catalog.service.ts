import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  CatalogFilterParams,
  ModuleOut,
  RightOut,
} from '@/types/catalog'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function extractCatalogModules(data: unknown): ModuleOut[] {
  if (Array.isArray(data)) {
    return data as ModuleOut[]
  }
  if (isRecord(data)) {
    if (Array.isArray(data.items)) {
      return data.items as ModuleOut[]
    }
    if (Array.isArray(data.data)) {
      return data.data as ModuleOut[]
    }
  }
  return []
}

async function getApiClient() {
  const mod = await import('@/lib/axios')
  return mod.default
}

export const catalogService = {
  async listModules(): Promise<ModuleOut[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.listCatalogModules()
    }

    const api = await getApiClient()
    const { listAll } = await import('../lib/pagination')
    return listAll(async (skip, limit) => {
      const { data } = await api.get<
        ModuleOut[] | { total?: number; items?: ModuleOut[]; data?: ModuleOut[] }
      >('/modules/', { params: { skip, limit } })
      const items = extractCatalogModules(data)
      const payload = isRecord(data) && isRecord(data.data) ? data.data : data
      return {
        items,
        total: isRecord(payload) && typeof payload.total === 'number' ? payload.total : items.length,
      }
    })
  },

  async listRights(params?: CatalogFilterParams): Promise<RightOut[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.listCatalogRights(params)
    }

    const api = await getApiClient()
    const { listAll } = await import('../lib/pagination')
    return listAll(async (skip, limit) => {
      const { data } = await api.get<
        RightOut[] | { total?: number; items?: RightOut[]; data?: RightOut[] }
      >('/rights/', { params: { ...params, skip, limit } })
      const payload = isRecord(data) && isRecord(data.data) ? data.data : data
      const items = Array.isArray(payload)
        ? payload
        : isRecord(payload) && Array.isArray(payload.items)
          ? (payload.items as RightOut[])
          : isRecord(payload) && Array.isArray(payload.data)
            ? (payload.data as RightOut[])
            : []
      return {
        items,
        total: isRecord(payload) && typeof payload.total === 'number' ? payload.total : items.length,
      }
    })
  },
}
