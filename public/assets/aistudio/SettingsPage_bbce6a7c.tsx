import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { SectionHeader, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { useAuth } from '@/contexts/useAuth'
import { ROUTES } from '@/lib/constants'
import { getAccessToken } from '@/lib/storage'
import { academyWorkspaceService, type WorkspaceSettings } from '@/services/academy-workspace.service'
import { developmentAuthService } from '@/services/development-auth.service'

export function SettingsPage() {
  const { user, access } = useAuth()
  const isAdmin = access.heftin_admin || access.org_admin
  const isDemoMode = developmentAuthService.isAccessToken(getAccessToken())
  const [settings, setSettings] = useState<WorkspaceSettings>(() =>
    academyWorkspaceService.getSettings(),
  )
  const [saved, setSaved] = useState(false)

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    academyWorkspaceService.saveSettings(settings)
    academyWorkspaceService.logActivity({
      actor: user?.full_name || 'User',
      role: user?.role?.display_name || (access.heftin_admin ? 'Super Admin' : 'Admin'),
      action: 'Updated workspace settings',
      target: settings.academyName,
      category: 'system',
    })
    setSaved(true)
  }

  function handleResetDemo() {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('heftin_')) {
        localStorage.removeItem(key)
      }
    }
    window.location.reload()
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <WorkspaceHeader
          initials="ST"
          title="My profile"
          subtitle="Account security and academy examination defaults."
          actions={
            <div className="flex items-center gap-2">
              {isDemoMode && (
                <Button variant="outline" size="sm" onClick={handleResetDemo}>
                  Reset sample data
                </Button>
              )}
              <Link
                to={ROUTES.CHANGE_PASSWORD}
                className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-surface"
              >
                Change password
              </Link>
            </div>
          }
        />

        {saved && <Alert variant="success">Settings saved.</Alert>}

        <Card className="space-y-4">
          <SectionHeader title="Account details" />
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted">Full name</dt>
              <dd className="mt-0.5 font-medium text-foreground-strong">{user?.full_name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Email</dt>
              <dd className="mt-0.5 text-foreground">{user?.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Organization</dt>
              <dd className="mt-0.5 text-foreground">
                {user?.organization?.display_name || user?.organization?.name || 'Heftin Platform'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Role</dt>
              <dd className="mt-0.5 text-foreground">
                {access.heftin_admin ? 'Super Admin' : user?.role?.display_name || 'Member'}
              </dd>
            </div>
          </dl>
        </Card>

        {isAdmin && (
          <Card>
            <form onSubmit={handleSave} className="space-y-4">
              <SectionHeader
                title="Examination & security defaults"
                description="Applied when authoring new Prelims papers and temporary passwords."
              />

              <FormField label="Academy display name" htmlFor="set-name">
                <Input
                  id="set-name"
                  value={settings.academyName}
                  onChange={(e) => {
                    setSaved(false)
                    setSettings((s) => ({ ...s, academyName: e.target.value }))
                  }}
                />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField label="Prelims duration (min)" htmlFor="set-dur">
                  <Input
                    id="set-dur"
                    type="number"
                    min={5}
                    value={settings.defaultPrelimsMinutes}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, defaultPrelimsMinutes: Number(e.target.value) }))
                    }}
                  />
                </FormField>
                <FormField label="+ Marks" htmlFor="set-pos">
                  <Input
                    id="set-pos"
                    type="number"
                    step="0.5"
                    min={0.5}
                    value={settings.defaultPositiveMark}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, defaultPositiveMark: Number(e.target.value) }))
                    }}
                  />
                </FormField>
                <FormField label="− Negative mark" htmlFor="set-neg">
                  <Input
                    id="set-neg"
                    type="number"
                    step="0.01"
                    min={0}
                    value={settings.defaultNegativeMark}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, defaultNegativeMark: Number(e.target.value) }))
                    }}
                  />
                </FormField>
                <FormField label="Temp password expiry (h)" htmlFor="set-exp">
                  <Input
                    id="set-exp"
                    type="number"
                    min={1}
                    value={settings.passwordExpiryHours}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, passwordExpiryHours: Number(e.target.value) }))
                    }}
                  />
                </FormField>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2.5 text-sm text-foreground">
                  <Checkbox
                    checked={settings.enforceStrictTimer}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, enforceStrictTimer: e.target.checked }))
                    }}
                  />
                  Auto-submit Prelims exams when timer reaches 00:00
                </label>
                <label className="flex items-center gap-2.5 text-sm text-foreground">
                  <Checkbox
                    checked={settings.showExplanationsAfterSubmit}
                    onChange={(e) => {
                      setSaved(false)
                      setSettings((s) => ({ ...s, showExplanationsAfterSubmit: e.target.checked }))
                    }}
                  />
                  Show answer key and model explanations immediately after submission
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit">Save settings</Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </AppLayout>
  )
}