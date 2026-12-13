
import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { listAll } from '@/lib/pagination'

export type Department = {
  id: string
  name: string
  is_active: boolean
}

export type DepartmentInput = {
  name: string
}

export const departmentService = {
  // Get departments with optional active status filter.
  async getDepartments(
    isActive?: boolean,
  ): Promise<Department[]> {
    return listAll(async (skip, limit) => {
      const { data } = await api.get<unknown>(
        '/departments/',
        {
          params: {
            skip,
            limit,
            ...(isActive !== undefined
              ? { is_active: isActive }
              : {}),
          },
        },
      )

      return extractPagedItems<Department>(data)
    })
  },

  // Create department.
  async createDepartment(
    payload: DepartmentInput,
  ): Promise<Department> {
    const { data } = await api.post<unknown>(
      '/departments/',
      {
        name: payload.name.trim(),
      },
    )

    return unwrapApiData<Department>(data)
  },

  // Update department.
  async updateDepartment(
    id: string,
    payload: DepartmentInput,
  ): Promise<Department> {
    const { data } = await api.put<unknown>(
      `/departments/${id}`,
      {
        name: payload.name.trim(),
      },
    )

    return unwrapApiData<Department>(data)
  },

  // Activate department.
  async activateDepartment(id: string): Promise<Department> {
    const { data } = await api.patch<unknown>(
      `/departments/${id}/activate`,
    )

    return unwrapApiData<Department>(data)
  },

  // Deactivate department.
  async deactivateDepartment(id: string): Promise<Department> {
    const { data } = await api.patch<unknown>(
      `/departments/${id}/deactivate`,
    )

    return unwrapApiData<Department>(data)
  },
}
