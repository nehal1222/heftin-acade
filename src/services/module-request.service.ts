import api from '@/lib/axios'
import { listAll } from '@/lib/pagination'
import { TENANT_CEILING_MODULES } from '@/lib/rights'
import { getAccessToken } from '@/lib/storage'
import {
  academyWorkspaceService,
  type ModuleRequestItem,
} from '@/services/academy-workspace.service'
import { developmentAuthService } from '@/services/development-auth.service'
import { organizationService } from '@/services/organization.service'

export type ModuleRequestStatus = 'open' | 'approved' | 'rejected' | 'withdrawn'

export interface CreateModuleRequestInput {
  modules: string[]
  description?: string | null
  /** Backward-compatible single-module alias */
  module_code?: string
  module_name?: string
  reason?: string
  org_id?: string
  org_name?: string
  requested_by?: string
}

export interface DecideModuleRequestInput {
  decision: 'approved' | 'rejected'
  review_note?: string | null
}

export interface ListModuleRequestsOptions {
  isPlatformAdmin?: boolean
  orgId?: string | null
  status?: ModuleRequestStatus | 'all'
  skip?: number
  limit?: number
}

export interface ModuleRequestPage {
  total: number
  items: ModuleRequestItem[]
}

type BriefEntity = {
  id?: string
  display_name?: string
  name?: string
  email?: string
}

