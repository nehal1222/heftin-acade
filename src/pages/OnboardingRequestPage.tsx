import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { AuthShell } from '@/components/auth/AuthShell'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import {
  CONTACT_LIMITS,
  EMPTY_CONTACT_INQUIRY,
  mapContactFieldErrors,
  toContactPayload,
  validateContactInquiry,
} from '@/lib/contact-form'
import { contactService } from '@/services/contact.service'
import type { ContactFieldErrors, ContactInquiry, PrivacyNoticeOut } from '@/types/contact'

export function OnboardingRequestPage() {
  const [form, setForm] = useState<ContactInquiry>(() => ({
    ...EMPTY_CONTACT_INQUIRY,
    category: 'request_access',
  }))
  const [notice, setNotice] = useState<PrivacyNoticeOut | null>(null)
  const [fieldErrors, setFieldErrors] = useState<ContactFieldErrors>({})
  const [errorMessage, setErrorMessage] = useState('')
  const [acceptedMessage, setAcceptedMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    let active = true
    contactService
      .getNotice()
      .then((nextNotice) => {
        if (!active) return
        setNotice(nextNotice)
        setForm((current) => ({ ...current, consent_version: nextNotice.version }))
      })
      .catch(() => {
        if (!active) return
        setForm((current) => ({
          ...current,
          consent_version: current.consent_version || '2026-10',
        }))
      })
    return () => {
      active = false
    }
  }, [])

  function updateField<K extends keyof ContactInquiry>(field: K, value: ContactInquiry[K]) {
    setForm((current) => ({ ...current, [field]: value }))
    setErrorMessage('')
    if (fieldErrors[field]) {
      setFieldErrors((current) => {
        const next = { ...current }
        delete next[field]
        return next
      })
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setFieldErrors({})

    const payloadForm: ContactInquiry = {
      ...form,
      category: 'request_access',
      consent_version: form.consent_version || notice?.version || '2026-10',
    }

    const validationErrors = validateContactInquiry(payloadForm)
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors)
      setErrorMessage(Object.values(validationErrors)[0] ?? 'Please check the highlighted fields.')
      return
    }

    setIsLoading(true)
    try {
      const accepted = await contactService.submitContact(toContactPayload(payloadForm))
      setAcceptedMessage(accepted.message)
    } catch (error) {
      const serverErrors = mapContactFieldErrors(getFieldErrors(error))
      if (Object.keys(serverErrors).length > 0) {
        setFieldErrors(serverErrors)
      }
      setErrorMessage(
        Object.values(serverErrors)[0] ??
          getErrorMessage(error, 'Unable to submit your request. Please try again.'),
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthShell
      activeTab="request"
      title="Request organization access"
      subtitle="Share your institute details to get provisioned by our onboarding team."
      maxWidthClass="max-w-[580px]"
    >
      {acceptedMessage ? (
        <div className="space-y-6 py-4 text-center" role="status">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary-dark">
            <CheckCircle2 size={24} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-foreground-strong">
              Request submitted
            </h2>
            <p className="text-sm leading-relaxed text-muted">{acceptedMessage}</p>
          </div>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => {
                setAcceptedMessage('')
                setForm({
                  ...EMPTY_CONTACT_INQUIRY,
                  category: 'request_access',
                  consent_version: notice?.version ?? '2026-10',
                })
              }}
            >
              Submit another
            </Button>
            <Link
              to={ROUTES.LOGIN}
              className="inline-flex h-11 items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5" noValidate>
          {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

          {/* Honeypot */}
          <div className="absolute -left-[10000px] top-auto size-px overflow-hidden" aria-hidden="true">
            <label htmlFor="req-website">Website</label>
            <input
              id="req-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(event) => updateField('website', event.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Organization name *"
              htmlFor="req-org"
              error={fieldErrors.organization}
            >
              <Input
                id="req-org"
                maxLength={CONTACT_LIMITS.company_name}
                autoComplete="organization"
                placeholder="e.g. Apex IAS Academy"
                value={form.organization}
                onChange={(event) => updateField('organization', event.target.value)}
                className="h-11 px-3.5"
              />
            </FormField>

            <FormField label="Organization type" htmlFor="req-type" error={fieldErrors.org_type}>
              <Select
                id="req-type"
                value={form.org_type}
                onChange={(event) =>
                  updateField('org_type', event.target.value as ContactInquiry['org_type'])
                }
                className="h-11 px-3.5"
              >
                <option value="coaching">Coaching institute</option>
                <option value="school">School</option>
                <option value="institute">College / institute</option>
                <option value="other">Other</option>
              </Select>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Contact name *" htmlFor="req-name" error={fieldErrors.name}>
              <Input
                id="req-name"
                maxLength={CONTACT_LIMITS.name}
                autoComplete="name"
                placeholder="Your full name"
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
                className="h-11 px-3.5"
              />
            </FormField>

            <FormField label="Work email *" htmlFor="req-email" error={fieldErrors.email}>
              <Input
                id="req-email"
                type="email"
                maxLength={CONTACT_LIMITS.email}
                autoComplete="email"
                placeholder="you@institute.edu"
                value={form.email}
                onChange={(event) => updateField('email', event.target.value)}
                className="h-11 px-3.5"
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="City" htmlFor="req-city" error={fieldErrors.city}>
              <Input
                id="req-city"
                maxLength={CONTACT_LIMITS.city}
                autoComplete="address-level2"
                placeholder="e.g. New Delhi"
                value={form.city}
                onChange={(event) => updateField('city', event.target.value)}
                className="h-11 px-3.5"
              />
            </FormField>

            <FormField
              label="Expected learners"
              htmlFor="req-students"
              error={fieldErrors.expected_students}
            >
              <Input
                id="req-students"
                type="number"
                min={1}
                max={CONTACT_LIMITS.expected_students}
                placeholder="e.g. 500"
                value={form.expected_students}
                onChange={(event) => updateField('expected_students', event.target.value)}
                className="h-11 px-3.5"
              />
            </FormField>
          </div>

          <FormField
            label="Requirements *"
            htmlFor="req-message"
            error={fieldErrors.message}
          >
            <textarea
              id="req-message"
              rows={3}
              maxLength={CONTACT_LIMITS.message}
              placeholder="Tell us about your exams, batches, and rollout timeline."
              value={form.message}
              onChange={(event) => updateField('message', event.target.value)}
              className="w-full resize-y rounded-control border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20"
            />
          </FormField>

          <div className="pt-1">
            <Button type="submit" className="h-11 w-full text-sm" loading={isLoading}>
              <span>Submit access request</span>
              <ArrowRight size={15} className="ml-1.5" aria-hidden="true" />
            </Button>
          </div>

          <p className="border-t border-border pt-5 text-center text-xs text-muted">
            Already registered?{' '}
            <Link to={ROUTES.LOGIN} className="font-semibold text-primary hover:text-primary-dark">
              Sign in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}
