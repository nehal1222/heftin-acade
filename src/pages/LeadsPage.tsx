import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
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
import { StatusPill, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { RIGHTS } from '@/lib/rights'
import { contactService } from '@/services/contact.service'
import type { ContactStatus } from '@/types/contact'

type LeadRow = {
  id: string
  name: string
  email: string
  organization: string
  category: string
  status: ContactStatus
  version?: number
  allowedTransitions: ContactStatus[]
}

function isContactStatus(value: unknown): value is ContactStatus {
  return value === 'new' || value === 'contacted' || value === 'closed'
}

function defaultAllowedTransitions(status: ContactStatus): ContactStatus[] {
  if (status === 'new') return ['contacted']
  if (status === 'contacted') return ['closed']
  return ['contacted']
}

function normalizeLead(raw: unknown): LeadRow | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string') return null
  const status: ContactStatus = isContactStatus(r.status) ? r.status : 'new'
  const rawTransitions = Array.isArray(r.allowed_transitions)
    ? r.allowed_transitions.filter(isContactStatus)
    : []
  return {
    id: r.id,
    name: typeof r.name === 'string' && r.name.trim() ? r.name : 'Unnamed',
    email: typeof r.email === 'string' ? r.email : '',
    organization:
      typeof r.company_name === 'string' && r.company_name.trim()
        ? r.company_name
        : typeof r.organization === 'string' && r.organization.trim()
          ? r.organization
          : '—',
    category: typeof r.category === 'string' ? r.category : 'general',
    status,
    version: typeof r.version === 'number' ? r.version : undefined,
    allowedTransitions:
      rawTransitions.length > 0 ? rawTransitions : defaultAllowedTransitions(status),
  }
}

export function LeadsPage() {
  const { hasRight } = useAuth()
  const canEditLeads = hasRight(RIGHTS.PLATFORM_LEADS_EDIT)

  const [leads, setLeads] = useState<LeadRow[]>([])
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [state, setState] = useState<ApiStateKind | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setState('loading')
    setError(null)
    try {
      const page = await contactService.listLeadsPage(
        statusFilter ? { status: statusFilter } : undefined,
      )
      const normalized = page.items
        .map(normalizeLead)
        .filter((item): item is LeadRow => item !== null)
      setLeads(normalized)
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

  async function handleStatusChange(lead: LeadRow, nextStatus: ContactStatus) {
    if (!canEditLeads || nextStatus === lead.status) return
    setUpdatingId(lead.id)
    setError(null)
    try {
      let expectedVersion = lead.version
      if (expectedVersion === undefined) {
        const detail = await contactService.getLead(lead.id)
        expectedVersion = detail.version
      }

      const updated = await contactService.updateLead(lead.id, {
        expected_version: expectedVersion,
        status: nextStatus,
        ...(nextStatus === 'closed' ? { outcome: 'none' as const } : {}),
      })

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
      <div className="mx-auto max-w-6xl space-y-8 py-2">
        <WorkspaceHeader
          eyebrow="Heftin Admin"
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
                {leads.map((lead) => {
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
                        <p className="text-xs text-muted">{lead.email || '—'}</p>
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
        )}
      </div>
    </AppLayout>
  )
}