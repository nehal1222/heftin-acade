import api from '@/lib/axios'
import { extractPagedItems } from '@/lib/api-response'
import { listAll } from '@/lib/pagination'
import type {
  BatchMember,
  EnrollStudentsPayload,
  PagedResult,
  PaginationParams,
  StudentBatch,
} from '@/types/batch-members'

export const batchMembersService = {
  async enrollStudents(
    batchId: string,
    payload: EnrollStudentsPayload,
  ): Promise<PagedResult<BatchMember>> {
    const { data } = await api.post<unknown>(
      `/batches/${encodeURIComponent(batchId)}/members`,
      {
        user_ids: payload.user_ids,
      },
    )
    return extractPagedItems<BatchMember>(data)
  },

  async listBatchMembers(
    batchId: string,
    params: PaginationParams = {},
  ): Promise<PagedResult<BatchMember>> {
    const { data } = await api.get<unknown>(
      `/batches/${encodeURIComponent(batchId)}/members`,
      {
        params: {
          skip: params.skip ?? 0,
          limit: params.limit ?? 50,
        },
      },
    )
    return extractPagedItems<BatchMember>(data)
  },

  async listAllBatchMembers(batchId: string): Promise<BatchMember[]> {
    return listAll(async (skip, limit) => {
      const { data } = await api.get<unknown>(
        `/batches/${encodeURIComponent(batchId)}/members`,
        { params: { skip, limit } },
      )
      return extractPagedItems<BatchMember>(data)
    })
  },

  async removeStudent(batchId: string, userId: string): Promise<void> {
    await api.delete(
      `/batches/${encodeURIComponent(batchId)}/members/${encodeURIComponent(userId)}`,
    )
  },

  async listStudentBatches(
    userId: string,
    params: PaginationParams = {},
  ): Promise<PagedResult<StudentBatch>> {
    const { data } = await api.get<unknown>(
      `/users/${encodeURIComponent(userId)}/batches`,
      {
        params: {
          skip: params.skip ?? 0,
          limit: params.limit ?? 50,
        },
      },
    )
    return extractPagedItems<StudentBatch>(data)
  },

  async listAllStudentBatches(userId: string): Promise<StudentBatch[]> {
    return listAll(async (skip, limit) => {
      const { data } = await api.get<unknown>(
        `/users/${encodeURIComponent(userId)}/batches`,
        { params: { skip, limit } },
      )
      return extractPagedItems<StudentBatch>(data)
    })
  },
}