import { useEffect, useState } from 'react'
import { AppLayout } from '@/layouts/AppLayout'
import { AsyncState } from '@/components/ui/AsyncState'
import { Card } from '@/components/ui/Card'
import { FormField } from '@/components/ui/FormField'
import { Select } from '@/components/ui/Select'
import { WorkspaceHeader, WorkspaceTabs } from '@/components/dashboard/DashboardPrimitives'
import { UsersPage } from '@/pages/UsersPage'
import { RolesPage } from '@/pages/RolesPage'
import { organizationService } from '@/services/organization.service'
import type { OrganizationOut } from '@/types/organization'

type AccessTab = 'roles' | 'users'

export function AcademyAccessPage() {
  const [orgs, setOrgs] = useState<OrganizationOut[]>([])
  const [selectedOrgId, setSelectedOrgId] = useState('')
  const [tab, setTab] = useState<AccessTab>('roles')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    void organizationService
      .listOrgs()
      .then((list) => {
        if (!active) return
        setOrgs(list)
        if (list.length > 0) setSelectedOrgId(list[0].id)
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
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="AC"
          title="Academy Access"
          subtitle="Select any client academy to directly edit its Roles, Rights sliders, Scopes, and User accounts."
        />

        {loading ? (
          <AsyncState state="loading" />
        ) : orgs.length === 0 ? (
          <AsyncState state="empty" title="No academies found" description="Create an academy first to manage its access." />
        ) : (
          <>
            <Card>
              <div className="max-w-md">
                <FormField label="Select academy" htmlFor="academy-access-org">
                  <Select
                    id="academy-access-org"
                    value={selectedOrgId}
                    onChange={(e) => setSelectedOrgId(e.target.value)}
                  >
                    {orgs.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({org.is_active ? 'Active' : 'Inactive'})
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
            </Card>

            <WorkspaceTabs
              tabs={[
                { id: 'roles', label: 'Roles & Editable Rights' },
                { id: 'users', label: 'Users & Role Assignments' },
              ]}
              active={tab}
              onChange={setTab}
            />

            {selectedOrg && (
              tab === 'roles' ? (
                <RolesPage key={`roles-${selectedOrg.id}`} orgId={selectedOrg.id} embedded />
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