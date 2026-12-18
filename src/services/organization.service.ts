import axios from 'axios'
import api from '@/lib/axios'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import {
  RevisionConflictError,
  unwrapCreatedOrganization,
} from '@/services/org-normalizers'
import type { ModuleOut } from '@/types/catalog'
import type {
  ApplyBundleIn,
  CeilingIn,
  CeilingOut,
  CreateOrgResponse,
  OrgCreate,
  OrgUpdate,
  OrganizationOut,
} from '@/types/organization'

export { RevisionConflictError, unwrapCreatedOrganization }

export function isRevisionConflictError(err: unknown): err is RevisionConflictError {
  if (err instanceof RevisionConflictError) return true
  if (axios.isAxiosError(err) && err.response?.status === 409) {
    const data = err.response.data
    return isRecord(data) && data.code === 'revision_conflict'
  }
  if (typeof err === 'object' && err !== null) {
    const record = err as Record<string, unknown>
    if (record.code === 'revision_conflict') return true
    const responseData = record.response as Record<string, unknown> | undefined
    const dataObj = responseData?.data as Record<string, unknown> | undefined
    if (responseData?.status === 409 && dataObj?.code === 'revision_conflict') {
      return true
    }
  }
  return false
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeCeiling(data: unknown, fallbackRevision: number): CeilingOut {
  const raw = isRecord(data) && isRecord(data.data) ? data.data : data
  const record = isRecord(raw) ? raw : {}
  const subjects = Array.isArray(record.subjects) ? (record.subjects as ModuleOut[]) : []
  const capabilities = Array.isArray(record.capabilities)
    ? (record.capabilities as ModuleOut[])
    : []
  const combinedCodes = [...subjects, ...capabilities]
    .map((module) => (typeof module === 'string' ? module : module.code))
    .filter((code): code is string => typeof code === 'string' && code.length > 0)
  const modules = Array.isArray(record.modules)
    ? record.modules.filter(
        (module): module is string => typeof module === 'string' && module.length > 0,
      )
    : combinedCodes

  return {
    revision: typeof record.revision === 'number' ? record.revision : fallbackRevision,
    subjects,
    capabilities,
    modules,
  }
}

const PAGE_SIZE = 100
const MAX_PAGES = 50

export const organizationService = {
  async listOrgs(search?: string): Promise<OrganizationOut[]> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.listOrgs(search)
    }

    const trimmedSearch = search?.trim() || undefined
    const allItems: OrganizationOut[] = []
    let skip = 0

    for (let page = 0; page < MAX_PAGES; page++) {
      const { data } = await api.get<
        | OrganizationOut[]
        | { total?: number; items?: OrganizationOut[]; data?: OrganizationOut[] }
      >('/orgs/', {
        params: {
          limit: PAGE_SIZE,
          skip,
          ...(trimmedSearch ? { search: trimmedSearch } : {}),
        },
      })

      if (Array.isArray(data)) {
        allItems.push(...data)
        break
      }

      const pageItems = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.data)
          ? data.data
          : []
      allItems.push(...pageItems)

      const total = typeof data?.total === 'number' ? data.total : undefined
      if (pageItems.length < PAGE_SIZE || (total !== undefined && allItems.length >= total)) {
        break
      }
      skip += pageItems.length
    }

    return allItems
  },

  async getOrg(orgId: string): Promise<OrganizationOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.getOrg(orgId)
    }

    const { data } = await api.get<OrganizationOut | { data: OrganizationOut }>(`/orgs/${orgId}`)
    return data && typeof data === 'object' && 'data' in data
      ? (data.data as OrganizationOut)
      : (data as OrganizationOut)
  },

  async createOrg(payload: OrgCreate): Promise<OrganizationOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.createOrg(payload)
    }

    const { data } = await api.post<
      CreateOrgResponse | OrganizationOut | { data: CreateOrgResponse }
    >('/orgs/', payload)
    return unwrapCreatedOrganization(data)
  },

  async updateOrg(orgId: string, payload: OrgUpdate): Promise<OrganizationOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.updateOrg(orgId, payload)
    }

    const { data } = await api.put<OrganizationOut | { data: OrganizationOut }>(
      `/orgs/${orgId}`,
      payload,
    )
    return data && typeof data === 'object' && 'data' in data
      ? (data.data as OrganizationOut)
      : (data as OrganizationOut)
  },

  async deleteOrg(orgId: string): Promise<void> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.deleteOrg(orgId)
    }

    await api.delete(`/orgs/${orgId}`)
  },

  async activateOrg(orgId: string): Promise<OrganizationOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.activateOrg(orgId)
    }

    const { data } = await api.patch<OrganizationOut | { data: OrganizationOut }>(
      `/orgs/${orgId}/activate`,
    )
    return data && typeof data === 'object' && 'data' in data
      ? (data.data as OrganizationOut)
      : (data as OrganizationOut)
  },

  async deactivateOrg(orgId: string): Promise<OrganizationOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.deactivateOrg(orgId)
    }

    const { data } = await api.patch<OrganizationOut | { data: OrganizationOut }>(
      `/orgs/${orgId}/deactivate`,
    )
    return data && typeof data === 'object' && 'data' in data
      ? (data.data as OrganizationOut)
      : (data as OrganizationOut)
  },

  async getCeiling(orgId: string): Promise<CeilingOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.getCeiling(orgId)
    }

    const { data } = await api.get<unknown>(`/orgs/${orgId}/modules`)
    return normalizeCeiling(data, 0)
  },

  async replaceCeiling(orgId: string, payload: CeilingIn): Promise<CeilingOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.replaceCeiling(orgId, payload)
    }

    try {
      const { data } = await api.put<unknown>(`/orgs/${orgId}/modules`, payload)
      return normalizeCeiling(data, payload.expected_revision + 1)
    } catch (err) {
      if (isRevisionConflictError(err)) {
        throw new RevisionConflictError()
      }
      throw err
    }
  },

  /** POST /api/v1/orgs/{org_id}/modules/apply-bundle -- Required right: platform.ceilings.edit */
  async applyBundle(orgId: string, payload: ApplyBundleIn): Promise<CeilingOut> {
    if (developmentAuthService.shouldUseLocalStore(getAccessToken())) {
      const mock = await import('./dev/organization.mock')
      return mock.applyBundle(orgId, payload)
    }

    try {
      const { data } = await api.post<unknown>(`/orgs/${orgId}/modules/apply-bundle`, payload)
      return normalizeCeiling(data, payload.expected_revision + 1)
    } catch (err) {
      if (isRevisionConflictError(err)) {
        throw new RevisionConflictError()
      }
      throw err
    }
  },
}