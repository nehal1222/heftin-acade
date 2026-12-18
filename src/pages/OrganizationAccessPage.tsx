import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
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
import { Dialog } from '@/components/ui/Dialog'
import { FormField } from '@/components/ui/FormField'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { StatusPill, WorkspaceHeader } from '@/components/dashboard/DashboardPrimitives'
import { UsersPage } from '@/pages/UsersPage'
import { RolesPage } from '@/pages/RolesPage'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { getErrorMessage } from '@/lib/axios'
import { ROUTES } from '@/lib/constants'
import { catalogService } from '@/services/catalog.service'
import { moduleBundleService } from '@/services/module-bundle.service'
import {
  isRevisionConflictError,
  organizationService,
} from '@/services/organization.service'
import { resolveModuleGroups } from '@/services/org-normalizers'
import type { ModuleOut } from '@/types/catalog'
import type { BundleOut } from '@/types/module-bundle'
import type { ApplyBundleMode, CeilingOut, OrganizationOut } from '@/types/organization'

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
  const [activeBundles, setActiveBundles] = useState<BundleOut[]>([])
  const [bundleMode, setBundleMode] = useState<ApplyBundleMode>('replace')
  const [applyingBundleId, setApplyingBundleId] = useState<string | null>(null)
  const [saveAsBundleOpen, setSaveAsBundleOpen] = useState(false)
  const [saveBundleName, setSaveBundleName] = useState('')
  const [saveBundleDesc, setSaveBundleDesc] = useState('')
  const [savingAsBundle, setSavingAsBundle] = useState(false)

  const loadOrganizationTwin = useCallback(async () => {
    if (!orgId) return
    setApiState('loading')
    setLoadError('')
    setActionError(null)
    setHasConflict(false)
    try {
      const [loadedOrg, loadedCeiling, loadedCatalog, loadedBundles] = await Promise.all([
        organizationService.getOrg(orgId),
        organizationService.getCeiling(orgId),
        catalogService.listModules(),
        moduleBundleService.listAllBundles({ is_active: true }).catch(() => [] as BundleOut[]),
      ])
      setOrg(loadedOrg)
      setCeiling(loadedCeiling)
      setCatalog(loadedCatalog)
      setActiveBundles(loadedBundles)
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

  async function handleApplyBundle(bundle: BundleOut) {
    if (!orgId || !ceiling) return
    setApplyingBundleId(bundle.id)
    setActionError(null)
    setNotice(null)
    setHasConflict(false)
    try {
      const updated = await organizationService.applyBundle(orgId, {
        bundle_id: bundle.id,
        expected_revision: ceiling.revision,
        mode: bundleMode,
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
      setNotice(
        `Applied bundle "${bundle.name}" (${bundleMode}) to organization modules (v${updated.revision}).`,
      )
    } catch (err) {
      if (isRevisionConflictError(err)) {
        setHasConflict(true)
        setActionError(
          'Another admin updated these modules (409 revision_conflict). Reload latest version before applying a bundle.',
        )
      } else {
        setActionError(getErrorMessage(err, 'Failed to apply module bundle.'))
      }
    } finally {
      setApplyingBundleId(null)
    }
  }

  async function handleSaveCeilingAsBundle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!orgId || saveBundleName.trim().length < 2) return
    setSavingAsBundle(true)
    setActionError(null)
    setNotice(null)
    try {
      const created = await moduleBundleService.bundleFromOrg(orgId, {
        name: saveBundleName.trim(),
        description: saveBundleDesc.trim() || null,
      })
      setSaveAsBundleOpen(false)
      setSaveBundleName('')
      setSaveBundleDesc('')
      const refreshedBundles = await moduleBundleService
        .listAllBundles({ is_active: true })
        .catch(() => activeBundles)
      setActiveBundles(refreshedBundles)
      setNotice(`Saved organization modules as bundle "${created.name}".`)
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to create bundle from organization modules.'))
    } finally {
      setSavingAsBundle(false)
    }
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
      setNotice(`Enabled modules updated to version v${updated.revision}.`)
    } catch (err) {
      if (isRevisionConflictError(err)) {
        setHasConflict(true)
        setActionError(
          'Another admin updated these modules (409 revision_conflict). Reload latest version before saving.',
        )
      } else {
        setActionError(getErrorMessage(err, 'Failed to save organization modules.'))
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
              : `Manage enabled modules, users, and roles for ${displayName}.`
          }
          meta={[
            { label: 'Module Version', value: `v${ceiling?.revision ?? org?.ceiling_revision ?? 1}` },
            { label: 'Modules Enabled', value: selectedCodes.length },
            { label: 'Org Type', value: org?.org_type ?? '—' },
          ]}
          actions={
            org ? (
              <div className="flex items-center gap-2">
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
              { id: 'overview', label: 'Overview & Modules' },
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
                  title="Could not load organization modules"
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
                          Apply Module Bundle
                        </h2>
                        <p className="text-xs text-muted">
                          Apply an active bundle directly to this organization&apos;s enabled modules in Replace or Merge mode.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-control border border-border bg-surface p-1 text-xs">
                      {(['replace', 'merge'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setBundleMode(mode)}
                          className={`rounded px-2.5 py-1 font-semibold capitalize ${
                            bundleMode === mode
                              ? 'bg-primary text-primary-foreground shadow-sm'
                              : 'text-muted hover:text-foreground'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                  {activeBundles.length === 0 ? (
                    <p className="text-xs text-muted">
                      No active module bundles found. Create bundles in Platform Administration.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {activeBundles.map((bundle) => (
                        <button
                          key={bundle.id}
                          type="button"
                          disabled={
                            Boolean(applyingBundleId) || savingCeiling || hasConflict
                          }
                          onClick={() => void handleApplyBundle(bundle)}
                          className="rounded-control border border-border bg-surface p-3 text-left transition-colors hover:border-primary/60 hover:bg-primary-soft/20 disabled:opacity-50"
                        >
                          <p className="text-xs font-semibold text-foreground-strong">
                            {bundle.name}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">
                            {bundle.description || 'Module bundle'}
                          </p>
                          <p className="mt-2 font-mono text-[11px] font-semibold text-primary">
                            {applyingBundleId === bundle.id
                              ? 'Applying...'
                              : `${bundle.modules.length} modules · ${bundleMode}`}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </Card>

                <Card className="space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                      <Shield size={16} className="text-primary" />
                      <div>
                        <h2 className="text-base font-semibold text-foreground-strong">
                          Module Access (v{ceiling?.revision ?? 1})
                        </h2>
                        <p className="text-xs text-muted">
                          Controls which subjects and capabilities this organization can assign to roles and custom modules.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSaveBundleName(`${displayName} Preset`)
                          setSaveBundleDesc('')
                          setSaveAsBundleOpen(true)
                        }}
                        disabled={savingCeiling}
                      >
                        <Package size={14} className="mr-1.5" />
                        Save as Bundle
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => void handleSaveCeiling()}
                        disabled={!ceilingDirty || savingCeiling || hasConflict}
                      >
                        {savingCeiling ? <Spinner size="sm" /> : 'Save Modules'}
                      </Button>
                    </div>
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

      <Dialog
        open={saveAsBundleOpen}
        onClose={() => !savingAsBundle && setSaveAsBundleOpen(false)}
        title="Save modules as bundle"
        description={`Creates a reusable module bundle from ${displayName}'s current enabled modules.`}
        className="max-w-md"
      >
        <form onSubmit={(e) => void handleSaveCeilingAsBundle(e)} className="space-y-4">
          <FormField label="Bundle name *" htmlFor="oa-bundle-name">
            <Input
              id="oa-bundle-name"
              value={saveBundleName}
              onChange={(e) => setSaveBundleName(e.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
          </FormField>
          <FormField label="Description" htmlFor="oa-bundle-desc">
            <Input
              id="oa-bundle-desc"
              value={saveBundleDesc}
              onChange={(e) => setSaveBundleDesc(e.target.value)}
              maxLength={500}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSaveAsBundleOpen(false)}
              disabled={savingAsBundle}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingAsBundle}>
              Create bundle
            </Button>
          </div>
        </form>
      </Dialog>
    </AppLayout>
  )
}
