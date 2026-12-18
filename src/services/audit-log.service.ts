import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { getAccessToken } from '@/lib/storage'
import { academyWorkspaceService } from '@/services/academy-workspace.service'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  AuditLogCategory,
  AuditLogListParams,
  AuditLogPage,
  AuditLogRecord,
} from '@/types/audit-log'

function isDevSession(): boolean {
  return (
    typeof window !== 'undefined' &&
    developmentAuthService.shouldUseLocalStore(getAccessToken())
  )
}

function normalizeCategory(rawCategory: unknown, actionText: string): AuditLogCategory {
  if (typeof rawCategory === 'string') {
    const lower = rawCategory.trim().toLowerCase()
    if (lower === 'access' || lower === 'role' || lower === 'roles' || lower === 'auth' || lower === 'users' || lower === 'permissions') return 'access'
    if (lower === 'exams' || lower === 'exam' || lower === 'tests' || lower === 'questions' || lower === 'question_bank') return 'exams'
    if (lower === 'organization' || lower === 'org' || lower === 'organizations' || lower === 'batches' || lower === 'departments' || lower === 'modules') return 'organization'
    if (lower === 'attendance') return 'attendance'
    if (lower === 'system' || lower === 'settings') return 'system'
  }
  const act = actionText.toLowerCase()
  if (act.includes('attendance')) return 'attendance'
  if (act.includes('exam') || act.includes('question') || act.includes('pyq') || act.includes('prelims') || act.includes('mains')) return 'exams'
  if (act.includes('role') || act.includes('right') || act.includes('batch') || act.includes('access') || act.includes('login') || act.includes('password')) return 'access'
  if (act.includes('org') || act.includes('academy') || act.includes('module') || act.includes('ceiling') || act.includes('department')) return 'organization'
  return 'system'
}

function formatTimestamp(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return 'Recently'
  const parsed = Date.parse(value)
  if (Number.isFinite(parsed) && /^\d{4}-\d{2}-\d{2}/.test(value.trim())) {
    return new Date(parsed).toLocaleString()
  }
  return value.trim()
}

