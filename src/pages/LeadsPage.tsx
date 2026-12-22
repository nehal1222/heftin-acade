import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ShieldOff } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import {
  MetricCard,
  StatusPill,
  WorkspaceHeader,
  WorkspaceTabs,
} from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { RIGHTS } from '@/lib/rights'
import { contactService } from '@/services/contact.service'
import type { ContactStatus, LeadSummaryMetrics } from '@/types/contact'

type LeadSectionTab = 'active' | 'deleted'

type LeadRow = {
  id: string
  name: string
  email: string
  organization: string
  category: string
  status: ContactStatus
  version?: number
  allowedTransitions: ContactStatus[]
  erasedAt: string | null
  isErased: boolean
}

function isContactStatus(value: unknown): value is ContactStatus {
  return value === 'new' || value === 'contacted' || value === 'closed'
}

function defaultAllowedTransitions(status: ContactStatus): ContactStatus[] {
  if (status === 'new') return ['contacted']
  if (status === 'contacted') return ['closed']
  return ['contacted']
}

function formatErasedAt(iso: string | null): string {
  if (!iso) return 'Personal data erased'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Personal data erased'
  return `Erased ${date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  })} IST`
}

function normalizeLead(raw: unknown): LeadRow | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string') return null

  const status: ContactStatus = isContactStatus(r.status) ? r.status : 'new'
  const rawTransitions = Array.isArray(r.allowed_transitions)
    ? r.allowed_transitions.filter(isContactStatus)
    : []

  const erasedAt =
    typeof r.erased_at === 'string' && r.erased_at.trim() ? r.erased_at : null
  const rawName = typeof r.name === 'string' ? r.name.trim() : ''
  const rawEmail = typeof r.email === 'string' ? r.email.trim() : ''
  const isErased =
    Boolean(erasedAt) ||
    rawName.toLowerCase() === '[erased]' ||
    (!rawName && !rawEmail)

  return {
    id: r.id,
    name: rawName || (isErased ? '[Erased]' : 'Unnamed'),
    email: rawEmail,
    organization:
      typeof r.company_name === 'string' && r.company_name.trim()
        ? r.company_name
        : typeof r.organization === 'string' && r.organization.trim()
          ? r.organization
          : '\u2014',
    category: typeof r.category === 'string' ? r.category : 'general',
    status,
    version: typeof r.version === 'number' ? r.version : undefined,
    allowedTransitions:
      rawTransitions.length > 0 ? rawTransitions : defaultAllowedTransitions(status),
    erasedAt,
    isErased,
  }
}

function statusTone(status: ContactStatus): 'active' | 'neutral' | 'warning' {
  if (status === 'closed') return 'neutral'
  if (status === 'contacted') return 'active'
  return 'warning'
}