type ApiModuleRequest = {
  id: string
  organization?: BriefEntity | null
  org_id?: string
  organization_id?: string
  org_name?: string
  organization_name?: string
  modules?: string[]
  module_code?: string
  module?: string
  module_name?: string
  requested_by?: BriefEntity | string | null
  requester_email?: string
  description?: string | null
  reason?: string
  justification?: string
  status?: ModuleRequestStatus | 'pending'
  reviewed_by?: BriefEntity | string | null
  reviewed_at?: string | null
  review_note?: string | null
  decision_note?: string | null
  created_at?: string
  updated_at?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function unwrapPayload<T>(raw: unknown): T {
  if (isRecord(raw) && 'data' in raw && raw.data !== undefined && raw.data !== null) {
    return raw.data as T
  }
  return raw as T
}

function resolveModuleDisplayNames(codes: string[], fallbackName?: string): string {
  if (codes.length === 0) return fallbackName || 'Module'
  const labels = codes.map((code) => {
    const meta = TENANT_CEILING_MODULES.find((m) => m.code === code)
    return meta?.display_name ?? code
  })
  return labels.join(', ')
}

function normalizeStatus(raw?: string): ModuleRequestStatus {
  if (raw === 'approved' || raw === 'rejected' || raw === 'withdrawn' || raw === 'open') {
    return raw
  }
  return 'open'
}

function extractBriefName(entity: BriefEntity | string | null | undefined, fallback: string): string {
  if (typeof entity === 'string' && entity.trim()) return entity.trim()
  if (isRecord(entity)) {
    if (typeof entity.display_name === 'string' && entity.display_name.trim()) {
      return entity.display_name.trim()
    }
    if (typeof entity.name === 'string' && entity.name.trim()) {
      return entity.name.trim()
    }
    if (typeof entity.email === 'string' && entity.email.trim()) {
      return entity.email.trim()
    }
  }
  return fallback
}

export function normalizeModuleRequest(item: ApiModuleRequest): ModuleRequestItem {
  const modules = Array.isArray(item.modules)
    ? item.modules.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
    : item.module_code
      ? [item.module_code]
      : item.module
        ? [item.module]
        : []

  const orgObj = isRecord(item.organization) ? item.organization : undefined
  const reqObj = isRecord(item.requested_by) ? item.requested_by : undefined
  const revObj = isRecord(item.reviewed_by) ? item.reviewed_by : undefined

  const orgId =
    (typeof orgObj?.id === 'string' && orgObj.id) ||
    item.org_id ||
    item.organization_id ||
    'heftin-academy-test-org'

  const orgName =
    (typeof orgObj?.display_name === 'string' && orgObj.display_name) ||
    item.org_name ||
    item.organization_name ||
    'Organization'

  const requestedBy = extractBriefName(
    item.requested_by,
    item.requester_email ?? 'Organization Admin',
  )

  const reviewedBy = item.reviewed_by
    ? extractBriefName(item.reviewed_by, 'Platform Admin')
    : null

  return {
    id: item.id,
    orgId,
    orgName,
    modules,
    moduleCode: modules[0] ?? '',
    moduleName:
      item.module_name && modules.length <= 1
        ? item.module_name
        : resolveModuleDisplayNames(modules, item.module_name),
    requestedBy,
    requestedById: typeof reqObj?.id === 'string' ? reqObj.id : undefined,
    reason: item.description ?? item.reason ?? item.justification ?? '',
    status: normalizeStatus(item.status),
    reviewNote: item.review_note ?? item.decision_note ?? '',
    reviewedBy: revObj ? extractBriefName(revObj, 'Platform Admin') : reviewedBy,
    reviewedAt: item.reviewed_at ?? null,
    createdAt: item.created_at ?? 'Recently',
    updatedAt: item.updated_at,
  }
}

export const moduleRequestService = {
  /** GET /api/v1/module-requests/ -- Required right: platform.module_requests.review or OrganizationAdmin */
  async listPage(options?: ListModuleRequestsOptions): Promise<ModuleRequestPage> {
    const isPlatformAdmin = Boolean(options?.isPlatformAdmin)
    const statusFilter = options?.status && options.status !== 'all' ? options.status : undefined
    const orgId = options?.orgId?.trim() || undefined

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      let items = academyWorkspaceService.listModuleRequests()
      if (orgId) {
        items = items.filter((item) => item.orgId === orgId)
      }
      if (statusFilter) {
        items = items.filter((item) => item.status === statusFilter)
      }
      const total = items.length
      const skip = Math.max(0, options?.skip ?? 0)
      const limit = Math.max(1, options?.limit ?? 50)
      return {
        total,
        items: items.slice(skip, skip + limit),
      }
    }

    const params: Record<string, unknown> = {
      skip: options?.skip ?? 0,
      limit: options?.limit ?? 50,
    }
    if (statusFilter) {
      params.status = statusFilter
    }
    if (isPlatformAdmin && orgId) {
      params.org_id = orgId
    }

    const { data } = await api.get<unknown>('/module-requests/', { params })
    const payload = unwrapPayload<ApiModuleRequest[] | { total?: number; items?: ApiModuleRequest[] }>(
      data,
    )
    if (Array.isArray(payload)) {
      const normalized = payload.map(normalizeModuleRequest)
      return { total: normalized.length, items: normalized }
    }
    const rawItems = Array.isArray(payload?.items) ? payload.items : []
    const normalized = rawItems.map(normalizeModuleRequest)
    return {
      total: typeof payload?.total === 'number' ? payload.total : normalized.length,
      items: normalized,
    }
  },

  async list(options?: ListModuleRequestsOptions): Promise<ModuleRequestItem[]> {
    if (options?.skip !== undefined || options?.limit !== undefined) {
      const page = await moduleRequestService.listPage(options)
      return page.items
    }
    return listAll(async (skip, limit) => {
      return moduleRequestService.listPage({ ...options, skip, limit })
    })
  },

  /** GET /api/v1/module-requests/{request_id} */
  async get(requestId: string): Promise<ModuleRequestItem> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const found = academyWorkspaceService
        .listModuleRequests()
        .find((item) => item.id === requestId)
      if (!found) {
        throw new Error('Module request not found.')
      }
      return found
    }

    const { data } = await api.get<unknown>(`/module-requests/${requestId}`)
    return normalizeModuleRequest(unwrapPayload<ApiModuleRequest>(data))
  },

  /** POST /api/v1/module-requests/ -- Required: OrganizationAdmin role */
  async create(input: CreateModuleRequestInput): Promise<ModuleRequestItem> {
    const requestedModules = Array.from(
      new Set(
        (input.modules?.length ? input.modules : input.module_code ? [input.module_code] : [])
          .map((m) => m.trim())
          .filter(Boolean),
      ),
    )
    const description = (input.description ?? input.reason ?? '').trim() || null

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const now = new Date().toISOString()
      const created: ModuleRequestItem = {
        id: `mr-${Date.now()}`,
        orgId: input.org_id || 'heftin-academy-test-org',
        orgName: input.org_name || 'Organization',
        modules: requestedModules,
        moduleCode: requestedModules[0] ?? '',
        moduleName:
          requestedModules.length <= 1 && input.module_name
            ? input.module_name
            : resolveModuleDisplayNames(requestedModules),
        requestedBy: input.requested_by || 'admin@heftin.edu',
        reason: description ?? '',
        status: 'open',
        reviewNote: '',
        createdAt: now,
        updatedAt: now,
      }
      academyWorkspaceService.createModuleRequest(created)
      return created
    }

    const { data } = await api.post<unknown>('/module-requests/', {
      modules: requestedModules,
      description,
    })
    return normalizeModuleRequest(unwrapPayload<ApiModuleRequest>(data))
  },

  /** PATCH /api/v1/module-requests/{request_id}/approve -- Required right: platform.module_requests.review */
  async approve(
    request: ModuleRequestItem,
    reviewNote?: string | null,
  ): Promise<ModuleRequestItem> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      try {
        const ceiling = await organizationService.getCeiling(request.orgId)
        const nextModules = Array.from(
          new Set([...ceiling.modules, ...request.modules]),
        )
        await organizationService.replaceCeiling(request.orgId, {
          expected_revision: ceiling.revision,
          modules: nextModules,
        })
      } catch {
        // Allow decision to complete if target org is outside the local demo seed.
      }

      const note = (reviewNote ?? '').trim()
      const updatedList = academyWorkspaceService.decideModuleRequest(
        request.id,
        'approved',
        note,
        'Super Admin',
      )
      return (
        updatedList.find((item) => item.id === request.id) ?? {
          ...request,
          status: 'approved',
          reviewNote: note,
        }
      )
    }

    const { data } = await api.patch<unknown>(
      `/module-requests/${request.id}/approve`,
      { review_note: reviewNote?.trim() || null },
    )
    return normalizeModuleRequest(unwrapPayload<ApiModuleRequest>(data))
  },

  /** PATCH /api/v1/module-requests/{request_id}/reject -- Required right: platform.module_requests.review */
  async reject(
    request: ModuleRequestItem,
    reviewNote?: string | null,
  ): Promise<ModuleRequestItem> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const note = (reviewNote ?? '').trim()
      const updatedList = academyWorkspaceService.decideModuleRequest(
        request.id,
        'rejected',
        note,
        'Super Admin',
      )
      return (
        updatedList.find((item) => item.id === request.id) ?? {
          ...request,
          status: 'rejected',
          reviewNote: note,
        }
      )
    }

    const { data } = await api.patch<unknown>(
      `/module-requests/${request.id}/reject`,
      { review_note: reviewNote?.trim() || null },
    )
    return normalizeModuleRequest(unwrapPayload<ApiModuleRequest>(data))
  },

  async decide(
    request: ModuleRequestItem,
    input: DecideModuleRequestInput,
  ): Promise<ModuleRequestItem> {
    if (input.decision === 'approved') {
      return moduleRequestService.approve(request, input.review_note)
    }
    return moduleRequestService.reject(request, input.review_note)
  },

  /** PATCH /api/v1/module-requests/{request_id}/withdraw -- Required: OrganizationAdmin role */
  async withdraw(requestId: string): Promise<ModuleRequestItem> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const updatedList = academyWorkspaceService.decideModuleRequest(
        requestId,
        'withdrawn',
        '',
      )
      const found = updatedList.find((item) => item.id === requestId)
      if (!found) {
        throw new Error('Module request not found.')
      }
      return found
    }

    const { data } = await api.patch<unknown>(`/module-requests/${requestId}/withdraw`)
    return normalizeModuleRequest(unwrapPayload<ApiModuleRequest>(data))
  },
}
