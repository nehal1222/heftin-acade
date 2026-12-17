import { useEffect, useState } from 'react'
import { Check, CheckCircle2, Copy } from 'lucide-react'
import {
  EMPTY_CONTACT_INQUIRY,
  CONTACT_LIMITS,
  getPrivacyNoticeText,
  mapContactFieldErrors,
  toContactPayload,
  validateContactInquiry,
} from '@/lib/contact-form'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { contactService } from '@/services/contact.service'
import type {
  ContactCategory,
  ContactFieldErrors,
  ContactInquiry,
  PrivacyNoticeOut,
} from '@/types/contact'

const EXAM_FAMILIES = ['JEE', 'NEET', 'UPSC', 'SSC', 'Banking', 'State exams'] as const

type ContactRequestFormProps = {
  initialCategory?: ContactCategory
  compact?: boolean
}

function formFromLocation(initialCategory: ContactCategory): ContactInquiry {
  const params = new URLSearchParams(window.location.search)
  const requestedCategory = params.get('category')
  const category = ['request_access', 'demo', 'support', 'general'].includes(requestedCategory ?? '')
    ? requestedCategory as ContactCategory
    : initialCategory

  return {
    ...EMPTY_CONTACT_INQUIRY,
    category,
    utm_source: params.get('utm_source') ?? undefined,
    utm_medium: params.get('utm_medium') ?? undefined,
    utm_campaign: params.get('utm_campaign') ?? undefined,
  }
}

function generateLeadReferenceId(): string {
  const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `LEAD-${dateStamp}-${suffix}`
}

