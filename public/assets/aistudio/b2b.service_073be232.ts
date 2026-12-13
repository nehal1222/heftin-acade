import { toContactPayload } from '@/lib/contact-form'
import { contactService } from '@/services/contact.service'
import type { B2BOnboardingRequest } from '@/types/b2b'

export const b2bService = {
  async requestOnboarding(payload: B2BOnboardingRequest) {
    const notice = await contactService.getNotice()
    const expectedStudents = payload.expectedLearners.match(/\d[\d,]*/)?.[0]?.replaceAll(',', '') ?? ''

    return contactService.submitContact(toContactPayload({
      name: payload.contactName,
      email: payload.contactEmail,
      phone: payload.phone ?? '',
      organization: payload.orgName,
      category: 'request_access',
      subject: 'Organization access request',
      message: payload.notes || 'Please contact us about organization access.',
      org_type: payload.orgType === 'school' || payload.orgType === 'institute' || payload.orgType === 'other'
        ? payload.orgType
        : 'coaching',
      city: payload.city,
      expected_students: expectedStudents,
      exam_families: payload.examFocus ? [payload.examFocus] : [],
      consent: false,
      consent_version: notice.version,
      website: payload.website ?? '',
    }))
  },
}
