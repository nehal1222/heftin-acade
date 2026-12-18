import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Phone, Plus, Search } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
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
  EMPLOYEE_ID_FORMAT_ERROR,
  EMPLOYEE_ID_FORMAT_HINT,
  isValidEmployeeId,
} from '@/lib/employee-id'
import {
  isValidIndianMobile,
  MOBILE_FORMAT_ERROR,
  MOBILE_FORMAT_HINT,
  normalizeIndianMobile,
} from '@/lib/mobile'
import {
  academyWorkspaceService,
  type AcademyQuotaRecord,
  type PlatformAdminRecord,
} from '@/services/academy-workspace.service'
import { organizationService } from '@/services/organization.service'
import type { OrganizationOut } from '@/types/organization'

const PLATFORM_ORG_ID = 'platform'
const PLATFORM_ORG_LABEL = 'All Academies (Platform)'

const SCOPES: PlatformAdminRecord['scope'][] = [
  'Platform SuperAdmin',
  'Platform Admin',
  'Platform Sales Admin',
]

export function PlatformAdminsPage() {
  const { user, access } = useAuth()
  const isSuperAdmin = access.heftin_admin

  const [admins, setAdmins] = useState<PlatformAdminRecord[]>(() =>
    academyWorkspaceService.listPlatformAdmins(),
  )
  const [orgs, setOrgs] = useState<OrganizationOut[]>([])
  const [quotas] = useState<AcademyQuotaRecord[]>(() => academyWorkspaceService.listQuotas())
  const [nameSearch, setNameSearch] = useState('')
  const [orgFilter, setOrgFilter] = useState('all')
  const [notice, setNotice] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [contact, setContact] = useState('')
  const [organizationId, setOrganizationId] = useState(PLATFORM_ORG_ID)
  const [designation, setDesignation] = useState('')
  const [scope, setScope] = useState<PlatformAdminRecord['scope']>('Platform Admin')
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (!isSuperAdmin) return
    let active = true
    organizationService
      .listOrgs()
      .then((list) => {
        if (active) setOrgs(list)
      })
      .catch(() => {
        // Keep page functional with default/existing org references if API is offline
      })
    return () => {
      active = false
    }
  }, [isSuperAdmin])

  const orgOptions = useMemo(() => {
    const map = new Map<string, string>()
    map.set(PLATFORM_ORG_ID, PLATFORM_ORG_LABEL)
    for (const org of orgs) {
      map.set(org.id, org.name)
    }
    for (const admin of admins) {
      if (admin.organizationId && admin.organizationName && !map.has(admin.organizationId)) {
        map.set(admin.organizationId, admin.organizationName)
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [orgs, admins])

  const orgWiseSummary = useMemo(() => {
    const quotaByOrg = new Map(quotas.map((q) => [q.orgId, q]))
    const orgLookup = new Map(orgs.map((o) => [o.id, o]))

    return orgOptions.map((opt) => {
      const assigned = admins.filter(
        (a) => (a.organizationId || PLATFORM_ORG_ID) === opt.id,
      )
      const activeAdmins = assigned.filter((a) => a.isActive).length
      const quota = quotaByOrg.get(opt.id)
      const orgMeta = orgLookup.get(opt.id)

      return {
        orgId: opt.id,
        orgName: opt.name,
        isPlatformWide: opt.id === PLATFORM_ORG_ID,
        isOrgActive: orgMeta ? orgMeta.is_active : true,
        adminCount: assigned.length,
        activeAdminCount: activeAdmins,
        contacts: assigned.map((a) => ({
          id: a.id,
          name: a.fullName,
          employeeId: a.employeeId || '\u2014',
          contact: a.contact || '\u2014',
        })),
        quota,
      }
    })
  }, [orgOptions, admins, quotas, orgs])

  const filteredAdmins = useMemo(() => {
    const q = nameSearch.trim().toLowerCase()
    return admins.filter((admin) => {
      const adminOrgId = admin.organizationId || PLATFORM_ORG_ID
      const matchesOrg = orgFilter === 'all' || adminOrgId === orgFilter
      if (!matchesOrg) return false
      if (!q) return true
      return (
        admin.fullName.toLowerCase().includes(q) ||
        admin.email.toLowerCase().includes(q) ||
        (admin.employeeId ?? '').toLowerCase().includes(q) ||
        (admin.contact ?? '').toLowerCase().includes(q) ||
        (admin.organizationName ?? '').toLowerCase().includes(q) ||
        admin.designation.toLowerCase().includes(q)
      )
    })
  }, [admins, nameSearch, orgFilter])

  function openCreate() {
    setEditingId(null)
    setFullName('')
    setEmail('')
    setEmployeeId('')
    setContact('')
    setOrganizationId(orgFilter !== 'all' ? orgFilter : PLATFORM_ORG_ID)
    setDesignation('')
    setScope('Platform Admin')
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(item: PlatformAdminRecord) {
    setEditingId(item.id)
    setFullName(item.fullName)
    setEmail(item.email)
    setEmployeeId(item.employeeId ?? '')
    setContact(item.contact ?? '')
    setOrganizationId(item.organizationId || PLATFORM_ORG_ID)
    setDesignation(item.designation)
    setScope(item.scope)
    setFormError(null)
    setModalOpen(true)
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isSuperAdmin) return
    if (!fullName.trim() || !email.trim()) {
      setFormError('Full name and email are required.')
      return
    }
    const cleanEmpId = employeeId.trim().toUpperCase()
    if (!cleanEmpId) {
      setFormError(`Employee ID is required. Use format ${EMPLOYEE_ID_FORMAT_HINT}.`)
      return
    }
    if (!isValidEmployeeId(cleanEmpId)) {
      setFormError(EMPLOYEE_ID_FORMAT_ERROR)
      return
    }
    if (!contact.trim()) {
      setFormError('Contact mobile number is required.')
      return
    }
    if (!isValidIndianMobile(contact, true)) {
      setFormError(MOBILE_FORMAT_ERROR)
      return
    }

    const selectedOrg =
      orgOptions.find((opt) => opt.id === organizationId)?.name || PLATFORM_ORG_LABEL
    const existing = editingId ? admins.find((a) => a.id === editingId) : undefined

    const saved: PlatformAdminRecord = {
      id: editingId ?? `pa-${Date.now()}`,
      fullName: fullName.trim(),
      email: email.trim(),
      employeeId: cleanEmpId,
      contact: normalizeIndianMobile(contact) ?? contact.trim(),
      organizationId,
      organizationName: selectedOrg,
      designation: designation.trim() || 'Platform Administrator',
      scope,
      isActive: existing ? existing.isActive : true,
      addedAt: existing ? existing.addedAt : 'Added today',
    }
    setAdmins(academyWorkspaceService.savePlatformAdmin(saved))
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'Super Admin',
      role: 'Super Admin',
      action: editingId ? 'Updated platform admin' : 'Added platform admin',
      target: `${saved.fullName} [${saved.employeeId}] (${saved.organizationName})`,
      category: 'access',
    })
    setModalOpen(false)
    setNotice(`Platform admin "${saved.fullName}" (${saved.employeeId}) saved.`)
  }

  if (!isSuperAdmin) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-4xl py-8">
          <AsyncState
            state="forbidden"
            title="Super Admin access only"
            description="Employee IDs, contact details, and organisation-wise platform admin controls are restricted to Super Admin profiles."
          />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="PA"
          title="Platform Admins"
          subtitle="Super Admin directory for operator Employee IDs, contacts, and organisation-wise coverage."
          meta={[
            { label: 'Total admins', value: admins.length },
            { label: 'Active', value: admins.filter((a) => a.isActive).length },
            { label: 'Organisations', value: orgWiseSummary.length },
          ]}
          actions={
            <>
              <Link
                to={ROUTES.EXTRA_ADMIN}
                className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-surface"
              >
                Provision Staff Role
              </Link>
              <Button size="sm" onClick={openCreate}>
                <Plus size={14} className="mr-1.5" />
                Add Platform Admin
              </Button>
            </>
          }
        />

        {notice && <Alert variant="success">{notice}</Alert>}

        <section aria-label="Organisation-wise data" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground-strong">
              Organisation-wise admin &amp; contact coverage
            </h2>
            {orgFilter !== 'all' && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setOrgFilter('all')}>
                Show all organisations
              </Button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {orgWiseSummary.map((item) => {
              const selected = orgFilter === item.orgId
              return (
                <button
                  key={item.orgId}
                  type="button"
                  onClick={() => setOrgFilter(selected ? 'all' : item.orgId)}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    selected
                      ? 'border-primary bg-primary-soft/35 ring-1 ring-primary'
                      : 'border-border bg-card hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Building2 size={15} className="shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate text-sm font-semibold text-foreground-strong">
                        {item.orgName}
                      </span>
                    </div>
                    <StatusPill tone={item.isOrgActive ? 'active' : 'neutral'}>
                      {item.isPlatformWide ? 'Global' : item.isOrgActive ? 'Active' : 'Inactive'}
                    </StatusPill>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span>
                      <strong className="text-foreground-strong">{item.adminCount}</strong> admin
                      {item.adminCount === 1 ? '' : 's'} ({item.activeAdminCount} active)
                    </span>
                    {item.quota && (
                      <span>
                        <strong className="text-foreground-strong">
                          {item.quota.usedStudents}
                        </strong>
                        /{item.quota.maxStudents} learners {'\u00b7'}{' '}
                        <strong className="text-foreground-strong">
                          {item.quota.usedFaculty}
                        </strong>
                        /{item.quota.maxFaculty} faculty
                      </span>
                    )}
                  </div>

                  {item.contacts.length > 0 ? (
                    <div className="mt-2.5 space-y-1 border-t border-border/70 pt-2 text-[11px] text-muted">
                      {item.contacts.slice(0, 2).map((c) => (
                        <div key={c.id} className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-foreground">
                            {c.name} ({c.employeeId})
                          </span>
                          <span className="shrink-0 font-mono">{c.contact}</span>
                        </div>
                      ))}
                      {item.contacts.length > 2 && (
                        <p className="text-[11px] text-primary">
                          +{item.contacts.length - 2} more assigned
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2.5 border-t border-border/70 pt-2 text-[11px] text-muted">
                      No platform operator assigned yet
                    </p>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        <Card className="space-y-4 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <Input
                value={nameSearch}
                onChange={(e) => setNameSearch(e.target.value)}
                placeholder="Search by name, employee ID, email, or contact..."
                aria-label="Search platform admins by name, employee ID, email, or contact"
                className="h-9 pl-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                aria-label="Filter by organisation"
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value)}
                className="h-9 w-64 text-xs"
              >
                <option value="all">All organisations ({admins.length})</option>
                {orgOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </Select>
              {(nameSearch.trim() || orgFilter !== 'all') && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setNameSearch('')
                    setOrgFilter('all')
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          {filteredAdmins.length === 0 ? (
            <AsyncState
              state="empty"
              title="No matching platform admins"
              description="Adjust your name search or organisation filter to view platform administrators."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Administrator &amp; Contact</TableHead>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Organisation &amp; Designation</TableHead>
                  <TableHead>Platform Scope</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAdmins.map((admin) => {
                  const validEmpId = isValidEmployeeId(admin.employeeId)
                  return (
                    <TableRow key={admin.id}>
                      <TableCell>
                        <p className="font-medium text-foreground-strong">{admin.fullName}</p>
                        <p className="text-xs text-muted">{admin.email}</p>
                        {admin.contact && (
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                            <span className="inline-flex items-center gap-1">
                              <Phone size={11} aria-hidden="true" />
                              <span
                                className={
                                  isValidIndianMobile(admin.contact, true)
                                    ? undefined
                                    : 'text-amber-700'
                                }
                              >
                                {admin.contact}
                              </span>
                            </span>
                            {!isValidIndianMobile(admin.contact, true) && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                Needs +91 &amp; 10 digits
                              </span>
                            )}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        {admin.employeeId ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`font-mono text-xs font-medium ${
                                validEmpId ? 'text-foreground-strong' : 'text-amber-700'
                              }`}
                            >
                              {admin.employeeId}
                            </span>
                            {!validEmpId && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                Invalid format
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted">{'\u2014'}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-medium text-foreground-strong">
                          {admin.organizationName || PLATFORM_ORG_LABEL}
                        </p>
                        <p className="text-xs text-muted">{admin.designation}</p>
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {admin.scope}
                      </TableCell>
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
                  )
                })}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit platform admin' : 'Add platform admin'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Full name *" htmlFor="pa-name">
              <Input
                id="pa-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </FormField>
            <FormField
              label="Employee ID *"
              htmlFor="pa-emp-id"
              hint={`Format: ${EMPLOYEE_ID_FORMAT_HINT}`}
            >
              <Input
                id="pa-emp-id"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="EMP-OPS-01"
                required
              />
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Email *" htmlFor="pa-email">
              <Input
                id="pa-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Contact *" htmlFor="pa-contact" hint={MOBILE_FORMAT_HINT}>
              <Input
                id="pa-contact"
                type="tel"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="+91 98100 10001"
                required
              />
            </FormField>
          </div>
          <FormField label="Organisation *" htmlFor="pa-org">
            <Select
              id="pa-org"
              value={organizationId}
              onChange={(e) => setOrganizationId(e.target.value)}
            >
              {orgOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </Select>
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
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
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save admin</Button>
          </div>
        </form>
      </Dialog>
    </AppLayout>
  )
}