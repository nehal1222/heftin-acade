import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { FormField } from '@/components/ui/FormField'
import { Select } from '@/components/ui/Select'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { contactService } from '@/services/contact.service'
import type { ContactOutcome, ContactStatus } from '@/types/contact'

type NormalizedLeadDetail = {
  id: string
  name: string
  email: string
  phone: string
  organization: string
  orgType: string
  city: string
  expectedStudents: string
  category: string
  subject: string
  message: string
  status: ContactStatus
  outcome: ContactOutcome
  createdAt: string
}

function normalizeDetail(raw: unknown): NormalizedLeadDetail | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string') return null

  const status: ContactStatus =
    r.status === 'contacted' || r.status === 'closed' ? r.status : 'new'
  const outcome: ContactOutcome =
    r.outcome === 'approved' || r.outcome === 'rejected' ? r.outcome : 'none'

  return {
    id: r.id,
    name: typeof r.name === 'string' ? r.name : 'Unnamed',
    email: typeof r.email === 'string' ? r.email : '—',
    phone: typeof r.phone === 'string' && r.phone ? r.phone : '—',
    organization:
      typeof r.company_name === 'string' && r.company_name
        ? r.company_name
        : typeof r.organization === 'string' && r.organization
          ? r.organization
          : '—',
    orgType: typeof r.org_type === 'string' && r.org_type ? r.org_type : '—',
    city: typeof r.city === 'string' && r.city ? r.city : '—',
    expectedStudents:
      typeof r.expected_students === 'number' || typeof r.expected_students === 'string'
        ? String(r.expected_students)
        : '—',
    category: typeof r.category === 'string' ? r.category : 'general',
    subject: typeof r.subject === 'string' && r.subject ? r.subject : '—',
    message: typeof r.message === 'string' ? r.message : '',
    status,
    outcome,
    createdAt: typeof r.created_at === 'string' ? r.created_at : '—',
  }
}

export function LeadDetailPage() {
  const { leadId } = useParams<{ leadId: string }>()
  const navigate = useNavigate()

  const [lead, setLead] = useState<NormalizedLeadDetail | null>(null)
  const [status, setStatus] = useState<ContactStatus>('new')
  const [outcome, setOutcome] = useState<ContactOutcome>('none')
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmErase, setConfirmErase] = useState(false)

  const load = useCallback(async () => {
    if (!leadId) {
      setState('notFound')
      return
    }
    setState('loading')
    setError(null)
    try {
      const raw = await contactService.getLead(leadId)
      const normalized = normalizeDetail(raw)
      if (!normalized) {
        setState('notFound')
        return
      }
      setLead(normalized)
      setStatus(normalized.status)
      setOutcome(normalized.outcome)
      setState('ready')
    } catch (err) {
      const apiState = getApiState(err)
      setState(apiState)
      if (apiState !== 'forbidden' && apiState !== 'notFound') {
        setError(getErrorMessage(err, 'Failed to load lead details.'))
      }
    }
  }, [leadId])

  useEffect(() => {
    void load()
  }, [load])

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!leadId) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updatedRaw = await contactService.updateLead(leadId, { status, outcome })
      const updated = normalizeDetail(updatedRaw)
      if (updated) {
        setLead(updated)
        setStatus(updated.status)
        setOutcome(updated.outcome)
      }
      setNotice('Lead updated.')
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update lead.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleErase() {
    if (!leadId) return
    setSaving(true)
    setError(null)
    try {
      await contactService.eraseLead(leadId)
      navigate(ROUTES.LEADS, { replace: true })
    } catch (err) {
      setConfirmErase(false)
      setError(getErrorMessage(err, 'Failed to erase lead data.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <Link
          to={ROUTES.LEADS}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to leads
        </Link>

        {state === 'loading' && <AsyncState state="loading" />}
        {state === 'forbidden' && <AsyncState state="forbidden" />}
        {state === 'notFound' && <AsyncState state="notFound" />}
        {state === 'error' && (
          <AsyncState state="error" description={error ?? undefined} onRetry={() => void load()} />
        )}

        {state === 'ready' && lead && (
          <>
            {notice && <Alert variant="success">{notice}</Alert>}
            {error && <Alert variant="error">{error}</Alert>}

            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h1 className="text-xl font-semibold text-foreground-strong">{lead.name}</h1>
                  <p className="mt-0.5 text-sm text-muted">
                    {lead.email} · {lead.phone}
                  </p>
                </div>
                <span className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium capitalize text-foreground">
                  {lead.category.replace('_', ' ')}
                </span>
              </div>

              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">Organization</dt>
                  <dd className="mt-0.5 font-medium text-foreground-strong">{lead.organization}</dd>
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
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">Subject</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{lead.subject}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">Message</dt>
                  <dd className="mt-1 whitespace-pre-wrap rounded-md border border-border bg-surface p-3 text-sm text-foreground">
                    {lead.message || 'No message provided.'}
                  </dd>
                </div>
              </dl>
            </Card>

            <Card>
              <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
                <h2 className="text-sm font-semibold text-foreground-strong">Review decision</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Status" htmlFor="lead-status">
                    <Select
                      id="lead-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ContactStatus)}
                      disabled={saving}
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="closed">Closed</option>
                    </Select>
                  </FormField>

                  <FormField label="Outcome" htmlFor="lead-outcome">
                    <Select
                      id="lead-outcome"
                      value={outcome}
                      onChange={(e) => setOutcome(e.target.value as ContactOutcome)}
                      disabled={saving}
                    >
                      <option value="none">None</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </Select>
                  </FormField>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={saving}
                    onClick={() => setConfirmErase(true)}
                  >
                    Erase personal data
                  </Button>
                  <Button type="submit" loading={saving}>
                    Save changes
                  </Button>
                </div>
              </form>
            </Card>
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmErase}
        onClose={() => setConfirmErase(false)}
        onConfirm={() => void handleErase()}
        title="Erase lead personal data"
        message="This permanently removes the contact's personal details (name, email, phone, message) to satisfy privacy erasure requests. This cannot be undone."
        confirmText="Erase data"
        confirmVariant="danger"
      />
    </AppLayout>
  )
}