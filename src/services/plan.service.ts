
import api from '@/lib/axios'
import type {
  Plan,
  PlanPayload,
  PlanVersionPayload,
  PlanListParams,
  PlanListResponse,
  SubscriptionPayload,
  SubscriptionOut,
  OrgPlanOut,
  UsageOut,
} from '@/types/plans'

export const planService = {
  // Plan catalog
  async list(params: PlanListParams = {}): Promise<PlanListResponse> {
    const { data } = await api.get<PlanListResponse>('/plans/', { params })
    return data
  },

  async getById(planId: string): Promise<Plan> {
    const { data } = await api.get<Plan>(`/plans/${planId}`)
    return data
  },

  async create(payload: PlanPayload): Promise<Plan> {
    const { data } = await api.post<Plan>('/plans/', payload)
    return data
  },

  async createVersion(
    planId: string,
    payload: PlanVersionPayload,
  ): Promise<Plan> {
    const { data } = await api.post<Plan>(
      `/plans/${planId}/versions`,
      payload,
    )
    return data
  },

  async activate(planId: string): Promise<Plan> {
    const { data } = await api.patch<Plan>(`/plans/${planId}/activate`)
    return data
  },

  async deactivate(planId: string): Promise<Plan> {
    const { data } = await api.patch<Plan>(`/plans/${planId}/deactivate`)
    return data
  },

  // Organization subscription
  async getSubscription(orgId: string): Promise<SubscriptionOut> {
    const { data } = await api.get<SubscriptionOut>(
      `/orgs/${orgId}/subscription`,
    )
    return data
  },

  async assignSubscription(
    orgId: string,
    payload: SubscriptionPayload,
  ): Promise<SubscriptionOut> {
    const { data } = await api.put<SubscriptionOut>(
      `/orgs/${orgId}/subscription`,
      payload,
    )
    return data
  },

  // Organization usage
  async getUsage(orgId: string): Promise<UsageOut> {
    const { data } = await api.get<UsageOut>(
      `/orgs/${orgId}/usage`,
    )
    return data
  },

  // Current organization plan and usage
  async getOrgPlan(orgId: string): Promise<OrgPlanOut> {
    const { data } = await api.get<OrgPlanOut>(
      `/orgs/${orgId}/plan`,
    )
    return data
  },

  // Backward-compatible method names
  async getOrganizationSubscription(
    orgId: string,
  ): Promise<SubscriptionOut> {
    return this.getSubscription(orgId)
  },

  async assignOrganizationSubscription(
    orgId: string,
    payload: SubscriptionPayload,
  ): Promise<SubscriptionOut> {
    return this.assignSubscription(orgId, payload)
  },

  async getOrganizationUsage(orgId: string): Promise<UsageOut> {
    return this.getUsage(orgId)
  },

  async getOrganizationPlan(orgId: string): Promise<OrgPlanOut> {
    return this.getOrgPlan(orgId)
  },
}
