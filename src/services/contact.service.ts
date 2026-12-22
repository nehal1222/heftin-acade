import api from '@/lib/axios'
import { extractPagedItems, unwrapApiData } from '@/lib/api-response'
import { getAccessToken } from '@/lib/storage'
import { developmentAuthService } from '@/services/development-auth.service'
import type {
  ContactAccepted,
  ContactIn,
  ContactUpdate,
  CreateLeadActivityIn,
  LeadActivityOut,
  LeadAssignee,
  LeadDetail,
  LeadSummary,
  LeadSummaryMetrics,
  PrivacyNoticeOut,
} from '@/types/contact'

export interface LeadPage {
  total: number
  items: LeadSummary[]
}

function isDevSession(): boolean {
  return typeof window !== 'undefined' && developmentAuthService.shouldUseLocalStore(getAccessToken())
}

function isDemoAuthEnabled(): boolean {
  return typeof window !== 'undefined' && developmentAuthService.isEnabled()
}

function normalizeAssignees(response: unknown): LeadAssignee[] {
  const payload = unwrapApiData<unknown>(response)
  const rawList: unknown[] = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? ((Array.isArray((payload as { items?: unknown }).items)
          ? (payload as { items: unknown[] }).items
          : Array.isArray((payload as { assignees?: unknown }).assignees)
            ? (payload as { assignees: unknown[] }).assignees
            : Array.isArray((payload as { users?: unknown }).users)
              ? (payload as { users: unknown[] }).users
              : []) as unknown[])
      : []

  const seen = new Set<string>()
  const result: LeadAssignee[] = []
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue
    const r = entry as Record<string, unknown>
    const id = typeof r.id === 'string' ? r.id : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    const displayName =
      (typeof r.display_name === 'string' && r.display_name.trim()) ||
      (typeof r.full_name === 'string' && r.full_name.trim()) ||
      (typeof r.name === 'string' && r.name.trim()) ||
      (typeof r.email === 'string' && r.email.trim()) ||
      id
    result.push({
      id,
      display_name: displayName,
      email: typeof r.email === 'string' && r.email.trim() ? r.email.trim() : null,
    })
  }
  return result
}

function unwrapLeadDetail(raw: unknown): LeadDetail {
  const unwrapped = unwrapApiData<unknown>(raw)
  const record =
    unwrapped &&
    typeof unwrapped === 'object' &&
    !Array.isArray(unwrapped) &&
    'lead' in unwrapped &&
    (unwrapped as { lead?: unknown }).lead &&
    typeof (unwrapped as { lead?: unknown }).lead === 'object'
      ? ((unwrapped as { lead: Record<string, unknown> }).lead)
      : (unwrapped as Record<string, unknown>)

  return {
    ...(record as unknown as LeadDetail),
    version: typeof record?.version === 'number' ? record.version : 1,
  }
}

