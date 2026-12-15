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
  LeadDetail,
  LeadSummary,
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

export const contactService = {
  async submitContact(payload: ContactIn): Promise<ContactAccepted> {
    if (isDemoAuthEnabled()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.createLead(payload)
    }
    const response = await api.post<ContactAccepted>('/contact/', payload, { skipAuth: true })
    const { data } = response
    if (response.status !== 201 || !data || typeof data.message !== 'string' || !data.message.trim()) {
      throw new Error('Contact API response did not include an acceptance message.')
    }
    return data
  },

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

  /** GET /api/v1/contact/{lead_id} — Required right: platform.leads.view */
  async getLead(leadId: string): Promise<LeadDetail> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.getLead(leadId)
    }
    const { data } = await api.get<unknown>(`/contact/${encodeURIComponent(leadId)}`)
    return unwrapApiData<LeadDetail>(data)
  },

  /** PATCH /api/v1/contact/{lead_id} — Required right: platform.leads.edit */
  async updateLead(leadId: string, payload: ContactUpdate): Promise<LeadDetail> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.updateLead(leadId, payload)
    }
    const { data } = await api.patch<unknown>(
      `/contact/${encodeURIComponent(leadId)}`,
      payload,
    )
    return unwrapApiData<LeadDetail>(data)
  },

  /** POST /api/v1/contact/{lead_id}/activities — Required right: platform.leads.edit */
  async createActivity(
    leadId: string,
    payload: CreateLeadActivityIn,
  ): Promise<LeadActivityOut> {
    const { data } = await api.post<unknown>(
      `/contact/${encodeURIComponent(leadId)}/activities`,
      payload,
    )
    return unwrapApiData<LeadActivityOut>(data)
  },

  /** POST /api/v1/contact/{lead_id}/erase — Required right: platform.leads.erase (204 No Content) */
  async eraseLead(leadId: string): Promise<void> {
    if (isDevSession()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      devAcademyMock.eraseLead(leadId)
      return
    }
    await api.post(`/contact/${encodeURIComponent(leadId)}/erase`)
  },

  async getNotice(): Promise<PrivacyNoticeOut> {
    if (isDemoAuthEnabled()) {
      const { devAcademyMock } = await import('./dev/academy.mock')
      return devAcademyMock.getNotice()
    }
    const { data } = await api.get<unknown>('/contact/notice', { skipAuth: true })
    return unwrapApiData<PrivacyNoticeOut>(data)
  },
}