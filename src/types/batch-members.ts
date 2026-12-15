export interface EnrollStudentsPayload {
  user_ids: string[]
}

export interface BatchMember {
  id: string
  batch_id: string
  user_id: string
  enrolled_by: string
  enrolled_at: string
}

export interface StudentBatch {
  id: string
  name: string
  department_id: string | null
  is_active: boolean
}

export interface PagedResult<T> {
  total: number
  items: T[]
}

export interface PaginationParams {
  skip?: number
  limit?: number
}