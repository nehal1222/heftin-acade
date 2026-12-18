export type AuditLogCategory =
  | 'access'
  | 'exams'
  | 'organization'
  | 'system'
  | 'attendance'

export type AuditLogSource = 'audit' | 'activity'

export interface AuditLogListParams {
  page?: number
  page_size?: number
  limit?: number
  offset?: number
  search?: string
  category?: AuditLogCategory | string
  source?: 'all' | AuditLogSource
  action?: string
  actor_id?: string
  org_id?: string
  organization_id?: string
  start_date?: string
  end_date?: string
}

export interface AuditLogRecord {
  id: string
  actor: string
  actorId?: string
  actorEmail?: string
  orgId?: string
  orgName?: string
  role: string
  action: string
  target: string
  category: AuditLogCategory
  source?: AuditLogSource
  entityType?: string
  entityId?: string
  before?: Record<string, unknown> | null
  after?: Record<string, unknown> | null
  timestamp: string
}

export interface AuditLogPage {
  total: number
  page: number
  pageSize: number
  items: AuditLogRecord[]
}