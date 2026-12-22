import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { listAll } from '@/lib/pagination'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'

export type Department = {
  id: string
  name: string
  is_active: boolean
}

export type DepartmentInput = {
  name: string
}

export const departmentService = {
  async getDepartments(isActive?: boolean, orgId?: string): Promise<Department[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.listDepartments(isActive)
    }

    const endpoint = orgId ? `/orgs/${encodeURIComponent(orgId)}/departments` : '/departments/'

    return listAll(async (skip, limit) => {
      const { data } = await api.get<unknown>(endpoint, {
        params: {
          skip,
          limit,
          ...(isActive !== undefined ? { is_active: isActive } : {}),
        },
      })

      return extractPagedItems<Department>(data)
    })
  },

  async createDepartment(payload: DepartmentInput): Promise<Department> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.createDepartment(payload)
    }

    const { data } = await api.post<unknown>('/departments/', {
      name: payload.name.trim(),
    })

    return unwrapApiData<Department>(data)
  },

  async updateDepartment(id: string, payload: DepartmentInput): Promise<Department> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.updateDepartment(id, payload)
    }

    const { data } = await api.put<unknown>(`/departments/${id}`, {
      name: payload.name.trim(),
    })

    return unwrapApiData<Department>(data)
  },

  async activateDepartment(id: string): Promise<Department> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.setDepartmentActive(id, true)
    }

    const { data } = await api.patch<unknown>(`/departments/${id}/activate`)

    return unwrapApiData<Department>(data)
  },

  async deactivateDepartment(id: string): Promise<Department> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.setDepartmentActive(id, false)
    }

    const { data } = await api.patch<unknown>(`/departments/${id}/deactivate`)

    return unwrapApiData<Department>(data)
  },

  async deleteDepartment(id: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      devAcademyMock.deleteDepartment(id)
      return
    }

    await api.delete(`/departments/${id}`)
  },
}