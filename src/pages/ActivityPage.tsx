import { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshCw, RotateCcw, Search } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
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
import { auditLogService } from '@/services/audit-log.service'
import type { AuditLogCategory, AuditLogRecord } from '@/types/audit-log'

const PAGE_SIZE = 25

export function ActivityPage() {
  const { user, access } = useAuth()
  const [entries, setEntries] = useState<AuditLogRecord[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loadState, setLoadState] = useState<ApiStateKind | 'ready'>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<'all' | AuditLogCategory>('all')
  const [actorFilter, setActorFilter] = useState<string>('all')

  const orgId = access.heftin_admin ? undefined : user?.organization?.id

  const loadAuditLogs = useCallback(async () => {
    setLoadState('loading')
    setLoadError(null)
    try {
      const res = await auditLogService.listAuditLogsPage({
        page,
        page_size: PAGE_SIZE,
        organization_id: orgId,
        category: category !== 'all' ? category : undefined,
        search: search.trim() || undefined,
      })
      setEntries(res.items)
      setTotal(res.total)
      setLoadState('ready')
    } catch (err) {
      const state = getApiState(err)
      setLoadState(state)
      if (state !== 'forbidden') {
        setLoadError(getErrorMessage(err, 'Failed to load audit logs.'))
      }
    }
  }, [page, orgId, category, search])

  useEffect(() => {
    void loadAuditLogs()
  }, [loadAuditLogs])

  async function handleRefresh() {
    if (loadState !== 'ready') {
      await loadAuditLogs()
      return
    }
    setRefreshing(true)
    setNotice(null)
    setLoadError(null)
    try {
      const [res] = await Promise.all([
        auditLogService.listAuditLogsPage({
          page,
          page_size: PAGE_SIZE,
          organization_id: orgId,
          category: category !== 'all' ? category : undefined,
          search: search.trim() || undefined,
        }),
        new Promise((resolve) => setTimeout(resolve, 200)),
      ])
      setEntries(res.items)
      setTotal(res.total)
      setNotice(`Audit logs refreshed (${res.total} entr${res.total === 1 ? 'y' : 'ies'}).`)
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Failed to refresh audit logs.'))
    } finally {
      setRefreshing(false)
    }
  }

  const actorOptions = useMemo(() => {
    const map = new Map<string, string>()
    entries.forEach((entry) => {
      const key = entry.actorEmail?.toLowerCase() || entry.actor.toLowerCase()
      if (!map.has(key)) {
        map.set(key, entry.actorEmail ? `${entry.actor} (${entry.actorEmail})` : entry.actor)
      }
    })
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [entries])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return entries.filter((e) => {
      if (category !== 'all' && e.category !== category) return false
      if (actorFilter !== 'all') {
        const actorKey = e.actorEmail?.toLowerCase() || e.actor.toLowerCase()
        if (actorKey !== actorFilter) return false
      }
      return (
        !q ||
        e.actor.toLowerCase().includes(q) ||
        (e.actorEmail && e.actorEmail.toLowerCase().includes(q)) ||
        e.action.toLowerCase().includes(q) ||
        e.target.toLowerCase().includes(q)
      )
    })
  }, [entries, search, category, actorFilter])

  const hasFilters = Boolean(search.trim()) || category !== 'all' || actorFilter !== 'all'
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const initials =
    (user?.full_name || user?.email || 'AL')
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'AL'

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-8 py-2">
        <WorkspaceHeader
          initials={initials}
          title="Activity & Audit Log"
          subtitle={
            access.heftin_admin
              ? 'Chronological trace of platform, academy, role, module, and exam activity.'
              : 'Chronological trace of role, batch, attendance, and exam updates in your academy.'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {hasFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('')
                    setCategory('all')
                    setActorFilter('all')
                    setPage(1)
                  }}
                >
                  <RotateCcw size={13} className="mr-1.5" />
                  Reset
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleRefresh()}
                disabled={refreshing || loadState === 'loading'}
              >
                <RefreshCw
                  size={13}
                  className={`mr-1.5 ${refreshing || loadState === 'loading' ? 'animate-spin' : ''}`}
                />
                {refreshing ? 'Refreshing...' : 'Refresh'}
              </Button>
            </div>
          }
        />

        {notice && <Alert variant="success" onDismiss={() => setNotice(null)}>{notice}</Alert>}
        {loadError && <Alert variant="error" onDismiss={() => setLoadError(null)}>{loadError}</Alert>}

        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:max-w-xs">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Search actor, email, action, target..."
                aria-label="Search activity"
                className="h-9 pl-8 text-xs"
              />
            </div>

            <Select
              aria-label="Filter by user profile"
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              className="h-9 w-56 text-xs"
            >
              <option value="all">All user profiles</option>
              {actorOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </Select>

            <Select
              aria-label="Filter category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as 'all' | AuditLogCategory)
                setPage(1)
              }}
              className="h-9 w-40 text-xs"
            >
              <option value="all">All categories</option>
              <option value="organization">Organization</option>
              <option value="access">Access &amp; Rights</option>
              <option value="exams">Exams</option>
              <option value="attendance">Attendance</option>
              <option value="system">System</option>
            </Select>
          </div>

          {loadState === 'loading' ? (
            <AsyncState state="loading" title="Loading audit logs..." />
          ) : loadState === 'forbidden' ? (
            <AsyncState state="forbidden" description="Your account does not hold audit log viewing rights." />
          ) : loadState !== 'ready' ? (
            <AsyncState
              state={loadState}
              description={loadError ?? 'Unable to load audit logs from the server.'}
              onRetry={() => void loadAuditLogs()}
            />
          ) : filtered.length === 0 ? (
            <AsyncState state="empty" title="No events" description="No activity entries match your filters." />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <p className="font-medium text-foreground-strong">{item.actor}</p>
                        <p className="text-xs text-muted">
                          {item.role}
                          {item.actorEmail ? ` \u00b7 ${item.actorEmail}` : ''}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm">{item.action}</TableCell>
                      <TableCell className="text-xs text-muted">{item.target}</TableCell>
                      <TableCell><StatusPill tone="neutral">{item.category}</StatusPill></TableCell>
                      <TableCell className="text-xs text-muted">{item.timestamp}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
                  <span className="text-muted">Page {page} of {totalPages} ({total} total)</span>
                  <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                    <Button type="button" size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    </AppLayout>
  )
}