import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Building2, Shield, Users } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { AsyncState } from '@/components/ui/AsyncState'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { StatusPill, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { UsersPage } from '@/pages/UsersPage'
import { RolesPage } from '@/pages/RolesPage'
import { organizationService } from '@/services/organization.service'
import type { OrganizationOut } from '@/types/organization'

type AccessTab = 'roles' | 'users'

export function AcademyAccessPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [orgs, setOrgs] = useState<OrganizationOut[]>([])
  const [loading, setLoading] = useState(true)

  const urlOrgId = searchParams.get('org') ?? ''
  const urlTab = searchParams.get('tab')
  const tab: AccessTab = urlTab === 'users' ? 'users' : 'roles'
  const selectedOrgId = orgs.some((o) => o.id === urlOrgId) ? urlOrgId : (orgs[0]?.id ?? '')

  function setSelectedOrgId(nextOrgId: string) {
    setSearchParams({ org: nextOrgId, tab }, { replace: true })
  }

  function setTab(nextTab: AccessTab) {
    const nextParams: Record<string, string> = { tab: nextTab }
    if (selectedOrgId) nextParams.org = selectedOrgId
    setSearchParams(nextParams, { replace: true })
  }

  useEffect(() => {
    let active = true
    void organizationService
      .listOrgs()
      .then((list) => {
        if (!active) return
        setOrgs(list)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const selectedOrg = orgs.find((o) => o.id === selectedOrgId)

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-5">
        <WorkspaceHeader
          initials="AC"
          title="Academy Access"
          subtitle="Manage roles, scopes, and user accounts for any client academy."
          meta={
            selectedOrg
              ? [
                  { label: 'Academy', value: selectedOrg.name },
                  { label: 'Type', value: selectedOrg.org_type || 'organization' },
                ]
              : undefined
          }
        />

        {loading ? (
          <AsyncState state="loading" />
        ) : orgs.length === 0 ? (
          <AsyncState state="empty" title="No academies found" description="Create an academy first to manage its access." />
        ) : (
          <>
            <Card className="p-3.5 sm:p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted">
                    <Building2 size={15} className="text-primary" />
                    <label htmlFor="academy-access-org" className="whitespace-nowrap">
                      Academy
                    </label>
                  </div>
                  <Select
                    id="academy-access-org"
                    value={selectedOrgId}
                    onChange={(e) => setSelectedOrgId(e.target.value)}
                    className="h-9 w-full min-w-[240px] sm:w-80 text-xs font-medium"
                  >
                    {orgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </Select>
                  {selectedOrg && (
                    <StatusPill tone={selectedOrg.is_active ? 'active' : 'neutral'}>
                      {selectedOrg.is_active ? 'Active' : 'Inactive'}
                    </StatusPill>
                  )}
                </div>

                <div className="inline-flex shrink-0 items-center rounded-control border border-border bg-surface p-1">
                  <button
                    type="button"
                    onClick={() => setTab('roles')}
                    className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      tab === 'roles'
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted hover:text-foreground-strong'
                    }`}
                  >
                    <Shield size={13} />
                    Roles &amp; Rights
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('users')}
                    className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      tab === 'users'
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted hover:text-foreground-strong'
                    }`}
                  >
                    <Users size={13} />
                    Users &amp; Assignments
                  </button>
                </div>
              </div>
            </Card>

            {selectedOrg && (
              tab === 'roles' ? (
                <RolesPage key={`roles-${selectedOrg.id}`} orgId={selectedOrg.id} embedded hideAccessLevelSlider />
              ) : (
                <UsersPage key={`users-${selectedOrg.id}`} orgId={selectedOrg.id} embedded />
              )
            )}
          </>
        )}
      </div>
    </AppLayout>
  )
}