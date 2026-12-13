import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Package,
  RefreshCw,
  Shield,
  XCircle,
} from 'lucide-react'
import { AppLayout } from '@/layouts/AppLayout'
import { Alert } from '@/components/ui/Alert'
import { AsyncState } from '@/components/ui/AsyncState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Spinner } from '@/components/ui/Spinner'
import { StatusPill, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { UsersPage } from '@/pages/UsersPage'
import { RolesPage } from '@/pages/RolesPage'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { ENTITLEMENT_BUNDLES } from '@/lib/entitlement-bundles'
import { catalogService } from '@/services/catalog.service'
import {
  isRevisionConflictError,
  organizationService,
} from '@/services/organization.service'
import { resolveModuleGroups } from '@/services/org-normalizers'
import type { ModuleOut } from '@/types/catalog'
import type { CeilingOut, OrganizationOut } from '@/types/organization'

type AccessTab = 'overview' | 'users' | 'roles'

export function OrganizationAccessPage() {
  const { orgId } = useParams<{ orgId: string }>()
  const location = useLocation()
  const [activeTab, setActiveTab] = useState<AccessTab>('overview')
  const stateOrgName = (location.state as { organizationName?: string } | null)?.organizationName

  const [org, setOrg] = useState<OrganizationOut | null>(null)
  const [ceiling, setCeiling] = useState<CeilingOut | null>(null)
  const [catalog, setCatalog] = useState<ModuleOut[]>([])
  const [initialCodes, setInitialCodes] = useState<string[]>([])
  const [selectedCodes, setSelectedCodes] = useState<string[]>([])
  const [apiState, setApiState] = useState<ApiStateKind>('loading')
  const [loadError, setLoadError] = useState('')
  const [savingCeiling, setSavingCeiling] = useState(false)
  const [hasConflict, setHasConflict] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [confirmDeactivateOpen, setConfirmDeactivateOpen] = useState(false)
  const [togglingStatus, setTogglingStatus] = useState(false)

  const loadOrganizationTwin = useCallback(async () => {
    if (!orgId) return
    setApiState('loading')
    setLoadError('')
    setActionError(null)
    setHasConflict(false)
    try {
      const [loadedOrg, loadedCeiling, loadedCatalog] = await Promise.all([
        organizationService.getOrg(orgId),
        organizationService.getCeiling(orgId),
        catalogService.listModules(),
      ])
      setOrg(loadedOrg)
      setCeiling(loadedCeiling)
      setCatalog(loadedCatalog)
      setInitialCodes(loadedCeiling.modules)
      setSelectedCodes(loadedCeiling.modules)
      setApiState('empty')
    } catch (err) {
      setApiState(getApiState(err))
      setLoadError(getErrorMessage(err, 'Unable to load organization details.'))
    }
  }, [orgId])

  useEffect(() => {
    void loadOrganizationTwin()
  }, [loadOrganizationTwin])

  const groupedModules = useMemo(
    () => resolveModuleGroups(catalog, ceiling),
    [catalog, ceiling],
  )

  const untickedActiveCodes = useMemo(
    () => initialCodes.filter((code) => !selectedCodes.includes(code)),
    [initialCodes, selectedCodes],
  )

  const ceilingDirty = useMemo(() => {
    if (selectedCodes.length !== initialCodes.length) return true
    const set = new Set(initialCodes)
    return selectedCodes.some((code) => !set.has(code))
  }, [initialCodes, selectedCodes])

  function handleToggleModule(code: string, checked: boolean) {
    setActionError(null)
    setSelectedCodes((prev) =>
      checked ? Array.from(new Set([...prev, code])) : prev.filter((item) => item !== code),
    )
  }

  function handleApplyBundle(bundleModules: string[]) {
    const validCatalogCodes = new Set(catalog.map((m) => m.code))
    const filtered =
      validCatalogCodes.size > 0
        ? bundleModules.filter((code) => validCatalogCodes.has(code))
        : bundleModules
    setSelectedCodes(filtered)
    setActionError(null)
  }

  async function handleSaveCeiling() {
    if (!orgId || !ceiling) return
    setSavingCeiling(true)
    setActionError(null)
    setNotice(null)
    setHasConflict(false)
    try {
      const updated = await organizationService.replaceCeiling(orgId, {
        expected_revision: ceiling.revision,
        modules: selectedCodes,
      })
      setCeiling(updated)
      setInitialCodes(updated.modules)
      setSelectedCodes(updated.modules)
      setOrg((prev) =>
        prev
          ? {
              ...prev,
              ceiling_revision: updated.revision,
              modules: { ...prev.modules, standard: updated.modules.length },
            }
          : prev,
      )
      setNotice(`Module ceiling updated to revision v${updated.revision}.`)
    } catch (err) {
      if (isRevisionConflictError(err)) {
        setHasConflict(true)
        setActionError(
          'Another admin updated this ceiling (409 revision_conflict). Reload latest revision before saving.',
        )
      } else {
        setActionError(getErrorMessage(err, 'Failed to save module ceiling.'))
      }
    } finally {
      setSavingCeiling(false)
    }
  }

  async function handleToggleOrgActive() {
    if (!org) return
    setTogglingStatus(true)
    setActionError(null)
    setNotice(null)
    try {
      const updated = org.is_active
        ? await organizationService.deactivateOrg(org.id)
        : await organizationService.activateOrg(org.id)
      setOrg(updated)
      setConfirmDeactivateOpen(false)
      setNotice(`Organization ${updated.name} ${updated.is_active ? 'activated' : 'deactivated'}.`)
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to update organization status.'))
    } finally {
      setTogglingStatus(false)
    }
  }

  if (!orgId) {
    return (
      <AppLayout>
        <AsyncState state="notFound" />
      </AppLayout>
    )
  }

  const displayName = org?.name ?? stateOrgName ?? orgId

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            to={ROUTES.PLATFORM}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft size={14} />
            Back to Platform Administration
          </Link>
          {org && (
            <StatusPill tone={org.is_active ? 'active' : 'neutral'}>
              {org.is_active ? 'Active' : 'Inactive'}
            </StatusPill>
          )}
        </div>

        <WorkspaceHeader
          initials={displayName.slice(0, 2).toUpperCase()}
          title={displayName}
          subtitle={
            org
              ? `Platform Twin Management · Account ${org.account_id} · Slug "${org.slug}" · Type: ${org.org_type}`
              : `Manage module ceiling, users, and roles for ${displayName}.`
          }
          meta={[
            { label: 'Ceiling Rev', value: `v${ceiling?.revision ?? org?.ceiling_revision ?? 1}` },
            { label: 'Modules Granted', value: selectedCodes.length },
            { label: 'Org Type', value: org?.org_type ?? '—' },
          ]}
          actions={
            org ? (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void loadOrganizationTwin()}
                  disabled={apiState === 'loading'}
                >
                  <RefreshCw size={14} className={apiState === 'loading' ? 'animate-spin' : ''} />
                  Refresh
                </Button>
                <Button
                  variant={org.is_active ? 'outline' : 'primary'}
                  size="sm"
                  onClick={() =>
                    org.is_active ? setConfirmDeactivateOpen(true) : void handleToggleOrgActive()
                  }
                  loading={togglingStatus}
                >
                  {org.is_active ? (
                    <>
                      <XCircle size={14} className="mr-1.5 text-amber-600" />
                      Deactivate Org
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} className="mr-1.5" />
                      Activate Org
                    </>
                  )}
                </Button>
              </div>
            ) : null
          }
        />

        {notice && <Alert variant="success">{notice}</Alert>}
        {actionError && (
          <div className="space-y-2">
            <Alert variant="error">{actionError}</Alert>
            {hasConflict && (
              <Button variant="outline" size="sm" onClick={() => void loadOrganizationTwin()}>
                <RefreshCw size={14} className="mr-1.5" />
                Reload Latest Revision
              </Button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1 rounded-control border border-border bg-surface p-1">
          {(
            [
              { id: 'overview', label: 'Overview & Ceiling' },
              { id: 'users', label: 'Users' },
              { id: 'roles', label: 'Roles & Rights' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <>
            {apiState === 'loading' ? (
              <Card>
                <AsyncState state="loading" />
              </Card>
            ) : apiState === 'forbidden' ? (
              <Card>
                <AsyncState state="forbidden" rightCode="platform.ceilings.edit" />
              </Card>
            ) : apiState === 'error' ? (
              <Card>
                <AsyncState
                  state="error"
                  title="Could not load organization ceiling"
                  description={loadError}
                  onRetry={() => void loadOrganizationTwin()}
                />
              </Card>
            ) : (
              <div className="space-y-6">
                <Card className="space-y-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                      <Package size={16} className="text-primary" />
                      <div>
                        <h2 className="text-sm font-semibold text-foreground-strong">
                          Quick-Apply Entitlement Bundles
                        </h2>
                        <p className="text-xs text-muted">
                          Apply a preset pack, then fine-tune individual modules below before saving.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {ENTITLEMENT_BUNDLES.map((bundle) => (
                      <button
                        key={bundle.id}
                        type="button"
                        onClick={() => handleApplyBundle(bundle.modules)}
                        className="rounded-control border border-border bg-surface p-3 text-left transition-colors hover:border-primary/60 hover:bg-primary-soft/20"
                      >
                        <p className="text-xs font-semibold text-foreground-strong">
                          {bundle.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">{bundle.tagline}</p>
                        <p className="mt-2 font-mono text-[11px] font-semibold text-primary">
                          {bundle.modules.length} modules
                        </p>
                      </button>
                    ))}
                  </div>
                </Card>

                <Card className="space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                      <Shield size={16} className="text-primary" />
                      <div>
                        <h2 className="text-base font-semibold text-foreground-strong">
                          Organization Module Ceiling (v{ceiling?.revision ?? 1})
                        </h2>
                        <p className="text-xs text-muted">
                          Controls which subjects and capabilities this organization can assign to roles and custom modules.
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => void handleSaveCeiling()}
                      disabled={!ceilingDirty || savingCeiling || hasConflict}
                    >
                      {savingCeiling ? <Spinner size="sm" /> : 'Save Ceiling'}
                    </Button>
                  </div>

                  {untickedActiveCodes.length > 0 && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-medium text-amber-900"
                    >
                      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                      <div>
                        <p className="font-semibold">
                          Unticking will remove this module from every role and custom module built on it.
                        </p>
                        <p className="mt-0.5 font-mono text-[11px]">
                          Unticked: {untickedActiveCodes.join(', ')}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-6 md:grid-cols-2">
                    <section className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Subjects ({groupedModules.subjects.length})
                      </h3>
                      <div className="divide-y divide-border rounded-lg border border-border bg-surface">
                        {groupedModules.subjects.map((mod) => (
                          <label
                            key={mod.code}
                            className="flex cursor-pointer items-center justify-between px-3.5 py-2.5 hover:bg-card"
                          >
                            <div>
                              <p className="text-sm font-medium text-foreground">
                                {mod.displayName}
                              </p>
                              <p className="font-mono text-[11px] text-muted">{mod.code}</p>
                            </div>
                            <input
                              type="checkbox"
                              checked={selectedCodes.includes(mod.code)}
                              onChange={(e) => handleToggleModule(mod.code, e.target.checked)}
                              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                            />
                          </label>
                        ))}
                      </div>
                    </section>

                    <section className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Capabilities ({groupedModules.capabilities.length})
                      </h3>
                      <div className="divide-y divide-border rounded-lg border border-border bg-surface">
                        {groupedModules.capabilities.map((mod) => (
                          <label
                            key={mod.code}
                            className="flex cursor-pointer items-center justify-between px-3.5 py-2.5 hover:bg-card"
                          >
                            <div>
                              <p className="text-sm font-medium text-foreground">
                                {mod.displayName}
                              </p>
                              <p className="font-mono text-[11px] text-muted">{mod.code}</p>
                            </div>
                            <input
                              type="checkbox"
                              checked={selectedCodes.includes(mod.code)}
                              onChange={(e) => handleToggleModule(mod.code, e.target.checked)}
                              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                            />
                          </label>
                        ))}
                      </div>
                    </section>
                  </div>
                </Card>
              </div>
            )}
          </>
        )}

        {activeTab === 'users' && <UsersPage orgId={orgId} embedded />}
        {activeTab === 'roles' && <RolesPage orgId={orgId} embedded />}
      </div>

      <ConfirmDialog
        open={confirmDeactivateOpen}
        onClose={() => setConfirmDeactivateOpen(false)}
        onConfirm={() => void handleToggleOrgActive()}
        title="Deactivate organization?"
        message={`Deactivating "${displayName}" suspends tenant access for its administrators, faculty, and learners until reactivated.`}
        confirmText="Deactivate"
        confirmVariant="danger"
        loading={togglingStatus}
      />
    </AppLayout>
  )
}
