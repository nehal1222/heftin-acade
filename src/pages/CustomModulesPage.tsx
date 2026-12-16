import { useCallback, useEffect, useMemo, useState } from 'react'
import { Package, Plus, RefreshCw, Search } from 'lucide-react'

import { AppLayout } from '@/layouts/AppLayout'

import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Spinner } from '@/components/ui/Spinner'

import { CustomModulesTable } from '@/components/custom-modules/CustomModulesTable'
import { CustomModuleModal } from '@/components/custom-modules/CustomModuleModal'
import { PendingRightsReview } from '@/components/custom-modules/PendingRightsReview'

import { catalogService } from '@/services/catalog.service'
import { customModuleService } from '@/services/custom-module.service'

import { getErrorMessage } from '@/lib/axios'
import { getApiState, type ApiStateKind } from '@/lib/api-state'
import { AsyncState } from '@/components/ui/AsyncState'
import { CeilingNotice } from '@/components/ui/CeilingNotice'
import { getCeilingTier } from '@/lib/rights'
import { RIGHTS } from '@/lib/rights'
import { useAuth } from '@/contexts/useAuth'

import type { ModuleOut } from '@/types/catalog'
import type { CustomModule, CustomModuleAudience } from '@/types/custom-modules'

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
    data?.code ||
    (typeof detail === 'object' ? detail.code : undefined)

  return (
    candidate.response?.status === 409 &&
    errorCode === 'custom_module_in_use'
  )
}