export function normalizeAuditLogRecord(raw: unknown, index = 0): AuditLogRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const actorObj =
    r.actor && typeof r.actor === 'object' && !Array.isArray(r.actor)
      ? (r.actor as Record<string, unknown>)
      : r.user && typeof r.user === 'object' && !Array.isArray(r.user)
        ? (r.user as Record<string, unknown>)
        : null

  const id =
    (typeof r.id === 'string' && r.id) ||
    (typeof r.log_id === 'string' && r.log_id) ||
    (typeof r.audit_id === 'string' && r.audit_id) ||
    `audit-${index}-${Date.now()}`

  const actor =
    (typeof r.actor === 'string' && r.actor.trim()) ||
    (typeof r.actor_name === 'string' && r.actor_name.trim()) ||
    (typeof r.user_name === 'string' && r.user_name.trim()) ||
    (actorObj && typeof actorObj.full_name === 'string' && actorObj.full_name.trim()) ||
    (actorObj && typeof actorObj.display_name === 'string' && actorObj.display_name.trim()) ||
    (actorObj && typeof actorObj.name === 'string' && actorObj.name.trim()) ||
    (typeof r.actor_email === 'string' && r.actor_email.trim()) ||
    'System'

  const actorEmailRaw = r.actor_email ?? r.actorEmail ?? r.user_email ?? actorObj?.email
  const actorEmail = typeof actorEmailRaw === 'string' && actorEmailRaw.trim() ? actorEmailRaw.trim() : undefined

  const actorIdRaw = r.actor_id ?? r.actorId ?? r.user_id ?? actorObj?.id
  const actorId = typeof actorIdRaw === 'string' && actorIdRaw.trim() ? actorIdRaw.trim() : undefined

  const roleObj = actorObj?.role && typeof actorObj.role === 'object' ? (actorObj.role as Record<string, unknown>) : null
  const role =
    (typeof r.role === 'string' && r.role.trim()) ||
    (typeof r.actor_role === 'string' && r.actor_role.trim()) ||
    (typeof r.role_name === 'string' && r.role_name.trim()) ||
    (roleObj && typeof roleObj.display_name === 'string' && roleObj.display_name.trim()) ||
    (roleObj && typeof roleObj.name === 'string' && roleObj.name.trim()) ||
    'Member'

  const action =
    (typeof r.action === 'string' && r.action.trim()) ||
    (typeof r.event === 'string' && r.event.trim()) ||
    (typeof r.event_type === 'string' && r.event_type.trim()) ||
    (typeof r.summary === 'string' && r.summary.trim()) ||
    'Recorded audit event'

  const entityType =
    typeof r.entity_type === 'string' && r.entity_type.trim() ? r.entity_type.trim() : undefined
  const entityId =
    typeof r.entity_id === 'string' && r.entity_id.trim() ? r.entity_id.trim() : undefined
  const before =
    r.before && typeof r.before === 'object' && !Array.isArray(r.before)
      ? (r.before as Record<string, unknown>)
      : null
  const after =
    r.after && typeof r.after === 'object' && !Array.isArray(r.after)
      ? (r.after as Record<string, unknown>)
      : null

  const target =
    (typeof r.target === 'string' && r.target.trim()) ||
    (typeof r.target_name === 'string' && r.target_name.trim()) ||
    (typeof r.resource === 'string' && r.resource.trim()) ||
    (typeof r.resource_name === 'string' && r.resource_name.trim()) ||
    (entityType && entityId ? `${entityType}: ${entityId}` : entityType) ||
    (typeof r.resource_type === 'string' && r.resource_type.trim()) ||
    (typeof r.entity === 'string' && r.entity.trim()) ||
    (typeof r.detail === 'string' && r.detail.trim()) ||
    '-'

  const orgIdRaw = r.organization_id ?? r.org_id ?? r.orgId ?? r.account_id
  const orgId = typeof orgIdRaw === 'string' && orgIdRaw.trim() ? orgIdRaw.trim() : undefined

  const orgNameRaw = r.organization_name ?? r.org_name ?? r.orgName
  const orgName = typeof orgNameRaw === 'string' && orgNameRaw.trim() ? orgNameRaw.trim() : undefined

  return {
    id,
    actor,
    actorId,
    actorEmail,
    orgId,
    orgName,
    role,
    action,
    target,
    category: normalizeCategory(r.category ?? r.module ?? r.entity_type ?? r.resource_type, action),
    source: 'audit',
    entityType,
    entityId,
    before,
    after,
    timestamp: formatTimestamp(r.created_at ?? r.timestamp ?? r.occurred_at),
  }
}

export function isAuditGovernanceEntry(
  entry: Pick<AuditLogRecord, 'source' | 'category' | 'action' | 'entityType' | 'before' | 'after'>,
): boolean {
  if (entry.source === 'audit') return true
  if (entry.entityType || entry.before || entry.after) return true
  if (entry.category === 'organization' || entry.category === 'access' || entry.category === 'system') {
    return true
  }
  const act = entry.action.toLowerCase()
  return (
    act.includes('audit') ||
    act.includes('ceiling') ||
    act.includes('bundle') ||
    act.includes('role') ||
    act.includes('right') ||
    act.includes('org') ||
    act.includes('academy') ||
    act.includes('request')
  )
}

export function isSuperAdminAuditEntry(
  entry: Pick<AuditLogRecord, 'role' | 'actor' | 'actorEmail'>,
): boolean {
  const role = (entry.role ?? '').trim().toLowerCase()
  if (
    role === 'super admin' ||
    role === 'super_admin' ||
    role === 'superadmin' ||
    role === 'heftin admin' ||
    role === 'heftin_admin' ||
    role === 'platform admin' ||
    role === 'platform_admin'
  ) {
    return true
  }
  const actor = (entry.actor ?? '').trim().toLowerCase()
  const email = (entry.actorEmail ?? '').trim().toLowerCase()
  return actor === 'heftin super admin' || email === 'superadmin@heftin.edu'
}

export function buildAuditQueryParams(
  params?: AuditLogListParams,
): Record<string, unknown> | undefined {
  if (!params) return undefined
  const requestedPage = Math.max(1, params.page ?? 1)
  const requestedLimit = Math.min(200, Math.max(1, params.page_size ?? params.limit ?? 50))
  const skip = params.offset ?? (requestedPage - 1) * requestedLimit
  const clean: Record<string, unknown> = {
    skip,
    limit: requestedLimit,
  }
  const orgId = params.org_id ?? params.organization_id
  if (orgId) clean.org_id = orgId
  if (params.actor_id) clean.actor_id = params.actor_id
  if (params.action) clean.action = params.action
  if (params.start_date) clean.from = params.start_date
  if (params.end_date) clean.to = params.end_date
  return clean
}

