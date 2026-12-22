
export interface FeatureLimits {
  max_students?: number | null
  max_staff?: number | null
  max_active_tests_per_month?: number | null
  allowed_test_kinds?: string[] | null
  allowed_exam_families?: string[] | null
  max_proctoring_level?: string | null
  max_storage_mb?: number | null
  max_evaluated_answers_per_month?: number | null
}

export type PlanAudience = 'organization' | 'individual'

export interface Plan {
  id: string
  code: string
  version: number
  name: string
  audience: PlanAudience
  is_active: boolean
  price_minor: number | null
  currency: string
  module_codes: string[]
  feature_limits: FeatureLimits
  created_at: string
}

export interface PlanBrief {
  code: string
  name: string
  version: number
}

export interface PlanPayload {
  name: string
  price_minor?: number | null
  currency?: string
  module_codes: string[]
  feature_limits?: FeatureLimits
  code: string
  audience?: PlanAudience
}

export interface PlanVersionPayload {
  name: string
  price_minor?: number | null
  currency?: string
  module_codes: string[]
  feature_limits?: FeatureLimits
}

export interface PlanListParams {
  audience?: PlanAudience
  is_active?: boolean
  code?: string
  skip?: number
  limit?: number
}

export interface PlanListResponse {
  total: number
  items: Plan[]
}

export interface UsageItem {
  metric: string
  used: number
  limit: number | null
  period: string
}

export interface UsageOut {
  items: UsageItem[]
}

export interface OrgPlanOut {
  plan: PlanBrief
  ends_at: string | null
  limits: FeatureLimits
  usage: UsageItem[]
}

export interface SubscriptionPayload {
  plan_id: string
  starts_at?: string | null
  ends_at?: string | null
  notes?: string | null
  overrides?: FeatureLimits | null
}

export interface SubscriptionPlan {
  id: string
  code: string
  version: number
  name: string
}

export interface SubscriptionOut {
  id: string
  org_id: string
  status: string
  plan: SubscriptionPlan
  starts_at: string
  ends_at: string | null
  assigned_by: string | null
  notes: string | null
  overrides: Record<string, unknown>
  limits: FeatureLimits
  created_at: string
}

// Backward-compatible names for existing code.
export type OrganizationUsage = UsageOut
export type OrganizationPlan = OrgPlanOut
export type OrganizationSubscriptionPayload = SubscriptionPayload
export type OrganizationSubscription = SubscriptionOut