export function LeadsPage() {
  const { hasRight } = useAuth()
  const canEditLeads = hasRight(RIGHTS.PLATFORM_LEADS_EDIT)
  const [searchParams, setSearchParams] = useSearchParams()

  const initialSection: LeadSectionTab =
    searchParams.get('section') === 'deleted' ? 'deleted' : 'active'

  const [activeSection, setActiveSection] = useState<LeadSectionTab>(initialSection)
  const [leads, setLeads] = useState<LeadRow[]>([])
  const [summary, setSummary] = useState<LeadSummaryMetrics | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  useEffect(() => {
    const paramSection = searchParams.get('section')
    if (paramSection === 'deleted') {
      setActiveSection('deleted')
    } else if (paramSection === 'active') {
      setActiveSection('active')
    }
  }, [searchParams])

  function handleSectionChange(next: LeadSectionTab) {
    setActiveSection(next)
    const nextParams = new URLSearchParams(searchParams)
    if (next === 'deleted') {
      nextParams.set('section', 'deleted')
    } else {
      nextParams.delete('section')
    }
    setSearchParams(nextParams, { replace: true })
  }

  const load = useCallback(async () => {
    setState('loading')
    setError(null)
    try {
      const [pageRes, summaryRes] = await Promise.allSettled([
        contactService.listLeadsPage(statusFilter ? { status: statusFilter } : undefined),
        contactService.getLeadSummary(),
      ])

      if (pageRes.status === 'rejected') {
        throw pageRes.reason
      }

      const normalized = pageRes.value.items
        .map(normalizeLead)
        .filter((item): item is LeadRow => item !== null)
      setLeads(normalized)
      setSummary(summaryRes.status === 'fulfilled' ? summaryRes.value : null)
      setState(normalized.length > 0 ? 'ready' : 'empty')
    } catch (err) {
      const apiState = getApiState(err)
      setState(apiState)
      if (apiState !== 'forbidden') {
        setError(getErrorMessage(err, 'Failed to load leads.'))
      }
    }
  }, [statusFilter])

  useEffect(() => {
    void load()
  }, [load])

  const activeLeads = useMemo(() => leads.filter((lead) => !lead.isErased), [leads])
  const deletedLeads = useMemo(() => leads.filter((lead) => lead.isErased), [leads])

  const summaryCounts = useMemo(() => {
    const byStatus = summary?.by_status ?? {}
    const pickCount = (primary: unknown, secondary: unknown, fallback: number) =>
      typeof primary === 'number'
        ? primary
        : typeof secondary === 'number'
          ? secondary
          : fallback

    return {
      total: pickCount(summary?.total, undefined, leads.length),
      newCount: pickCount(
        summary?.new,
        byStatus.new,
        activeLeads.filter((l) => l.status === 'new').length,
      ),
      contactedCount: pickCount(
        summary?.contacted,
        byStatus.contacted,
        activeLeads.filter((l) => l.status === 'contacted').length,
      ),
      deletedCount: pickCount(summary?.erased, summary?.deleted, deletedLeads.length),
    }
  }, [summary, leads.length, activeLeads, deletedLeads.length])

  async function handleStatusChange(lead: LeadRow, nextStatus: ContactStatus) {
    if (!canEditLeads || nextStatus === lead.status) return
    setUpdatingId(lead.id)
    setError(null)
    try {
      let expectedVersion = lead.version
      if (typeof expectedVersion !== 'number') {
        const detail = await contactService.getLead(lead.id)
        expectedVersion = typeof detail.version === 'number' ? detail.version : 1
      }

      let updated: Awaited<ReturnType<typeof contactService.updateLead>>
      try {
        updated = await contactService.updateLead(lead.id, {
          expected_version: expectedVersion,
          status: nextStatus,
          ...(nextStatus === 'closed' ? { outcome: 'none' as const } : {}),
        })
      } catch (firstErr) {
        const isConflict =
          (firstErr instanceof Error && (firstErr as { status?: number }).status === 409) ||
          (firstErr instanceof Error && firstErr.message.toLowerCase().includes('version conflict'))
        if (!isConflict) throw firstErr
        const latest = await contactService.getLead(lead.id)
        updated = await contactService.updateLead(lead.id, {
          expected_version: typeof latest.version === 'number' ? latest.version : 1,
          status: nextStatus,
          ...(nextStatus === 'closed' ? { outcome: 'none' as const } : {}),
        })
      }

      setLeads((prev) =>
        prev.map((item) =>
          item.id === lead.id
            ? {
                ...item,
                status: updated.status,
                version: updated.version,
                allowedTransitions:
                  updated.allowed_transitions?.length > 0
                    ? updated.allowed_transitions
                    : defaultAllowedTransitions(updated.status),
              }
            : item,
        ),
      )
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update lead status.'))
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6 py-2">
        <WorkspaceHeader
          initials="HA"
          title="Leads"
          subtitle="Public access requests, demo bookings, and support enquiries."
          actions={
            <Select
              aria-label="Filter leads by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 w-40 text-xs"
            >
              <option value="">All statuses</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="closed">Closed</option>
            </Select>
          }
        />

        {error && <Alert variant="error">{error}</Alert>}

        {state === 'loading' && <AsyncState state="loading" />}
        {state === 'forbidden' && <AsyncState state="forbidden" />}
        {state === 'error' && (
          <AsyncState state="error" description={error ?? undefined} onRetry={() => void load()} />
        )}
        {state === 'empty' && (
          <AsyncState state="empty" title="No leads found" description="No enquiries match this filter." />
        )}

        {state === 'ready' && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard label="Total leads" value={summaryCounts.total} />
              <MetricCard label="New" value={summaryCounts.newCount} />
              <MetricCard label="Contacted" value={summaryCounts.contactedCount} />
              <MetricCard label="Deleted identities" value={summaryCounts.deletedCount} />
            </div>

            <WorkspaceTabs<LeadSectionTab>
              tabs={[
                { id: 'active', label: 'Active leads', count: activeLeads.length },
                { id: 'deleted', label: 'Deleted identities', count: deletedLeads.length },
              ]}
              active={activeSection}
              onChange={handleSectionChange}
            />

            {activeSection === 'active' &&
              (activeLeads.length === 0 ? (
                <AsyncState
                  state="empty"
                  title="No active leads"
                  description="All matching leads are either closed/erased or no active enquiries match this filter."
                />
              ) : (
                <Card className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Contact</TableHead>
                        <TableHead>Organization</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Details</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeLeads.map((lead) => {
                        const allowedOptions = Array.from(
                          new Set<ContactStatus>([lead.status, ...lead.allowedTransitions]),
                        )
                        return (
                          <TableRow key={lead.id}>
                            <TableCell>
                              <Link
                                to={`${ROUTES.LEADS}/${lead.id}`}
                                className="font-medium text-foreground-strong hover:text-primary hover:underline"
                              >
                                {lead.name}
                              </Link>
                              <p className="text-xs text-muted">{lead.email || '\u2014'}</p>
                              <p className="font-mono text-[11px] text-muted">{lead.id}</p>
                            </TableCell>
                            <TableCell>{lead.organization}</TableCell>
                            <TableCell className="capitalize">{lead.category.replace('_', ' ')}</TableCell>
                            <TableCell>
                              {canEditLeads ? (
                                <Select
                                  aria-label={`Status for ${lead.name}`}
                                  value={lead.status}
                                  disabled={updatingId === lead.id}
                                  onChange={(e) =>
                                    void handleStatusChange(lead, e.target.value as ContactStatus)
                                  }
                                  className="h-8 w-36 text-xs"
                                >
                                  {allowedOptions.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt.charAt(0).toUpperCase() + opt.slice(1)}
                                    </option>
                                  ))}
                                </Select>
                              ) : (
                                <StatusPill tone={statusTone(lead.status)}>{lead.status}</StatusPill>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Link
                                to={`${ROUTES.LEADS}/${lead.id}`}
                                className="text-xs font-semibold text-primary hover:underline"
                              >
                                Open
                              </Link>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </Card>
              ))}

            {activeSection === 'deleted' &&
              (deletedLeads.length === 0 ? (
                <AsyncState
                  state="empty"
                  title="No deleted identities"
                  description="Leads whose personal data has been erased will appear here."
                />
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface px-4 py-3 text-xs text-muted">
                    <ShieldOff size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                    <p>
                      Records listed below had their personal identity data (name, email, phone, and
                      message) erased under privacy compliance.
                    </p>
                  </div>

                  <Card className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Identity</TableHead>
                          <TableHead>Organization</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Details</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {deletedLeads.map((lead) => (
                          <TableRow key={lead.id}>
                            <TableCell>
                              <Link
                                to={`${ROUTES.LEADS}/${lead.id}`}
                                state={{ fromSection: 'deleted' }}
                                className="font-medium text-foreground-strong hover:text-primary hover:underline"
                              >
                                {lead.name}
                              </Link>
                              <p className="text-xs text-muted">{formatErasedAt(lead.erasedAt)}</p>
                              <p className="font-mono text-[11px] text-muted">{lead.id}</p>
                            </TableCell>
                            <TableCell>{lead.organization}</TableCell>
                            <TableCell className="capitalize">{lead.category.replace('_', ' ')}</TableCell>
                            <TableCell>
                              <StatusPill tone={statusTone(lead.status)}>{lead.status}</StatusPill>
                            </TableCell>
                            <TableCell className="text-right">
                              <Link
                                to={`${ROUTES.LEADS}/${lead.id}`}
                                state={{ fromSection: 'deleted' }}
                                className="text-xs font-semibold text-primary hover:underline"
                              >
                                Open
                              </Link>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                </div>
              ))}
          </div>
        )}
      </div>
    </AppLayout>
  )
}