import { useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { AsyncState } from '@/components/ui/AsyncState'
import { UsersPage } from '@/pages/UsersPage'
import { RolesPage } from '@/pages/RolesPage'

type AccessTab = 'users' | 'roles'

export function OrganizationAccessPage() {
  const { orgId } = useParams<{ orgId: string }>()
  const location = useLocation()
  const [activeTab, setActiveTab] = useState<AccessTab>('users')
  const organizationName = (location.state as { organizationName?: string } | null)?.organizationName

  if (!orgId) {
    return <AppLayout><AsyncState state="notFound" /></AppLayout>
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <h1 className="text-2xl font-semibold text-foreground-strong">Organization access</h1>
          <p className="mt-1 text-sm text-muted">
            Manage users and roles for {organizationName ?? orgId}.
          </p>
        </header>

        <div className="flex flex-wrap items-center gap-1 rounded-control border border-border bg-surface p-1">
          {(['users', 'roles'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                activeTab === tab
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'users' ? (
          <UsersPage orgId={orgId} embedded />
        ) : (
          <RolesPage orgId={orgId} embedded />
        )}
      </div>
    </AppLayout>
  )
}