export const auditLogService = {
  async listAuditLogsPage(params?: AuditLogListParams): Promise<AuditLogPage> {
    const requestedPage = Math.max(1, params?.page ?? 1)
    const requestedPageSize = Math.max(1, params?.page_size ?? params?.limit ?? 25)
    const scopedOrgId = params?.org_id ?? params?.organization_id

    if (isDevSession()) {
      let items: AuditLogRecord[] = academyWorkspaceService.listActivity().map((entry) => {
        const base: AuditLogRecord = {
          id: entry.id,
          actor: entry.actor,
          actorId: entry.actorId,
          actorEmail: entry.actorEmail,
          orgId: entry.orgId,
          role: entry.role,
          action: entry.action,
          target: entry.target,
          category: entry.category,
          timestamp: entry.timestamp,
        }
        return {
          ...base,
          source: isAuditGovernanceEntry(base) ? 'audit' : 'activity',
        }
      })

      if (scopedOrgId) {
        items = items.filter(
          (entry) =>
            !isSuperAdminAuditEntry(entry) &&
            (!entry.orgId || entry.orgId === scopedOrgId),
        )
      }
      if (params?.source && params.source !== 'all') {
        items = items.filter((entry) =>
          params.source === 'audit'
            ? isAuditGovernanceEntry(entry)
            : !isAuditGovernanceEntry(entry),
        )
      }
      if (params?.actor_id) {
        items = items.filter((entry) => entry.actorId === params.actor_id)
      }
      if (params?.category && params.category !== 'all') {
        items = items.filter((entry) => entry.category === params.category)
      }
      if (params?.search?.trim()) {
        const q = params.search.trim().toLowerCase()
        items = items.filter(
          (entry) =>
            entry.actor.toLowerCase().includes(q) ||
            (entry.actorEmail?.toLowerCase().includes(q) ?? false) ||
            entry.action.toLowerCase().includes(q) ||
            entry.target.toLowerCase().includes(q),
        )
      }
      const start = (requestedPage - 1) * requestedPageSize
      return { total: items.length, page: requestedPage, pageSize: requestedPageSize, items: items.slice(start, start + requestedPageSize) }
    }

    const { data } = await api.get<unknown>('/audit-logs/', {
      params: buildAuditQueryParams({ ...params, org_id: scopedOrgId, page: requestedPage, page_size: requestedPageSize }),
    })
    const unwrapped = unwrapApiData<unknown>(data)
    let rawList: unknown[] = []
    let total = 0
    const page = requestedPage
    const pageSize = requestedPageSize

    if (Array.isArray(unwrapped)) {
      rawList = unwrapped
      total = unwrapped.length
    } else if (unwrapped && typeof unwrapped === 'object') {
      const obj = unwrapped as Record<string, unknown>
      if (Array.isArray(obj.audit_logs)) rawList = obj.audit_logs
      else if (Array.isArray(obj.logs)) rawList = obj.logs
      else if (Array.isArray(obj.items)) rawList = obj.items
      else if (Array.isArray(obj.results)) rawList = obj.results
      else rawList = extractPagedItems<unknown>(data).items

      total = typeof obj.total === 'number' ? obj.total : typeof obj.count === 'number' ? obj.count : rawList.length
    }

    const parsedItems = rawList
      .map((entry, idx) => normalizeAuditLogRecord(entry, idx))
      .filter((item): item is AuditLogRecord => item !== null)

    const items = scopedOrgId
      ? parsedItems.filter((entry) => !isSuperAdminAuditEntry(entry))
      : parsedItems

    const adjustedTotal =
      scopedOrgId && parsedItems.length !== items.length
        ? Math.max(0, total - (parsedItems.length - items.length))
        : total

    return { total: adjustedTotal, page, pageSize, items }
  },

  async listAuditLogs(params?: AuditLogListParams): Promise<AuditLogRecord[]> {
    const page = await auditLogService.listAuditLogsPage(params)
    return page.items
  },
}