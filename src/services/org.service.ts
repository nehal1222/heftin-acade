import api from '@/lib/axios'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  ModuleRecord,
  OrganizationCeiling,
  OrganizationRecord,
} from '@/types/org'
import {
  extractList,
  extractOrganizationId,
  normalizeModule,
  normalizeOrganization,
  parseCeilingResponse,
} from './org-normalizers'

export {
  extractOrganizationId,
  normalizeModule,
  normalizeOrganization,
  parseCeilingResponse,
}

function isDevSession(): boolean {
  return typeof window !== 'undefined' && developmentAuthService.shouldUseLocalStore(getAccessToken())
}

export const orgService = {
  async getOrganization(orgId: string): Promise<OrganizationRecord> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return normalizeOrganization(devAcademyMock.getOrg(orgId))
    }
    const { data } = await api.get<unknown>(`/orgs/${encodeURIComponent(orgId)}`)
    return normalizeOrganization(data)
  },

  async getOrganizationCeiling(orgId: string): Promise<OrganizationCeiling> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return parseCeilingResponse(orgId, devAcademyMock.getCeiling(orgId))
    }
    const { data } = await api.get<unknown>(`/orgs/${encodeURIComponent(orgId)}/modules`)
    return parseCeilingResponse(orgId, data)
  },

  async listModules(): Promise<ModuleRecord[]> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock
        .listCatalogModules()
        .map(normalizeModule)
        .filter((item): item is ModuleRecord => item !== null)
    }
    const { data } = await api.get<unknown>('/modules/')
    return extractList(data)
      .map(normalizeModule)
      .filter((item): item is ModuleRecord => item !== null)
  },
}