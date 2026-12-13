import api from '@/lib/axios'

import type {
  OrganizationCeiling,
  PlatformOrganizationCeiling,
  OrganizationListResponse,
  CreateExtraAdminRoleRequest,
  CreateExtraAdminRoleResponse,
  CreateExtraAdminUserRequest,
  CreateExtraAdminUserResponse,
} from '@/types/extra-admin'

export const extraAdminService = {
  // List organizations (platform admin only)
  async getOrganizations(): Promise<OrganizationListResponse> {
    const { data } = await api.get<OrganizationListResponse>('/orgs/', {
      params: {
        is_active: true,
        skip: 0,
        limit: 200,
      },
    })

    return data
  },

  // Get the organization-visible ceiling (OrganizationAdmin)
  async getTenantCeiling(): Promise<OrganizationCeiling> {
    const { data } = await api.get<OrganizationCeiling>('/modules/')

    return data
  },

  // Get an organization's ceiling (platform admin)
  async getPlatformCeiling(
    orgId: string,
  ): Promise<PlatformOrganizationCeiling> {
    const { data } = await api.get<PlatformOrganizationCeiling>(
      `/orgs/${orgId}/modules`,
    )

    return data
  },

  // Create a role (OrganizationAdmin)
  async createTenantRole(
    payload: CreateExtraAdminRoleRequest,
  ): Promise<CreateExtraAdminRoleResponse> {
    const { data } = await api.post<CreateExtraAdminRoleResponse>(
      '/roles/',
      payload,
    )

    return data
  },

  // Create a role (platform admin)
  async createPlatformRole(
    orgId: string,
    payload: CreateExtraAdminRoleRequest,
  ): Promise<CreateExtraAdminRoleResponse> {
    const { data } = await api.post<CreateExtraAdminRoleResponse>(
      `/orgs/${orgId}/roles`,
      payload,
    )

    return data
  },

  // Create a user with a role assignment (OrganizationAdmin)
  async createTenantUser(
    payload: CreateExtraAdminUserRequest,
  ): Promise<CreateExtraAdminUserResponse> {
    const { data } = await api.post<CreateExtraAdminUserResponse>(
      '/users/',
      payload,
    )

    return data
  },

  // Create a user with a role assignment (platform admin)
  async createPlatformUser(
    orgId: string,
    payload: CreateExtraAdminUserRequest,
  ): Promise<CreateExtraAdminUserResponse> {
    const { data } = await api.post<CreateExtraAdminUserResponse>(
      `/orgs/${orgId}/users`,
      payload,
    )

    return data
  },

}
