import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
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
import { ROUTES } from '@/lib/constants'
import {
  academyWorkspaceService,
  type PlatformAdminRecord,
} from '@/services/academy-workspace.service'

const SCOPES: PlatformAdminRecord['scope'][] = [
  'Full Platform',
  'Academies & Ceilings',
  'Leads & Support',
  'Exam Operations',
]

export function PlatformAdminsPage() {
  const { user } = useAuth()
  const [admins, setAdmins] = useState<PlatformAdminRecord[]>(() =>
    academyWorkspaceService.listPlatformAdmins(),
  )
  const [notice, setNotice] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [designation, setDesignation] = useState('')
  const [scope, setScope] = useState<PlatformAdminRecord['scope']>('Academies & Ceilings')

  function openCreate() {
    setEditingId(null)
    setFullName('')
    setEmail('')
    setDesignation('')
    setScope('Academies & Ceilings')
    setModalOpen(true)
  }

  function openEdit(item: PlatformAdminRecord) {
    setEditingId(item.id)
    setFullName(item.fullName)
    setEmail(item.email)
    setDesignation(item.designation)
    setScope(item.scope)
    setModalOpen(true)
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!fullName.trim() || !email.trim()) return

    const saved: PlatformAdminRecord = {
      id: editingId ?? `pa-${Date.now()}`,
      fullName: fullName.trim(),
      email: email.trim(),
      designation: designation.trim() || 'Platform Administrator',
      scope,
      isActive: true,
      addedAt: 'Updated today',
    }
    setAdmins(academyWorkspaceService.savePlatformAdmin(saved))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'Super Admin',
      role: 'Super Admin',
      action: editingId ? 'Updated platform admin' : 'Added platform admin',
      target: `${saved.fullName} (${saved.scope})`,
      category: 'access',
    })
    setModalOpen(false)
    setNotice(`Platform admin "${saved.fullName}" saved.`)
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="PA"
          title="Platform Admins"
          subtitle="Manage internal Heftin platform operators and delegated admin scopes."
          meta={[
            { label: 'Total admins', value: admins.length },
            { label: 'Active', value: admins.filter((a) => a.isActive).length },
          ]}
          actions={
            <>
              <Link
                to={ROUTES.EXTRA_ADMIN}
                className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-surface"
              >
                Delegate Org Extra Admin
              </Link>
              <Button size="sm" onClick={openCreate}>
                <Plus size={14} className="mr-1.5" />
                Add Platform Admin
              </Button>
            </>
          }
        />

        {notice && <Alert variant="success">{notice}</Alert>}

        <Card className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Administrator</TableHead>
                <TableHead>Designation</TableHead>
                <TableHead>Platform Scope</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {admins.map((admin) => (
                <TableRow key={admin.id}>
                  <TableCell>
                    <p className="font-medium text-foreground-strong">{admin.fullName}</p>
                    <p className="text-xs text-muted">{admin.email}</p>
                  </TableCell>
                  <TableCell className="text-xs text-muted">{admin.designation}</TableCell>
                  <TableCell className="text-xs font-medium text-foreground">{admin.scope}</TableCell>
                  <TableCell>
                    <StatusPill tone={admin.isActive ? 'active' : 'neutral'}>
                      {admin.isActive ? 'Active' : 'Inactive'}
                    </StatusPill>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => openEdit(admin)}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setAdmins(academyWorkspaceService.togglePlatformAdmin(admin.id))
                          setNotice(`Updated status for ${admin.fullName}.`)
                        }}
                      >
                        {admin.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit platform admin' : 'Add platform admin'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormField label="Full name *" htmlFor="pa-name">
            <Input id="pa-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </FormField>
          <FormField label="Email *" htmlFor="pa-email">
            <Input id="pa-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </FormField>
          <FormField label="Designation" htmlFor="pa-desig">
            <Input
              id="pa-desig"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="e.g. Academy Operations Manager"
            />
          </FormField>
          <FormField label="Platform scope *" htmlFor="pa-scope">
            <Select
              id="pa-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as PlatformAdminRecord['scope'])}
            >
              {SCOPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save admin</Button>
          </div>
        </form>
      </Dialog>
    </AppLayout>
  )
}