import { devAcademyMock } from './academy.mock'
import { ENTITLEMENT_BUNDLES } from '@/lib/entitlement-bundles'
import type {
  ApplyBundleIn,
  CeilingIn,
  CeilingOut,
  OrgCreate,
  OrgUpdate,
  OrganizationOut,
} from '@/types/organization'

export async function listOrgs(search?: string): Promise<OrganizationOut[]> {
  return devAcademyMock.listOrgs(search)
}

export async function getOrg(orgId: string): Promise<OrganizationOut> {
  return devAcademyMock.getOrg(orgId)
}

export async function createOrg(payload: OrgCreate): Promise<OrganizationOut> {
  return devAcademyMock.createOrg(payload)
}

export async function updateOrg(orgId: string, payload: OrgUpdate): Promise<OrganizationOut> {
  return devAcademyMock.updateOrg(orgId, payload)
}

export async function deleteOrg(orgId: string): Promise<void> {
  devAcademyMock.deleteOrg(orgId)
}

export async function activateOrg(orgId: string): Promise<OrganizationOut> {
  return devAcademyMock.setOrgActive(orgId, true)
}

export async function deactivateOrg(orgId: string): Promise<OrganizationOut> {
  return devAcademyMock.setOrgActive(orgId, false)
}

export async function getCeiling(orgId: string): Promise<CeilingOut> {
  return devAcademyMock.getCeiling(orgId)
}

export async function replaceCeiling(
  orgId: string,
  payload: CeilingIn,
): Promise<CeilingOut> {
  return devAcademyMock.replaceCeiling(orgId, payload)
}

export async function applyBundle(
  orgId: string,
  payload: ApplyBundleIn,
): Promise<CeilingOut> {
  let bundleCodes: string[] = []
  try {
    const raw = localStorage.getItem('heftin_module_bundles_v1')
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{
        id: string
        modules?: Array<{ code: string } | string>
      }>
      const match = parsed.find((b) => b.id === payload.bundle_id)
      if (match && Array.isArray(match.modules)) {
        bundleCodes = match.modules
          .map((m) => (typeof m === 'string' ? m : m.code))
          .filter(Boolean)
      }
    }
  } catch {
    // Ignore storage parse failure.
  }

  if (bundleCodes.length === 0) {
    const fallback = ENTITLEMENT_BUNDLES.find((b) => b.id === payload.bundle_id)
    if (!fallback) {
      throw new Error('Bundle not found.')
    }
    bundleCodes = [...fallback.modules]
  }

  const current = await devAcademyMock.getCeiling(orgId)
  const nextModules =
    payload.mode === 'merge'
      ? Array.from(new Set([...current.modules, ...bundleCodes]))
      : Array.from(new Set(bundleCodes))

  return devAcademyMock.replaceCeiling(orgId, {
    expected_revision: payload.expected_revision,
    modules: nextModules,
  })
}