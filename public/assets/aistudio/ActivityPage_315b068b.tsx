import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { AsyncState } from '@/components/ui/AsyncState'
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
import { academyWorkspaceService, type ActivityEntry } from '@/services/academy-workspace.service'

export function ActivityPage() {
  const [entries] = useState<ActivityEntry[]>(() => academyWorkspaceService.listActivity())
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<'all' | ActivityEntry['category']>('all')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return entries.filter((e) => {
      if (category !== 'all' && e.category !== category) return false
      return (
        !q ||
        e.actor.toLowerCase().includes(q) ||
        e.action.toLowerCase().includes(q) ||
        e.target.toLowerCase().includes(q)
      )
    })
  }, [entries, search, category])

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="AL"
          title="Activity & Audit Log"
          subtitle="Chronological trace of organization, role, module, and exam updates."
          meta={[{ label: 'Recorded events', value: entries.length }]}
        />

        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:max-w-xs">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search actor, action, target..."
                aria-label="Search activity"
                className="h-9 pl-8 text-xs"
              />
            </div>

            <Select
              aria-label="Filter category"
              value={category}
              onChange={(e) => setCategory(e.target.value as 'all' | ActivityEntry['category'])}
              className="h-9 w-40 text-xs"
            >
              <option value="all">All categories</option>
              <option value="organization">Organization</option>
              <option value="access">Access & Rights</option>
              <option value="exams">Exams</option>
              <option value="system">System</option>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <AsyncState state="empty" title="No events" description="No activity entries match your filters." />
          ) : (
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
                      <p className="text-xs text-muted">{item.role}</p>
                    </TableCell>
                    <TableCell className="text-sm">{item.action}</TableCell>
                    <TableCell className="text-xs text-muted">{item.target}</TableCell>
                    <TableCell>
                      <StatusPill tone="neutral">{item.category}</StatusPill>
                    </TableCell>
                    <TableCell className="text-xs text-muted">{item.timestamp}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
    </AppLayout>
  )
}