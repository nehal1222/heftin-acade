import { useCallback, useEffect, useState } from 'react'
import { Package, RefreshCw, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { AsyncState } from '@/components/ui/AsyncState'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { FormField } from '@/components/ui/FormField'
import { Select } from '@/components/ui/Select'
import { WorkspaceHeader, WorkspaceTabs } from '@/components/dashboard/DashboardPrimitives'
import { UsersPage } from '@/pages/UsersPage'
import { RolesPage } from '@/pages/RolesPage'
import { organizationService } from '@/services/organization.service'
import { customModuleService } from '@/services/custom-module.service'
import { getErrorMessage } from '@/lib/axios'
import type { OrganizationOut } from '@/types/organization'
import type { CustomModule } from '@/types/custom-modules'
import type { RightOut } from '@/types/catalog'

type AccessTab = 'roles' | 'users' | 'custom-modules'

function isCustomModuleInUseError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false

  const candidate = error as {
    response?: {
      status?: number
      data?: {
        code?: string
        detail?: string | { code?: string }
      }
    }
  }

  const data = candidate.response?.data
  const detail = data?.detail
  const errorCode =
    data?.code || (typeof detail === 'object' ? detail.code : undefined)

  return (
    candidate.response?.status === 409 &&
    errorCode === 'custom_module_in_use'
  )
}

