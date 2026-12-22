import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import axios from 'axios'
import { ArrowLeft, CheckCircle2, MessageSquarePlus, ShieldAlert } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { StatusPill } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage, getFieldErrors } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { RIGHTS } from '@/lib/rights'
import { contactService } from '@/services/contact.service'
import type {
  ContactOutcome,
  ContactStatus,
  ContactUpdate,
  CreateLeadActivityIn,
  LeadActivityKind,
  LeadActivityOut,
  LeadAssignee,
} from '@/types/contact'

type NormalizedLeadDetail = {
  id: string
  name: string | null
  email: string | null
  phone: string | null
  companyName: string | null
  orgType: string
  city: string
  expectedStudents: string
  examFamilies: string[]
  category: string
  subject: string
  message: string | null
  consent: boolean
  consentVersion: string
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  status: ContactStatus
  outcome: ContactOutcome
  internalNotes: string
  followUpAt: string | null
  version: number
  allowedTransitions: ContactStatus[]
  assignedTo: LeadAssignee | null
  createdAccountId: string | null
  closedAt: string | null
  erasedAt: string | null
  createdAt: string
  updatedAt: string
}

const VALID_STATUSES: ContactStatus[] = ['new', 'contacted', 'closed']

function isContactStatus(value: unknown): value is ContactStatus {
  return value === 'new' || value === 'contacted' || value === 'closed'
}