export const contactService = {
  /** POST /api/v1/contact/ -- Public lead submission */
  async submitContact(payload: ContactIn): Promise<ContactAccepted> {
    if (isDemoAuthEnabled()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.createLead(payload)
    }
    const response = await api.post<unknown>('/contact/', payload, { skipAuth: true })
    const data = unwrapApiData<Record<string, unknown>>(response.data)
    if (
      response.status !== 201 ||
      !data ||
      typeof data.message !== 'string' ||
      !data.message.trim()
    ) {
      throw new Error('Contact API response did not include an acceptance message.')
    }
    const rawId =
      typeof data.lead_id === 'string' && data.lead_id.trim()
        ? data.lead_id.trim()
        : typeof data.id === 'string' && data.id.trim()
          ? data.id.trim()
          : undefined
    return {
      message: data.message,
      ...(rawId ? { id: rawId, lead_id: rawId } : {}),
    }
  },

  /** GET /api/v1/contact/ -- Required right: platform.leads.view */
  async listLeadsPage(params?: Record<string, unknown>): Promise<LeadPage> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.listLeads(typeof params?.status === 'string' ? params.status : undefined)
    }
    const { data } = await api.get<unknown>('/contact/', { params })
    return extractPagedItems<LeadSummary>(data)
  },

  async listLeads(params?: Record<string, unknown>): Promise<LeadSummary[]> {
    const page = await contactService.listLeadsPage(params)
    return page.items
  },

  /** GET /api/v1/contact/summary -- Required right: platform.leads.view */
  async getLeadSummary(): Promise<LeadSummaryMetrics> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.getLeadSummary()
    }
    const { data } = await api.get<unknown>('/contact/summary')
    return unwrapApiData<LeadSummaryMetrics>(data)
  },

  /** GET /api/v1/contact/assignees -- Required right: platform.leads.view / platform.leads.edit */
  async getAssignees(): Promise<LeadAssignee[]> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.getLeadAssignees()
    }
    const { data } = await api.get<unknown>('/contact/assignees')
    return normalizeAssignees(data)
  },

  /** GET /api/v1/contact/{lead_id} -- Required right: platform.leads.view */
  async getLead(leadId: string): Promise<LeadDetail> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return unwrapLeadDetail(devAcademyMock.getLead(leadId))
    }
    const { data } = await api.get<unknown>(`/contact/${encodeURIComponent(leadId)}`)
    return unwrapLeadDetail(data)
  },

  /** PATCH /api/v1/contact/{lead_id} -- Required right: platform.leads.edit */
  async updateLead(leadId: string, payload: ContactUpdate): Promise<LeadDetail> {
    const resolvedVersion =
      typeof payload.expected_version === 'number' && Number.isFinite(payload.expected_version)
        ? payload.expected_version
        : (await contactService.getLead(leadId)).version
    const safePayload: ContactUpdate = {
      ...payload,
      expected_version: resolvedVersion,
    }

    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return unwrapLeadDetail(devAcademyMock.updateLead(leadId, safePayload))
    }
    const { data } = await api.patch<unknown>(
      `/contact/${encodeURIComponent(leadId)}`,
      safePayload,
    )
    return unwrapLeadDetail(data)
  },

  /** GET /api/v1/contact/{lead_id}/activities -- Required right: platform.leads.view */
  async listActivities(
    leadId: string,
    params?: Record<string, unknown>,
  ): Promise<LeadActivityOut[]> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.listLeadActivities(leadId)
    }
    const { data } = await api.get<unknown>(
      `/contact/${encodeURIComponent(leadId)}/activities`,
      { params },
    )
    const unwrapped = unwrapApiData<unknown>(data)
    if (
      unwrapped &&
      typeof unwrapped === 'object' &&
      !Array.isArray(unwrapped) &&
      Array.isArray((unwrapped as { activities?: unknown }).activities)
    ) {
      return (unwrapped as { activities: LeadActivityOut[] }).activities
    }
    return extractPagedItems<LeadActivityOut>(data).items
  },

  /** POST /api/v1/contact/{lead_id}/activities -- Required right: platform.leads.edit */
  async createActivity(
    leadId: string,
    payload: CreateLeadActivityIn,
  ): Promise<LeadActivityOut> {
    const resolvedVersion =
      typeof payload.expected_version === 'number' && Number.isFinite(payload.expected_version)
        ? payload.expected_version
        : (await contactService.getLead(leadId)).version
    const safePayload: CreateLeadActivityIn = {
      ...payload,
      expected_version: resolvedVersion,
    }

    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.createLeadActivity(leadId, safePayload)
    }
    const { data } = await api.post<unknown>(
      `/contact/${encodeURIComponent(leadId)}/activities`,
      safePayload,
    )
    return unwrapApiData<LeadActivityOut>(data)
  },

  /** POST /api/v1/contact/{lead_id}/erase -- Required right: platform.leads.erase (204 No Content) */
  async eraseLead(leadId: string): Promise<void> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      devAcademyMock.eraseLead(leadId)
      return
    }
    await api.post(`/contact/${encodeURIComponent(leadId)}/erase`)
  },

  /** GET /api/v1/contact/notice -- Public privacy notice metadata */
  async getNotice(): Promise<PrivacyNoticeOut> {
    if (isDemoAuthEnabled()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.getNotice()
    }
    const { data } = await api.get<unknown>('/contact/notice', { skipAuth: true })
    return unwrapApiData<PrivacyNoticeOut>(data)
  },
}