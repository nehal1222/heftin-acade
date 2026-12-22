import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { listAll } from '@/lib/pagination'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'

export type Batch = {
  id: string
  name: string
  department_id: string | null
  is_active: boolean
}

export type BatchInput = {
  name: string
  department_id?: string | null
}

export const batchService = {
  async getBatches(
    filters?: {
      department_id?: string
      is_active?: boolean
    },
    orgId?: string,
  ): Promise<Batch[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.listBatches(filters)
    }

    const endpoint = orgId ? `/orgs/${encodeURIComponent(orgId)}/batches` : '/batches/'

    return listAll(async (skip, limit) => {
      const { data } = await api.get<unknown>(endpoint, {
        params: {
          skip,
          limit,
          ...(filters?.department_id
            ? { department_id: filters.department_id }
            : {}),
          ...(filters?.is_active !== undefined
            ? { is_active: filters.is_active }
            : {}),
        },
      })

      return extractPagedItems<Batch>(data)
    })
  },

  async createBatch(payload: BatchInput): Promise<Batch> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.createBatch(payload)
    }

    const { data } = await api.post<unknown>('/batches/', {
      name: payload.name.trim(),
      department_id: payload.department_id ?? null,
    })

    return unwrapApiData<Batch>(data)
  },

  async updateBatch(id: string, payload: BatchInput): Promise<Batch> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.updateBatch(id, payload)
    }

    const { data } = await api.put<unknown>(`/batches/${id}`, {
      name: payload.name.trim(),
      department_id: payload.department_id ?? null,
    })

    return unwrapApiData<Batch>(data)
  },

  async activateBatch(id: string): Promise<Batch> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.setBatchActive(id, true)
    }

    const { data } = await api.patch<unknown>(`/batches/${id}/activate`)
    return unwrapApiData<Batch>(data)
  },

  async deactivateBatch(id: string): Promise<Batch> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.setBatchActive(id, false)
    }

    const { data } = await api.patch<unknown>(`/batches/${id}/deactivate`)
    return unwrapApiData<Batch>(data)
  },

  async deleteBatch(id: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      devAcademyMock.deleteBatch(id)
      return
    }

    await api.delete(`/batches/${id}`)
  },
}