function defaultAllowedTransitions(status: ContactStatus): ContactStatus[] {
  if (status === 'new') return ['contacted']
  if (status === 'contacted') return ['closed']
  return ['contacted']
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toIsoStringOrNull(localValue: string): string | null {
  if (!localValue.trim()) return null
  const date = new Date(localValue)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '\u2014'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  })} IST`
}

function normalizeDetail(raw: unknown): NormalizedLeadDetail | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string') return null

  const status: ContactStatus = isContactStatus(r.status) ? r.status : 'new'
  const outcome: ContactOutcome =
    r.outcome === 'approved' || r.outcome === 'rejected' ? r.outcome : 'none'

  const rawTransitions = Array.isArray(r.allowed_transitions)
    ? r.allowed_transitions.filter(isContactStatus)
    : []

  const assignedRaw = r.assigned_to
  const assignedTo: LeadAssignee | null =
    assignedRaw &&
    typeof assignedRaw === 'object' &&
    typeof (assignedRaw as Record<string, unknown>).id === 'string'
      ? {
          id: (assignedRaw as Record<string, unknown>).id as string,
          display_name:
            typeof (assignedRaw as Record<string, unknown>).display_name === 'string'
              ? ((assignedRaw as Record<string, unknown>).display_name as string)
              : ((assignedRaw as Record<string, unknown>).id as string),
        }
      : null

  return {
    id: r.id,
    name: typeof r.name === 'string' && r.name.trim() ? r.name : null,
    email: typeof r.email === 'string' && r.email.trim() ? r.email : null,
    phone: typeof r.phone === 'string' && r.phone.trim() ? r.phone : null,
    companyName:
      typeof r.company_name === 'string' && r.company_name.trim()
        ? r.company_name
        : typeof r.organization === 'string' && r.organization.trim()
          ? r.organization
          : null,
    orgType: typeof r.org_type === 'string' && r.org_type ? r.org_type : '\u2014',
    city: typeof r.city === 'string' && r.city ? r.city : '\u2014',
    expectedStudents:
      typeof r.expected_students === 'number' || typeof r.expected_students === 'string'
        ? String(r.expected_students)
        : '\u2014',
    examFamilies: Array.isArray(r.exam_families)
      ? r.exam_families.filter((item): item is string => typeof item === 'string' && Boolean(item))
      : [],
    category: typeof r.category === 'string' ? r.category : 'general',
    subject: typeof r.subject === 'string' && r.subject ? r.subject : '\u2014',
    message: typeof r.message === 'string' && r.message.trim() ? r.message : null,
    consent: Boolean(r.consent),
    consentVersion:
      typeof r.consent_version === 'string' && r.consent_version ? r.consent_version : '\u2014',
    utmSource: typeof r.utm_source === 'string' && r.utm_source ? r.utm_source : null,
    utmMedium: typeof r.utm_medium === 'string' && r.utm_medium ? r.utm_medium : null,
    utmCampaign: typeof r.utm_campaign === 'string' && r.utm_campaign ? r.utm_campaign : null,
    status,
    outcome,
    internalNotes: typeof r.internal_notes === 'string' ? r.internal_notes : '',
    followUpAt: typeof r.follow_up_at === 'string' && r.follow_up_at ? r.follow_up_at : null,
    version: typeof r.version === 'number' ? r.version : 1,
    allowedTransitions:
      rawTransitions.length > 0 ? rawTransitions : defaultAllowedTransitions(status),
    assignedTo,
    createdAccountId:
      typeof r.created_account_id === 'string' && r.created_account_id
        ? r.created_account_id
        : null,
    closedAt: typeof r.closed_at === 'string' && r.closed_at ? r.closed_at : null,
    erasedAt: typeof r.erased_at === 'string' && r.erased_at ? r.erased_at : null,
    createdAt: typeof r.created_at === 'string' ? r.created_at : '\u2014',
    updatedAt: typeof r.updated_at === 'string' ? r.updated_at : '\u2014',
  }
}

export function LeadDetailPage() {
  const { leadId } = useParams<{ leadId: string }>()
  const location = useLocation()
  const { hasRight } = useAuth()

  const canEdit = hasRight(RIGHTS.PLATFORM_LEADS_EDIT)
  const canErase = hasRight(RIGHTS.PLATFORM_LEADS_ERASE)

  const [lead, setLead] = useState<NormalizedLeadDetail | null>(null)
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [versionConflict, setVersionConflict] = useState(false)

  const [status, setStatus] = useState<ContactStatus>('new')
  const [outcome, setOutcome] = useState<ContactOutcome>('none')
  const [internalNotes, setInternalNotes] = useState('')
  const [assignedToId, setAssignedToId] = useState('')
  const [followUpAt, setFollowUpAt] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const [activityKind, setActivityKind] = useState<LeadActivityKind>('note')
  const [activityText, setActivityText] = useState('')
  const [activityFollowUpAt, setActivityFollowUpAt] = useState('')
  const [activityErrors, setActivityErrors] = useState<Record<string, string>>({})
  const [submittingActivity, setSubmittingActivity] = useState(false)
  const [activities, setActivities] = useState<LeadActivityOut[]>([])
  const [activitiesError, setActivitiesError] = useState<string | null>(null)
  const [assignees, setAssignees] = useState<LeadAssignee[]>([])

  const [reviewLeadSaveOpen, setReviewLeadSaveOpen] = useState(false)
  const [reviewActivityOpen, setReviewActivityOpen] = useState(false)

  const [confirmErase, setConfirmErase] = useState(false)
  const [erasing, setErasing] = useState(false)

  const syncFormFromLead = useCallback((normalized: NormalizedLeadDetail) => {
    setLead(normalized)
    setStatus(normalized.status)
    setOutcome(normalized.outcome)
    setInternalNotes(normalized.internalNotes)
    setAssignedToId(normalized.assignedTo?.id ?? '')
    setFollowUpAt(toDatetimeLocalValue(normalized.followUpAt))
  }, [])

  const refreshActivities = useCallback(async () => {
    if (!leadId) return
    setActivitiesError(null)
    try {
      const items = await contactService.listActivities(leadId)
      setActivities(items)
    } catch (err) {
      setActivitiesError(getErrorMessage(err, 'Failed to load activities.'))
    }
  }, [leadId])

  const load = useCallback(async () => {
    if (!leadId) {
      setState('notFound')
      return
    }
    setState('loading')
    setError(null)
    setActivitiesError(null)
    setVersionConflict(false)
    try {
      const [leadRes, activitiesRes, assigneesRes] = await Promise.allSettled([
        contactService.getLead(leadId),
        contactService.listActivities(leadId),
        canEdit ? contactService.getAssignees() : Promise.resolve<LeadAssignee[]>([]),
      ])

      if (leadRes.status === 'rejected') {
        throw leadRes.reason
      }

      const normalized = normalizeDetail(leadRes.value)
      if (!normalized) {
        setState('notFound')
        return
      }
      syncFormFromLead(normalized)

      if (activitiesRes.status === 'fulfilled') {
        setActivities(activitiesRes.value)
      } else {
        setActivitiesError(getErrorMessage(activitiesRes.reason, 'Failed to load activities.'))
      }
      if (assigneesRes.status === 'fulfilled') {
        setAssignees(assigneesRes.value)
      }

      setState('ready')
    } catch (err) {
      const apiState = getApiState(err)
      setState(apiState)
      if (apiState !== 'forbidden' && apiState !== 'notFound') {
        setError(getErrorMessage(err, 'Failed to load lead details.'))
      }
    }
  }, [leadId, canEdit, syncFormFromLead])

  useEffect(() => {
    void load()
  }, [load])

  const selectableStatuses = useMemo<ContactStatus[]>(() => {
    if (!lead) return VALID_STATUSES
    const allowed = new Set<ContactStatus>([lead.status, ...lead.allowedTransitions])
    return VALID_STATUSES.filter((item) => allowed.has(item))
  }, [lead])

  const assigneeOptions = useMemo<LeadAssignee[]>(() => {
    if (!lead?.assignedTo) return assignees
    const exists = assignees.some((item) => item.id === lead.assignedTo?.id)
    return exists ? assignees : [lead.assignedTo, ...assignees]
  }, [assignees, lead?.assignedTo])

  const isClosingTransition = lead !== null && status === 'closed' && lead.status !== 'closed'

  function handleStatusSelect(nextStatus: ContactStatus) {
    setStatus(nextStatus)
    if (nextStatus === 'closed' && outcome === 'approved') {
      setOutcome('none')
    }
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!leadId || !lead || !canEdit) return
    setError(null)
    setNotice(null)
    setFieldErrors({})
    setVersionConflict(false)
    setReviewLeadSaveOpen(true)
  }

  async function confirmLeadSave() {
    if (!leadId || !lead || !canEdit) return

    setSaving(true)
    setError(null)
    setNotice(null)
    setFieldErrors({})
    setVersionConflict(false)

    const payload: ContactUpdate = {
      expected_version: lead.version,
      status,
      internal_notes: internalNotes.trim() || null,
      outcome: status === 'closed' && outcome === 'approved' ? 'none' : outcome,
      assigned_to: assignedToId.trim() || null,
      follow_up_at: toIsoStringOrNull(followUpAt),
    }

    try {
      const updatedRaw = await contactService.updateLead(leadId, payload)
      const updated = normalizeDetail(updatedRaw)
      if (updated) {
        syncFormFromLead(updated)
      }
      void refreshActivities()
      setReviewLeadSaveOpen(false)
      setNotice('Lead updated successfully.')
    } catch (err) {
      const isConflict =
        (axios.isAxiosError(err) && err.response?.status === 409) ||
        (err instanceof Error && (err as { status?: number }).status === 409) ||
        (err instanceof Error && err.message.toLowerCase().includes('version conflict'))
      if (isConflict) {
        setVersionConflict(true)
        try {
          const freshRaw = await contactService.getLead(leadId)
          const fresh = normalizeDetail(freshRaw)
          if (fresh) syncFormFromLead(fresh)
        } catch {
          // Keep current state if reload fails
        }
      }
      setFieldErrors(getFieldErrors(err))
      setError(getErrorMessage(err, 'Failed to update lead.'))
      setReviewLeadSaveOpen(false)
    } finally {
      setSaving(false)
    }
  }

  function handleCreateActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!leadId || !lead || !canEdit) return

    if (!activityText.trim()) {
      setActivityErrors({ text: 'Please enter a note or follow-up summary.' })
      return
    }

    setError(null)
    setNotice(null)
    setActivityErrors({})
    setVersionConflict(false)
    setReviewActivityOpen(true)
  }

  async function confirmCreateActivity() {
    if (!leadId || !lead || !canEdit) return

    if (!activityText.trim()) {
      setActivityErrors({ text: 'Please enter a note or follow-up summary.' })
      setReviewActivityOpen(false)
      return
    }

    setSubmittingActivity(true)
    setError(null)
    setNotice(null)
    setActivityErrors({})
    setVersionConflict(false)

    const isoFollowUp = toIsoStringOrNull(activityFollowUpAt)
    const activityPayload: CreateLeadActivityIn = {
      kind: activityKind,
      text: activityText.trim(),
      expected_version: lead.version,
      ...(isoFollowUp ? { follow_up_at: isoFollowUp } : {}),
    }

    try {
      const created = await contactService.createActivity(leadId, activityPayload)

      setActivities((prev) => [created, ...prev.filter((item) => item.id !== created.id)])
      setActivityText('')
      setActivityFollowUpAt('')

      try {
        const refreshedRaw = await contactService.getLead(leadId)
        const refreshed = normalizeDetail(refreshedRaw)
        if (refreshed) {
          syncFormFromLead(refreshed)
        }
      } catch {
        setLead((prev) =>
          prev
            ? {
                ...prev,
                version: prev.version + 1,
                followUpAt: isoFollowUp ?? prev.followUpAt,
                updatedAt: created.created_at,
              }
            : prev,
        )
        if (isoFollowUp) {
          setFollowUpAt(toDatetimeLocalValue(isoFollowUp))
        }
      }
      setReviewActivityOpen(false)
      setNotice('Activity recorded and lead updated.')
    } catch (err) {
      const isConflict =
        (axios.isAxiosError(err) && err.response?.status === 409) ||
        (err instanceof Error && (err as { status?: number }).status === 409) ||
        (err instanceof Error && err.message.toLowerCase().includes('version conflict'))
      if (isConflict) {
        setVersionConflict(true)
        try {
          const freshRaw = await contactService.getLead(leadId)
          const fresh = normalizeDetail(freshRaw)
          if (fresh) syncFormFromLead(fresh)
        } catch {
          // Keep current state if reload fails
        }
      }
      const parsedFields = getFieldErrors(err)
      setActivityErrors(parsedFields)
      const firstFieldError = Object.values(parsedFields)[0]
      setError(firstFieldError || getErrorMessage(err, 'Failed to append activity.'))
      setReviewActivityOpen(false)
    } finally {
      setSubmittingActivity(false)
    }
  }

  async function handleErase() {
    if (!leadId || !canErase) return
    setErasing(true)
    setError(null)
    setNotice(null)
    try {
      await contactService.eraseLead(leadId)
      setConfirmErase(false)
      await load()
      setNotice('Lead personal data erased (name, email, phone, company, and message cleared).')
    } catch (err) {
      setConfirmErase(false)
      setError(getErrorMessage(err, 'Failed to erase lead data.'))
    } finally {
      setErasing(false)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to={
              lead?.erasedAt ||
              (location.state as { fromSection?: string } | null)?.fromSection === 'deleted'
                ? `${ROUTES.LEADS}?section=deleted`
                : ROUTES.LEADS
            }
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            {lead?.erasedAt ||
            (location.state as { fromSection?: string } | null)?.fromSection === 'deleted'
              ? 'Back to deleted identities'
              : 'Back to leads'}
          </Link>
        </div>

        {state === 'loading' && <AsyncState state="loading" />}
        {state === 'forbidden' && <AsyncState state="forbidden" />}
        {state === 'notFound' && <AsyncState state="notFound" />}
        {state === 'error' && (
          <AsyncState state="error" description={error ?? undefined} onRetry={() => void load()} />
        )}

        {state === 'ready' && lead && (
          <>
            {notice && <Alert variant="success">{notice}</Alert>}
            {error && (
              <Alert variant="error">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{error}</span>
                  {versionConflict && (
                    <Button type="button" size="sm" variant="outline" onClick={() => void load()}>
                      Reload latest version
                    </Button>
                  )}
                </div>
              </Alert>
            )}

            {lead.erasedAt && (
              <Alert variant="warning">
                Personal data for this lead was erased on {formatDateTime(lead.erasedAt)}.
              </Alert>
            )}

            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h1 className="text-xl font-semibold text-foreground-strong">
                    {lead.name ?? (lead.erasedAt ? '[Erased]' : 'Unnamed')}
                  </h1>
                  <p className="mt-0.5 text-sm text-muted">
                    {lead.email ?? '\u2014'} {'\u00b7'} {lead.phone ?? '\u2014'}
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted">Lead ID: {lead.id}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill
                    tone={
                      lead.status === 'closed'
                        ? 'neutral'
                        : lead.status === 'contacted'
                          ? 'active'
                          : 'warning'
                    }
                  >
                    {lead.status}
                  </StatusPill>
                  <span className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium capitalize text-foreground">
                    {lead.category.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted">Organization</dt>
                  <dd className="mt-0.5 font-medium text-foreground-strong">
                    {lead.companyName ?? '\u2014'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Organization type</dt>
                  <dd className="mt-0.5 capitalize text-foreground">{lead.orgType}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">City</dt>
                  <dd className="mt-0.5 text-foreground">{lead.city}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Expected learners</dt>
                  <dd className="mt-0.5 tabular-nums text-foreground">{lead.expectedStudents}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Assigned to</dt>
                  <dd className="mt-0.5 text-foreground">
                    {lead.assignedTo?.display_name ?? 'Unassigned'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Next follow-up</dt>
                  <dd className="mt-0.5 text-foreground">{formatDateTime(lead.followUpAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Created</dt>
                  <dd className="mt-0.5 text-xs text-foreground">{formatDateTime(lead.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Updated</dt>
                  <dd className="mt-0.5 text-xs text-foreground">{formatDateTime(lead.updatedAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Consent</dt>
                  <dd className="mt-0.5 text-xs text-foreground">
                    {lead.consent ? `Yes (${lead.consentVersion})` : 'No'}
                  </dd>
                </div>
                {lead.examFamilies.length > 0 && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <dt className="text-xs text-muted">Exam families</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {lead.examFamilies.map((family) => (
                        <span
                          key={family}
                          className="rounded border border-border bg-surface px-2 py-0.5 text-xs text-foreground"
                        >
                          {family}
                        </span>
                      ))}
                    </dd>
                  </div>
                )}
                {(lead.utmSource || lead.utmMedium || lead.utmCampaign) && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <dt className="text-xs text-muted">Attribution (UTM)</dt>
                    <dd className="mt-0.5 text-xs text-muted">
                      {[
                        lead.utmSource && `source: ${lead.utmSource}`,
                        lead.utmMedium && `medium: ${lead.utmMedium}`,
                        lead.utmCampaign && `campaign: ${lead.utmCampaign}`,
                      ]
                        .filter(Boolean)
                        .join(' \u00b7 ')}
                    </dd>
                  </div>
                )}
                <div className="sm:col-span-2 lg:col-span-3">
                  <dt className="text-xs text-muted">Subject</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{lead.subject}</dd>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <dt className="text-xs text-muted">Message</dt>
                  <dd className="mt-1 whitespace-pre-wrap rounded-md border border-border bg-surface p-3 text-sm text-foreground">
                    {lead.message ?? (lead.erasedAt ? '[Erased]' : 'No message provided.')}
                  </dd>
                </div>
              </dl>
            </Card>

            {canEdit && (
              <Card>
                <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-foreground-strong">
                      Update lead status &amp; details
                    </h2>
                    <span className="font-mono text-xs text-muted">
                      Version {lead.version} {'\u00b7'} Allowed next:{' '}
                      {lead.allowedTransitions.length > 0
                        ? lead.allowedTransitions.join(', ')
                        : 'none'}
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField label="Status" htmlFor="lead-status" error={fieldErrors.status}>
                      <Select
                        id="lead-status"
                        value={status}
                        onChange={(e) => handleStatusSelect(e.target.value as ContactStatus)}
                        disabled={saving}
                      >
                        {selectableStatuses.map((st) => (
                          <option key={st} value={st} className="capitalize">
                            {st.charAt(0).toUpperCase() + st.slice(1)}
                          </option>
                        ))}
                      </Select>
                    </FormField>

                    <FormField
                      label="Outcome"
                      htmlFor="lead-outcome"
                      error={fieldErrors.outcome}
                      hint={
                        isClosingTransition
                          ? 'Closing accepts "rejected" or "none".'
                          : undefined
                      }
                    >
                      <Select
                        id="lead-outcome"
                        value={outcome}
                        onChange={(e) => setOutcome(e.target.value as ContactOutcome)}
                        disabled={saving}
                      >
                        <option value="none">None</option>
                        {status !== 'closed' && <option value="approved">Approved</option>}
                        <option value="rejected">Rejected</option>
                      </Select>
                    </FormField>

                    <FormField
                      label={assigneeOptions.length > 0 ? 'Assigned to' : 'Assigned user ID (UUID)'}
                      htmlFor="lead-assigned-to"
                      error={fieldErrors.assigned_to}
                    >
                      {assigneeOptions.length > 0 ? (
                        <Select
                          id="lead-assigned-to"
                          value={assignedToId}
                          onChange={(e) => setAssignedToId(e.target.value)}
                          disabled={saving}
                        >
                          <option value="">Unassigned</option>
                          {assigneeOptions.map((person) => (
                            <option key={person.id} value={person.id}>
                              {person.email
                                ? `${person.display_name} (${person.email})`
                                : person.display_name}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Input
                          id="lead-assigned-to"
                          value={assignedToId}
                          onChange={(e) => setAssignedToId(e.target.value)}
                          placeholder="Optional assignee UUID"
                          disabled={saving}
                        />
                      )}
                    </FormField>

                    <FormField
                      label="Follow-up scheduled at"
                      htmlFor="lead-follow-up"
                      error={fieldErrors.follow_up_at}
                    >
                      <Input
                        id="lead-follow-up"
                        type="datetime-local"
                        value={followUpAt}
                        onChange={(e) => setFollowUpAt(e.target.value)}
                        disabled={saving}
                      />
                    </FormField>
                  </div>

                  <FormField
                    label="Internal notes"
                    htmlFor="lead-internal-notes"
                    error={fieldErrors.internal_notes}
                  >
                    <textarea
                      id="lead-internal-notes"
                      rows={3}
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                      disabled={saving}
                      placeholder="Internal review notes visible only to platform staff..."
                      className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                    />
                  </FormField>

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                    <Button type="submit" loading={saving}>
                      Save changes
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {(canEdit || activities.length > 0) && (
              <Card className="space-y-4">
                {canEdit && (
                  <form onSubmit={(e) => void handleCreateActivity(e)} className="space-y-4">
                    <div className="flex items-center gap-2">
                      <MessageSquarePlus size={16} className="text-primary" aria-hidden="true" />
                      <h2 className="text-sm font-semibold text-foreground-strong">
                        Append note or follow-up activity
                      </h2>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField label="Activity kind" htmlFor="activity-kind" error={activityErrors.kind}>
                        <Select
                          id="activity-kind"
                          value={activityKind}
                          onChange={(e) => setActivityKind(e.target.value as LeadActivityKind)}
                          disabled={submittingActivity}
                        >
                          <option value="note">Note</option>
                          <option value="follow_up">Follow-up</option>
                        </Select>
                      </FormField>

                      <FormField
                        label="Follow-up at (optional)"
                        htmlFor="activity-follow-up"
                        error={activityErrors.follow_up_at}
                      >
                        <Input
                          id="activity-follow-up"
                          type="datetime-local"
                          value={activityFollowUpAt}
                          onChange={(e) => setActivityFollowUpAt(e.target.value)}
                          disabled={submittingActivity}
                        />
                      </FormField>
                    </div>

                    <FormField label="Activity details *" htmlFor="activity-text" error={activityErrors.text}>
                      <textarea
                        id="activity-text"
                        rows={3}
                        value={activityText}
                        onChange={(e) => {
                          setActivityText(e.target.value)
                          if (activityErrors.text) setActivityErrors({})
                        }}
                        disabled={submittingActivity}
                        placeholder="Log call outcome, onboarding notes, or next follow-up context..."
                        className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                        required
                      />
                    </FormField>

                    <div className="flex justify-end">
                      <Button type="submit" size="sm" loading={submittingActivity}>
                        Add activity
                      </Button>
                    </div>
                  </form>
                )}

                <div className={canEdit ? 'space-y-2 border-t border-border pt-4' : 'space-y-2'}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground-strong">
                      Activity timeline ({activities.length})
                    </p>
                  </div>
                  {activitiesError && <Alert variant="error">{activitiesError}</Alert>}
                  {activities.length === 0 && !activitiesError ? (
                    <p className="text-xs text-muted">No activities recorded for this lead yet.</p>
                  ) : activities.length > 0 ? (
                    <div className="divide-y divide-border rounded-md border border-border bg-surface">
                      {activities.map((act) => {
                        const actorLabel =
                          act.actor_name ||
                          act.actor?.display_name ||
                          act.actor?.name ||
                          null
                        const followUpValue =
                          typeof act.data?.follow_up_at === 'string' && act.data.follow_up_at
                            ? formatDateTime(act.data.follow_up_at)
                            : null
                        const statusChangeLabel =
                          typeof act.data?.from_status === 'string' &&
                          typeof act.data?.to_status === 'string'
                            ? `Status changed: ${act.data.from_status} -> ${act.data.to_status}`
                            : typeof act.data?.status === 'string'
                              ? `Status: ${act.data.status}`
                              : null
                        const bodyText =
                          typeof act.data?.text === 'string' && act.data.text
                            ? act.data.text
                            : typeof act.data?.note === 'string' && act.data.note
                              ? act.data.note
                              : statusChangeLabel
                        return (
                          <div key={act.id} className="space-y-1 px-3 py-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold capitalize text-foreground-strong">
                                {act.kind.replace('_', ' ')}
                                {actorLabel ? (
                                  <span className="font-normal text-muted"> {'\u00b7'} {actorLabel}</span>
                                ) : null}
                              </span>
                              <span className="text-[11px] text-muted">
                                {formatDateTime(act.created_at)}
                              </span>
                            </div>
                            {bodyText && (
                              <p className="whitespace-pre-wrap text-foreground">{bodyText}</p>
                            )}
                            {followUpValue && (
                              <p className="text-[11px] text-muted">
                                Follow-up scheduled: {followUpValue}
                              </p>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ) : null}
                </div>
              </Card>
            )}

            {canErase && !lead.erasedAt && (
              <Card className="flex flex-wrap items-center justify-between gap-4 border-danger/30">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-foreground-strong">
                      Privacy erasure
                    </p>
                    <p className="text-xs text-muted">
                      Clears name, email, phone, company, and message, and records erased_at.
                    </p>
                  </div>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={saving || erasing}
                  onClick={() => setConfirmErase(true)}
                >
                  Erase personal data
                </Button>
              </Card>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmErase}
        onClose={() => setConfirmErase(false)}
        onConfirm={() => void handleErase()}
        title="Erase lead personal data"
        message="This permanently clears the contact's name, email, phone, company, and message to satisfy privacy erasure requests. This cannot be undone."
        confirmText="Erase data"
        confirmVariant="danger"
      />

      <Dialog
        open={reviewLeadSaveOpen}
        onClose={() => {
          if (!saving) setReviewLeadSaveOpen(false)
        }}
        title="Review lead details before saving"
        description="Verify the details you entered below, then confirm to save changes."
        className="max-w-lg"
      >
        <div className="space-y-4">
          <div className="rounded-md border border-border bg-surface p-3.5 text-sm">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Status</dt>
                <dd className="mt-0.5 font-medium capitalize text-foreground-strong">
                  {status}
                  {lead && lead.status !== status && (
                    <span className="ml-1.5 text-xs font-normal text-muted">
                      (was {lead.status})
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Outcome</dt>
                <dd className="mt-0.5 font-medium capitalize text-foreground-strong">
                  {status === 'closed' && outcome === 'approved' ? 'none' : outcome}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Assigned to</dt>
                <dd className="mt-0.5 font-medium text-foreground-strong">
                  {(() => {
                    const trimmed = assignedToId.trim()
                    if (!trimmed) return 'Unassigned'
                    const match = assigneeOptions.find((person) => person.id === trimmed)
                    return match
                      ? match.email
                        ? `${match.display_name} (${match.email})`
                        : match.display_name
                      : trimmed
                  })()}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Follow-up scheduled at</dt>
                <dd className="mt-0.5 font-medium text-foreground-strong">
                  {followUpAt.trim()
                    ? formatDateTime(toIsoStringOrNull(followUpAt))
                    : 'Not scheduled'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Internal notes</dt>
                <dd className="mt-1 whitespace-pre-wrap rounded border border-border bg-card p-2.5 text-xs text-foreground">
                  {internalNotes.trim() || 'No internal notes.'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewLeadSaveOpen(false)}
              disabled={saving}
            >
              Back to edit
            </Button>
            <Button
              type="button"
              onClick={() => void confirmLeadSave()}
              loading={saving}
            >
              <CheckCircle2 size={14} className="mr-1.5" />
              Verify &amp; save
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={reviewActivityOpen}
        onClose={() => {
          if (!submittingActivity) setReviewActivityOpen(false)
        }}
        title="Review activity before saving"
        description="Verify the note or follow-up details below before adding them to the activity timeline."
        className="max-w-lg"
      >
        <div className="space-y-4">
          <div className="rounded-md border border-border bg-surface p-3.5 text-sm">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Activity kind</dt>
                <dd className="mt-0.5 font-medium capitalize text-foreground-strong">
                  {activityKind === 'follow_up' ? 'Follow-up' : 'Note'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Follow-up at</dt>
                <dd className="mt-0.5 font-medium text-foreground-strong">
                  {activityFollowUpAt.trim()
                    ? formatDateTime(toIsoStringOrNull(activityFollowUpAt))
                    : 'Not specified'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Activity details</dt>
                <dd className="mt-1 whitespace-pre-wrap rounded border border-border bg-card p-2.5 text-xs text-foreground">
                  {activityText.trim()}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewActivityOpen(false)}
              disabled={submittingActivity}
            >
              Back to edit
            </Button>
            <Button
              type="button"
              onClick={() => void confirmCreateActivity()}
              loading={submittingActivity}
            >
              <CheckCircle2 size={14} className="mr-1.5" />
              Verify &amp; save
            </Button>
          </div>
        </div>
      </Dialog>
    </AppLayout>
  )
}