export function AcademyAccessPage() {
  const [orgs, setOrgs] = useState<OrganizationOut[]>([])
  const [selectedOrgId, setSelectedOrgId] = useState('')
  const [tab, setTab] = useState<AccessTab>('roles')
  const [loading, setLoading] = useState(true)

  // Org Custom Modules tab state
  const [orgCustomModules, setOrgCustomModules] = useState<CustomModule[]>([])
  const [modulesLoading, setModulesLoading] = useState(false)
  const [modulesError, setModulesError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)
  const [activeModule, setActiveModule] = useState<CustomModule | null>(null)
  const [pendingRights, setPendingRights] = useState<RightOut[]>([])
  const [selectedPendingCodes, setSelectedPendingCodes] = useState<string[]>([])
  const [pendingLoading, setPendingLoading] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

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

  const loadOrgCustomModules = useCallback(async () => {
    if (!selectedOrgId) return
    setModulesLoading(true)
    setModulesError(null)
    try {
      const list = await customModuleService.listOrgCustomModules(selectedOrgId)
      setOrgCustomModules(list)
    } catch (err) {
      setModulesError(
        getErrorMessage(err, 'Failed to load custom modules for this academy.'),
      )
    } finally {
      setModulesLoading(false)
    }
  }, [selectedOrgId])

  useEffect(() => {
    if (tab === 'custom-modules' && selectedOrgId) {
      setActiveModule(null)
      setPendingRights([])
      setSelectedPendingCodes([])
      setActionSuccess(null)
      void loadOrgCustomModules()
    }
  }, [tab, selectedOrgId, loadOrgCustomModules])

  async function handleInspectPendingRights(mod: CustomModule) {
    if (!selectedOrg) return
    setActiveModule(mod)
    setPendingLoading(true)
    setModulesError(null)
    setSelectedPendingCodes([])
    try {
      const res = await customModuleService.getOrgPendingRights(selectedOrg.id, mod.id)
      setPendingRights(res.items)
    } catch (err) {
      setModulesError(
        getErrorMessage(err, 'Failed to load pending rights for this academy.'),
      )
    } finally {
      setPendingLoading(false)
    }
  }

  function togglePendingCode(code: string) {
    setSelectedPendingCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    )
  }

  async function handleApprovePending() {
    if (!selectedOrg || !activeModule || selectedPendingCodes.length === 0) return
    setReviewing(true)
    setModulesError(null)
    try {
      const updated = await customModuleService.reviewOrg(
        selectedOrg.id,
        activeModule.id,
        { add: selectedPendingCodes },
      )
      setOrgCustomModules((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m)),
      )
      setActiveModule(updated)
      const refreshed = await customModuleService.getOrgPendingRights(
        selectedOrg.id,
        updated.id,
      )
      setPendingRights(refreshed.items)
      setSelectedPendingCodes([])
      setActionSuccess(
        `Approved ${selectedPendingCodes.length} right(s) for "${updated.display_name}".`,
      )
    } catch (err) {
      setModulesError(getErrorMessage(err, 'Failed to approve pending rights.'))
    } finally {
      setReviewing(false)
    }
  }

  async function handleToggleModuleStatus(mod: CustomModule) {
    if (!selectedOrg) return
    setTogglingId(mod.id)
    setModulesError(null)
    setActionSuccess(null)
    try {
      const updated = mod.is_active
        ? await customModuleService.deactivateOrg(selectedOrg.id, mod.id)
        : await customModuleService.activateOrg(selectedOrg.id, mod.id)

      setOrgCustomModules((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m)),
      )
      if (activeModule?.id === updated.id) {
        setActiveModule(updated)
      }
      setActionSuccess(
        `"${updated.display_name}" ${updated.is_active ? 'activated' : 'deactivated'} for ${selectedOrg.name}.`,
      )
    } catch (err) {
      if (mod.is_active && isCustomModuleInUseError(err)) {
        setModulesError(
          'This custom module is currently in use by one or more roles and cannot be deactivated. (409 custom_module_in_use)',
        )
      } else {
        setModulesError(
          getErrorMessage(
            err,
            `Failed to ${mod.is_active ? 'deactivate' : 'activate'} custom module: ${getErrorMessage(err, 'request failed')}`,
          ),
        )
      }
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkspaceHeader
          initials="AC"
          title="Academy Access"
          subtitle="Select any client academy to directly edit its Roles, Rights sliders, Scopes, User accounts, and Custom Modules."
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
                { id: 'custom-modules', label: 'Custom Modules' },
              ]}
              active={tab}
              onChange={setTab}
            />

            {selectedOrg && (
              tab === 'roles' ? (
                <RolesPage key={`roles-${selectedOrg.id}`} orgId={selectedOrg.id} embedded />
              ) : tab === 'users' ? (
                <UsersPage key={`users-${selectedOrg.id}`} orgId={selectedOrg.id} embedded />
              ) : (
                <Card>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Package size={18} className="text-primary" />
                        <div>
                          <h2 className="text-sm font-semibold text-foreground-strong">
                            Custom Modules — {selectedOrg.name}
                          </h2>
                          <p className="text-xs text-muted">
                            Inspect pending rights, approve additions, and activate or deactivate custom modules for this academy.
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void loadOrgCustomModules()}
                        disabled={modulesLoading}
                      >
                        <RefreshCw size={13} className={modulesLoading ? 'animate-spin' : ''} />
                        Refresh
                      </Button>
                    </div>

                    {actionSuccess && (
                      <Alert variant="success">{actionSuccess}</Alert>
                    )}

                    {modulesError && (
                      <Alert variant="error">{modulesError}</Alert>
                    )}

                    {modulesLoading ? (
                      <div className="flex items-center justify-center py-10">
                        <Spinner size="md" />
                      </div>
                    ) : orgCustomModules.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted">
                        No custom modules found for this academy.
                      </p>
                    ) : (
                      <div className="divide-y divide-border rounded-lg border border-border">
                        {orgCustomModules.map((mod) => (
                          <div
                            key={mod.id}
                            className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                              activeModule?.id === mod.id ? 'bg-surface/70' : ''
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-foreground">
                                  {mod.display_name}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    mod.is_active
                                      ? 'bg-emerald-500/10 text-emerald-600'
                                      : 'bg-zinc-500/10 text-zinc-500'
                                  }`}
                                >
                                  {mod.is_active ? 'Active' : 'Inactive'}
                                </span>
                              </div>
                              <p className="font-mono text-xs text-muted">
                                {mod.name} · module: {mod.module} · audience: {mod.audience}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void handleInspectPendingRights(mod)}
                              >
                                <ShieldCheck size={13} className="mr-1.5" />
                                Pending Rights
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={togglingId === mod.id}
                                onClick={() => void handleToggleModuleStatus(mod)}
                              >
                                {mod.is_active ? (
                                  <>
                                    <XCircle size={13} className="mr-1.5 text-amber-600" />
                                    {togglingId === mod.id ? 'Deactivating...' : 'Deactivate'}
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 size={13} className="mr-1.5 text-emerald-600" />
                                    {togglingId === mod.id ? 'Activating...' : 'Activate'}
                                  </>
                                )}
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {activeModule && (
                      <div className="space-y-3 border-t border-border pt-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                              Pending Rights — {activeModule.display_name}
                            </h3>
                            <p className="text-xs text-muted">
                              Select pending rights to approve and add to this custom module.
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={reviewing || selectedPendingCodes.length === 0}
                            onClick={() => void handleApprovePending()}
                          >
                            {reviewing
                              ? 'Approving...'
                              : `Approve Selected (${selectedPendingCodes.length})`}
                          </Button>
                        </div>

                        {pendingLoading ? (
                          <div className="flex items-center justify-center py-6">
                            <Spinner size="sm" />
                          </div>
                        ) : pendingRights.length === 0 ? (
                          <p className="rounded-lg border border-border bg-surface px-3.5 py-3 text-xs text-muted">
                            No pending rights for "{activeModule.display_name}" in {selectedOrg.name}.
                          </p>
                        ) : (
                          <div className="divide-y divide-border rounded-lg border border-border">
                            {pendingRights.map((right) => (
                              <label
                                key={right.code}
                                className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-surface/60"
                              >
                                <div className="flex items-center gap-2.5">
                                  <input
                                    type="checkbox"
                                    checked={selectedPendingCodes.includes(right.code)}
                                    onChange={() => togglePendingCode(right.code)}
                                    className="h-4 w-4 accent-primary"
                                  />
                                  <div>
                                    <p className="font-medium text-foreground">
                                      {right.display_name}
                                    </p>
                                    <p className="font-mono text-[11px] text-muted">
                                      {right.code}
                                    </p>
                                  </div>
                                </div>
                                <span className="text-[11px] text-muted">{right.level}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </Card>
              )
            )}
          </>
        )}
      </div>
    </AppLayout>
  )
}