export function CustomModulesPage() {
  const { hasRight, user, subjects } = useAuth()
  const effectiveRights = user?.rights ?? []
  const ceilingTier = getCeilingTier(effectiveRights, { subjects })

  const canCreate = hasRight(RIGHTS.CUSTOM_MODULES_CREATE)
  const canEdit = hasRight(RIGHTS.CUSTOM_MODULES_EDIT)
  const canApprove = hasRight(RIGHTS.CUSTOM_MODULES_APPROVE_ADDITIONS)

  const [customModules, setCustomModules] = useState<CustomModule[]>([])
  const [catalogModules, setCatalogModules] = useState<ModuleOut[]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [apiState, setApiState] = useState<ApiStateKind>('loading')
  const [actionError, setActionError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [audienceFilter, setAudienceFilter] = useState<'all' | CustomModuleAudience>('all')
  const [includeInactive, setIncludeInactive] = useState(true)

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingModule, setEditingModule] = useState<CustomModule | null>(null)

  const [reviewingModule, setReviewingModule] =
    useState<CustomModule | null>(null)

  const [statusTarget, setStatusTarget] = useState<CustomModule | null>(null)

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setPageError(null)

    try {
      const [loadedModules, loadedCatalog] = await Promise.all([
        customModuleService.list({
          audience: audienceFilter === 'all' ? null : audienceFilter,
          ...(includeInactive ? {} : { is_active: true }),
        }),
        catalogService.listModules(),
      ])

      const detailedModules = await Promise.all(
        loadedModules.map(async (module) => {
          try {
            return await customModuleService.get(module.id)
          } catch {
            return module
          }
        }),
      )

      setCustomModules(detailedModules)
      setCatalogModules(loadedCatalog)
      setApiState('empty')
    } catch (err) {
      const state = getApiState(err)
      setApiState(state)
      if (state !== 'forbidden') setPageError(getErrorMessage(err, 'Failed to load custom modules.'))
    } finally {
      setIsLoading(false)
    }
  }, [audienceFilter, includeInactive])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredModules = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    if (!query) {
      return customModules
    }

    return customModules.filter((module) =>
      [
        module.name,
        module.display_name,
        module.module,
        module.description || '',
        module.audience,
      ].some((value) => value.toLowerCase().includes(query)),
    )
  }, [customModules, searchQuery])

  function handleOpenCreate() {
    setEditingModule(null)
    setIsModalOpen(true)
    setActionError(null)
  }

  function handleOpenEdit(module: CustomModule) {
    setEditingModule(module)
    setIsModalOpen(true)
    setActionError(null)
  }

  function handleModuleSaved(savedModule: CustomModule) {
    setCustomModules((previous) => {
      const exists = previous.some(
        (module) => module.id === savedModule.id,
      )

      if (exists) {
        return previous.map((module) =>
          module.id === savedModule.id ? savedModule : module,
        )
      }

      return [savedModule, ...previous]
    })

    setIsModalOpen(false)
    setEditingModule(null)
    setActionError(null)

    void loadData()
  }

  function handleOpenReview(module: CustomModule) {
    setReviewingModule(module)
  }

  function handleReviewed(updatedModule: CustomModule) {
    setCustomModules((previous) =>
      previous.map((module) =>
        module.id === updatedModule.id ? updatedModule : module,
      ),
    )

    setReviewingModule(null)
    void loadData()
  }

  function handleRequestStatusChange(module: CustomModule) {
    setActionError(null)
    setStatusTarget(module)
  }

  async function handleConfirmStatusChange() {
    if (!statusTarget) {
      return
    }

    const target = statusTarget

    setActionError(null)

    try {
      if (target.is_active) {
        await customModuleService.deactivate(target.id)
      } else {
        await customModuleService.activate(target.id)
      }

      setStatusTarget(null)
      await loadData()
    } catch (err) {
      if (target.is_active && isCustomModuleInUseError(err)) {
        setActionError(
          'This custom module is currently in use by one or more roles and cannot be deactivated. (409 custom_module_in_use)',
        )
      } else {
        setActionError(
          getErrorMessage(
            err,
            target.is_active
              ? 'Unable to deactivate this custom module.'
              : 'Failed to activate this custom module.',
          ),
        )
      }

      setStatusTarget(null)
    }
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        {apiState === 'forbidden' ? <AsyncState state="forbidden" /> : <>
        {ceilingTier !== 'full' && (
          <CeilingNotice
            rights={effectiveRights}
            subjects={subjects}
            screenTitle="Custom Modules"
            showModuleBreakdown={ceilingTier === 'limited'}
          />
        )}
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Package size={21} className="text-primary" />

              <h1 className="text-2xl font-bold tracking-tight text-foreground-strong">
                Custom Modules
              </h1>
            </div>

            <p className="text-xs text-muted">
              Create and manage custom packages of rights from your
              organization&apos;s available modules.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              disabled={isLoading}
              title="Refresh custom modules"
              className="h-9 w-9 p-0"
            >
              <RefreshCw
                size={14}
                className={isLoading ? 'animate-spin' : ''}
              />
            </Button>

            {canCreate && (
              <Button
                variant="primary"
                size="md"
                onClick={handleOpenCreate}
                disabled={isLoading || catalogModules.length === 0}
              >
                <Plus size={15} className="mr-1.5 shrink-0" />
                Create Custom Module
              </Button>
            )}
          </div>
        </div>

        {/* Page Error */}
        {pageError && (
          <Alert variant="error" title="Error Loading Custom Modules">
            <div className="flex items-center justify-between gap-4">
              <span>{pageError}</span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadData()}
              >
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {/* Action Error */}
        {actionError && (
          <Alert variant="error" title="Action Rejected">
            {actionError}
          </Alert>
        )}

        {/* Search & Filters */}
        {!isLoading && !pageError && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground-strong">
                Organization Custom Modules
              </h2>

              <p className="mt-1 text-xs text-muted">
                {customModules.length} custom module
                {customModules.length !== 1 ? 's' : ''} created
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />

                <Input
                  type="text"
                  placeholder="Search custom modules..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="h-9 pl-9 text-xs"
                />
              </div>

              <select
                value={audienceFilter}
                onChange={(event) =>
                  setAudienceFilter(
                    event.target.value as 'all' | CustomModuleAudience,
                  )
                }
                className="h-9 rounded-control border border-border bg-surface px-3 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="all">All Audiences</option>
                <option value="staff">Staff</option>
                <option value="student">Student</option>
              </select>

              <label className="flex items-center gap-2 text-xs font-medium text-muted">
                <input
                  type="checkbox"
                  checked={includeInactive}
                  onChange={(event) => setIncludeInactive(event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Include inactive
              </label>
            </div>
          </div>
        )}

        {/* Loading and Table */}
        {isLoading ? (
          <div className="flex items-center justify-center rounded-card border border-border/80 bg-surface-elevated py-16 shadow-xs">
            <Spinner size="md" className="mr-2.5 text-primary" />

            <span className="text-xs font-medium text-muted">
              Loading custom modules...
            </span>
          </div>
        ) : !pageError ? (
          <CustomModulesTable
            modules={filteredModules}
            catalogModules={catalogModules}
            canEdit={canEdit}
            canApprove={canApprove}
            onEdit={handleOpenEdit}
            onToggleStatus={handleRequestStatusChange}
            onReview={handleOpenReview}
          />
        ) : null}

        {/* Create / Edit Modal */}
        {(canCreate || canEdit) && (
          <CustomModuleModal
            open={isModalOpen}
            onClose={() => {
              setIsModalOpen(false)
              setEditingModule(null)
            }}
            onSaved={handleModuleSaved}
            customModule={editingModule}
          />
        )}

        {/* Pending Rights Review */}
        <PendingRightsReview
          open={Boolean(reviewingModule)}
          customModule={reviewingModule}
          onClose={() => setReviewingModule(null)}
          onReviewed={handleReviewed}
        />

        {/* Activate / Deactivate Confirmation */}
        <ConfirmDialog
          open={Boolean(statusTarget)}
          onClose={() => setStatusTarget(null)}
          onConfirm={() => void handleConfirmStatusChange()}
          title={
            statusTarget?.is_active
              ? 'Deactivate Custom Module'
              : 'Activate Custom Module'
          }
          message={
            statusTarget?.is_active
              ? `Are you sure you want to deactivate "${statusTarget.display_name}"? Modules currently assigned to active roles must be unassigned first.`
              : `Are you sure you want to activate "${statusTarget?.display_name}"?`
          }
          confirmText={
            statusTarget?.is_active ? 'Deactivate' : 'Activate'
          }
          confirmVariant={statusTarget?.is_active ? 'danger' : 'primary'}
        />
        </>}
      </div>
    </AppLayout>
  )
}