export function ContactRequestForm({
  initialCategory = 'general',
  compact = false,
}: ContactRequestFormProps) {
  const [form, setForm] = useState<ContactInquiry>(() => formFromLocation(initialCategory))
  const [notice, setNotice] = useState<PrivacyNoticeOut | null>(null)
  const [noticeError, setNoticeError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<ContactFieldErrors>({})
  const [errorMessage, setErrorMessage] = useState('')
  const [acceptedMessage, setAcceptedMessage] = useState('')
  const [generatedLeadId, setGeneratedLeadId] = useState('')
  const [copiedLeadId, setCopiedLeadId] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    let active = true
    setNoticeError('')

    contactService.getNotice()
      .then((nextNotice) => {
        if (!active) return
        setNotice(nextNotice)
        setForm((current) => ({ ...current, consent_version: nextNotice.version }))
      })
      .catch((error: unknown) => {
        if (!active) return
        setNoticeError(getErrorMessage(error, 'The privacy notice could not be loaded. Please try again.'))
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

  function toggleExamFamily(exam: string) {
    updateField(
      'exam_families',
      form.exam_families.includes(exam)
        ? form.exam_families.filter((item) => item !== exam)
        : [...form.exam_families, exam],
    )
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setFieldErrors({})

    if (!notice || !form.consent_version) {
      setErrorMessage('The privacy notice must load before this enquiry can be sent.')
      return
    }

    const validationErrors = validateContactInquiry(form)
    if (Object.keys(validationErrors).length) {
      setFieldErrors(validationErrors)
      setErrorMessage(Object.values(validationErrors)[0] ?? 'Please correct the highlighted fields.')
      return
    }

    setIsLoading(true)
    try {
      const accepted = await contactService.submitContact(toContactPayload(form))
      const resolvedId = accepted.lead_id || accepted.id || generateLeadReferenceId()
      setGeneratedLeadId(resolvedId)
      setAcceptedMessage(accepted.message)
    } catch (error) {
      const serverErrors = mapContactFieldErrors(getFieldErrors(error))
      if (Object.keys(serverErrors).length) {
        setFieldErrors(serverErrors)
      }
      setErrorMessage(
        Object.values(serverErrors)[0]
        ?? getErrorMessage(error, 'Unable to submit your enquiry. Please try again.'),
      )
    } finally {
      setIsLoading(false)
    }
  }

  function reset() {
    setForm({
      ...formFromLocation(initialCategory),
      consent_version: notice?.version ?? '',
    })
    setAcceptedMessage('')
    setGeneratedLeadId('')
    setCopiedLeadId(false)
    setErrorMessage('')
    setFieldErrors({})
  }

  async function copyLeadId() {
    if (!generatedLeadId || typeof navigator === 'undefined' || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(generatedLeadId)
      setCopiedLeadId(true)
      window.setTimeout(() => setCopiedLeadId(false), 2000)
    } catch {
      // Ignore clipboard permission errors
    }
  }

  if (acceptedMessage) {
    return (
      <div className="space-y-4 py-4 text-center" role="status">
        <CheckCircle2 className="mx-auto text-primary" size={42} aria-hidden="true" />
        <h2 className="font-display text-heading-sm font-semibold text-foreground-strong">Enquiry received</h2>
        <p className="text-body-sm text-muted">{acceptedMessage}</p>
        {generatedLeadId && (
          <div className="mx-auto flex max-w-sm items-center justify-between gap-3 rounded-control border border-border bg-surface px-4 py-2.5 text-left">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted">Lead ID</p>
              <p className="truncate font-mono text-sm font-semibold text-foreground-strong">
                {generatedLeadId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyLeadId()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-control border border-border px-2.5 py-1.5 text-xs font-medium text-foreground-strong hover:bg-primary-soft"
            >
              {copiedLeadId ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              {copiedLeadId ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}
        <button type="button" onClick={reset} className="rounded-control border border-border px-4 py-2 text-body-sm font-semibold text-primary hover:bg-primary-soft">
          Send another enquiry
        </button>
      </div>
    )
  }

  const inputClass = 'mt-1 w-full rounded-control border border-border bg-surface px-3 py-2 text-body-sm text-foreground outline-none focus:border-primary disabled:opacity-60'
  const errorClass = 'mt-1 text-caption text-error'

  return (
    <form onSubmit={submit} noValidate className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="rounded-control border border-border bg-primary-soft/40 p-3 text-caption leading-relaxed text-muted">
        {notice ? (
          <>
            <p>{getPrivacyNoticeText(notice.version, notice.owner, notice.owner_email)}</p>
            <p className="mt-2">If you are under 18, ask a parent or guardian before sending this form.</p>
            <p className="mt-2 font-medium text-foreground-strong">Privacy notice version {notice.version}</p>
          </>
        ) : (
          <p>{noticeError || 'Loading the privacy notice\u2026'}</p>
        )}
      </div>

      <div className="absolute -left-[10000px] top-auto size-px overflow-hidden" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={(event) => updateField('website', event.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" error={fieldErrors.name} required>
          <input className={inputClass} maxLength={CONTACT_LIMITS.name} autoComplete="name" value={form.name} onChange={(event) => updateField('name', event.target.value)} />
        </Field>
        <Field label="Email" error={fieldErrors.email} required>
          <input className={inputClass} maxLength={CONTACT_LIMITS.email} type="email" autoComplete="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone (optional)" error={fieldErrors.phone}>
          <input className={inputClass} maxLength={CONTACT_LIMITS.phone} type="tel" autoComplete="tel" value={form.phone} onChange={(event) => updateField('phone', event.target.value)} />
        </Field>
        <Field label="Enquiry category" error={fieldErrors.category} required>
          <select className={inputClass} value={form.category} onChange={(event) => updateField('category', event.target.value as ContactCategory)}>
            <option value="request_access">Request access</option>
            <option value="demo">Book a demo</option>
            <option value="support">Support</option>
            <option value="general">General enquiry</option>
          </select>
        </Field>
      </div>

      <Field label="Organization / institute name" error={fieldErrors.organization} required={form.category === 'request_access'}>
        <input className={inputClass} maxLength={CONTACT_LIMITS.company_name} autoComplete="organization" value={form.organization} onChange={(event) => updateField('organization', event.target.value)} />
      </Field>

      {form.category === 'request_access' && (
        <div className="space-y-4 rounded-control border border-border bg-surface p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Organization type" error={fieldErrors.org_type}>
              <select className={inputClass} value={form.org_type} onChange={(event) => updateField('org_type', event.target.value as ContactInquiry['org_type'])}>
                <option value="coaching">Coaching institute</option>
                <option value="school">School</option>
                <option value="institute">College / institute</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="City" error={fieldErrors.city}>
              <input className={inputClass} maxLength={CONTACT_LIMITS.city} autoComplete="address-level2" value={form.city} onChange={(event) => updateField('city', event.target.value)} />
            </Field>
          </div>
          <Field label="Expected students" error={fieldErrors.expected_students}>
            <input className={inputClass} type="number" min={1} max={CONTACT_LIMITS.expected_students} value={form.expected_students} onChange={(event) => updateField('expected_students', event.target.value)} />
          </Field>
          <fieldset>
            <legend className="text-caption font-semibold text-foreground-strong">Exam families (optional)</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXAM_FAMILIES.map((exam) => (
                <label key={exam} className="flex items-center gap-2 rounded-control border border-border px-3 py-2 text-caption text-muted">
                  <input type="checkbox" checked={form.exam_families.includes(exam)} onChange={() => toggleExamFamily(exam)} />
                  {exam}
                </label>
              ))}
            </div>
            {fieldErrors.exam_families && <p className={errorClass}>{fieldErrors.exam_families}</p>}
          </fieldset>
        </div>
      )}

      <Field label="Subject (optional)" error={fieldErrors.subject}>
        <input className={inputClass} maxLength={CONTACT_LIMITS.subject} value={form.subject} onChange={(event) => updateField('subject', event.target.value)} />
      </Field>

      <Field label="Message" error={fieldErrors.message} required>
        <textarea className={`${inputClass} min-h-28 resize-y`} maxLength={CONTACT_LIMITS.message} value={form.message} onChange={(event) => updateField('message', event.target.value)} />
      </Field>

      <label className="flex items-start gap-2 text-caption leading-relaxed text-muted">
        <input className="mt-0.5" type="checkbox" checked={form.consent} onChange={(event) => updateField('consent', event.target.checked)} />
        <span>Optional: I would like to receive product news and marketing from Heftin Academy. I can withdraw this consent at any time.</span>
      </label>

      {errorMessage && <div role="alert" className="rounded-control border border-error/20 bg-error-soft/30 p-3 text-caption text-error">{errorMessage}</div>}

      <button type="submit" disabled={isLoading || !notice} className="w-full rounded-control bg-primary px-5 py-2.5 text-body-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50">
        {isLoading ? 'Sending enquiry\u2026' : 'Send enquiry'}
      </button>
    </form>
  )
}

function Field({
  label,
  required = false,
  error,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  children: React.ReactNode
}) {
  return (
    <label className="block text-caption font-semibold text-foreground-strong">
      {label}{required && <span className="text-error"> *</span>}
      {children}
      {error && <span className="mt-1 block text-caption font-normal text-error">{error}</span>}
    </label>
  )
}