import api from '@/lib/axios'
import { getAccessToken } from '@/lib/storage'
import {
  academyWorkspaceService,
  type ModuleRequestItem,
} from '@/services/academy-workspace.service'
import { developmentAuthService } from '@/services/development-auth.service'
import { organizationService } from '@/services/organization.service'

export type ModuleRequestStatus = 'pending' | 'approved' | 'rejected'

export interface CreateModuleRequestInput {
  module_code: string
  module_name?: string
  reason: string
  org_id?: string
  org_name?: string
  requested_by?: string
}

export interface DecideModuleRequestInput {
  decision: 'approved' | 'rejected'
  review_note?: string
}

type ApiModuleRequest = {
  id: string
  org_id?: string
  organization_id?: string
  org_name?: string
  organization_name?: string
  module_code?: string
  module?: string
  module_name?: string
  requested_by?: string
  requester_email?: string
  reason?: string
  justification?: string
  status?: ModuleRequestStatus
  review_note?: string | null
  decision_note?: string | null
  created_at?: string
}

function unwrapPayload<T>(raw: unknown): T {
  if (raw && typeof raw === 'object' && 'data' in raw && (raw as { data?: unknown }).data !== null) {
    return (raw as { data: T }).data
  }
  return raw as T
}

function normalizeRequest(item: ApiModuleRequest): ModuleRequestItem {
  return {
    id: item.id,
    orgId: item.org_id ?? item.organization_id ?? 'heftin-academy-test-org',
    orgName: item.org_name ?? item.organization_name ?? 'Organization',
    moduleCode: item.module_code ?? item.module ?? '',
    moduleName: item.module_name ?? item.module_code ?? item.module ?? 'Module',
    requestedBy: item.requested_by ?? item.requester_email ?? 'Organization Admin',
    reason: item.reason ?? item.justification ?? '',
    status: item.status ?? 'pending',
    reviewNote: item.review_note ?? item.decision_note ?? '',
    createdAt: item.created_at ?? 'Recently',
  }
}

export const moduleRequestService = {
  async list(options?: {
    isPlatformAdmin?: boolean
    orgId?: string | null
    status?: ModuleRequestStatus | 'all'
  }): Promise<ModuleRequestItem[]> {
    const isPlatformAdmin = Boolean(options?.isPlatformAdmin)
    const statusFilter = options?.status && options.status !== 'all' ? options.status : undefined

    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      let items = academyWorkspaceService.listModuleRequests()
      if (!isPlatformAdmin && options?.orgId) {
        items = items.filter((item) => item.orgId === options.orgId)
      }
      if (statusFilter) {
        items = items.filter((item) => item.status === statusFilter)
      }
      return items
    }

    const endpoint = isPlatformAdmin ? '/platform/module-requests/' : '/module-requests/'
    const { data } = await api.get<unknown>(endpoint, {
      params: statusFilter ? { status: statusFilter } : undefined,
    })
    const payload = unwrapPayload<ApiModuleRequest[] | { items?: ApiModuleRequest[] }>(data)
    const list = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
        ? payload.items
        : []
    return list.map(normalizeRequest)
  },

  async create(input: CreateModuleRequestInput): Promise<ModuleRequestItem> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const created: ModuleRequestItem = {
        id: `mr-${Date.now()}`,
        orgId: input.org_id || 'heftin-academy-test-org',
        orgName: input.org_name || 'Organization',
        moduleCode: input.module_code,
        moduleName: input.module_name || input.module_code,
        requestedBy: input.requested_by || 'admin@heftin.edu',
        reason: input.reason.trim(),
        status: 'pending',
        reviewNote: '',
        createdAt: 'Just now',
      }
      academyWorkspaceService.createModuleRequest(created)
      return created
    }

    const { data } = await api.post<unknown>('/module-requests/', {
      module_code: input.module_code,
      reason: input.reason.trim(),
    })
    return normalizeRequest(unwrapPayload<ApiModuleRequest>(data))
  },

  async decide(
    request: ModuleRequestItem,
    input: DecideModuleRequestInput,
  ): Promise<ModuleRequestItem> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      if (input.decision === 'approved') {
        try {
          const ceiling = await organizationService.getCeiling(request.orgId)
          const nextModules = Array.from(new Set([...ceiling.modules, request.moduleCode]))
          await organizationService.replaceCeiling(request.orgId, {
            expected_revision: ceiling.revision,
            modules: nextModules,
          })
        } catch {
          // Allow decision to complete if target org is outside the local demo seed
        }
      }

      const updatedList = academyWorkspaceService.decideModuleRequest(
        request.id,
        input.decision,
        (input.review_note ?? '').trim(),
      )
      return (
        updatedList.find((item) => item.id === request.id) ?? {
          ...request,
          status: input.decision,
          reviewNote: (input.review_note ?? '').trim(),
        }
      )
    }

    const action = input.decision === 'approved' ? 'approve' : 'reject'
    const { data } = await api.patch<unknown>(
      `/platform/module-requests/${request.id}/${action}`,
      {
        review_note: input.review_note?.trim() || null,
      },
    )
    return normalizeRequest(unwrapPayload<ApiModuleRequest>(data))
  },
}
