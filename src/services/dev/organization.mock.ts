import { devAcademyMock } from './academy.mock'
import type {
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