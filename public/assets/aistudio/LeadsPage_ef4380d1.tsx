
import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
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
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { contactService } from '@/services/contact.service'
import type { ContactStatus } from '@/types/contact'

type LeadRow = {
  id: string
  name: string
  email: string
  organization: string
  category: string
  status: ContactStatus
}

function normalizeLead(raw: unknown): LeadRow | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string') return null
  const status =
    r.status === 'contacted' || r.status === 'closed' ? r.status : 'new'
  return {
    id: r.id,
    name: typeof r.name === 'string' ? r.name : 'Unnamed',
    email: typeof r.email === 'string' ? r.email : '',
    organization:
      typeof r.company_name === 'string'
        ? r.company_name
        : typeof r.organization === 'string'
          ? r.organization
          : '—',
    category: typeof r.category === 'string' ? r.category : 'general',
    status,
  }
}

export function LeadsPage() {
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

  async function handleStatusChange(leadId: string, nextStatus: ContactStatus) {
    setUpdatingId(leadId)
    setError(null)
    try {
      await contactService.updateLead(leadId, { status: nextStatus })
      setLeads((prev) =>
        prev.map((lead) => (lead.id === leadId ? { ...lead, status: nextStatus } : lead)),
      )
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update lead status.'))
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-foreground-strong">Leads</h1>
            <p className="mt-0.5 text-sm text-muted">
              Public access requests, demo bookings, and support enquiries.
            </p>
          </div>
          <div className="flex items-center gap-2">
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
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw size={14} className="mr-1.5" />
              Refresh
            </Button>
          </div>
        </div>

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
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell>
                      <p className="font-medium text-foreground-strong">{lead.name}</p>
                      <p className="text-xs text-muted">{lead.email}</p>
                    </TableCell>
                    <TableCell>{lead.organization}</TableCell>
                    <TableCell className="capitalize">{lead.category.replace('_', ' ')}</TableCell>
                    <TableCell>
                      <Select
                        aria-label={`Status for ${lead.name}`}
                        value={lead.status}
                        disabled={updatingId === lead.id}
                        onChange={(e) =>
                          void handleStatusChange(lead.id, e.target.value as ContactStatus)
                        }
                        className="h-8 w-36 text-xs"
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="closed">Closed</option>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </AppLayout>
  )
}